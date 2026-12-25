import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type TextInputProps, type TextProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { color, font, useGround } from './theme';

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
  const ground = useGround();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        disabled ? { backgroundColor: ground.disabled } : outline ? styles.outline : FILLS[tone as 'blue' | 'ink'],
        pressed && styles.pressed,
        style,
      ]}
    >
      <Text style={[styles.buttonText, { color: disabled ? ground.disabledText : outline ? color.ink : color.white }]}>{label}</Text>
    </Pressable>
  );
}

/** Altındaki koyu çizgi, düğmeyi basılabilir gösterir. */
const FILLS = {
  blue: { backgroundColor: color.blue, borderBottomColor: color.blueShade },
  ink: { backgroundColor: color.ink, borderBottomColor: '#000000' },
};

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

type AskProps = { question: string; yes: string; busy: boolean; onYes: () => void; onNo: () => void };

/** Geri alınamayan bir düğmeye basılınca sorar. */
export function Ask({ question, yes, busy, onYes, onNo }: AskProps) {
  return (
    <View style={{ gap: 12 }}>
      <T kind="heading">{question}</T>
      <T>Bunu sonra geri alamazsın.</T>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button style={{ flex: 1 }} tone="outline" label="Vazgeç" disabled={busy} onPress={onNo} />
        <Button style={{ flex: 1 }} label={yes} disabled={busy} onPress={onYes} />
      </View>
    </View>
  );
}

export function Pill({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const ground = useGround();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.pill, { borderColor: ground.line }, on && { backgroundColor: color.ink, borderColor: color.ink }]}
    >
      <Text style={{ fontFamily: font.semibold, fontSize: 16, color: on ? color.white : color.ink, textAlign: 'center' }}>{label}</Text>
    </Pressable>
  );
}

type ChoiceProps<V> = { options: [value: V, label: string][]; value: V | null; onChange: (value: V) => void };

/** Yan yana seçenekler, seçili olan öne çıkar. */
export function Choice<V>({ options, value, onChange }: ChoiceProps<V>) {
  const ground = useGround();
  return (
    <View style={[styles.choice, { borderColor: ground.line }]}>
      {options.map(([v, label]) => {
        const on = v === value;
        return (
          <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onChange(v)}
            style={[styles.option, on && { backgroundColor: color.ink }]}>
            <Text style={[styles.optionText, { color: on ? color.white : color.ink }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Field({ label, hint, ...input }: TextInputProps & { label: string; hint?: string }) {
  const [focused, setFocused] = useState(false);
  const ground = useGround();
  return (
    <View style={{ gap: 8 }}>
      <T kind="label">{label}</T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={color.muted}
        {...input}
        onFocus={(e) => { setFocused(true); input.onFocus?.(e); }}
        onBlur={(e) => { setFocused(false); input.onBlur?.(e); }}
        style={[inputStyle, input.multiline && styles.inputBig, { borderColor: focused ? color.blue : ground.line, outlineWidth: 0 }]}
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

export function Screen({ title, onBack, background, locked, footer, children }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const goBack = useGoBack();
  const ground = useGround();
  return (
    <View style={{ flex: 1, backgroundColor: background ?? ground.base }}>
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

/** Liste boşken onun yerinde duran kutu. */
export function Empty({ title, children }: { title: string; children: string }) {
  const ground = useGround();
  return (
    <View style={[styles.empty, { borderColor: ground.line }]}>
      <T kind="heading" style={{ textAlign: 'center' }}>{title}</T>
      <T style={{ textAlign: 'center' }}>{children}</T>
    </View>
  );
}

/** Satırları yırtma çizgisiyle ayrılan beyaz kağıt. */
export function Paper({ children }: { children: ReactNode }) {
  const ground = useGround();
  return <View style={[styles.paper, { borderBottomColor: ground.shade }]}>{children}</View>;
}

export function useRowLine() {
  return { borderTopWidth: 2, borderStyle: 'dashed', borderColor: useGround().base } as const;
}

/** Tarih kutusu da aynı görünür. */
export const inputStyle = {
  minHeight: 52, borderWidth: 2, borderRadius: 14, paddingHorizontal: 14, backgroundColor: color.white,
  fontFamily: font.body, fontSize: 16, color: color.ink,
} as const;

const styles = StyleSheet.create({
  // Bilgisayar tarayıcısında da telefon genişliğinde kalsın.
  column: { flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingBottom: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: 20, paddingTop: 12, gap: 12 },
  button: {
    minHeight: 58, borderRadius: 18, borderBottomWidth: 4, borderBottomColor: 'transparent', paddingHorizontal: 20, paddingVertical: 11,
    alignItems: 'center', justifyContent: 'center',
  },
  outline: { borderWidth: 2, borderBottomWidth: 4, borderColor: color.ink, borderBottomColor: color.ink },
  pressed: { transform: [{ translateY: 2 }], opacity: 0.88 },
  buttonText: { fontFamily: font.bold, fontSize: 18, textAlign: 'center' },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  pill: { minHeight: 44, paddingHorizontal: 16, borderWidth: 2, borderRadius: 22, backgroundColor: color.white, justifyContent: 'center' },
  choice: { flexDirection: 'row', backgroundColor: color.white, borderRadius: 14, borderWidth: 2, padding: 3, gap: 3 },
  option: { flex: 1, minHeight: 44, borderRadius: 9, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  optionText: { fontFamily: font.semibold, fontSize: 16, textAlign: 'center' },
  empty: { borderWidth: 2, borderStyle: 'dashed', borderRadius: 16, paddingHorizontal: 24, paddingVertical: 44, gap: 8, marginTop: 4 },
  paper: { backgroundColor: color.white, borderRadius: 16, borderBottomWidth: 3 },
  inputBig: { minHeight: 84, paddingVertical: 12, textAlignVertical: 'top', fontFamily: font.heading, fontSize: 22, lineHeight: 28 },
});
