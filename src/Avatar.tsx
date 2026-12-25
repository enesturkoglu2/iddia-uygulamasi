import { View } from 'react-native';
import { color, font } from './theme';
import { T } from './ui';

const TONES = ['#2a3fe0', '#8a2be2', '#0b7285', '#b8470b', '#a61e4d', '#2b6e3f'];

/** Aynı ad her yerde aynı rengi alır. */
const toneOf = (name: string) => TONES[[...name].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 9973, 7) % TONES.length];

/** Kişinin baş harfi. Adı zaten yanında yazdığı için ekran okuyucu atlar. */
export function Avatar({ name, size = 28, tone = toneOf(name) }: { name: string; size?: number; tone?: string }) {
  return (
    <View
      aria-hidden
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tone, alignItems: 'center', justifyContent: 'center' }}
    >
      <T maxFontSizeMultiplier={1} style={{ fontFamily: font.heading, fontSize: size * 0.5, lineHeight: size * 0.66, color: color.white }}>
        {([...name.trim()][0] ?? '?').toLocaleUpperCase('tr')}
      </T>
    </View>
  );
}
