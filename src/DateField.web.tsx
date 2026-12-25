import { View } from 'react-native';
import type { DateFieldProps } from './DateField';
import { color, font, useGround } from './theme';
import { T } from './ui';

export function DateField({ label, hint, value, min, onChange }: DateFieldProps) {
  const ground = useGround();
  return (
    <View style={{ gap: 8 }}>
      <T kind="label">{label}</T>
      <input
        type="date"
        aria-label={label}
        value={value}
        min={min}
        onChange={(e) => { if (e.target.value) onChange(e.target.value); }}
        style={{
          boxSizing: 'border-box', width: '100%', height: 52, border: `2px solid ${ground.line}`, borderRadius: 14, padding: '0 14px',
          background: color.white, color: color.ink, fontFamily: font.body, fontSize: 16,
        }}
      />
      <T kind="small">{hint}</T>
    </View>
  );
}
