import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { joined, left, MAX_PEOPLE, movedSeat, type Group, type Person } from '../src/group';

let env: RulesTestEnvironment;
const ID = 'ABCD2345';
const person = (name: string, yes: boolean): Person => ({ name, signature: 'M0 0 L9 9', signedAt: 1, yes });
const group = (over: Partial<Group> = {}): Group => ({
  id: ID, text: 'Kar yağar', stake: 'Kahve', date: '2027-01-20', createdAt: 1, owner: 'enes',
  people: { enes: person('Enes', true) }, members: ['enes'], startedAt: null, claimYes: null, claimNo: null, paid: {}, ...over,
});
const four = (over: Partial<Group> = {}) => group({
  people: { enes: person('Enes', true), ali: person('Ali', true), mert: person('Mert', false), can: person('Can', false) },
  members: ['enes', 'ali', 'mert', 'can'], ...over,
});
const running = (over: Partial<Group> = {}) => four({ startedAt: 5, ...over });
const as = (uid: string, email?: string) => doc(env.authenticatedContext(uid, email ? { email } : {}).firestore(), 'groups', ID);
const seed = (data: Group) => env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), 'groups', ID), data); });

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-iddia-grup', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
beforeEach(() => env.clearFirestore());
afterAll(() => env.cleanup());

describe('grup: oluşturma ve okuma', () => {
  it('yalnızca kendi adına, boş bir grup açar', async () => {
    await assertFails(setDoc(as('mert'), group()));
    await assertFails(setDoc(as('enes'), four()));
    await assertFails(setDoc(as('enes'), group({ startedAt: 1 })));
    await assertFails(setDoc(as('enes'), group({ text: 'x'.repeat(81) })));
    await assertSucceeds(setDoc(as('enes'), group()));
  });
  it('başlayınca yabancıya kapanır', async () => {
    await seed(four());
    await assertSucceeds(getDoc(as('yabanci')));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'groups', ID)));
    await seed(running());
    await assertFails(getDoc(as('yabanci')));
    await assertSucceeds(getDoc(as('can')));
  });
  it('kimse bütün grupları listeleyemez', async () => {
    await seed(four());
    const groups = (uid: string) => collection(env.authenticatedContext(uid).firestore(), 'groups');
    await assertFails(getDocs(groups('yabanci')));
    await assertSucceeds(getDocs(query(groups('can'), where('members', 'array-contains', 'can'))));
  });
});

describe('grup: girme, çıkma, başlatma', () => {
  it('giren yalnızca kendini ekler', async () => {
    const g = four();
    await seed(g);
    const ece = person('Ece', false);
    await assertFails(updateDoc(as('ece'), joined(g, 'baskasi', ece)));
    await assertFails(updateDoc(as('ece'), { ...joined(g, 'ece', ece), stake: 'Araba' }));
    await assertFails(updateDoc(as('ece'), { ...joined(g, 'ece', ece), members: g.members }));
    await assertFails(updateDoc(as('ece'), { ...joined(g, 'ece', ece), people: { ...g.people, mert: person('Mert', true), ece } }));
    await assertSucceeds(updateDoc(as('ece'), joined(g, 'ece', ece)));
    await assertFails(updateDoc(as('ece'), { 'people.ece.yes': true }));
  });
  it('başladıktan sonra ve yer kalmayınca girilmez', async () => {
    await seed(running());
    await assertFails(updateDoc(as('ece'), joined(running(), 'ece', person('Ece', true))));
    const ids = Array.from({ length: MAX_PEOPLE }, (_, i) => (i ? `k${i}` : 'enes'));
    const full = group({ members: ids, people: Object.fromEntries(ids.map((i) => [i, person(i, true)])) });
    await seed(full);
    await assertFails(updateDoc(as('ece'), joined(full, 'ece', person('Ece', true))));
  });
  it('yalnızca kendisi, yalnızca başlamadan çıkar', async () => {
    await seed(four());
    await assertFails(updateDoc(as('mert'), left(four(), 'can')));
    await assertFails(updateDoc(as('enes'), left(four(), 'enes')));
    await assertSucceeds(updateDoc(as('can'), left(four(), 'can')));
    await seed(running());
    await assertFails(updateDoc(as('can'), left(running(), 'can')));
  });
  it('yalnızca yazan başlatır ve siler, başlayınca silinmez', async () => {
    await seed(four());
    await assertFails(updateDoc(as('mert'), { startedAt: 5 }));
    await assertFails(deleteDoc(as('mert')));
    await assertSucceeds(updateDoc(as('enes'), { startedAt: 5 }));
    await assertFails(updateDoc(as('enes'), { startedAt: null }));
    await assertFails(deleteDoc(as('enes')));
    await seed(four());
    await assertSucceeds(deleteDoc(as('enes')));
  });
});

