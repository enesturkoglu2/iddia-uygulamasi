// İki telefon arasındaki paylaşım: Firebase. Kimin neyi değiştirebileceğini
// firestore.rules belirler; buradaki kontroller yalnızca anlaşılır hata içindir.
import { initializeApp } from 'firebase/app';
import {
  connectAuthEmulator, EmailAuthProvider, linkWithCredential, onAuthStateChanged, sendPasswordResetEmail, signInAnonymously,
  signInWithEmailAndPassword, signOut,
} from 'firebase/auth';
import {
  collection, connectFirestoreEmulator, doc, getDoc, getDocsFromServer, getFirestore, onSnapshot, query, runTransaction, where,
  type DocumentData, type DocumentReference, type Transaction,
} from 'firebase/firestore';
import { firebaseConfig, useEmulator } from './config';
import { createAuth } from './createAuth';
import type { Bet, Party, Side } from './domain';
import { joined, MAX_PEOPLE, movedSeat, type Group, type Person } from './group';

function connect() {
  if (!firebaseConfig) throw new Error('Paylaşım henüz kurulmadı.');
  const app = initializeApp(firebaseConfig);
  const auth = createAuth(app);
  auth.languageCode = 'tr';
  const db = getFirestore(app);
  if (useEmulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  return { auth, db };
}

let connection: ReturnType<typeof connect> | null = null;
const conn = () => (connection ??= connect());
const betRef = (id: string) => doc(conn().db, 'bets', id);
const groupRef = (id: string) => doc(conn().db, 'groups', id);

const TIMEOUT_MS = 12_000;

function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('İnternete ulaşamadım. Bağlantını kontrol edip tekrar dene.')), TIMEOUT_MS);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

// Transaction internet yokken sıraya girmez, hata verir. Böylece "kaydedildi"
// dediğimiz şey gerçekten karşı tarafa ulaşmış olur.
const write = <T>(body: (tx: Transaction) => Promise<T>) => withTimeout(runTransaction(conn().db, body));

let entering: Promise<string> | null = null;

/** Hesabı yoksa üyeliksiz bir kimlik açar. Aynı anda iki kimlik açılmaz. */
export function signIn(): Promise<string> {
  return (entering ??= (async () => {
    const { auth } = conn();
    await auth.authStateReady();
    return auth.currentUser?.uid ?? (await withTimeout(signInAnonymously(auth))).user.uid;
  })().finally(() => { entering = null; }));
}

export type User = { uid: string; email: string | null };

export const watchUser = (onUser: (user: User) => void, onError: (e: unknown) => void) =>
  onAuthStateChanged(conn().auth, (user) => {
    if (user) onUser({ uid: user.uid, email: user.email });
    else signIn().catch(onError);
  });

const AUTH_PROBLEMS: Record<string, string> = {
  'auth/email-already-in-use': 'Bu e-postayla zaten bir hesap var. "Giriş yap" bölümünü dene.',
  'auth/invalid-email': 'Bu e-posta adresi hatalı görünüyor.',
  'auth/missing-email': 'E-posta adresini yaz.',
  'auth/weak-password': 'Bu şifre çok kolay. En az 6 karakter kullan.',
  'auth/password-does-not-meet-requirements': 'Bu şifre çok kolay. Daha uzun bir şifre seç.',
  'auth/invalid-credential': 'E-posta ya da şifre hatalı.',
  'auth/wrong-password': 'E-posta ya da şifre hatalı.',
  'auth/user-not-found': 'E-posta ya da şifre hatalı.',
  'auth/too-many-requests': 'Çok fazla deneme yapıldı. Biraz bekleyip tekrar dene.',
  'auth/network-request-failed': 'İnternete ulaşamadım. Bağlantını kontrol edip tekrar dene.',
  'auth/operation-not-allowed': 'Hesap açma henüz etkin değil.',
};

const explain = (e: unknown): never => {
  const text = AUTH_PROBLEMS[(e as { code?: string }).code ?? ''];
  throw text ? new Error(text) : e;
};

/** Üyeliksiz kimliği hesaba çevirir. Kimlik değişmediği için iddialar yerinde kalır. */
export async function register(email: string, password: string): Promise<User> {
  await signIn();
  const user = conn().auth.currentUser!;
  await withTimeout(linkWithCredential(user, EmailAuthProvider.credential(email, password))).catch(explain);
  return { uid: user.uid, email };
}

export const logIn = (email: string, password: string) =>
  withTimeout(signInWithEmailAndPassword(conn().auth, email, password)).catch(explain);

export const logOut = () => signOut(conn().auth);

export const resetPassword = (email: string) => withTimeout(sendPasswordResetEmail(conn().auth, email)).catch(explain);

/** Bu telefondaki üyeliksiz kimlik, iddialardaki yerini bu e-postanın hesabına bırakır. */
export const allowMove = (from: string, email: string) =>
  write(async (tx) => { tx.set(doc(conn().db, 'handovers', from), { email }); });

const denied = (e: unknown) => (e as { code?: string }).code === 'permission-denied';

async function move<B extends { members: string[] }>(ref: DocumentReference, from: string, to: string, seat: (bet: B) => Partial<B>) {
  try {
    await write(async (tx) => {
      const bet = (await tx.get(ref)).data() as B | undefined;
      // Hesap zaten iddianın içindeyse kimse kendisiyle iddiaya girmiş olmasın.
      if (!bet || !bet.members.includes(from) || bet.members.includes(to)) return;
      tx.update(ref, seat(bet) as DocumentData);
    });
  } catch (e) {
    // Silinmiş ya da zaten taşınmış iddia için tekrar denemeye gerek yok.
    if (!denied(e)) throw e;
  }
}

