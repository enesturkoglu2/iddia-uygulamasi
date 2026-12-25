import AsyncStorage from '@react-native-async-storage/async-storage';
import { getRandomBytes } from 'expo-crypto';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { sharingEnabled } from './config';
import {
  codeFromBytes, fingerprint, mergeBackup, mySide, other, remindersFor, toIso, winner,
  type Bet, type Draft, type Side, type StoredBet,
} from './domain';
import { left, type Group, type Person } from './group';
import { askPermission, syncReminders } from './notifications';
import * as remote from './remote';
import { defaultGround, Ground, grounds, type GroundName } from './theme';

// Uygulamanın eski adından kalma; değişirse telefonlardaki kayıtlar okunamaz.
const KEY = 'sozumsoz/v1';

/** Hesaba geçerken üyeliksiz kimlikten taşınacak iddialar. */
type Move = { from: string; ids: string[]; groups?: string[] };

type Saved = {
  /** Seçilen arka plan rengi, yalnızca bu telefonda durur. null: seçim yapılmadı. */
  background: GroundName | null;
  name: string;
  uid: string | null;
  /** Hesap açılmadıysa null. */
  email: string | null;
  bets: StoredBet[];
  /** Hepsi ortak yerde durur, bu telefondaki son görülen halidir. */
  groups: Group[];
  move: Move | null;
};
const EMPTY: Saved = { background: null, name: '', uid: null, email: null, bets: [], groups: [], move: null };

type Store = Omit<Saved, 'move'> & {
  today: string;
  /** Paylaşılan iddialar güncellenemiyorsa açıklaması. */
  syncProblem: string | null;
  /** Telefondaki iddiaların hepsi hesapta mı? */
  backedUp: boolean;
  setName: (name: string) => void;
  setBackground: (background: GroundName) => void;
  create: (draft: Draft, signature: string) => string;
  signHere: (id: string, signature: string) => void;
  invite: (id: string) => Promise<void>;
  join: (id: string, name: string, signature: string) => Promise<void>;
  claim: (id: string, side: Side, won: Side) => Promise<void>;
  pay: (id: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  createGroup: (draft: Draft, signature: string) => Promise<string>;
  joinGroup: (id: string, name: string, yes: boolean, signature: string) => Promise<void>;
  leaveGroup: (id: string) => Promise<void>;
  startGroup: (id: string) => Promise<void>;
  claimGroup: (id: string, happened: boolean) => Promise<void>;
  payGroup: (id: string, loser: string) => Promise<void>;
  removeGroup: (id: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logIn: (email: string, password: string) => Promise<void>;
  logOut: () => Promise<void>;
};

const Context = createContext<Store | null>(null);

export function useStore(): Store {
  const store = use(Context);
  if (!store) throw new Error('StoreProvider eksik');
  return store;
}

/** Uygulama öne gelince ve dakikada bir değişir. */
function useClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const sub = AppState.addEventListener('change', refresh);
    const timer = setInterval(refresh, 60_000);
    return () => { sub.remove(); clearInterval(timer); };
  }, []);
  return now;
}

const cleanEmail = (email: string) => email.trim().toLowerCase();

const withoutShared = ({ shared, ...bet }: StoredBet): Bet => bet;

