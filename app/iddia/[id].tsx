import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { BetSlip, opinion } from '../../src/BetSlip';
import { sharingEnabled } from '../../src/config';
import { claimOf, daysBetween, disagreed, nameOf, other, statusOf, type Side, type StoredBet } from '../../src/domain';
import { shareInvite } from '../../src/invite';
import { isSigned, NO_INK, SignaturePad, SignatureView, type Ink } from '../../src/Signature';
import { perspective, useStore } from '../../src/store';
import { color } from '../../src/theme';
import { dative, genitive } from '../../src/turkce';
import { Button, LinkButton, Problem, Screen, T, useTask } from '../../src/ui';

const TITLES = { waiting: 'İmza bekleniyor', active: 'İddia sürüyor', due: 'Günü geldi', done: 'Sonuç' };

export default function BetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { bets, uid, today, signHere } = useStore();
  const [friendSigning, setFriendSigning] = useState(false);
  const [ink, setInk] = useState(NO_INK);
  const [drawing, setDrawing] = useState(false);

  const bet = bets.find((b) => b.id === id);
  if (!bet) {
    return <Screen title="İddia"><T>Bu iddia bulunamadı. Silinmiş olabilir.</T></Screen>;
  }

  const { me, them, iWon } = perspective(bet, uid);
  const friend = nameOf(bet, them);
  const status = statusOf(bet, today);
  const signing = friendSigning && status === 'waiting';
  const signature = (side: Side) => (side === 'a' ? bet.a : bet.b)?.signature ?? null;
  const early = status === 'due' && bet.date > today;

  return (
    <Screen
      title={signing ? `Sıra: ${friend}` : early ? 'Kim kazandı?' : TITLES[status]}
      locked={drawing}
      onBack={signing ? () => { setFriendSigning(false); setInk(NO_INK); } : undefined}
      footer={
        signing ? <FriendApproves friend={friend} ink={ink} onApprove={() => signHere(bet.id, ink.path)} />
          : status === 'waiting' ? <Waiting bet={bet} friend={friend} onSignHere={() => setFriendSigning(true)} />
          : status === 'active' ? <Active bet={bet} today={today} me={me} />
          : status === 'due' ? <Due bet={bet} me={me} />
          : <Done bet={bet} friend={friend} iWon={!!iWon} />
      }
    >
      <Stack.Screen options={{ gestureEnabled: !signing }} />
      <BetSlip
        text={bet.text} stake={bet.stake} date={bet.date}
        // İmza sırası arkadaştayken kağıt onun gözünden yazılır.
        sides={signing
          ? [['Sen', opinion(!bet.aYes, true)], [bet.a.name, opinion(bet.aYes, false)]]
          : [['Sen', opinion((me === 'a') === bet.aYes, true)], [friend, opinion((them === 'a') === bet.aYes, false)]]}
        stamp={status === 'done' ? (iWon ? 'Kazandın' : 'Kaybettin') : null}
      >
        {signing ? (
          <SignaturePad title={`${friend}, parmağınla imzala`} ink={ink} onChange={setInk} onDrawing={setDrawing} />
        ) : (
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <SignatureView path={signature(me)} name="Sen" />
            <SignatureView path={signature(them)} name={friend} />
          </View>
        )}
      </BetSlip>
      {bet.b ? <LinkButton label="İddia kartını paylaş" onPress={() => router.push({ pathname: '/kart/[id]', params: { id: bet.id } })} /> : null}
    </Screen>
  );
}

function FriendApproves({ friend, ink, onApprove }: { friend: string; ink: Ink; onApprove: () => void }) {
  return (
    <>
      <T>Telefonu {dative(friend)} ver. Onaylayınca iddia başlar.</T>
      <Button label="Bu iddiaya girdim, onaylıyorum" disabled={!isSigned(ink)} onPress={onApprove} />
    </>
  );
}

function Waiting({ bet, friend, onSignHere }: { bet: StoredBet; friend: string; onSignHere: () => void }) {
  const { invite, remove } = useStore();
  const router = useRouter();
  const { busy, problem, run } = useTask();
  const [confirming, setConfirming] = useState(false);

  const send = () => run(async () => {
    await invite(bet.id);
    // Paylaşım penceresini kapatmak hata değildir; kod ekranda durur.
    await shareInvite(bet).catch(() => {});
  });

  return (
    <>
      <T kind="heading">{genitive(friend)} imzası bekleniyor</T>
      <T>{friend} de imzalayınca iddia başlar. Sonradan kimse değiştiremez.</T>
      {bet.shared ? <T selectable>Davet kodu: <T kind="label">{bet.id}</T></T> : null}
      <Problem>{problem}</Problem>
      {sharingEnabled ? (
        <Button label={busy ? 'Gönderiliyor…' : bet.shared ? 'Daveti yeniden gönder' : 'Davet linki gönder'} disabled={busy} onPress={send} />
      ) : null}
      {bet.shared ? null : (
        <Button tone={sharingEnabled ? 'outline' : 'blue'} label="Yanımda, bu telefonda imzalasın" onPress={onSignHere} />
      )}
      {confirming ? (
        <View style={{ flexDirection: 'row', gap: 24 }}>
          <LinkButton tone={color.red} label="Evet, sil" onPress={() => run(async () => { await remove(bet.id); router.dismissTo('/'); })} />
          <LinkButton label="Vazgeç" onPress={() => setConfirming(false)} />
        </View>
      ) : <LinkButton tone={color.red} label="İddiayı sil" onPress={() => setConfirming(true)} />}
    </>
  );
}

