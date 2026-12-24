import { useRef, useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LIMITS } from './domain';
import { color } from './theme';
import { LinkButton, T } from './ui';

const W = 310;
const H = 150;
// Kazara dokunma imza sayılmasın.
const MIN_INK = 60;
const MIN_STEP = 2;

export type Ink = { path: string; length: number };
export const NO_INK: Ink = { path: '', length: 0 };
export const isSigned = (ink: Ink) => ink.length >= MIN_INK;

type PadProps = { title: string; ink: Ink; onChange: (ink: Ink) => void; onDrawing: (drawing: boolean) => void };

export function SignaturePad({ title, ink, onChange, onDrawing }: PadProps) {
  const [width, setWidth] = useState(W);
  const last = useRef({ x: 0, y: 0 });
  const current = useRef(ink);
  current.current = ink;

  const point = (e: GestureResponderEvent) => ({
    x: Math.round((Math.min(Math.max(e.nativeEvent.locationX, 0), width) / width) * W),
    y: Math.round((Math.min(Math.max(e.nativeEvent.locationY, 0), (width * H) / W) / width) * W),
  });
  const update = (next: Ink) => {
    if (next.path.length > LIMITS.signature) return;
    current.current = next;
    onChange(next);
  };
  const end = () => onDrawing(false);

  return (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T kind="label" style={{ flexShrink: 1 }}>{title}</T>
        <LinkButton label="Temizle" onPress={() => onChange(NO_INK)} />
      </View>
      <View
        accessibilityLabel="İmza alanı"
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          const p = point(e);
          last.current = p;
          onDrawing(true);
          update({ path: `${current.current.path} M${p.x} ${p.y} l1 0`.trim(), length: current.current.length });
        }}
        onResponderMove={(e) => {
          const p = point(e);
          const step = Math.hypot(p.x - last.current.x, p.y - last.current.y);
          if (step < MIN_STEP) return;
          last.current = p;
          update({ path: `${current.current.path} L${p.x} ${p.y}`, length: current.current.length + step });
        }}
        onResponderRelease={end}
        onResponderTerminate={end}
        style={{ aspectRatio: W / H, borderRadius: 12, backgroundColor: color.bluePale, overflow: 'hidden' }}
      >
        <View style={{ flex: 1, pointerEvents: 'none' }}>
          <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
            <Path d="M24 118H286" stroke={color.blueLine} strokeWidth={2} strokeDasharray="2 6" strokeLinecap="round" />
            {ink.path ? <Path d={ink.path} fill="none" stroke={color.blue} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" /> : null}
          </Svg>
        </View>
      </View>
    </View>
  );
}

export function SignatureView({ path, name }: { path: string | null; name: string }) {
  return (
    <View style={{ flex: 1 }}>
      <View style={{ height: 72 }} accessibilityLabel={path ? `${name}, imzaladı` : undefined}>
        {path ? (
          <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
            <Path d={path} fill="none" stroke={color.blue} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        ) : null}
      </View>
      <T style={{ borderTopWidth: 2, borderTopColor: color.ink, paddingTop: 6, fontSize: 15 }}>{path ? name : `${name}, bekleniyor`}</T>
    </View>
  );
}
