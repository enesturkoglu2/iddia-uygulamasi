import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Keyframe } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { SignatureView } from './Signature';
import { color, font, useGround } from './theme';
import { formatDate } from './turkce';
import { T } from './ui';

export type Stamp = { text: string; good?: boolean; still?: boolean };

type Props = {
  text: string;
  stake: string;
  date: string;
  /** İmza atılırken kimin ne dediği; imzalı kağıtta bunu imzaların başlığı söyler. */
  sides?: [name: string, claim: string][];
  stamp?: Stamp | null;
  children: ReactNode;
};

/** İmzalı iddia kağıdı: alt kenarı fiş gibi tırtıklı. */
export function BetSlip({ text, stake, date, sides = [], stamp, children }: Props) {
  const ground = useGround();
  const rows: [string, string][] = [...sides, ['Neyine', stake], ['Günü', formatDate(date)]];
  return (
    <View style={stamp ? { marginBottom: 26 } : null}>
      <View style={styles.paper}>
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
        <View style={[styles.tear, { borderColor: ground.shade }]}>{children}</View>
      </View>
      <Svg width="100%" height={13} viewBox="0 0 240 13" preserveAspectRatio="none" style={{ marginTop: -1 }}>
        <Path d={ZIGZAG} fill={ground.shade} transform="translate(0 3)" />
        <Path d={ZIGZAG} fill={color.white} />
      </Svg>
      {stamp ? <StampMark {...stamp} /> : null}
    </View>
  );
}

const ZIGZAG = `M0 0H240V1${Array.from({ length: 20 }, (_, i) => `L${240 - i * 12 - 6} 9L${240 - (i + 1) * 12} 1`).join('')}Z`;

/** Damga kağıda vurulur gibi iner. still: resmi çekilecek kartta hareketsiz. */
function StampMark({ text, good, still }: Stamp) {
  const tone = good ? color.blue : color.red;
  return (
    <Animated.View entering={still ? undefined : THUMP} style={[styles.stamp, { borderColor: tone }]}>
      <T style={{ fontFamily: font.title, fontSize: 25, lineHeight: 29, color: tone }}>{text}</T>
    </Animated.View>
  );
}

const TILT = { rotate: '-7deg' };
const THUMP = new Keyframe({
  0: { opacity: 0, transform: [TILT, { scale: 2.4 }] },
  70: { opacity: 1, transform: [TILT, { scale: 0.92 }] },
  100: { opacity: 1, transform: [TILT, { scale: 1 }] },
}).duration(320).delay(250);

export const resultStamp = (iWon: boolean): Stamp => ({ text: iWon ? 'Kazandın' : 'Kaybettin', good: iWon });

export const opinion = (yes: boolean, me: boolean) =>
  me ? (yes ? 'Olur diyorsun' : 'Olmaz diyorsun') : yes ? 'Olur diyor' : 'Olmaz diyor';

export type Signer = { id: string; name: string; signature: string | null };

/** İki sütun imza: her sütunun başında o tarafın ne dediği yazar. */
export function Sides({ columns }: { columns: { yes: boolean; title: string; signers: Signer[] }[] }) {
  return (
    <View style={{ flexDirection: 'row', gap: 16 }}>
      {columns.map(({ yes, title, signers }) => (
        <View key={String(yes)} style={{ flex: 1, gap: 12 }}>
          <View style={[styles.side, { backgroundColor: yes ? color.bluePale : color.redPale }]}>
            <T style={{ fontFamily: font.bold, fontSize: 15, lineHeight: 20, color: yes ? color.blue : color.red }}>{title}</T>
          </View>
          {signers.map((s) => (
            <View key={s.id} style={{ flexDirection: 'row' }}><SignatureView path={s.signature} name={s.name} /></View>
          ))}
          {signers.length ? null : <T style={{ color: color.muted }}>Henüz kimse yok</T>}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { backgroundColor: color.white, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  tear: { borderTopWidth: 2, borderStyle: 'dashed', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14 },
  side: { alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  stamp: {
    position: 'absolute', right: 14, maxWidth: '90%', bottom: -26, transform: [TILT], borderWidth: 4,
    borderRadius: 10, paddingHorizontal: 14, paddingVertical: 6, backgroundColor: color.white,
  },
});
