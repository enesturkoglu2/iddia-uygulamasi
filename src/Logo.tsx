import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { color, font } from './theme';
import { T } from './ui';

/** Logo ve ad. assets klasöründeki simgelerle aynı çizimdir. */
export function Logo({ size, heading }: { size: number; heading?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.3 }}>
      <Svg width={size * 1.3} height={size * 1.3} viewBox="0 0 100 100">
        <Rect width={100} height={100} rx={23} fill={color.red} />
        <Path d="M27 18h46v62l-7.7-6-7.6 6-7.7-6-7.7 6-7.6-6-7.7 6z" fill={color.white} />
        <Path d="M37 34h26M37 47h26" stroke={color.ink} strokeWidth={6} strokeLinecap="round" />
        <Path d="M53 60h10" stroke={color.red} strokeWidth={6} strokeLinecap="round" />
      </Svg>
      <T accessibilityRole={heading ? 'header' : undefined} style={{ fontFamily: font.title, fontSize: size, lineHeight: size * 1.2 }}>Loser Pays</T>
    </View>
  );
}
