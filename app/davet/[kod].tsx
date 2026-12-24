import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { BetSlip, opinion } from '../../src/BetSlip';
import { sharingEnabled } from '../../src/config';
import { LIMITS, parseCode } from '../../src/domain';
import { GroupInvite } from '../../src/GroupInvite';
import * as remote from '../../src/remote';
import { isSigned, NO_INK, SignaturePad } from '../../src/Signature';
import { useStore } from '../../src/store';
import { color } from '../../src/theme';
import { Button, Field, Problem, Screen, T, useTask } from '../../src/ui';

export default function Invite() {
  const { kod } = useLocalSearchParams<{ kod: string }>();
  const id = parseCode(kod ?? '');
  const { bets, groups, name: savedName, join } = useStore();
  const [invite, setInvite] = useState<Awaited<ReturnType<typeof remote.fetchInvite>> | null>(null);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const [ink, setInk] = useState(NO_INK);
  const [drawing, setDrawing] = useState(false);
  const { busy, problem, run } = useTask();

  const load = useCallback(() => {
    setFailed(false);
    if (!id || !sharingEnabled) { setInvite({ bet: null, group: null }); return; }
    remote.signIn().then(() => remote.fetchInvite(id)).then(setInvite).catch(() => setFailed(true));
  }, [id]);
  useEffect(load, [load]);

  // İmzalayınca ya da kendi davetini açınca kişi iddianın sayfasına gider.
  if ([...bets, ...groups].some((b) => b.id === id)) return <Redirect href={{ pathname: '/iddia/[id]', params: { id: id! } }} />;
  if (failed) {
    return (
      <Screen title="Davet" footer={<Button label="Tekrar dene" onPress={load} />}>
        <T>İnternete ulaşamadım. Bağlantını kontrol edip tekrar dene.</T>
      </Screen>
    );
  }
  if (!invite) return <Screen title="Davet"><ActivityIndicator color={color.ink} /></Screen>;
  const { bet, group } = invite;
  if (group && !group.startedAt) return <GroupInvite group={group} />;
  if (!bet || bet.b) {
    return <Screen title="Davet"><T>Bu davet bulunamadı. Silinmiş, başlamış ya da başkası imzalamış olabilir. Arkadaşından yeni bir davet iste.</T></Screen>;
  }

  const myName = name ?? (savedName || bet.friendName);
  return (
    <Screen
      title={`${bet.a.name} seni çağırıyor`}
      locked={drawing}
      footer={
        <>
          <Problem>{problem}</Problem>
          <Button label={busy ? 'Kaydediliyor…' : 'Bu iddiaya girdim, onaylıyorum'} disabled={busy || !isSigned(ink) || !myName.trim()}
            onPress={() => run(() => join(bet.id, myName, ink.path))} />
          <T kind="small">Katılmıyorsan bu sayfayı kapatman yeterli.</T>
        </>
      }
    >
      <Stack.Screen options={{ gestureEnabled: false }} />
      <BetSlip text={bet.text} stake={bet.stake} date={bet.date}
        sides={[['Sen', opinion(!bet.aYes, true)], [bet.a.name, opinion(bet.aYes, false)]]}>
        <SignaturePad title="Parmağınla imzala" ink={ink} onChange={setInk} onDrawing={setDrawing} />
      </BetSlip>
      <Field label="Adın" value={myName} onChangeText={setName} maxLength={LIMITS.name} />
    </Screen>
  );
}
