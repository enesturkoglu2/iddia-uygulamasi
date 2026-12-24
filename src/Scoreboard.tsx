import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { scoreboard, type Debt } from './domain';
import { useStore } from './store';
import { color, font } from './theme';
import { T } from './ui';

export function Scoreboard() {
  const { bets, groups, uid } = useStore();
  const { won, lost, owedToMe, iOwe, friends } = scoreboard(bets, groups, uid);

  if (won + lost === 0) {
    return (
      <View style={{ paddingVertical: 32, gap: 8 }}>
        <T kind="heading">Henüz sonuçlanan iddian yok.</T>
        <T>İlk iddian sonuçlanınca kimin önde olduğunu burada görürsün.</T>
      </View>
    );
  }

  return (
    <>
      <View style={[styles.paper, { flexDirection: 'row' }]}>
        <Total label="Kazandın" count={won} tone={color.blue} />
        <View style={styles.divider} />
        <Total label="Kaybettin" count={lost} tone={color.red} />
      </View>

      <Debts title="Sana borçlular" debts={owedToMe} />
      <Debts title="Senin borçların" debts={iOwe} />
      {owedToMe.length + iOwe.length === 0 ? <T>Açık borç yok, bütün sözler tutuldu.</T> : null}

      <T kind="heading" style={styles.section}>Kiminle kaç kaç?</T>
      <View style={styles.paper}>
        {friends.map((f, i) => (
          <View key={f.name} style={[styles.row, i > 0 && styles.line]}>
            <View style={{ flex: 1 }}>
              <T kind="label">{f.name}</T>
              <T kind="small">{f.won > f.lost ? 'Öndesin' : f.won < f.lost ? 'Geridesin' : 'Berabere'}</T>
            </View>
            <T style={styles.score} accessibilityLabel={`Sen ${f.won}, ${f.name} ${f.lost}`}>{f.won} - {f.lost}</T>
          </View>
        ))}
      </View>
    </>
  );
}

function Total({ label, count, tone }: { label: string; count: number; tone: string }) {
  return (
    <View style={{ flex: 1, padding: 18 }}>
      <T style={{ fontFamily: font.title, fontSize: 44, lineHeight: 50, color: tone }}>{count}</T>
      <T style={{ color: color.muted }}>{label}</T>
    </View>
  );
}

function Debts({ title, debts }: { title: string; debts: Debt[] }) {
  const router = useRouter();
  if (!debts.length) return null;
  return (
    <>
      <T kind="heading" style={styles.section}>{title}</T>
      <View style={styles.paper}>
        {debts.map(({ bet, friend }, i) => (
          <Pressable key={`${bet.id}-${i}`} accessibilityRole="button" style={[styles.row, i > 0 && styles.line]}
            onPress={() => router.push({ pathname: '/iddia/[id]', params: { id: bet.id } })}>
            <View style={{ flex: 1 }}>
              <T kind="label">{friend}</T>
              <T>{bet.stake}</T>
              <T kind="small">{bet.text}</T>
            </View>
          </Pressable>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  paper: { backgroundColor: color.white, borderRadius: 14, borderBottomWidth: 3, borderBottomColor: color.pinkShade },
  divider: { borderLeftWidth: 2, borderStyle: 'dashed', borderColor: color.pink },
  section: { marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 14 },
  line: { borderTopWidth: 2, borderStyle: 'dashed', borderColor: color.pink },
  score: { fontFamily: font.title, fontSize: 26, lineHeight: 31 },
});
