import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Avatar } from '../src/Avatar';
import { BetSlip, resultStamp, Sides } from '../src/BetSlip';
import { BetTicket, type Stub } from '../src/BetTicket';
import { sharingEnabled } from '../src/config';
import { addDays, claimOf, daysBetween, disagreed, isOld, LIMITS, nameOf, statusOf, type StoredBet } from '../src/domain';
import { canStart, groupStatus, iWonGroup, peopleOf, settledAt, sideClaim, type Group } from '../src/group';
import { Logo } from '../src/Logo';
import { Scoreboard } from '../src/Scoreboard';
import { perspective, useStore } from '../src/store';
import { color, useGround } from '../src/theme';
import { Button, Choice, Empty, Field, LinkButton, Problem, T } from '../src/ui';

const countdown = (today: string, date: string): Stub => ({ big: String(daysBetween(today, date)), text: 'gün kaldı', tone: 'blue' });

const result = (iWon: boolean, paid: boolean): Stub =>
  ({ text: `${iWon ? 'Kazandın' : 'Kaybettin'}, ${paid ? 'ödendi' : 'ödenmedi'}`, tone: paid ? 'muted' : iWon ? 'blue' : 'red' });

const waitingFor = (text: string): Stub => ({ text, tone: 'muted' });
const myTurn = (text: string, big?: string): Stub => ({ text, big, tone: 'red', myTurn: true });
const enterResult = (today: string, date: string) => (date === today ? myTurn('sonucu gir', 'Bugün') : myTurn('Sonucu gir'));

function betStub(bet: StoredBet, uid: string | null, today: string): Stub {
  const { me, them, iWon } = perspective(bet, uid);
  switch (statusOf(bet, today)) {
    case 'waiting':
      return waitingFor('İmza bekleniyor');
    case 'active':
      return countdown(today, bet.date);
    case 'done':
      return result(!!iWon, !!bet.paidAt);
    case 'due':
      if (disagreed(bet)) return myTurn('Anlaşma yok');
      if (claimOf(bet, me)) return waitingFor('Onay bekleniyor');
      if (claimOf(bet, them)) return myTurn('Onayını bekliyor');
      return enterResult(today, bet.date);
  }
}

function groupStub(g: Group, uid: string, today: string): Stub {
  const mine = g.people[uid].yes;
  switch (groupStatus(g, today)) {
    case 'waiting':
      return g.owner === uid && canStart(g) ? myTurn('Başlatmanı bekliyor') : waitingFor('İmzalar toplanıyor');
    case 'active':
      return countdown(today, g.date);
    case 'done':
      return result(iWonGroup(g, uid), !!settledAt(g, uid));
    case 'due':
      if (sideClaim(g, mine) !== null) return sideClaim(g, !mine) === null ? waitingFor('Onay bekleniyor') : myTurn('Anlaşma yok');
      if (sideClaim(g, !mine) !== null) return myTurn('Onayınızı bekliyor');
      return enterResult(today, g.date);
  }
}

// Örnek kağıttaki imzalar.
const INK_A = 'M34 104C48 52 66 28 74 44C82 62 50 112 62 112C80 112 92 62 104 66C114 70 98 106 112 104C126 102 130 70 142 72C152 74 140 104 154 102C176 98 180 40 196 36C208 36 186 106 200 106C222 104 238 82 280 74';
const INK_B = 'M40 50C50 112 62 118 76 62C84 34 92 110 108 104C124 98 118 60 134 62C150 64 138 108 158 104C178 100 172 58 190 62C206 66 200 104 220 100L272 84';

function Welcome() {
  const { setName, today } = useStore();
  const [name, setLocal] = useState('');
  return (
    <View style={{ gap: 18, paddingTop: 4 }}>
      <T kind="title" style={{ fontSize: 34, lineHeight: 38 }}>İddiaya gir, imzala, unutma.</T>
      <View aria-hidden style={{ transform: [{ rotate: '-2deg' }], marginBottom: 6, pointerEvents: 'none' }}>
        <BetSlip text="Yarın kar yağar" stake="Kaybeden kahve ısmarlar" date={addDays(today, 1)} stamp={resultStamp(true)}>
          <Sides
            columns={[
              { yes: true, title: 'Olur diyor', signers: [{ id: 'a', name: 'Ece', signature: INK_A }] },
              { yes: false, title: 'Olmaz diyor', signers: [{ id: 'b', name: 'Can', signature: INK_B }] },
            ]}
          />
        </BetSlip>
      </View>
      <Field label="Adın ne?" value={name} onChangeText={setLocal} maxLength={LIMITS.name} autoComplete="given-name" returnKeyType="done"
        onSubmitEditing={() => { if (name.trim()) setName(name); }} />
      <Button label="Başla" disabled={!name.trim()} onPress={() => setName(name)} />
    </View>
  );
}

