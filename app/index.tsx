import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { sharingEnabled } from '../src/config';
import { claimOf, daysBetween, disagreed, LIMITS, nameOf, statusOf, type StoredBet } from '../src/domain';
import { canStart, groupStatus, iWonGroup, settledFor, sideClaim, type Group } from '../src/group';
import { Scoreboard } from '../src/Scoreboard';
import { perspective, useStore } from '../src/store';
import { color, font } from '../src/theme';
import { Button, Field, LinkButton, Pill, Problem, T } from '../src/ui';

const result = (iWon: boolean, paid: boolean): Badge => [`${iWon ? 'Kazandın' : 'Kaybettin'}, ${paid ? 'ödendi' : 'ödenmedi'}`, iWon ? color.blue : color.red];

type Badge = [label: string, tone: string];

function badge(bet: StoredBet, uid: string | null, today: string): Badge {
  const { me, them, iWon } = perspective(bet, uid);
  switch (statusOf(bet, today)) {
    case 'waiting':
      return ['İmza bekleniyor', color.muted];
    case 'active':
      return [`${daysBetween(today, bet.date)} gün kaldı`, color.blue];
    case 'done':
      return result(!!iWon, !!bet.paidAt);
    case 'due':
      if (disagreed(bet)) return ['Anlaşamadınız', color.red];
      if (claimOf(bet, me)) return ['Onay bekleniyor', color.muted];
      if (claimOf(bet, them)) return ['Onayını bekliyor', color.red];
      return [bet.date === today ? 'Bugün belli oluyor' : 'Sonucu gir', color.red];
  }
}

function groupBadge(g: Group, uid: string, today: string): Badge {
  const mine = g.people[uid].yes;
  switch (groupStatus(g, today)) {
    case 'waiting':
      return g.owner === uid && canStart(g) ? ['Başlatmanı bekliyor', color.red] : ['İmzalar toplanıyor', color.muted];
    case 'active':
      return [`${daysBetween(today, g.date)} gün kaldı`, color.blue];
    case 'done':
      return result(iWonGroup(g, uid), settledFor(g, uid));
    case 'due':
      if (sideClaim(g, mine) !== null) return sideClaim(g, !mine) === null ? ['Onay bekleniyor', color.muted] : ['Anlaşamadınız', color.red];
      if (sideClaim(g, !mine) !== null) return ['Onayınızı bekliyor', color.red];
      return [g.date === today ? 'Bugün belli oluyor' : 'Sonucu gir', color.red];
  }
}

function Welcome() {
  const { setName } = useStore();
  const [name, setLocal] = useState('');
  return (
    <View style={{ gap: 18, paddingTop: 24 }}>
      <T kind="title">İddiaya gir, imzala, unutma.</T>
      <T>Arkadaşınla girdiğin iddiayı buraya yaz. İkiniz de imzalayın, günü gelince hatırlatalım.</T>
      <Field label="Adın ne?" value={name} onChangeText={setLocal} maxLength={LIMITS.name} autoComplete="given-name" returnKeyType="done"
        onSubmitEditing={() => { if (name.trim()) setName(name); }} />
      <Button label="Başla" disabled={!name.trim()} onPress={() => setName(name)} />
    </View>
  );
}

export default function Home() {
  const { name, uid, email, bets, groups, today, syncProblem } = useStore();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'open' | 'done' | 'score'>('open');
  const finished = tab === 'done';

  const all = [
    ...bets.map((b) => ({
      ...b, done: statusOf(b, today) === 'done', who: `${nameOf(b, perspective(b, uid).them)} ile`, badge: badge(b, uid, today),
    })),
    ...groups.map((g) => ({
      ...g, done: groupStatus(g, today) === 'done', who: `Grup, ${g.members.length} kişi`, badge: groupBadge(g, uid!, today),
    })),
  ];
  const shown = all
    .filter((b) => b.done === finished)
    .sort((x, y) => (finished ? y.date.localeCompare(x.date) : x.date.localeCompare(y.date)));

  return (
    <ScrollView
      style={{ backgroundColor: color.pink }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.page, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 32 }]}
    >
      <View style={styles.header}>
        <T accessibilityRole="header" style={{ fontFamily: font.title, fontSize: 36, lineHeight: 42 }}>Sözüm Söz</T>
        {name ? <Button label="Yeni iddia" onPress={() => router.push('/yeni')} style={{ minHeight: 48 }} /> : null}
      </View>

      {!name ? <Welcome /> : (
        <>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pill label="Süren" on={tab === 'open'} onPress={() => setTab('open')} />
            <Pill label="Biten" on={finished} onPress={() => setTab('done')} />
            <Pill label="Skor" on={tab === 'score'} onPress={() => setTab('score')} />
          </View>
          <Problem>{syncProblem}</Problem>

          {tab === 'score' ? <Scoreboard /> : shown.length === 0 ? (
            <View style={{ paddingVertical: 32, gap: 8 }}>
              <T kind="heading">{finished ? 'Biten iddian yok.' : 'Süren iddian yok.'}</T>
              <T>{finished ? 'Sonucu kesinleşen iddialar burada durur.' : 'Biri "bak görürsün" dediğinde Yeni iddia düğmesine bas.'}</T>
            </View>
          ) : shown.map((bet) => {
            const [label, tone] = bet.badge;
            return (
              <Pressable key={bet.id} accessibilityRole="button" style={styles.card}
                onPress={() => router.push({ pathname: '/iddia/[id]', params: { id: bet.id } })}>
                <View style={{ padding: 18, paddingBottom: 14, gap: 8 }}>
                  <T kind="heading">{bet.text}</T>
                  <T style={{ color: color.muted }}>{bet.stake}</T>
                </View>
                <View style={styles.cardFoot}>
                  <T style={{ flexShrink: 1 }}>{bet.who}</T>
                  <T kind="label" style={{ color: tone }}>{label}</T>
                </View>
              </Pressable>
            );
          })}
        </>
      )}
      {sharingEnabled ? (
        <View style={{ marginTop: 'auto', paddingTop: 16 }}>
          {email || !all.length ? null : (
            <View style={styles.tip}>
              <T kind="label">İddiaların kaybolmasın</T>
              <T>Telefonunu değiştirir ya da uygulamayı silersen iddiaların gider. Hesap açarsan geri gelir.</T>
              <LinkButton label="Hesap aç" onPress={() => router.push('/hesap')} />
            </View>
          )}
          <LinkButton label="Davet kodun mu var?" onPress={() => router.push('/davet')} />
          {email ? <LinkButton label="Hesabım" onPress={() => router.push('/hesap')} />
            : all.length ? null : <LinkButton label={name ? 'Hesap aç ya da giriş yap' : 'Hesabım var, giriş yap'} onPress={() => router.push('/hesap')} />}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: 20, gap: 14, width: '100%', maxWidth: 520, alignSelf: 'center' },
  header: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', alignItems: 'center' },
  card: { backgroundColor: color.white, borderRadius: 14, borderBottomWidth: 3, borderBottomColor: color.pinkShade },
  tip: { borderWidth: 2, borderColor: color.ink, borderRadius: 14, padding: 16, paddingBottom: 6, gap: 6, marginBottom: 8 },
  cardFoot: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingTop: 12,
    paddingBottom: 14, borderTopWidth: 2, borderStyle: 'dashed', borderColor: color.pink,
  },
});
