import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let env: RulesTestEnvironment;
const ID = 'ABCD2345';
const party = (name: string) => ({ name, signature: 'M0 0 L9 9', signedAt: 1 });
const waiting = {
  id: ID, text: 'Kar yağar', stake: 'Kahve', date: '2027-01-20', aYes: true, createdAt: 1, a: party('Enes'), b: null,
  friendName: 'Mert', claimA: null, claimB: null, paidAt: null, members: ['enes'],
};
const signed = { ...waiting, b: party('Mert'), members: ['enes', 'mert'] };
const as = (uid: string) => doc(env.authenticatedContext(uid).firestore(), 'bets', ID);
const seed = (data: object) =>
  env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), 'bets', ID), data); });

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-iddia', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
beforeEach(() => env.clearFirestore());
afterAll(() => env.cleanup());

describe('oluşturma ve okuma', () => {
  it('kendi adına oluşturur, başkasının adına oluşturamaz', async () => {
    await assertFails(setDoc(as('mert'), waiting));
    await assertFails(setDoc(as('enes'), signed));
    await assertFails(setDoc(as('enes'), { ...waiting, text: 'x'.repeat(81) }));
    await assertSucceeds(setDoc(as('enes'), waiting));
  });
  it('giriş yapmayan okuyamaz', async () => {
    await seed(waiting);
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'bets', ID)));
  });
  it('imzalanınca yabancıya kapanır', async () => {
    await seed(waiting);
    await assertSucceeds(getDoc(as('yabanci')));
    await seed(signed);
    await assertFails(getDoc(as('yabanci')));
    await assertSucceeds(getDoc(as('mert')));
  });
  it('kimse bütün iddiaları listeleyemez', async () => {
    await seed(waiting);
    const bets = (uid: string) => collection(env.authenticatedContext(uid).firestore(), 'bets');
    await assertFails(getDocs(bets('yabanci')));
    await assertSucceeds(getDocs(query(bets('enes'), where('members', 'array-contains', 'enes'))));
  });
});

describe('imza', () => {
  const join = { b: party('Mert'), members: ['enes', 'mert'] };
  it('arkadaş imzalar ama iddiayı değiştiremez', async () => {
    await seed(waiting);
    await assertFails(updateDoc(as('mert'), { ...join, stake: 'Araba' }));
    await assertFails(updateDoc(as('enes'), { b: party('Mert'), members: ['enes', 'enes'] }));
    await assertSucceeds(updateDoc(as('mert'), join));
  });
  it('imzalı iddiaya üçüncü kişi giremez, iddia silinemez', async () => {
    await seed(signed);
    await assertFails(updateDoc(as('yabanci'), { b: party('X'), members: ['enes', 'yabanci'] }));
    await assertFails(deleteDoc(as('enes')));
    await assertFails(updateDoc(as('enes'), { text: 'Kar yağmaz' }));
  });
  it('imzadan önce yalnızca yazan siler', async () => {
    await seed(waiting);
    await assertFails(deleteDoc(as('mert')));
    await assertSucceeds(deleteDoc(as('enes')));
  });
});

describe('sonuç', () => {
  it('kimse karşı taraf adına kazananı söyleyemez', async () => {
    await seed(signed);
    await assertFails(updateDoc(as('enes'), { claimB: 'a' }));
    await assertFails(updateDoc(as('enes'), { claimA: 'a', claimB: 'a' }));
    await assertFails(updateDoc(as('yabanci'), { claimA: 'a' }));
    await assertSucceeds(updateDoc(as('enes'), { claimA: 'a' }));
    await assertSucceeds(updateDoc(as('mert'), { claimB: 'b' }));
    await assertSucceeds(updateDoc(as('mert'), { claimB: 'a' }));
    await assertFails(updateDoc(as('mert'), { claimB: 'b' }));
  });
  it('ödendi demek yalnızca kazananın hakkı', async () => {
    await seed({ ...signed, claimA: 'a' });
    await assertFails(updateDoc(as('enes'), { paidAt: 5 }));
    await seed({ ...signed, claimA: 'a', claimB: 'a' });
    await assertFails(updateDoc(as('mert'), { paidAt: 5 }));
    await assertSucceeds(updateDoc(as('enes'), { paidAt: 5 }));
  });
});

describe('hesaba geçiş', () => {
  const account = (uid: string, email: string) => env.authenticatedContext(uid, { email }).firestore();
  const handover = (db: ReturnType<typeof account>, from: string) => doc(db, 'handovers', from);
  const anon = (uid: string) => env.authenticatedContext(uid).firestore();
  const seat = (db: ReturnType<typeof account>, members: string[]) => updateDoc(doc(db, 'bets', ID), { members });

  it('izin verilmeden kimse başkasının yerine geçemez', async () => {
    await seed(signed);
    await assertFails(seat(account('hesap', 'e@x.co'), ['hesap', 'mert']));
    await assertFails(setDoc(handover(account('hesap', 'e@x.co'), 'enes'), { email: 'e@x.co' }));
  });
  it('yalnızca izin verilen e-posta, yalnızca bırakılan yere geçer', async () => {
    await seed(signed);
    await assertSucceeds(setDoc(handover(anon('enes'), 'enes'), { email: 'e@x.co' }));
    await assertFails(getDoc(doc(account('hirsiz', 'h@x.co'), 'bets', ID)));
    await assertFails(seat(account('hirsiz', 'h@x.co'), ['hirsiz', 'mert']));
    await assertFails(seat(anon('hesap'), ['hesap', 'mert']));
    const db = account('hesap', 'e@x.co');
    await assertSucceeds(getDoc(doc(db, 'bets', ID)));
    await assertFails(seat(db, ['enes', 'hesap']));
    await assertFails(seat(db, ['hesap', 'baskasi']));
    await assertFails(updateDoc(doc(db, 'bets', ID), { members: ['hesap', 'mert'], claimA: 'a' }));
    await assertSucceeds(seat(db, ['hesap', 'mert']));
    await assertSucceeds(updateDoc(doc(db, 'bets', ID), { claimA: 'a' }));
    await assertFails(getDoc(as('enes')));
  });
  it('davet edilen ve imza bekleyen taraf da geçebilir', async () => {
    await seed(signed);
    await assertSucceeds(setDoc(handover(anon('mert'), 'mert'), { email: 'm@x.co' }));
    await assertSucceeds(seat(account('mhesap', 'm@x.co'), ['enes', 'mhesap']));
    await seed(waiting);
    await assertSucceeds(setDoc(handover(anon('enes'), 'enes'), { email: 'e@x.co' }));
    await assertSucceeds(seat(account('hesap', 'e@x.co'), ['hesap']));
  });
  it('kimse iki tarafı birden alamaz', async () => {
    await seed(signed);
    await assertSucceeds(setDoc(handover(anon('mert'), 'mert'), { email: 'e@x.co' }));
    await assertFails(seat(account('enes', 'e@x.co'), ['enes', 'enes']));
  });
  it('yedeği yalnızca sahibi görür', async () => {
    const backup = (uid: string) => doc(anon(uid), 'users', 'enes', 'bets', ID);
    await assertSucceeds(setDoc(backup('enes'), waiting));
    await assertFails(getDoc(backup('mert')));
    await assertFails(setDoc(backup('mert'), waiting));
    await assertFails(getDoc(doc(anon('mert'), 'users', 'enes')));
  });
});