/** Borcu kapanalı bir ay olanlar; liste kısa kalsın diye kapalı durur. */
function Old({ count, children }: { count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={styles.old}>
        <T kind="heading">Eskiler ({count})</T>
        <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <Path d="M5 9l7 7 7-7" stroke={color.ink} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Pressable>
      {open ? children : null}
    </>
  );
}

type Tab = 'open' | 'done' | 'score';

export default function Home() {
  const { name, uid, email, bets, groups, today, syncProblem } = useStore();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const ground = useGround();
  const [tab, setTab] = useState<Tab>('open');
  const finished = tab === 'done';

  const all = [
    ...bets.map((b) => {
      const friend = nameOf(b, perspective(b, uid).them);
      return { ...b, done: statusOf(b, today) === 'done', who: `${friend} ile`, people: [friend], stub: betStub(b, uid, today), settled: b.paidAt };
    }),
    ...groups.map((g) => ({
      ...g, done: groupStatus(g, today) === 'done', who: `Grup, ${g.members.length} kişi`,
      people: peopleOf(g).filter(([id]) => id !== uid).map(([, p]) => p.name), stub: groupStub(g, uid!, today),
      settled: groupStatus(g, today) === 'done' ? settledAt(g, uid!) : null,
    })),
  ];
  // Bitenlerde ödenmemiş olanlar üstte, sonra en yenisi.
  const shown = all
    .filter((b) => b.done === finished)
    .sort((x, y) => (finished ? +!!x.settled - +!!y.settled || y.date.localeCompare(x.date) : x.date.localeCompare(y.date)));
  const old = shown.filter((b) => isOld(b.settled, today));
  const mine = shown.filter((b) => b.stub.myTurn);
  const rest = shown.filter((b) => !b.stub.myTurn && !old.includes(b));

  const tickets = (list: typeof shown) => list.map((b) => (
    <BetTicket key={b.id} text={b.text} stake={b.stake} who={b.who} people={b.people} stub={b.stub}
      onPress={() => router.push({ pathname: '/iddia/[id]', params: { id: b.id } })} />
  ));

  return (
    <View style={{ flex: 1, backgroundColor: ground.base }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.page, { paddingTop: insets.top + 12, paddingBottom: 24 }]}
      >
        <View style={styles.header}>
          <Logo size={30} heading />
          {name && sharingEnabled ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Hesabım" onPress={() => router.push('/hesap')} style={styles.account}>
              <Avatar name={name} size={40} tone={color.ink} />
            </Pressable>
          ) : null}
        </View>

        {!name ? <Welcome /> : (
          <>
            <Choice<Tab> options={[['open', 'Süren'], ['done', 'Biten'], ['score', 'Skor']]} value={tab} onChange={setTab} />
            <Problem>{syncProblem}</Problem>

            {tab === 'score' ? <Scoreboard /> : shown.length === 0 ? (
              <Empty title={finished ? 'Biten iddian yok.' : 'Süren iddian yok.'}>
                {finished ? 'Sonucu kesinleşen iddialar burada durur.' : 'Biri "bak görürsün" dediğinde Yeni iddia düğmesine bas.'}
              </Empty>
            ) : (
              <>
                {mine.length ? <T kind="heading">Sıra sende</T> : null}
                {tickets(mine)}
                {mine.length && rest.length ? <T kind="heading" style={{ marginTop: 8 }}>Diğerleri</T> : null}
                {tickets(rest)}
                {old.length ? <Old count={old.length}>{tickets(old)}</Old> : null}
              </>
            )}
          </>
        )}
        {sharingEnabled ? (
          <View style={{ marginTop: 'auto', paddingTop: 12 }}>
            {email || !all.length ? null : (
              <View style={styles.tip}>
                <T kind="label">İddiaların kaybolmasın</T>
                <T>Telefonunu değiştirir ya da uygulamayı silersen iddiaların gider. Hesap açarsan geri gelir.</T>
                <LinkButton label="Hesap aç" onPress={() => router.push('/hesap')} />
              </View>
            )}
            <LinkButton label="Davet kodun mu var?" onPress={() => router.push('/davet')} />
            {email || all.length ? null
              : <LinkButton label={name ? 'Hesap aç ya da giriş yap' : 'Hesabım var, giriş yap'} onPress={() => router.push('/hesap')} />}
          </View>
        ) : null}
      </ScrollView>
      {name ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Button label="Yeni iddia" onPress={() => router.push('/yeni')} />
        </View>
      ) : null}
    </View>
  );
}

const COLUMN = { width: '100%', maxWidth: 520, alignSelf: 'center' } as const;

const styles = StyleSheet.create({
  page: { ...COLUMN, flexGrow: 1, paddingHorizontal: 20, gap: 14 },
  header: { flexDirection: 'row', gap: 8, justifyContent: 'space-between', alignItems: 'center', minHeight: 48 },
  account: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: -4 },
  old: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, marginTop: 4 },
  tip: { backgroundColor: color.white, borderRadius: 16, padding: 16, paddingBottom: 6, gap: 6, marginBottom: 8 },
  footer: { ...COLUMN, paddingHorizontal: 20, paddingTop: 10 },
});
