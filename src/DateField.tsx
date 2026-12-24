import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, View } from 'react-native';
import { fromIso, toIso } from './domain';
import { color } from './theme';
import { formatDate } from './turkce';
import { T } from './ui';

export type DateFieldProps = { label: string; hint: string; value: string; min: string; onChange: (iso: string) => void };

export function DateField({ label, hint, value, min, onChange }: DateFieldProps) {
  const pick = (_: unknown, d?: Date) => { if (d) onChange(toIso(d)); };
  const common = { value: fromIso(value), minimumDate: fromIso(min), mode: 'date' as const, onChange: pick };
  return (
    <View style={{ gap: 8 }}>
      <T kind="label">{label}</T>
      {Platform.OS === 'ios' ? (
        <DateTimePicker {...common} display="compact" locale="tr-TR" accentColor={color.blue} themeVariant="light" style={{ alignSelf: 'flex-start' }} />
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => DateTimePickerAndroid.open(common)}
          style={{ minHeight: 50, borderWidth: 2, borderColor: color.ink, borderRadius: 12, paddingHorizontal: 14, justifyContent: 'center' }}
        >
          <T>{formatDate(value)}</T>
        </Pressable>
      )}
      <T kind="small">{hint}</T>
    </View>
  );
}
