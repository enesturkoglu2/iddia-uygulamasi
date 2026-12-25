// İddianın kuralları. Ekranlardan ve sunucudan bağımsızdır.
import { groupStatus, iWonGroup, losersOf, namesOf, sideOf, winnersOf, type Group } from './group';
import { lower } from './turkce';

/** a: iddiayı yazan, b: davet edilen arkadaş. */
export type Side = 'a' | 'b';

export type Party = {
  name: string;
  /** 310x150'lik alanda çizilmiş SVG yolu */
  signature: string;
  signedAt: number;
};

export type Bet = {
  /** Aynı zamanda davet kodudur. */
  id: string;
  text: string;
  stake: string;
  /** YYYY-MM-DD */
  date: string;
  /** İddiayı yazan "olur" mu diyor? Arkadaşı hep tersini söyler. */
  aYes: boolean;
  createdAt: number;
  a: Party;
  /** Arkadaş imzalayana kadar null. */
  b: Party | null;
  friendName: string;
  /** Her tarafın "kazanan" dediği kişi. İkisi aynı olunca sonuç kesinleşir. */
  claimA: Side | null;
  claimB: Side | null;
  paidAt: number | null;
  /** Hesap kimlikleri: önce yazan, sonra imzalayan arkadaş. */
  members: string[];
};

/** Telefonda tutulan iddia. shared: iki telefon arasında paylaşılıyor mu? */
export type StoredBet = Bet & { shared: boolean };

export type Status = 'waiting' | 'active' | 'due' | 'done';

export const LIMITS = { text: 80, stake: 60, name: 30, signature: 12000 } as const;

export const other = (side: Side): Side => (side === 'a' ? 'b' : 'a');

export const pad2 = (n: number) => String(n).padStart(2, '0');

export const toIso = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

export function fromIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, days: number): string {
  const d = fromIso(iso);
  d.setDate(d.getDate() + days);
  return toIso(d);
}

export function daysBetween(from: string, to: string): number {
  const utc = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(to) - utc(from)) / 86_400_000);
}

const OLD_AFTER_DAYS = 30;

/** Borcu kapanalı çok olan iddia listede "Eskiler"e iner. Silinmez, skorda sayılır. */
export const isOld = (settledAt: number | null, today: string) =>
  settledAt !== null && daysBetween(toIso(new Date(settledAt)), today) >= OLD_AFTER_DAYS;

/** İki taraf aynı kişiyi söylediyse kazanan, yoksa null. */
export const winner = (b: Bet): Side | null => (b.claimA && b.claimA === b.claimB ? b.claimA : null);

export const disagreed = (b: Bet) => !!b.claimA && !!b.claimB && b.claimA !== b.claimB;

export function statusOf(b: Bet, today: string): Status {
  if (!b.b) return 'waiting';
  if (winner(b)) return 'done';
  if (b.claimA || b.claimB || b.date <= today) return 'due';
  return 'active';
}

/** Tek telefonda tutulan iddiada telefonun sahibi hep yazan taraftır. */
export function mySide(b: StoredBet, uid: string | null): Side {
  return b.shared && b.members[0] !== uid ? 'b' : 'a';
}

export const nameOf = (b: Bet, side: Side) => (side === 'a' ? b.a.name : (b.b?.name ?? b.friendName));

export const claimOf = (b: Bet, side: Side) => (side === 'a' ? b.claimA : b.claimB);

export type Debt = { bet: { id: string; text: string; stake: string }; friend: string };
export type Score = {
  won: number;
  lost: number;
  owedToMe: Debt[];
  iOwe: Debt[];
  friends: { name: string; won: number; lost: number }[];
};

// Aynı kişi bir yerde "Mert", başka yerde "mert " yazılmış olabilir.
const sameName = (name: string) => lower(name.trim().replace(/\s+/g, ' '));

/**
 * Yalnızca iki tarafın da onayladığı sonuçlar sayılır. Borçlar en eskiden yeniye sıralanır.
 * Grup iddiası genel skorda bir kez, "kiminle kaç kaç" listesinde karşı taraftaki herkesle ayrı ayrı sayılır.
 */
