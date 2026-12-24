import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type TextInputProps, type TextProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { color, font } from './theme';

const textStyles = StyleSheet.create({
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 22, color: color.ink },
  small: { fontFamily: font.body, fontSize: 15, lineHeight: 21, color: color.muted },
  label: { fontFamily: font.bold, fontSize: 16, lineHeight: 22, color: color.ink },
  strong: { fontFamily: font.semibold, fontSize: 16, lineHeight: 22, color: color.ink },
  title: { fontFamily: font.title, fontSize: 28, lineHeight: 33, color: color.ink },
  heading: { fontFamily: font.heading, fontSize: 21, lineHeight: 26, color: color.ink },
});

export function T({ kind = 'body', style, ...props }: TextProps & { kind?: keyof typeof textStyles }) {
  return <Text {...props} style={[textStyles[kind], style]} />;
}

type ButtonProps = { label: string; onPress: () => void; disabled?: boolean; tone?: 'blue' | 'ink' | 'outline'; style?: object };

export function Button({ label, onPress, disabled, tone = 'blue', style }: ButtonProps) {
  const outline = tone === 'outline';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        outline ? styles.outline : { backgroundColor: disabled ? color.disabled : color[tone as 'blue' | 'ink'] },
        pressed && { opacity: 0.8 },
        style,
      ]}
    >
      <Text style={[styles.buttonText, { color: outline ? color.ink : color.white }]}>{label}</Text>
    </Pressable>
  );
}

export function LinkButton({ label, onPress, tone = color.blue }: { label: string; onPress: () => void; tone?: string }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.link}>
      <Text style={{ fontFamily: font.bold, fontSize: 16, color: tone }}>{label}</Text>
    </Pressable>
  );
}

/** Geri alınamayan işler için: ilk dokunuş yalnızca sorar. */
export function ConfirmLink({ label, confirm, onConfirm }: { label: string; confirm: string; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <LinkButton tone={color.red} label={label} onPress={() => setAsking(true)} />;
  return (
    <View style={{ flexDirection: 'row', gap: 24 }}>
      <LinkButton tone={color.red} label={confirm} onPress={onConfirm} />
      <LinkButton label="Vazgeç" onPress={() => setAsking(false)} />
    </View>
  );
}

export function Pill({ label, on, onPress, square }: { label: string; on: boolean; onPress: () => void; square?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.pill, square && styles.pillSquare, on && { backgroundColor: color.ink }]}
    >
      <Text style={{ fontFamily: font.semibold, fontSize: 16, color: on ? color.white : color.ink, textAlign: 'center' }}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, hint, ...input }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={{ gap: 8 }}>
      <T kind="label">{label}</T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={color.muted}
        {...input}
        style={[styles.input, input.multiline && styles.inputBig, input.style]}
      />
      {hint ? <T kind="small">{hint}</T> : null}
    </View>
  );
}

type ScreenProps = {
  title: string;
  onBack?: () => void;
  background?: string;
  /** İmza atılırken sayfa kaymasın. */
  locked?: boolean;
  footer?: ReactNode;
  children?: ReactNode;
};

export function Screen({ title, onBack, background = color.pink, locked, footer, children }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const goBack = useGoBack();
  return (
    <View style={{ flex: 1, backgroundColor: background }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.column}>
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={onBack ?? goBack} style={styles.back}>
            <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
              <Path d="M15 5l-7 7 7 7" stroke={color.ink} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </Pressable>
          <T kind="title" accessibilityRole="header">{title}</T>
        </View>
        <ScrollView
          style={{ flex: 1 }}
          scrollEnabled={!locked}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 20, paddingTop: 10, gap: 18 }}
        >
          {children}
        </ScrollView>
        {footer ? <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 18) }]}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </View>
  );
}

/** Linkten açılan sayfada geri gidilecek yer yoksa ana ekrana döner. */
export function useGoBack() {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace('/'));
}

/** İnternet gerektiren bir işi yürütür: beklerken kilitler, hata olursa yazar. */
export function useTask() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const run = async (work: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (e) {
      console.warn(e);
      const code = (e as { code?: string }).code;
      setProblem(code ? 'Bu işlem kaydedilemedi. İnternetini kontrol edip tekrar dene.' : (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, problem, run };
}

export function Problem({ children }: { children: string | null }) {
  return children ? <T accessibilityLiveRegion="polite" style={{ color: color.red, fontFamily: font.semibold }}>{children}</T> : null;
}

const styles = StyleSheet.create({
  // Bilgisayar tarayıcısında da telefon genişliğinde kalsın.
  column: { flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingBottom: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: 20, paddingTop: 12, gap: 12 },
  button: { minHeight: 56, borderRadius: 28, paddingHorizontal: 20, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  outline: { borderWidth: 2, borderColor: color.ink },
  buttonText: { fontFamily: font.bold, fontSize: 18, textAlign: 'center' },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  pill: { minHeight: 44, paddingHorizontal: 16, borderWidth: 2, borderColor: color.ink, borderRadius: 22, backgroundColor: color.white, justifyContent: 'center' },
  pillSquare: { flex: 1, borderRadius: 12, paddingHorizontal: 8 },
  input: {
    minHeight: 50, borderWidth: 2, borderColor: color.ink, borderRadius: 12, paddingHorizontal: 14, backgroundColor: color.white,
    fontFamily: font.body, fontSize: 16, color: color.ink,
  },
  inputBig: { minHeight: 76, paddingVertical: 12, textAlignVertical: 'top', fontFamily: font.heading, fontSize: 20 },
});