/** Bırakılan yerleri hesap devralır. */
export async function moveAll(from: string, to: string, bets: string[], groups: string[]) {
  for (const id of bets) {
    await move<Bet>(betRef(id), from, to, (b) => ({ members: b.members.map((m) => (m === from ? to : m)) }));
  }
  if (!groups.length) return;
  // Gruplarda kurallar eski kimliği buradan öğrenir.
  await write(async (tx) => { tx.set(accountRef(to), { movedFrom: from }, { merge: true }); });
  for (const id of groups) await move<Group>(groupRef(id), from, to, (g) => movedSeat(g, from, to));
}

const accountRef = (uid: string) => doc(conn().db, 'users', uid);
const backupRef = (uid: string, id: string) => doc(conn().db, 'users', uid, 'bets', id);

export async function readBackup(uid: string): Promise<{ name: string; bets: Bet[] }> {
  const [account, bets] = await withTimeout(
    Promise.all([getDoc(accountRef(uid)), getDocsFromServer(collection(conn().db, 'users', uid, 'bets'))]),
  );
  return { name: (account.data()?.name as string) ?? '', bets: bets.docs.map((d) => d.data() as Bet) };
}

export const writeBackup = (uid: string, name: string | null, bets: Bet[], removed: string[]) =>
  write(async (tx) => {
    if (name) tx.set(accountRef(uid), { name }, { merge: true });
    for (const bet of bets) tx.set(backupRef(uid, bet.id), bet);
    for (const id of removed) tx.delete(backupRef(uid, id));
  });

/** Kişinin içinde olduğu iddiaları izler. */
const watchMine = <B>(name: string, uid: string, onBets: (bets: B[]) => void, onError: (e: Error) => void) =>
  onSnapshot(
    query(collection(conn().db, name), where('members', 'array-contains', uid)),
    // Boş önbellek sonucu, telefondaki kayıtlı listeyi silmesin.
    (snap) => { if (!snap.metadata.fromCache) onBets(snap.docs.map((d) => d.data() as B)); },
    onError,
  );

export const watchBets = (uid: string, onBets: (bets: Bet[]) => void, onError: (e: Error) => void) =>
  watchMine('bets', uid, onBets, onError);

export const watchGroups = (uid: string, onGroups: (groups: Group[]) => void, onError: (e: Error) => void) =>
  watchMine('groups', uid, onGroups, onError);

async function read<B>(ref: DocumentReference): Promise<B | null> {
  try {
    const snap = await withTimeout(getDoc(ref));
    return snap.exists() ? (snap.data() as B) : null;
  } catch (e) {
    // Davet kapandıysa kurallar okumaya izin vermez.
    if (denied(e)) return null;
    throw e;
  }
}

/** Kod iki kişilik bir iddianın da grubun da olabilir. */
export async function fetchInvite(id: string): Promise<{ bet: Bet | null; group: Group | null }> {
  const [bet, group] = await Promise.all([read<Bet>(betRef(id)), read<Group>(groupRef(id))]);
  return { bet, group };
}

export const createBet = (bet: Bet) => write(async (tx) => { tx.set(betRef(bet.id), bet); });

export const joinBet = (id: string, uid: string, party: Party) =>
  write(async (tx) => {
    const bet = (await tx.get(betRef(id))).data() as Bet | undefined;
    if (!bet || bet.b) throw new Error('Bu davet artık geçerli değil.');
    const change = { b: party, members: [bet.members[0], uid] };
    tx.update(betRef(id), change);
    return { ...bet, ...change };
  });

export const claimWinner = (id: string, side: Side, winner: Side) =>
  write(async (tx) => { tx.update(betRef(id), side === 'a' ? { claimA: winner } : { claimB: winner }); });

export const markPaid = (id: string) => write(async (tx) => { tx.update(betRef(id), { paidAt: Date.now() }); });

export const deleteBet = (id: string) => write(async (tx) => { tx.delete(betRef(id)); });

export const createGroup = (group: Group) => write(async (tx) => { tx.set(groupRef(group.id), group); });

/** Grubun son halini okuyup değiştirir, yeni halini verir. */
export const changeGroup = (id: string, change: (g: Group) => Partial<Group>) =>
  write(async (tx) => {
    const group = (await tx.get(groupRef(id))).data() as Group | undefined;
    if (!group) throw new Error('Bu iddia silinmiş.');
    const changes = change(group);
    tx.update(groupRef(id), changes);
    return { ...group, ...changes };
  });

export async function joinGroup(id: string, uid: string, person: Person): Promise<Group> {
  try {
    return await changeGroup(id, (g) => {
      if (g.startedAt) throw new Error(CLOSED);
      if (g.members.length >= MAX_PEOPLE) throw new Error(`Bu grup doldu, en fazla ${MAX_PEOPLE} kişi girebilir.`);
      return joined(g, uid, person);
    });
  } catch (e) {
    throw denied(e) ? new Error(CLOSED) : e;
  }
}

const CLOSED = 'Bu iddia başladı ya da silindi, artık girilemiyor.';

export const deleteGroup = (id: string) => write(async (tx) => { tx.delete(groupRef(id)); });
