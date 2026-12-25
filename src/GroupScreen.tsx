import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar } from './Avatar';
import { resultStamp } from './BetSlip';
import { Countdown } from './Countdown';
import { canStart, groupStatus, iWonGroup, losersOf, namesOf, sideClaim, winnersOf, type Group } from './group';
import { GroupSlip } from './GroupSlip';
import { shareGroupInvite } from './invite';
import { useStore } from './store';
import { color } from './theme';
import { Button, ConfirmLink, LinkButton, Pill, Problem, Screen, T, useTask } from './ui';

const TITLES = { waiting: 'İmzalar toplanıyor', active: 'İddia sürüyor', due: 'Günü geldi', done: 'Sonuç' };

export function GroupScreen({ group, uid }: { group: Group; uid: string }) {
  const { today } = useStore();
  const router = useRouter();
  const [early, setEarly] = useState(false);
  const status = groupStatus(group, today);
  const done = status === 'done';

  return (
    <Screen
      title={status === 'due' && group.date > today ? 'Ne oldu?' : TITLES[status]}
      footer={
        status === 'waiting' ? <Gathering group={group} uid={uid} />
          : status === 'due' || (status === 'active' && early) ? <Outcome group={group} mine={group.people[uid].yes} />
          : status === 'active' ? <Countdown today={today} date={group.date} onEarly={() => setEarly(true)} />
          : null
      }
    >
      <GroupSlip group={group} uid={uid} stamp={done ? resultStamp(iWonGroup(group, uid)) : null} />
      {done ? <Debts group={group} uid={uid} /> : null}
      {group.startedAt ? (
        <LinkButton label="İddia kartını paylaş" onPress={() => router.push({ pathname: '/kart/[id]', params: { id: group.id } })} />
      ) : null}
    </Screen>
  );
}

function Gathering({ group, uid }: { group: Group; uid: string }) {
  const { startGroup, leaveGroup, removeGroup } = useStore();
  const router = useRouter();
  const { busy, problem, run } = useTask();
  const mine = group.owner === uid;
  const ready = canStart(group);
  const home = () => router.dismissTo('/');
  // Paylaşım penceresini kapatmak hata değildir; kod ekranda durur.
  const send = () => { shareGroupInvite(group).catch(() => {}); };

  return (
    <>
      <T>
        {!mine ? `Herkes imzalayınca iddiayı ${group.people[group.owner]?.name ?? 'yazan kişi'} başlatacak.`
          : ready ? 'Beklediğin herkes imzaladıysa başlat. Başlayınca kimse giremez, çıkamaz.'
          : 'Linki gruba at, herkes tarafını seçip imzalasın. Başlamak için iki tarafta da en az bir kişi olmalı.'}
      </T>
      <T selectable>Davet kodu: <T kind="label">{group.id}</T></T>
      <Problem>{problem}</Problem>
      <Button tone={mine && ready ? 'outline' : 'blue'} label="Davet linki gönder" onPress={send} />
      {mine && ready ? (
        <Button label={busy ? 'Başlatılıyor…' : 'Herkes tamam, başlat'} disabled={busy} onPress={() => run(() => startGroup(group.id))} />
      ) : null}
      {mine
        ? <ConfirmLink label="İddiayı sil" confirm="Evet, sil" onConfirm={() => run(async () => { await removeGroup(group.id); home(); })} />
        : <ConfirmLink label="İddiadan çık" confirm="Evet, çık" onConfirm={() => run(async () => { await leaveGroup(group.id); home(); })} />}
    </>
  );
}

const said = (happened: boolean) => (happened ? '"oldu"' : '"olmadı"');

/** Sonuç, iki taraftan da birer kişi aynı şeyi söyleyince kesinleşir. */
function Outcome({ group, mine }: { group: Group; mine: boolean }) {
  const { claimGroup } = useStore();
  const { busy, problem, run } = useTask();
  const [changing, setChanging] = useState(false);
  const ours = sideClaim(group, mine);
  const theirs = sideClaim(group, !mine);
  const say = (happened: boolean) => run(async () => { await claimGroup(group.id, happened); setChanging(false); });

  if (ours !== null && !changing) {
    return theirs === null ? (
      <>
        <T kind="heading">Karşı tarafın onayı bekleniyor</T>
        <T>Sizin taraf {said(ours)} dedi. Karşı taraftan bir kişi de aynısını söyleyince sonuç kesinleşir.</T>
        <LinkButton label="Cevabı değiştir" onPress={() => setChanging(true)} />
      </>
    ) : (
      <>
        <T kind="heading">Anlaşamadınız</T>
        <T>Sizin taraf {said(ours)}, karşı taraf {said(theirs)} dedi. Konuşup karar verin, iki taraf aynı şeyi söyleyince sonuç kesinleşir.</T>
        <Button label="Cevabı değiştir" onPress={() => setChanging(true)} />
      </>
    );
  }
  return (
    <>
      <T kind="title">Ne oldu?</T>
      {theirs === null ? null : <T>Karşı taraf {said(theirs)} dedi.</T>}
      <Problem>{problem}</Problem>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button style={{ flex: 1 }} label="Oldu" disabled={busy} onPress={() => say(true)} />
        <Button style={{ flex: 1 }} tone="ink" label="Olmadı" disabled={busy} onPress={() => say(false)} />
      </View>
    </>
  );
}

/** Borcun kapandığını kazananlardan biri söyler. */
function Debts({ group, uid }: { group: Group; uid: string }) {
  const { payGroup } = useStore();
  const { busy, problem, run } = useTask();
  const iWon = iWonGroup(group, uid);
  const winners = namesOf(winnersOf(group), uid);

  return (
    <View style={{ gap: 12 }}>
      <T kind="title">{iWon ? 'Size borçlular' : group.paid[uid] ? 'Sözünü tuttun' : 'Borçlusun'}</T>
      <T>{iWon ? group.stake : `${group.stake}. Kazananlar: ${winners}`}</T>
      <Problem>{problem}</Problem>
      <View style={styles.paper}>
        {losersOf(group).map(([id, p], i) => (
          <View key={id} style={[styles.row, i > 0 && styles.line]}>
            <Avatar name={p.name} size={36} />
            <T kind="label" style={{ flex: 1 }}>{id === uid ? 'Sen' : p.name}</T>
            {group.paid[id] ? <T kind="label" style={{ color: color.blue }}>Ödendi</T>
              : iWon ? <Pill label="Ödedi" on={busy} onPress={() => run(() => payGroup(group.id, id))} />
              : <T kind="label" style={{ color: color.red }}>Ödenmedi</T>}
          </View>
        ))}
      </View>
      {iWon || group.paid[uid] ? null : <T kind="small">Borcunu ödeyince kazananlardan biri buradan işaretler.</T>}
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { backgroundColor: color.white, borderRadius: 16, borderBottomWidth: 3, borderBottomColor: color.pinkShade },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 8, minHeight: 60 },
  line: { borderTopWidth: 2, borderStyle: 'dashed', borderColor: color.pink },
});