export function StoreProvider({ children, onReady }: { children: ReactNode; onReady: () => void }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [syncProblem, setSyncProblem] = useState<string | null>(null);
  const [backedUp, setBackedUp] = useState(false);
  const latest = useRef<Saved>(EMPTY);
  /** Hesapta ne olduğunun bilinen son hali. */
  const backup = useRef<{ uid: string; name: string; prints: Map<string, string> } | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const now = useClock();
  const today = toIso(new Date(now));

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      latest.current = raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
      setSaved(latest.current);
      onReady();
    });
  }, [onReady]);

  const change = useCallback((next: (s: Saved) => Saved) => {
    latest.current = next(latest.current);
    setSaved(latest.current);
    AsyncStorage.setItem(KEY, JSON.stringify(latest.current)).catch((e) => console.warn('Kaydedilemedi', e));
  }, []);

  /** Hesapla ilgili işler sırayla yürür, birbirinin üstüne yazmaz. */
  const inOrder = useCallback(<T,>(work: () => Promise<T>): Promise<T> => {
    const result = queue.current.then(work);
    queue.current = result.catch(() => {});
    return result;
  }, []);

  /** Yarım kalan taşımayı bitirir, sonra telefondakilerle hesaptakileri eşitler. */
  const syncAccount = useCallback(async () => {
    const { uid, email, move } = latest.current;
    if (!uid || !email) return;

    if (move && move.from !== uid) {
      await remote.moveAll(move.from, uid, move.ids, move.groups ?? []);
      change((s) => ({ ...s, move: null }));
    }

    if (backup.current?.uid !== uid) {
      const found = await remote.readBackup(uid);
      backup.current = { uid, name: found.name, prints: new Map(found.bets.map((b) => [b.id, fingerprint(b)])) };
      change((s) => ({ ...s, name: s.name || found.name, bets: mergeBackup(s.bets, found.bets) }));
    }

    const known = backup.current;
    const { name, bets } = latest.current;
    const changed = bets.filter((b) => !b.shared && known.prints.get(b.id) !== fingerprint(b)).map(withoutShared);
    // Davet edilen iddia artık ortak yerde duruyor, yedeğe gerek kalmadı.
    const removed = bets.filter((b) => b.shared && known.prints.has(b.id)).map((b) => b.id);
    const newName = name && name !== known.name ? name : null;
    if (!changed.length && !removed.length && !newName) return;

    await remote.writeBackup(uid, newName, changed, removed);
    if (newName) known.name = newName;
    for (const b of changed) known.prints.set(b.id, fingerprint(b));
    for (const id of removed) known.prints.delete(id);
  }, [change]);

  const loaded = saved !== null;
  const uid = saved?.uid ?? null;

  useEffect(() => {
    if (!loaded || !sharingEnabled) return;
    return remote.watchUser(
      (user) => change((s) => ({ ...s, ...user })),
      () => setSyncProblem(OFFLINE),
    );
  }, [loaded, change]);

  useEffect(() => {
    if (!uid || !sharingEnabled) return;
    let stop = () => {};
    let closed = false;
    // Kayıtlı kimlik henüz yüklenmemiş olabilir; izinli sorgu için onu bekle.
    remote.signIn().then((current) => {
      if (closed || current !== uid) return;
      const offline = () => setSyncProblem(OFFLINE);
      const stopBets = remote.watchBets(uid, (bets) => {
        setSyncProblem(null);
        const ids = new Set(bets.map((b) => b.id));
        change((s) => ({
          ...s,
          bets: [...bets.map((b) => ({ ...b, shared: true })), ...s.bets.filter((b) => !b.shared && !ids.has(b.id))],
        }));
      }, offline);
      const stopGroups = remote.watchGroups(uid, (groups) => change((s) => ({ ...s, groups })), offline);
      stop = () => { stopBets(); stopGroups(); };
    }).catch(() => setSyncProblem(OFFLINE));
    return () => { closed = true; stop(); };
  }, [uid, change]);

  useEffect(() => {
    if (!saved) return;
    syncReminders(remindersFor(saved.bets, myGroups(saved), saved.uid, new Date()));
  }, [saved]);

  useEffect(() => {
    if (!saved?.email || !sharingEnabled) return;
    inOrder(syncAccount).then(() => setBackedUp(true), (e) => { console.warn('Yedeklenemedi', e); setBackedUp(false); });
  }, [saved, now, inOrder, syncAccount]);

  const actions = useMemo(() => {
    const find = (id: string) => {
      const bet = latest.current.bets.find((b) => b.id === id);
      if (!bet) throw new Error('Bu iddia bulunamadı.');
      return bet;
    };
    const put = (bet: StoredBet) =>
      change((s) => ({ ...s, bets: [bet, ...s.bets.filter((b) => b.id !== bet.id)] }));
    const patch = (id: string, p: Partial<Bet>) => put({ ...find(id), ...p });
    const allowReminders = () =>
      askPermission()
        .then((ok) => { if (ok) syncReminders(remindersFor(latest.current.bets, myGroups(latest.current), latest.current.uid, new Date())); })
        .catch((e) => console.warn('Bildirim izni alınamadı', e));

    const putGroup = (group: Group) => change((s) => ({ ...s, groups: [group, ...s.groups.filter((g) => g.id !== group.id)] }));
    const dropGroup = (id: string) => change((s) => ({ ...s, groups: s.groups.filter((g) => g.id !== id) }));
    const changeGroup = async (id: string, next: (g: Group, uid: string) => Partial<Group>) => {
      const uid = await remote.signIn();
      putGroup(await remote.changeGroup(id, (g) => next(g, uid)));
    };

    return {
      setBackground: (background: GroundName) => change((s) => ({ ...s, background })),

      setName: (name: string) => change((s) => ({ ...s, name: name.trim() })),

      create: (d: Draft, signature: string) => {
        const id = codeFromBytes(getRandomBytes(16));
        const createdAt = Date.now();
        put({
          id, text: d.text.trim(), stake: d.stake.trim(), date: d.date, aYes: d.aYes, createdAt,
          a: { name: latest.current.name, signature, signedAt: createdAt }, b: null, friendName: d.friendName.trim(),
          claimA: null, claimB: null, paidAt: null, members: [], shared: false,
        });
        allowReminders();
        return id;
      },

      signHere: (id: string, signature: string) =>
        patch(id, { b: { name: find(id).friendName, signature, signedAt: Date.now() } }),

      invite: async (id: string) => {
        const bet = find(id);
        if (bet.shared) return;
        const members = [await remote.signIn()];
        await remote.createBet({ ...withoutShared(bet), members });
        put({ ...bet, members, shared: true });
      },

      join: async (id: string, name: string, signature: string) => {
        const me = await remote.signIn();
        const bet = await remote.joinBet(id, me, { name: name.trim(), signature, signedAt: Date.now() });
        change((s) => ({ ...s, name: s.name || name.trim() }));
        put({ ...bet, shared: true });
        allowReminders();
      },

      claim: async (id: string, side: Side, won: Side) => {
        const p = side === 'a' ? { claimA: won } : { claimB: won };
        if (find(id).shared) await remote.claimWinner(id, side, won);
        patch(id, p);
      },

      pay: async (id: string) => {
        if (find(id).shared) await remote.markPaid(id);
        patch(id, { paidAt: Date.now() });
      },

      remove: (id: string) => inOrder(async () => {
        // Yedekte ne olduğunu bilmeden silinirse iddia sonra geri gelirdi.
        await syncAccount();
        const known = backup.current;
        if (find(id).shared) await remote.deleteBet(id);
        if (latest.current.email && known?.prints.has(id)) {
          await remote.writeBackup(known.uid, null, [], [id]);
          known.prints.delete(id);
        }
        change((s) => ({ ...s, bets: s.bets.filter((b) => b.id !== id) }));
      }),

      createGroup: async (d: Draft, signature: string) => {
        const owner = await remote.signIn();
        const createdAt = Date.now();
        const me: Person = { name: latest.current.name, signature, signedAt: createdAt, yes: d.aYes };
        const group: Group = {
          id: codeFromBytes(getRandomBytes(16)), text: d.text.trim(), stake: d.stake.trim(), date: d.date, createdAt, owner,
          people: { [owner]: me }, members: [owner], startedAt: null, claimYes: null, claimNo: null, paid: {},
        };
        await remote.createGroup(group);
        putGroup(group);
        allowReminders();
        return group.id;
      },

      joinGroup: async (id: string, name: string, yes: boolean, signature: string) => {
        const uid = await remote.signIn();
        const group = await remote.joinGroup(id, uid, { name: name.trim(), signature, signedAt: Date.now(), yes });
        change((s) => ({ ...s, name: s.name || name.trim() }));
        putGroup(group);
        allowReminders();
      },

      leaveGroup: async (id: string) => {
        const uid = await remote.signIn();
        await remote.changeGroup(id, (g) => left(g, uid));
        dropGroup(id);
      },

      startGroup: (id: string) => changeGroup(id, () => ({ startedAt: Date.now() })),

      claimGroup: (id: string, happened: boolean) =>
        changeGroup(id, (g, uid) => (g.people[uid].yes ? { claimYes: happened } : { claimNo: happened })),

      payGroup: (id: string, loser: string) => changeGroup(id, (g) => ({ paid: { ...g.paid, [loser]: Date.now() } })),

      removeGroup: async (id: string) => {
        await remote.deleteGroup(id);
        dropGroup(id);
      },

      register: async (email: string, password: string) => {
        const user = await remote.register(cleanEmail(email), password);
        change((s) => ({ ...s, ...user }));
      },

      logIn: async (email: string, password: string) => {
        const from = await remote.signIn();
        const ids = latest.current.bets.filter((b) => b.shared).map((b) => b.id);
        const groups = myGroups(latest.current).map((g) => g.id);
        const moving = ids.length + groups.length > 0;
        if (moving) await remote.allowMove(from, cleanEmail(email));
        // Girişten önce yazılır: uygulama tam o anda kapansa da taşıma sonra tamamlanır.
        change((s) => ({ ...s, move: moving ? { from, ids, groups } : null }));
        try {
          await remote.logIn(cleanEmail(email), password);
        } catch (e) {
          change((s) => ({ ...s, move: null }));
          throw e;
        }
      },

      /** Her şey hesaba kaydedilmeden çıkmaz; kaydedilemezse hata verir. */
      logOut: () => inOrder(async () => {
        await syncAccount();
        // Önce telefon temizlenir ki ardından gelen yeni kimliğin üstüne yazılmasın.
        backup.current = null;
        change((s) => ({ ...EMPTY, background: s.background }));
        await remote.logOut();
      }),
    };
  }, [change, inOrder, syncAccount]);

  const value = useMemo(
    () => (saved ? { ...saved, ...actions, groups: myGroups(saved), today, syncProblem, backedUp } : null),
    [saved, actions, today, syncProblem, backedUp],
  );
  return value ? (
    <Context value={value}>
      <Ground value={value.background ? grounds[value.background] : defaultGround}>{children}</Ground>
    </Context>
  ) : null;
}

/** Hesap değişirken liste kısa süre eski kimliğe ait kalabilir; ekranlar yalnızca benim olduğum grupları görür. */
const myGroups = ({ groups, uid }: Saved) => groups.filter((g) => uid && g.people[uid]);

const OFFLINE = 'İnternete ulaşamadım. Paylaşılan iddialar son haliyle görünüyor.';

/** Ekranların sorduğu: bu iddiada ben kimim, karşımdaki kim? */
export function perspective(bet: StoredBet, uid: string | null) {
  const me = mySide(bet, uid);
  const won = winner(bet);
  return { me, them: other(me), iWon: won === null ? null : won === me };
}
