import { useState } from 'react';
import { View } from 'react-native';
import { resetPassword } from '../src/remote';
import { useStore } from '../src/store';
import { color, grounds, useGround, type GroundName } from '../src/theme';
import { Button, Choice, Field, LinkButton, Problem, Screen, T, useGoBack, useTask } from '../src/ui';

const MIN_PASSWORD = 6;

export default function Account() {
  const { email } = useStore();
  return email ? <SignedIn email={email} /> : <SignIn />;
}

function SignIn() {
  const { register, logIn, name } = useStore();
  // Adını hiç yazmamış kişi büyük olasılıkla eski hesabına dönüyor.
  const [isNew, setIsNew] = useState(!!name);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { busy, problem, run } = useTask();

  const ready = email.includes('@') && password.length >= (isNew ? MIN_PASSWORD : 1);
  const submit = () => { if (ready) run(() => (isNew ? register : logIn)(email, password)); };

  return (
    <Screen
      title="Hesap"
      footer={
        <>
          <Problem>{problem}</Problem>
          <Button label={busy ? 'Bekle…' : isNew ? 'Hesap aç' : 'Giriş yap'} disabled={busy || !ready} onPress={submit} />
        </>
      }
    >
      <T>Telefonunu değiştirsen ya da uygulamayı silsen de iddiaların geri gelir.</T>
      <Choice options={[[true, 'Yeni hesap'], [false, 'Hesabım var']]} value={isNew} onChange={setIsNew} />
      {/* iPhone kutunun türüne ilk açılışta bakar; key, sekme değişince kutuları yeniler
          ki girişte kayıtlı şifreyi, yeni hesapta yeni şifreyi önersin. */}
      <Field key={isNew ? 'yeni-eposta' : 'eposta'} label="E-posta" value={email} onChangeText={(v) => { setEmail(v); setSentTo(null); }} keyboardType="email-address"
        autoCapitalize="none" autoCorrect={false} autoComplete="username" textContentType="username" />
      <Field key={isNew ? 'yeni-sifre' : 'sifre'} label="Şifre" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none"
        autoComplete={isNew ? 'new-password' : 'current-password'} textContentType={isNew ? 'newPassword' : 'password'}
        hint={isNew ? `En az ${MIN_PASSWORD} karakter.` : undefined} onSubmitEditing={submit} />
      {isNew ? null : sentTo ? (
        <T>{sentTo} adresinin hesabı varsa şifre yenileme e-postası yolda. Gelmezse spam klasörüne bak.</T>
      ) : (
        <LinkButton label="Şifremi unuttum" onPress={() => run(async () => {
          const to = email.trim().toLowerCase();
          if (!to.includes('@')) throw new Error('Önce e-posta adresini yaz.');
          await resetPassword(to);
          setSentTo(to);
        })} />
      )}
      <GroundChoice />
    </Screen>
  );
}

function SignedIn({ email }: { email: string }) {
  const { backedUp, logOut } = useStore();
  const { busy, problem, run } = useTask();
  const [confirming, setConfirming] = useState(false);
  const goBack = useGoBack();
  return (
    <Screen title="Hesap" footer={<Button label="İddialarıma dön" onPress={goBack} />}>
      <T kind="heading">{backedUp ? 'İddiaların güvende' : 'Son değişiklikler henüz kaydedilmedi'}</T>
      <T>
        {backedUp
          ? 'Yeni telefonunda bu e-postayla giriş yap, hepsi geri gelir.'
          : 'İnternete bağlanınca hesabına kendiliğinden kaydedilir. O zamana kadar uygulamayı silme.'}
      </T>
      <T kind="label" selectable>{email}</T>
      <Problem>{problem}</Problem>
      {confirming ? (
        <View style={{ gap: 4 }}>
          <T>İddiaların bu telefondan kalkar, hesabında durur. Hatırlatmalar tekrar giriş yapana kadar gelmez.</T>
          <View style={{ flexDirection: 'row', gap: 24 }}>
            <LinkButton tone={color.red} label={busy ? 'Bekle…' : 'Evet, çıkış yap'} onPress={() => run(logOut)} />
            <LinkButton label="Vazgeç" onPress={() => setConfirming(false)} />
          </View>
        </View>
      ) : <LinkButton tone={color.red} label="Çıkış yap" onPress={() => setConfirming(true)} />}
      <GroundChoice />
    </Screen>
  );
}

const GROUND_OPTIONS = (Object.keys(grounds) as GroundName[]).map((key): [GroundName, string] => [key, grounds[key].name]);

function GroundChoice() {
  const { setBackground } = useStore();
  const ground = useGround();
  const chosen = GROUND_OPTIONS.find(([key]) => grounds[key] === ground)![0];
  return (
    <View style={{ gap: 8, marginTop: 8 }}>
      <T kind="label">Arka plan rengi</T>
      <Choice options={GROUND_OPTIONS} value={chosen} onChange={setBackground} />
    </View>
  );
}
