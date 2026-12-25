import { Pressable, StyleSheet, View } from 'react-native';
import { Avatar } from './Avatar';
import { color, font, useGround } from './theme';
import { T } from './ui';

/** Biletin koçanı: ne durumda, sıra bende mi? */
export type Stub = { big?: string; text: string; tone: 'blue' | 'red' | 'muted'; myTurn?: boolean };

type Props = { text: string; stake: string; who: string; people: string[]; stub: Stub; onPress: () => void };

/** Listedeki iddia: solda ne ve kiminle, yırtılan koçanda durumu. */
export function BetTicket({ text, stake, who, people, stub, onPress }: Props) {
  const ground = useGround();
  const ink = stub.myTurn ? color.white : color[stub.tone];
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.ticket, { borderBottomColor: ground.shade }, pressed && styles.pressed]}>
      <View style={styles.main}>
        <T kind="heading">{text}</T>
        <T style={{ color: color.muted }}>{stake}</T>
        <View style={styles.who}>
          <View style={{ flexDirection: 'row' }}>
            {people.slice(0, 3).map((name, i) => (
              <View key={i} style={[styles.ring, i > 0 && { marginLeft: -7 }]}><Avatar name={name} /></View>
            ))}
          </View>
          <T kind="strong" style={{ flexShrink: 1 }}>{who}</T>
        </View>
      </View>
      <View style={[styles.stub, { borderColor: ground.shade }, stub.myTurn && { backgroundColor: color.red }]}>
        {stub.big ? <T maxFontSizeMultiplier={1.2} style={[styles.big, stub.big.length > 4 && styles.word, { color: ink }]}>{stub.big}</T> : null}
        <T maxFontSizeMultiplier={1.2} style={[styles.small, { color: ink }]}>{stub.text}</T>
      </View>
      <View style={[styles.notch, { backgroundColor: ground.base, top: -NOTCH / 2 }]} />
      <View style={[styles.notch, { backgroundColor: ground.base, bottom: -NOTCH / 2 - SHADE }]} />
    </Pressable>
  );
}

const STUB = 104;
const NOTCH = 18;
const SHADE = 3;

const styles = StyleSheet.create({
  ticket: { flexDirection: 'row', backgroundColor: color.white, borderRadius: 16, borderBottomWidth: SHADE, overflow: 'hidden' },
  pressed: { transform: [{ translateY: 2 }], opacity: 0.9 },
  main: { flex: 1, padding: 16, gap: 6 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  ring: { borderWidth: 2, borderColor: color.white, borderRadius: 16, margin: -2 },
  stub: {
    width: STUB, borderLeftWidth: 2, borderStyle: 'dashed', paddingHorizontal: 8, paddingVertical: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  big: { fontFamily: font.title, fontSize: 32, lineHeight: 36 },
  word: { fontSize: 24, lineHeight: 30 },
  small: { fontFamily: font.bold, fontSize: 14, lineHeight: 18, textAlign: 'center' },
  notch: { position: 'absolute', right: STUB - NOTCH / 2 - 1, width: NOTCH, height: NOTCH, borderRadius: NOTCH / 2 },
});
