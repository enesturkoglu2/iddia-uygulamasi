import AsyncStorage from '@react-native-async-storage/async-storage';
import { getRandomBytes } from 'expo-crypto';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { sharingEnabled } from './config';
import {
  codeFromBytes, mySide, other, remindersFor, toIso, winner,
  type Bet, type Draft, type Side, type StoredBet,
} from './domain';
import { askPermission, syncReminders } from './notifications';
import * as remote from './remote';

const KEY = 'sozumsoz/v1';

type Saved = { name: string; uid: string | null; bets: StoredBet[] };
const EMPTY: Saved = { name: '', uid: null, bets: [] };

type Store = Saved & {
  today: string;
  /** Paylaşılan iddialar güncellenemiyorsa açıklaması. */
  syncProblem: string | null;
  setName: (name: string) => void;
  create: (draft: Draft, signature: string) => string;
  signHere: (id: string, signature: string) => void;
  invite: (id: string) => Promise<void>;
  join: (id: string, name: string, signature: string) => Promise<void>;
  claim: (id: string, side: Side, won: Side) => Promise<void>;
  pay: (id: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
};

const Context = createContext<Store | null>(null);

export function useStore(): Store {
  const store = use(Context);
  if (!store) throw new Error('StoreProvider eksik');
  return store;
}

function useToday() {
  const [today, setToday] = useState(() => toIso(new Date()));
  useEffect(() => {
    const refresh = () => setToday(toIso(new Date()));
    const sub = AppState.addEventListener('change', refresh);
    const timer = setInterval(refresh, 60_000);
    return () => { sub.remove(); clearInterval(timer); };
  }, []);
  return today;
}

export function StoreProvider({ children, onReady }: { children: ReactNode; onReady: () => void }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [syncProblem, setSyncProblem] = useState<string | null>(null);
  const latest = useRef<Saved>(EMPTY);
  const today = useToday();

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

  const loaded = saved !== null;
  useEffect(() => {
    if (!loaded || !sharingEnabled) return;
    let stop = () => {};
    let closed = false;
    const fail = () => setSyncProblem('İnternete ulaşamadım. Paylaşılan iddialar son haliyle görünüyor.');
    remote.signIn().then((uid) => {
      if (closed) return;
      change((s) => ({ ...s, uid }));
      stop = remote.watchBets(uid, (bets) => {
        setSyncProblem(null);
        const ids = new Set(bets.map((b) => b.id));
        change((s) => ({
          ...s,
          bets: [...bets.map((b) => ({ ...b, shared: true })), ...s.bets.filter((b) => !b.shared && !ids.has(b.id))],
        }));
      }, fail);
    }).catch(fail);
    return () => { closed = true; stop(); };
  }, [loaded, change]);

  useEffect(() => {
    if (saved) syncReminders(remindersFor(saved.bets, saved.uid, new Date()));
  }, [saved]);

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
        .then((ok) => { if (ok) syncReminders(remindersFor(latest.current.bets, latest.current.uid, new Date())); })
        .catch((e) => console.warn('Bildirim izni alınamadı', e));

    return {
      setName: (name: string) => change((s) => ({ ...s, name: name.trim() })),

      create: (d: Draft, signature: string) => {
        const id = codeFromBytes(getRandomBytes(16));
        const now = Date.now();
        put({
          id, text: d.text.trim(), stake: d.stake.trim(), date: d.date, aYes: d.aYes, createdAt: now,
          a: { name: latest.current.name, signature, signedAt: now }, b: null, friendName: d.friendName.trim(),
          claimA: null, claimB: null, paidAt: null, members: [], shared: false,
        });
        allowReminders();
        return id;
      },

      signHere: (id: string, signature: string) =>
        patch(id, { b: { name: find(id).friendName, signature, signedAt: Date.now() } }),

      invite: async (id: string) => {
        const { shared, ...bet } = find(id);
        if (shared) return;
        const uid = await remote.signIn();
        const online = { ...bet, members: [uid] };
        await remote.createBet(online);
        change((s) => ({ ...s, uid }));
        put({ ...online, shared: true });
      },

      join: async (id: string, name: string, signature: string) => {
        const uid = await remote.signIn();
        const bet = await remote.joinBet(id, uid, { name: name.trim(), signature, signedAt: Date.now() });
        change((s) => ({ ...s, uid, name: s.name || name.trim() }));
        put({ ...bet, shared: true });
        allowReminders();
      },

      claim: async (id: string, side: Side, won: Side) => {
        const bet = find(id);
        const p = side === 'a' ? { claimA: won } : { claimB: won };
        if (bet.shared) await remote.claimWinner(id, side, won);
        patch(id, p);
      },

      pay: async (id: string) => {
        if (find(id).shared) await remote.markPaid(id);
        patch(id, { paidAt: Date.now() });
      },

      remove: async (id: string) => {
        if (find(id).shared) await remote.deleteBet(id);
        change((s) => ({ ...s, bets: s.bets.filter((b) => b.id !== id) }));
      },
    };
  }, [change]);

  const value = useMemo(() => (saved ? { ...saved, ...actions, today, syncProblem } : null), [saved, actions, today, syncProblem]);
  return value ? <Context value={value}>{children}</Context> : null;
}

/** Ekranların sorduğu: bu iddiada ben kimim, karşımdaki kim? */
export function perspective(bet: StoredBet, uid: string | null) {
  const me = mySide(bet, uid);
  const won = winner(bet);
  return { me, them: other(me), iWon: won === null ? null : won === me };
}
