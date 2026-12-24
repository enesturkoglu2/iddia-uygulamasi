import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { color, font } from './theme';
import { formatDate } from './turkce';
import { T } from './ui';

type Props = { text: string; stake: string; date: string; sides: [name: string, claim: string][]; stamp?: string | null; children: ReactNode };

/** İmzalı iddia kağıdı. */
export function BetSlip({ text, stake, date, sides, stamp, children }: Props) {
  const rows: [string, string][] = [...sides, ['Neyine', stake], ['Günü', formatDate(date)]];
  return (
    <View style={[styles.paper, stamp ? { marginBottom: 36 } : null]}>
      <View style={{ padding: 20, gap: 14 }}>
        <T kind="title">{text}</T>
        <View style={{ gap: 8 }}>
          {rows.map(([label, value], i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
              <T numberOfLines={1} style={{ width: 84, color: color.muted }}>{label}</T>
              <T kind="strong" style={{ flex: 1 }}>{value}</T>
            </View>
          ))}
        </View>
      </View>
      <View style={styles.tear}>{children}</View>
      {stamp ? (
        <View style={styles.stamp}>
          <T style={{ fontFamily: font.title, fontSize: 25, lineHeight: 29, color: color.red }}>{stamp}</T>
        </View>
      ) : null}
    </View>
  );
}

export const opinion = (yes: boolean, me: boolean) =>
  me ? (yes ? 'Olur diyorsun' : 'Olmaz diyorsun') : yes ? 'Olur diyor' : 'Olmaz diyor';

const styles = StyleSheet.create({
  paper: { backgroundColor: color.white, borderRadius: 16, borderBottomWidth: 4, borderBottomColor: color.pinkShade },
  tear: { borderTopWidth: 2, borderStyle: 'dashed', borderColor: color.pinkShade, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 18 },
  stamp: {
    position: 'absolute', right: 14, maxWidth: '90%', bottom: -36, transform: [{ rotate: '-7deg' }], borderWidth: 4, borderColor: color.red,
    borderRadius: 10, paddingHorizontal: 14, paddingVertical: 6, backgroundColor: color.white,
  },
});
