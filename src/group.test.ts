import { describe, expect, it } from 'vitest';
import { remindersFor, scoreboard } from './domain';
import { canStart, groupStatus, joined, left, movedSeat, outcome, settledAt, type Group, type Person } from './group';

let order = 0;
const person = (name: string, yes: boolean): Person => ({ name, signature: 'M0 0 L9 9', signedAt: ++order, yes });
const group = (over: Partial<Group> = {}): Group => ({
  id: 'ABCD2345', text: 'Kar yağar', stake: 'Kahve', date: '2027-01-20', createdAt: 1, owner: 'enes',
  people: { enes: person('Enes', true), ali: person('Ali', true), mert: person('Mert', false), can: person('Can', false) },
  members: ['enes', 'ali', 'mert', 'can'], startedAt: 5, claimYes: null, claimNo: null, paid: {}, ...over,
});

describe('grup', () => {
  it('iki tarafta da biri yoksa başlatılamaz', () => {
    const alone = group({ people: { enes: person('Enes', true) }, members: ['enes'], startedAt: null });
    expect(canStart(alone)).toBe(false);
    expect(canStart({ ...alone, ...joined(alone, 'ali', person('Ali', true)) })).toBe(false);
    const both = { ...alone, ...joined(alone, 'mert', person('Mert', false)) };
    expect(canStart(both)).toBe(true);
    expect({ ...both, ...left(both, 'mert') }).toEqual(alone);
  });
  it('başlatılmadan süresi işlemez, sonuç iki taraf anlaşınca kesinleşir', () => {
    expect(groupStatus(group({ startedAt: null }), '2027-02-01')).toBe('waiting');
    expect(groupStatus(group(), '2027-01-19')).toBe('active');
    expect(groupStatus(group(), '2027-01-20')).toBe('due');
    expect(groupStatus(group({ claimNo: false }), '2027-01-01')).toBe('due');
    expect(outcome(group())).toBeNull();
    expect(outcome(group({ claimYes: true, claimNo: false }))).toBeNull();
    expect(outcome(group({ claimYes: false, claimNo: false }))).toBe(false);
    expect(groupStatus(group({ claimYes: false, claimNo: false }), '2027-01-01')).toBe('done');
  });
  it('skorda bir kez, karşı taraftaki herkesle ayrı ayrı sayılır', () => {
    const g = group({ claimYes: true, claimNo: true, paid: { mert: 9 } });
    const enes = scoreboard([], [g], 'enes');
    expect([enes.won, enes.lost]).toEqual([1, 0]);
    expect(enes.friends.map((f) => f.name)).toEqual(['Can', 'Mert']);
    expect(enes.owedToMe.map((d) => d.friend)).toEqual(['Can']);
    expect(settledAt(g, 'enes')).toBeNull();
    expect(settledAt({ ...g, paid: { mert: 9, can: 20 } }, 'enes')).toBe(20);
    const can = scoreboard([], [g], 'can');
    expect([can.won, can.lost, can.iOwe[0].friend]).toEqual([0, 1, 'Enes, Ali']);
    expect(scoreboard([], [g], 'mert').iOwe).toEqual([]);
    expect(settledAt(g, 'mert')).toBe(9);
    expect(scoreboard([], [group()], 'enes').won).toBe(0);
  });
  it('hesaba geçince yeri, sahipliği ve borcu taşınır', () => {
    const g = group({ paid: { enes: 9 } });
    const moved = { ...g, ...movedSeat(g, 'enes', 'hesap') };
    expect(moved.owner).toBe('hesap');
    expect(moved.members).toEqual(['hesap', 'ali', 'mert', 'can']);
    expect(moved.people.hesap).toEqual(g.people.enes);
    expect(moved.people.enes).toBeUndefined();
    expect(moved.paid).toEqual({ hesap: 9 });
  });
  it('gününü hatırlatır', () => {
    const r = remindersFor([], [group()], 'enes', new Date(2027, 0, 1, 12));
    expect(r.map((x) => x.title)).toEqual(['Grupla iddiana bir hafta kaldı', 'Grupla iddianın günü geldi']);
  });
});
