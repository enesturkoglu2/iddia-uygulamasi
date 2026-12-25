import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Avatar } from './Avatar';
import { scoreboard, type Debt } from './domain';
import { useStore } from './store';
import { color, font } from './theme';
import { T } from './ui';

export function Scoreboard() {
  const { bets, groups, uid } = useStore();
  const { won, lost, owedToMe, iOwe, friends } = scoreboard(bets, groups, uid);

  if (won + lost === 0) {
    return (
      <View style={styles.empty}>
        <T kind="heading" style={{ textAlign: 'center' }}>Henüz sonuçlanan iddian yok.</T>
        <T style={{ textAlign: 'center' }}>İlk iddian sonuçlanınca kimin önde olduğunu burada görürsün.</T>
      </View>
    );
  }

  return (
    <>
      <View style={styles.board}>
        <Total label="Kazandın" count={won} tone={color.blue} />
        <Total label="Kaybettin" count={lost} tone={color.red} />
      </View>

      <Debts title="Sana borçlular" debts={owedToMe} />
      <Debts title="Senin borçların" debts={iOwe} />
      {owedToMe.length + iOwe.length === 0 ? <T>Açık borç yok, bütün sözler tutuldu.</T> : null}

      <T kind="heading" style={styles.section}>Kiminle kaç kaç?</T>
      <View style={styles.paper}>
        {friends.map((f, i) => (
          <View key={f.name} style={[styles.row, i > 0 && styles.line]}>
            <Avatar name={f.name} size={40} />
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

/** Kutuların genişliği skorla orantılı, kimin önde olduğu bir bakışta görünür. */
function Total({ label, count, tone }: { label: string; count: number; tone: string }) {
  return (
    <View style={{ flexGrow: count, flexBasis: 0, minWidth: 116, padding: 18, backgroundColor: tone }}>
      <T style={{ fontFamily: font.title, fontSize: 52, lineHeight: 56, color: color.white }}>{count}</T>
      <T kind="strong" style={{ color: color.white }}>{label}</T>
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
          <Pressable key={`${bet.id}-${i}`} accessibilityRole="button" style={({ pressed }) => [styles.row, i > 0 && styles.line, pressed && { opacity: 0.6 }]}
            onPress={() => router.push({ pathname: '/iddia/[id]', params: { id: bet.id } })}>
            <Avatar name={friend} size={40} />
            <View style={{ flex: 1 }}>
              <T kind="label">{friend}</T>
              <T>{bet.stake}</T>
              <T kind="small">{bet.text}</T>
            </View>
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Path d="M9 5l7 7-7 7" stroke={color.line} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </Pressable>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  board: { flexDirection: 'row', borderRadius: 16, overflow: 'hidden' },
  paper: { backgroundColor: color.white, borderRadius: 16, borderBottomWidth: 3, borderBottomColor: color.pinkShade },
  empty: { borderWidth: 2, borderStyle: 'dashed', borderColor: color.line, borderRadius: 16, paddingHorizontal: 24, paddingVertical: 44, gap: 8, marginTop: 4 },
  section: { marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  line: { borderTopWidth: 2, borderStyle: 'dashed', borderColor: color.pink },
  score: { fontFamily: font.title, fontSize: 28, lineHeight: 33 },
});