function Active({ bet, today, me }: { bet: StoredBet; today: string; me: Side }) {
  const [early, setEarly] = useState(false);
  if (early) return <PickWinner bet={bet} side={me} />;
  return (
    <>
      <T kind="title" style={{ fontSize: 40, lineHeight: 46 }}>{daysBetween(today, bet.date)} gün kaldı</T>
      <T>{Platform.OS === 'web' ? 'Tarayıcıya hatırlatma gelmez, günü takvimine not et.' : 'Bir hafta kala ve günü gelince bu telefona hatırlatma gelir.'}</T>
      <LinkButton label="Erken belli oldu" onPress={() => setEarly(true)} />
    </>
  );
}

/** Kazanan, iki taraf da aynı kişiyi seçince kesinleşir. */
function Due({ bet, me }: { bet: StoredBet; me: Side }) {
  const them = other(me);
  const friend = nameOf(bet, them);
  const mine = claimOf(bet, me);
  const theirs = claimOf(bet, them);
  const [changing, setChanging] = useState(false);

  if (disagreed(bet) && !changing) {
    return (
      <>
        <T kind="heading">Anlaşamadınız</T>
        <T>İkiniz farklı kişiyi seçtiniz. Konuşup karar verin, sonuç ikiniz aynı kişiyi seçince kesinleşir.</T>
        <Button label="Seçimimi değiştir" onPress={() => setChanging(true)} />
        {bet.shared ? null : <Confirm bet={bet} side={them} picked={mine!} label={`${friend} fikrini değiştirdi`} />}
      </>
    );
  }
  if (mine && !changing) {
    const wonName = mine === me ? 'Sen' : friend;
    return bet.shared ? (
      <>
        <T kind="heading">{genitive(friend)} onayı bekleniyor</T>
        <T>Seçtiğin kazanan: {wonName}. {friend} de aynısını seçince sonuç kesinleşir.</T>
        <LinkButton label="Seçimimi değiştir" onPress={() => setChanging(true)} />
      </>
    ) : (
      <>
        <T kind="heading">Şimdi sıra: {friend}</T>
        <T>Telefonu {dative(friend)} ver. Kazanan olarak {mine === me ? bet.a.name : friend} seçildi.</T>
        <Confirm bet={bet} side={them} picked={mine} label="Doğru, onaylıyorum" />
        <Confirm bet={bet} side={them} picked={other(mine)} label="Hayır, katılmıyorum" outline />
      </>
    );
  }
  return (
    <PickWinner bet={bet} side={me} onPicked={() => setChanging(false)}
      note={theirs ? `${friend} kazanan olarak ${theirs === me ? 'seni' : 'kendini'} seçti.` : undefined} />
  );
}

function Confirm({ bet, side, picked, label, outline }: { bet: StoredBet; side: Side; picked: Side; label: string; outline?: boolean }) {
  const { claim } = useStore();
  return <Button tone={outline ? 'outline' : 'ink'} label={label} onPress={() => { claim(bet.id, side, picked); }} />;
}

function PickWinner({ bet, side, note, onPicked }: { bet: StoredBet; side: Side; note?: string; onPicked?: () => void }) {
  const { claim } = useStore();
  const { busy, problem, run } = useTask();
  const pick = (won: Side) => run(async () => { await claim(bet.id, side, won); onPicked?.(); });
  return (
    <>
      <T kind="title">Kim kazandı?</T>
      {note ? <T>{note}</T> : null}
      <Problem>{problem}</Problem>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button style={{ flex: 1 }} label="Ben" disabled={busy} onPress={() => pick(side)} />
        <Button style={{ flex: 1 }} tone="ink" label={nameOf(bet, other(side))} disabled={busy} onPress={() => pick(other(side))} />
      </View>
    </>
  );
}

function Done({ bet, friend, iWon }: { bet: StoredBet; friend: string; iWon: boolean }) {
  const { pay } = useStore();
  const { busy, problem, run } = useTask();
  // Paylaşılan iddiada borcun kapandığını alacaklı söyler.
  const canMark = iWon || !bet.shared;
  return (
    <>
      <T kind="title">{bet.paidAt ? 'Söz tutuldu' : iWon ? `${friend} sana borçlu` : `${dative(friend)} borçlusun`}</T>
      <T>{bet.stake}</T>
      <Problem>{problem}</Problem>
      {bet.paidAt ? <Button label="Ödendi" disabled onPress={() => {}} />
        : canMark ? <Button label="Ödendi olarak işaretle" disabled={busy} onPress={() => run(() => pay(bet.id))} />
        : <T kind="small">Borcunu ödeyince {friend} buradan "Ödendi" diye işaretler.</T>}
    </>
  );
}
