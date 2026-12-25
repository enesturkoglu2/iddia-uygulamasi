import { describe, expect, it } from 'vitest';
import {
  scoreboard, fingerprint, isOld, mergeBackup, addDays, codeFromBytes, daysBetween, disagreed, draftProblem, mySide, parseCode, remindersFor, statusOf, winner,
  type StoredBet,
} from './domain';
import { dative, formatDate, genitive } from './turkce';

const party = (name: string) => ({ name, signature: 'M0 0 L9 9', signedAt: 1 });
const bet = (over: Partial<StoredBet> = {}): StoredBet => ({
  id: 'ABCDEFGH', text: 'Kar yağar', stake: 'Kahve', date: '2027-01-20', aYes: true, createdAt: 1,
  a: party('Enes'), b: party('Mert'), friendName: 'Mert', claimA: null, claimB: null, paidAt: null,
  members: ['u1', 'u2'], shared: true, ...over,
});

describe('durum', () => {
  it('arkadaş imzalamadan başlamaz', () => {
    expect(statusOf(bet({ b: null }), '2027-02-01')).toBe('waiting');
  });
  it('günü gelene kadar sürer', () => {
    expect(statusOf(bet(), '2027-01-19')).toBe('active');
    expect(statusOf(bet(), '2027-01-20')).toBe('due');
  });
  it('kazanan ancak iki taraf aynı kişiyi söyleyince kesinleşir', () => {
    expect(winner(bet({ claimA: 'a' }))).toBeNull();
    expect(statusOf(bet({ claimA: 'a' }), '2027-01-01')).toBe('due');
    const clash = bet({ claimA: 'a', claimB: 'b' });
    expect(winner(clash)).toBeNull();
    expect(disagreed(clash)).toBe(true);
    expect(statusOf(bet({ claimA: 'b', claimB: 'b' }), '2027-01-01')).toBe('done');
  });
  it('kimin tarafında olduğunu bilir', () => {
    expect(mySide(bet(), 'u1')).toBe('a');
    expect(mySide(bet(), 'u2')).toBe('b');
    expect(mySide(bet({ shared: false }), null)).toBe('a');
  });
});

describe('tarih', () => {
  it('ay ve yıl sonunu geçer', () => {
    expect(addDays('2027-01-03', -7)).toBe('2026-12-27');
    expect(daysBetween('2026-12-24', '2027-05-31')).toBe(158);
    expect(formatDate('2027-05-31')).toBe('31 Mayıs 2027');
  });
  it('bugünü kabul etmez', () => {
    const d = { text: 'x', stake: 'y', friendName: 'z', date: '2026-12-24', aYes: true, group: false };
    expect(draftProblem(d, '2026-12-24')).toMatch(/Bugünden sonraki/);
    expect(draftProblem({ ...d, date: '2026-12-25' }, '2026-12-24')).toBeNull();
  });
  it('gruba ad sormaz', () => {
    const d = { text: 'x', stake: 'y', friendName: '', date: '2026-12-25', aYes: true, group: false };
    expect(draftProblem(d, '2026-12-24')).toMatch(/Kiminle/);
    expect(draftProblem({ ...d, group: true }, '2026-12-24')).toBeNull();
  });
});

describe('eskiler', () => {
  it('borcu kapanalı 30 gün olan iddia eskilere iner, ödenmeyen inmez', () => {
    const paid = new Date(2026, 10, 1, 23, 30).getTime();
    expect(isOld(paid, '2026-11-30')).toBe(false);
    expect(isOld(paid, '2026-12-01')).toBe(true);
    expect(isOld(null, '2030-01-01')).toBe(false);
  });
});

describe('davet kodu', () => {
  it('koddan ve linkten okunur', () => {
    expect(parseCode(' abcd-2345 ')).toBe('ABCD2345');
    expect(parseCode('https://ornek.web.app/davet/ABCD2345?x=1')).toBe('ABCD2345');
    expect(parseCode('ABC')).toBeNull();
    expect(parseCode('ABCD0000')).toBeNull();
  });
  it('üretilen kod geçerlidir', () => {
    const code = codeFromBytes(new Uint8Array([0, 31, 32, 255, 7, 99, 128, 200]));
    expect(parseCode(code)).toBe(code);
  });
});

