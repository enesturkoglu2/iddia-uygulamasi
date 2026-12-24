import { Redirect, Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { BetSlip, opinion } from '../src/BetSlip';
import { sharingEnabled } from '../src/config';
import { DateField } from '../src/DateField';
import { addDays, draftProblem, LIMITS, nameOf, type Draft } from '../src/domain';
import { isSigned, NO_INK, SignaturePad } from '../src/Signature';
import { perspective, useStore } from '../src/store';
import { color } from '../src/theme';
import { Button, Field, Pill, Problem, Screen, T, useTask } from '../src/ui';

export default function NewBet() {
  const { name, uid, bets, today, create, createGroup } = useStore();
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>({ text: '', stake: '', friendName: '', date: addDays(today, 30), aYes: true, group: false });
  const { busy, problem: failure, run } = useTask();
  const [signing, setSigning] = useState(false);
  const [ink, setInk] = useState(NO_INK);
  const [drawing, setDrawing] = useState(false);
  const set = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }));

  if (!name) return <Redirect href="/" />;

  if (signing) {
    const friend = draft.friendName.trim();
    const open = (id: string) => router.replace({ pathname: '/iddia/[id]', params: { id } });
    const approve = () => (draft.group ? run(async () => open(await createGroup(draft, ink.path))) : open(create(draft, ink.path)));
    return (
      <Screen
        title="İmzala"
        locked={drawing}
        onBack={() => { setSigning(false); setInk(NO_INK); }}
        footer={
          <>
            <Problem>{failure}</Problem>
            <Button label={busy ? 'Kaydediliyor…' : 'Bu iddiaya girdim, onaylıyorum'} disabled={busy || !isSigned(ink)} onPress={approve} />
          </>
        }
      >
        <Stack.Screen options={{ gestureEnabled: false }} />
        <BetSlip text={draft.text.trim()} stake={draft.stake.trim()} date={draft.date}
          sides={[['Sen', opinion(draft.aYes, true)], draft.group ? ['Diğerleri', 'Linkten tarafını seçecek'] : [friend, opinion(!draft.aYes, false)]]}>
          <SignaturePad title="Parmağınla imzala" ink={ink} onChange={setInk} onDrawing={setDrawing} />
        </BetSlip>
      </Screen>
    );
  }

  const problem = draftProblem(draft, today);
  const friends = [...new Set(bets.map((b) => nameOf(b, perspective(b, uid).them)))].slice(0, 6);

  return (
    <Screen
      title="Yeni iddia"
      background={color.white}
      footer={
        <>
          {problem && (draft.text || draft.stake || draft.friendName) ? <T kind="small">{problem}</T> : null}
          <Button label="İmzaya geç" disabled={!!problem} onPress={() => setSigning(true)} />
        </>
      }
    >
      <Stack.Screen options={{ gestureEnabled: true }} />
      <Field label="İddia ne?" multiline maxLength={LIMITS.text} placeholder="Fenerbahçe bu sene şampiyon olur"
        value={draft.text} onChangeText={(text) => set({ text: text.replace(/\n/g, ' ') })} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pill square label="Ben olur diyorum" on={draft.aYes} onPress={() => set({ aYes: true })} />
        <Pill square label="Ben olmaz diyorum" on={!draft.aYes} onPress={() => set({ aYes: false })} />
      </View>
      <Field label="Neyine? Kaybeden ne yapacak?" maxLength={LIMITS.stake} placeholder="Kaybeden kebap ısmarlar"
        value={draft.stake} onChangeText={(stake) => set({ stake })} />
      {sharingEnabled ? (
        <View style={{ gap: 8 }}>
          <T kind="label">Kaç kişisiniz?</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pill square label="İki kişiyiz" on={!draft.group} onPress={() => set({ group: false })} />
            <Pill square label="Grubuz" on={draft.group} onPress={() => set({ group: true })} />
          </View>
          {draft.group ? <T kind="small">İmzalayınca bir link çıkar. Linki gruba at, herkes tarafını seçip imzalasın.</T> : null}
        </View>
      ) : null}
      {draft.group ? null : (
        <Field label="Kiminle?" maxLength={LIMITS.name} placeholder="Arkadaşının adı" autoCorrect={false}
          value={draft.friendName} onChangeText={(friendName) => set({ friendName })} />
      )}
      {friends.length && !draft.group ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -8 }}>
          {friends.map((f) => <Pill key={f} label={f} on={draft.friendName === f} onPress={() => set({ friendName: f })} />)}
        </View>
      ) : null}
      <DateField label="Ne zaman belli olur?" hint="Bir hafta kala ve o gün saat 10:00'da hatırlatırız."
        value={draft.date} min={addDays(today, 1)} onChange={(date) => set({ date })} />
    </Screen>
  );
}
