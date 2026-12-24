import { Stack } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { LIMITS } from './domain';
import type { Group } from './group';
import { GroupSlip } from './GroupSlip';
import { isSigned, NO_INK, SignaturePad } from './Signature';
import { useStore } from './store';
import { Button, Field, Pill, Problem, Screen, T, useTask } from './ui';

export function GroupInvite({ group }: { group: Group }) {
  const { name: savedName, joinGroup } = useStore();
  const [yes, setYes] = useState<boolean | null>(null);
  const [name, setName] = useState(savedName);
  const [ink, setInk] = useState(NO_INK);
  const [drawing, setDrawing] = useState(false);
  const { busy, problem, run } = useTask();

  return (
    <Screen
      title={`${group.people[group.owner]?.name ?? 'Arkadaşın'} sizi çağırıyor`}
      locked={drawing}
      footer={
        <>
          <Problem>{problem}</Problem>
          <Button label={busy ? 'Kaydediliyor…' : 'Bu iddiaya girdim, onaylıyorum'} disabled={busy || yes === null || !isSigned(ink) || !name.trim()}
            onPress={() => run(async () => { if (yes !== null) await joinGroup(group.id, name, yes, ink.path); })} />
          <T kind="small">Katılmıyorsan bu sayfayı kapatman yeterli.</T>
        </>
      }
    >
      <Stack.Screen options={{ gestureEnabled: false }} />
      <GroupSlip group={group} />
      <View style={{ gap: 8 }}>
        <T kind="label">Sen ne diyorsun?</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pill square label="Olur" on={yes === true} onPress={() => setYes(true)} />
          <Pill square label="Olmaz" on={yes === false} onPress={() => setYes(false)} />
        </View>
      </View>
      <Field label="Adın" value={name} onChangeText={setName} maxLength={LIMITS.name} autoCorrect={false} />
      <SignaturePad title="Parmağınla imzala" ink={ink} onChange={setInk} onDrawing={setDrawing} />
    </Screen>
  );
}