describe('grup: sonuç ve borç', () => {
  it('başlamadan sonuç girilmez', async () => {
    await seed(four());
    await assertFails(updateDoc(as('enes'), { claimYes: true }));
  });
  it('herkes kendi tarafı adına konuşur, anlaşınca kilitlenir', async () => {
    await seed(running());
    await assertFails(updateDoc(as('enes'), { claimNo: true }));
    await assertFails(updateDoc(as('enes'), { claimYes: true, claimNo: true }));
    await assertFails(updateDoc(as('yabanci'), { claimYes: true }));
    await assertSucceeds(updateDoc(as('ali'), { claimYes: true }));
    await assertSucceeds(updateDoc(as('mert'), { claimNo: false }));
    await assertSucceeds(updateDoc(as('can'), { claimNo: true }));
    await assertFails(updateDoc(as('mert'), { claimNo: false }));
  });
  it('ödendiyi yalnızca kazananlar, yalnızca kaybedenlere işaretler', async () => {
    await seed(running({ claimYes: true }));
    await assertFails(updateDoc(as('enes'), { paid: { mert: 5 } }));
    await seed(running({ claimYes: true, claimNo: true }));
    await assertFails(updateDoc(as('mert'), { paid: { mert: 5 } }));
    await assertFails(updateDoc(as('enes'), { paid: { ali: 5 } }));
    await assertFails(updateDoc(as('enes'), { paid: { yabanci: 5 } }));
    await assertSucceeds(updateDoc(as('ali'), { paid: { mert: 5 } }));
    await assertFails(updateDoc(as('enes'), { paid: {} }));
    await assertFails(updateDoc(as('enes'), { paid: { mert: 6, can: 6 } }));
    await assertSucceeds(updateDoc(as('enes'), { paid: { mert: 5, can: 6 } }));
  });
});

describe('grup: hesaba geçiş', () => {
  const g = running({ claimYes: true, claimNo: true, paid: { mert: 5 } });
  const allow = async (from: string, to: string, email: string) => {
    await assertSucceeds(setDoc(doc(env.authenticatedContext(from).firestore(), 'handovers', from), { email }));
    await claimSeat(from, to, email);
  };
  const claimSeat = (from: string, to: string, email: string) =>
    assertSucceeds(setDoc(doc(env.authenticatedContext(to, { email }).firestore(), 'users', to), { movedFrom: from }));

  it('bırakılmayan yere kimse geçemez', async () => {
    await seed(g);
    await claimSeat('mert', 'hirsiz', 'h@x.co');
    await assertFails(getDoc(as('hirsiz', 'h@x.co')));
    await assertFails(updateDoc(as('hirsiz', 'h@x.co'), movedSeat(g, 'mert', 'hirsiz')));
  });
  it('kişi imzası ve borcuyla birlikte, olduğu gibi geçer', async () => {
    await seed(g);
    await allow('mert', 'hesap', 'm@x.co');
    const to = as('hesap', 'm@x.co');
    await assertSucceeds(getDoc(to));
    const move = movedSeat(g, 'mert', 'hesap');
    await assertFails(updateDoc(to, movedSeat(g, 'can', 'hesap')));
    await assertFails(updateDoc(to, { ...move, people: { ...move.people, hesap: person('Mert', true) } }));
    await assertFails(updateDoc(to, { ...move, paid: { hesap: 5, can: 5 } }));
    await assertFails(updateDoc(to, { ...move, owner: 'hesap' }));
    await assertSucceeds(updateDoc(to, move));
    await assertFails(getDoc(as('mert')));
  });
  it('yazan geçince grubun sahibi yeni hesap olur', async () => {
    await seed(four());
    await allow('enes', 'hesap', 'e@x.co');
    await assertFails(updateDoc(as('hesap', 'e@x.co'), { ...movedSeat(four(), 'enes', 'hesap'), owner: 'enes' }));
    await assertSucceeds(updateDoc(as('hesap', 'e@x.co'), movedSeat(four(), 'enes', 'hesap')));
    await assertSucceeds(updateDoc(as('hesap', 'e@x.co'), { startedAt: 5 }));
  });
});
