// Grup iddiasının kuralları: "olur" ve "olmaz" diyen iki taraf, her tarafta bir ya da daha çok kişi.
import type { Party } from './domain';

export type Person = Party & {
  /** "Olur" mu diyor? */
  yes: boolean;
};

export type Group = {
  /** Aynı zamanda davet kodudur. */
  id: string;
  text: string;
  stake: string;
  /** YYYY-MM-DD */
  date: string;
  createdAt: number;
  /** İddiayı yazan. Başlatmak ve silmek onun işi. */
  owner: string;
  /** Kimlik -> kişi */
  people: Record<string, Person>;
  /** people içindeki kimlikler; "benim iddialarım" sorgusu için. */
  members: string[];
  /** Başlayınca kimse giremez, çıkamaz. */
  startedAt: number | null;
  /** Her tarafın son sözü: oldu mu? İkisi aynı olunca sonuç kesinleşir. */
  claimYes: boolean | null;
  claimNo: boolean | null;
  /** Kaybeden kimlik -> ödediği an */
  paid: Record<string, number>;
};

export const MAX_PEOPLE = 20;

/** İmza sırasına göre [kimlik, kişi]. */
export const peopleOf = (g: Group) => Object.entries(g.people).sort(([, x], [, y]) => x.signedAt - y.signedAt);

export const sideOf = (g: Group, yes: boolean) => peopleOf(g).filter(([, p]) => p.yes === yes);

export const canStart = (g: Group) => sideOf(g, true).length > 0 && sideOf(g, false).length > 0;

/** Oldu mu? İki taraf aynı şeyi söylemediyse null. */
export const outcome = (g: Group): boolean | null => (g.claimYes === g.claimNo ? g.claimYes : null);

export const sideClaim = (g: Group, yes: boolean) => (yes ? g.claimYes : g.claimNo);

export function groupStatus(g: Group, today: string) {
  if (!g.startedAt) return 'waiting';
  if (outcome(g) !== null) return 'done';
  if (g.claimYes !== null || g.claimNo !== null || g.date <= today) return 'due';
  return 'active';
}

export const winnersOf = (g: Group) => { const won = outcome(g); return won === null ? [] : sideOf(g, won); };
export const losersOf = (g: Group) => { const won = outcome(g); return won === null ? [] : sideOf(g, !won); };

export const iWonGroup = (g: Group, uid: string) => outcome(g) === g.people[uid].yes;

/** Borcun kapandığı an. Kazanan herkesin, kaybeden kendi borcunun kapanmasına bakar. */
export function settledAt(g: Group, uid: string): number | null {
  if (!iWonGroup(g, uid)) return g.paid[uid] ?? null;
  const times = losersOf(g).map(([id]) => g.paid[id]);
  return times.every(Boolean) ? Math.max(...times) : null;
}

/** "Sen, Mert, Elif" */
export const namesOf = (people: [string, Person][], uid: string | null) =>
  people.map(([id, p]) => (id === uid ? 'Sen' : p.name)).join(', ');

export function joined(g: Group, uid: string, person: Person): Partial<Group> {
  return { people: { ...g.people, [uid]: person }, members: [...g.members, uid] };
}

export function left(g: Group, uid: string): Partial<Group> {
  const { [uid]: gone, ...people } = g.people;
  return { people, members: g.members.filter((m) => m !== uid) };
}

/** Üyeliksiz kimliğin yeri hesaba geçer. */
export function movedSeat(g: Group, from: string, to: string): Partial<Group> {
  const rename = <V,>(map: Record<string, V>) => Object.fromEntries(Object.entries(map).map(([k, v]) => [k === from ? to : k, v]));
  return {
    owner: g.owner === from ? to : g.owner,
    people: rename(g.people),
    members: g.members.map((m) => (m === from ? to : m)),
    paid: rename(g.paid),
  };
}