describe('hatırlatma', () => {
  const now = new Date(2027, 0, 1, 12);
  it('bir hafta kala ve günü gelince saat 10da', () => {
    const r = remindersFor([bet()], [], 'u2', now);
    expect(r.map((x) => x.at)).toEqual([new Date(2027, 0, 13, 10), new Date(2027, 0, 20, 10)]);
    expect(r[1].title).toBe('Enes ile iddianın günü geldi');
  });
  it('geçmiş zamanı ve biten iddiayı atlar', () => {
    expect(remindersFor([bet({ date: '2027-01-05' })], [], 'u1', now)).toHaveLength(1);
    expect(remindersFor([bet({ claimA: 'a', claimB: 'a' })], [], 'u1', now)).toHaveLength(0);
  });
});

describe('skor', () => {
  const done = (id: string, won: 'a' | 'b', over: Partial<StoredBet> = {}) => bet({ id, claimA: won, claimB: won, ...over });
  it('iki taraftan da doğru sayar, kesinleşmeyeni saymaz', () => {
    const bets = [done('1', 'a'), done('2', 'b', { paidAt: 5 }), bet({ id: '3', claimA: 'a' }), bet({ id: '4', claimA: 'a', claimB: 'b' })];
    const enes = scoreboard(bets, [], 'u1');
    expect([enes.won, enes.lost, enes.owedToMe.length, enes.iOwe.length]).toEqual([1, 1, 1, 0]);
    const mert = scoreboard(bets, [], 'u2');
    expect([mert.won, mert.lost, mert.owedToMe.length, mert.iOwe.length]).toEqual([1, 1, 0, 1]);
    expect(mert.iOwe[0].friend).toBe('Enes');
  });
  it('aynı arkadaşı farklı yazımla birleştirir, eski borcu önce gösterir', () => {
    const s = scoreboard([
      done('1', 'a', { date: '2027-03-01', b: party('Işıl') }), done('2', 'a', { date: '2027-01-01', b: party(' ışıl ') }), done('3', 'b'),
    ], [], 'u1');
    expect(s.friends.map((f) => [f.won, f.lost])).toEqual([[2, 0], [0, 1]]);
    expect(s.owedToMe.map((d) => d.bet.id)).toEqual(['2', '1']);
  });
});

describe('hesaba yedek', () => {
  const mine = (over: Partial<StoredBet> = {}) => bet({ shared: false, ...over });
  it('yeni telefonda yedektekileri geri getirir', () => {
    const { shared, ...copy } = mine();
    expect(mergeBackup([], [copy])).toEqual([mine()]);
  });
  it('daha ileri gitmiş kopyayı tutar, paylaşılan iddiaya dokunmaz', () => {
    expect(mergeBackup([mine({ claimA: 'a' })], [mine()])[0].claimA).toBe('a');
    expect(mergeBackup([mine()], [mine({ claimA: 'a' })])[0].claimA).toBe('a');
    expect(mergeBackup([bet()], [mine({ claimA: 'a' })])).toEqual([bet()]);
  });
  it('alan sırası farkını değişiklik saymaz', () => {
    const b = mine();
    const shuffled = Object.fromEntries(Object.entries(b).reverse()) as StoredBet;
    expect(fingerprint(shuffled)).toBe(fingerprint(b));
    expect(fingerprint({ ...b, paidAt: 5 })).not.toBe(fingerprint(b));
  });
});

it('ekleri doğru koyar', () => {
  expect(['Mert', 'Ayşe', 'Kaan', 'Umut', 'Ali', 'Işıl'].map(dative)).toEqual(["Mert'e", "Ayşe'ye", "Kaan'a", "Umut'a", "Ali'ye", "Işıl'a"]);
  expect(['Mert', 'Ayşe', 'Umut', 'Gül', 'Işıl'].map(genitive)).toEqual(["Mert'in", "Ayşe'nin", "Umut'un", "Gül'ün", "Işıl'ın"]);
});
