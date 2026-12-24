// İki telefon arasındaki paylaşım: Firebase. Kimin neyi değiştirebileceğini
// firestore.rules belirler; buradaki kontroller yalnızca anlaşılır hata içindir.
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, signInAnonymously } from 'firebase/auth';
import {
  collection, connectFirestoreEmulator, doc, getDoc, getFirestore, onSnapshot, query, runTransaction, where,
  type Transaction,
} from 'firebase/firestore';
import { firebaseConfig, useEmulator } from './config';
import { createAuth } from './createAuth';
import type { Bet, Party, Side } from './domain';

function connect() {
  if (!firebaseConfig) throw new Error('Paylaşım henüz kurulmadı.');
  const app = initializeApp(firebaseConfig);
  const auth = createAuth(app);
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

export async function signIn(): Promise<string> {
  const { auth } = conn();
  await auth.authStateReady();
  return auth.currentUser?.uid ?? (await withTimeout(signInAnonymously(auth))).user.uid;
}

export const watchBets = (uid: string, onBets: (bets: Bet[]) => void, onError: (e: Error) => void) =>
  onSnapshot(
    query(collection(conn().db, 'bets'), where('members', 'array-contains', uid)),
    // Boş önbellek sonucu, telefondaki kayıtlı listeyi silmesin.
    (snap) => { if (!snap.metadata.fromCache) onBets(snap.docs.map((d) => d.data() as Bet)); },
    onError,
  );

export async function fetchInvite(id: string): Promise<Bet | null> {
  try {
    const snap = await withTimeout(getDoc(betRef(id)));
    return snap.exists() ? (snap.data() as Bet) : null;
  } catch (e) {
    // Başkası imzaladıysa kurallar okumaya izin vermez.
    if ((e as { code?: string }).code === 'permission-denied') return null;
    throw e;
  }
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