export function scoreboard(bets: StoredBet[], groups: Group[], uid: string | null): Score {
  const score: Score = { won: 0, lost: 0, owedToMe: [], iOwe: [], friends: [] };
  const friends = new Map<string, Score['friends'][number]>();
  const count = (result: 'won' | 'lost', against: string[]) => {
    score[result]++;
    for (const friend of against) {
      const row = friends.get(sameName(friend)) ?? { name: friend.trim(), won: 0, lost: 0 };
      friends.set(sameName(friend), row);
      row[result]++;
    }
  };
  const addBet = (bet: StoredBet) => {
    const won = winner(bet);
    if (!won) return;
    const me = mySide(bet, uid);
    const friend = nameOf(bet, other(me)).trim();
    count(won === me ? 'won' : 'lost', [friend]);
    if (!bet.paidAt) (won === me ? score.owedToMe : score.iOwe).push({ bet, friend });
  };
  const addGroup = (g: Group) => {
    if (!uid || groupStatus(g, g.date) !== 'done') return;
    const iWon = iWonGroup(g, uid);
    count(iWon ? 'won' : 'lost', sideOf(g, !g.people[uid].yes).map(([, p]) => p.name));
    if (iWon) for (const [id, p] of losersOf(g)) { if (!g.paid[id]) score.owedToMe.push({ bet: g, friend: p.name }); }
    else if (!g.paid[uid]) score.iOwe.push({ bet: g, friend: namesOf(winnersOf(g), uid) });
  };
  for (const b of [...bets, ...groups].sort((x, y) => x.date.localeCompare(y.date))) {
    if ('people' in b) addGroup(b);
    else addBet(b);
  }
  score.friends = [...friends.values()].sort((x, y) => y.won + y.lost - (x.won + x.lost) || x.name.localeCompare(y.name, 'tr'));
  return score;
}

export type Draft = {
  text: string;
  stake: string;
  /** Grup iddiasında boş kalır, giren kendi adını yazar. */
  friendName: string;
  date: string;
  aYes: boolean;
  group: boolean;
};

export function draftProblem(d: Draft, today: string): string | null {
  if (!d.text.trim()) return 'İddianın ne olduğunu yaz.';
  if (!d.stake.trim()) return 'Neyine girdiğinizi yaz.';
  if (!d.group && !d.friendName.trim()) return 'Kiminle iddiaya girdiğini yaz.';
  if (d.date <= today) return 'Bugünden sonraki bir günü seç.';
  return null;
}

// Karışan harf ve rakamlar (I, O, 0, 1) kodda yok.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 8;

export const codeFromBytes = (bytes: Uint8Array) =>
  Array.from(bytes.slice(0, CODE_LENGTH), (b) => ALPHABET[b % ALPHABET.length]).join('');

/** Yazılan koddan ya da yapıştırılan davet linkinden kodu çıkarır. */
export function parseCode(input: string): string | null {
  const last = input.trim().split(/[?#]/)[0].split('/').filter(Boolean).pop() ?? '';
  const code = last.replace(/[\s-]/g, '').toUpperCase();
  return code.length === CODE_LENGTH && [...code].every((c) => ALPHABET.includes(c)) ? code : null;
}

const partyKey = (p: Party | null) => (p ? [p.name, p.signature, p.signedAt] : null);

/** İki kopyanın aynı olup olmadığını anlamak için; alan sırası sonucu değiştirmez. */
export const fingerprint = (b: Bet) =>
  JSON.stringify([
    b.id, b.text, b.stake, b.date, b.aYes, b.createdAt, partyKey(b.a), partyKey(b.b), b.friendName, b.claimA, b.claimB, b.paidAt,
  ]);

const progress = (b: Bet) => [b.b, b.claimA, b.claimB, b.paidAt].filter(Boolean).length;

/**
 * Yalnızca telefonda duran iddiaları hesaptaki yedekle birleştirir. İki yerde de
 * olan iddiada daha ileri gitmiş kopya, eşitlikte telefondaki kalır.
 */
export function mergeBackup(onPhone: StoredBet[], backup: Bet[]): StoredBet[] {
  const saved = new Map(backup.map((b) => [b.id, b]));
  const merged = onPhone.map((b) => {
    const copy = saved.get(b.id);
    saved.delete(b.id);
    return copy && !b.shared && progress(copy) > progress(b) ? { ...copy, shared: false } : b;
  });
  return [...merged, ...[...saved.values()].map((b) => ({ ...b, shared: false }))];
}

export type Reminder = { key: string; betId: string; at: Date; title: string; body: string };

const REMINDER_HOUR = 10;

/** Bir hafta kala ve günü gelince, saat 10:00'da. Geçmiş zamanlar elenir. */
export function remindersFor(bets: StoredBet[], groups: Group[], uid: string | null, now: Date): Reminder[] {
  const today = toIso(now);
  const open = [
    ...bets.filter((b) => statusOf(b, today) !== 'done').map((b) => ({ ...b, who: `${nameOf(b, other(mySide(b, uid)))} ile` })),
    ...groups.filter((g) => groupStatus(g, today) !== 'done').map((g) => ({ ...g, who: 'Grupla' })),
  ];
  return open
    .flatMap((b) => {
      const at = (iso: string) => {
        const d = fromIso(iso);
        d.setHours(REMINDER_HOUR);
        return d;
      };
      const body = `${b.text}\n${b.stake}`;
      return [
        { key: `${b.id}-hafta`, betId: b.id, at: at(addDays(b.date, -7)), title: `${b.who} iddiana bir hafta kaldı`, body },
        { key: `${b.id}-gun`, betId: b.id, at: at(b.date), title: `${b.who} iddianın günü geldi`, body },
      ];
    })
    .filter((r) => r.at > now)
    .sort((x, y) => x.at.getTime() - y.at.getTime());
}
