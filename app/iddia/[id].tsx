import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { BetSlip, opinion, resultStamp, Sides } from '../../src/BetSlip';
import { sharingEnabled } from '../../src/config';
import { Countdown } from '../../src/Countdown';
import { claimOf, disagreed, nameOf, other, statusOf, type Side, type StoredBet } from '../../src/domain';
import { GroupScreen } from '../../src/GroupScreen';
import { shareInvite } from '../../src/invite';
import { isSigned, NO_INK, SignaturePad, type Ink } from '../../src/Signature';
import { perspective, useStore } from '../../src/store';
import { dative, genitive } from '../../src/turkce';
import { Ask, Button, ConfirmLink, LinkButton, Problem, Screen, T, useTask } from '../../src/ui';

const TITLES = { waiting: 'İmza bekleniyor', active: 'İddia sürüyor', due: 'Günü geldi', done: 'Sonuç' };

export default function BetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { bets, groups, uid, today, signHere } = useStore();
  const [friendSigning, setFriendSigning] = useState(false);
  const [ink, setInk] = useState(NO_INK);
  const [drawing, setDrawing] = useState(false);

  const group = groups.find((g) => g.id === id);
  if (group && uid) return <GroupScreen group={group} uid={uid} />;

  const bet = bets.find((b) => b.id === id);
  if (!bet) {
    return <Screen title="İddia"><T>Bu iddia bulunamadı. Silinmiş olabilir.</T></Screen>;
  }

  const { me, them, iWon } = perspective(bet, uid);
  const friend = nameOf(bet, them);
  const status = statusOf(bet, today);
  const signing = friendSigning && status === 'waiting';
  const signature = (side: Side) => (side === 'a' ? bet.a : bet.b)?.signature ?? null;
  const yes = (side: Side) => (side === 'a') === bet.aYes;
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
          : undefined}
        stamp={status === 'done' ? resultStamp(!!iWon) : null}
      >
        {signing ? (
          <SignaturePad title={`${friend}, parmağınla imzala`} ink={ink} onChange={setInk} onDrawing={setDrawing} />
        ) : (
          <Sides
            columns={[me, them].map((side) => ({
              yes: yes(side), title: opinion(yes(side), side === me),
              signers: [{ id: side, name: side === me ? 'Sen' : friend, signature: signature(side) }],
            }))}
          />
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
      <ConfirmLink label="İddiayı sil" confirm="Evet, sil" onConfirm={() => run(async () => { await remove(bet.id); router.dismissTo('/'); })} />
    </>
  );
}

function Active({ bet, today, me }: { bet: StoredBet; today: string; me: Side }) {
  const [early, setEarly] = useState(false);
  if (early) return <PickWinner bet={bet} side={me} />;
  return <Countdown today={today} date={bet.date} onEarly={() => setEarly(true)} />;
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
  const [asking, setAsking] = useState(false);
  if (asking && !bet.paidAt) {
    return (
      <>
        <Problem>{problem}</Problem>
        <Ask question={iWon ? `${friend} borcunu ödedi mi?` : 'Borcunu ödedin mi?'} yes="Evet, ödendi" busy={busy}
          onYes={() => run(() => pay(bet.id))} onNo={() => setAsking(false)} />
      </>
    );
  }
  return (
    <>
      <T kind="title">{bet.paidAt ? 'Söz tutuldu' : iWon ? `${friend} sana borçlu` : `${dative(friend)} borçlusun`}</T>
      <T>{bet.stake}</T>
      {bet.paidAt ? <Button label="Ödendi" disabled onPress={() => {}} />
        : canMark ? <Button label="Ödendi olarak işaretle" onPress={() => setAsking(true)} />
        : <T kind="small">Borcunu ödeyince {friend} buradan "Ödendi" diye işaretler.</T>}
    </>
  );
}
