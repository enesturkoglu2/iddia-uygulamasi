import { useLocalSearchParams } from 'expo-router';
import { useRef, type ReactNode } from 'react';
import { StyleSheet, View, type HostInstance } from 'react-native';
import { BetSlip, opinion } from '../../src/BetSlip';
import { nameOf, other, toIso, winner } from '../../src/domain';
import { losersOf, outcome, type Group } from '../../src/group';
import { GroupSlip } from '../../src/GroupSlip';
import { shareCard } from '../../src/shareCard';
import { SignatureView } from '../../src/Signature';
import { useStore } from '../../src/store';
import { color, font } from '../../src/theme';
import { formatDate } from '../../src/turkce';
import { Button, Problem, Screen, T, useTask } from '../../src/ui';

/** Gruba atılacak resim. Okuyan üçüncü kişi olduğu için "sen" demez, adları yazar. */
export default function Card() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { bets, groups } = useStore();

  const group = groups.find((g) => g.id === id);
  if (group?.startedAt) return <GroupCard group={group} startedAt={group.startedAt} />;

  const bet = bets.find((b) => b.id === id);
  if (!bet?.b) {
    return <Screen title="İddia kartı"><T>Kart, iki taraf da imzalayınca hazır olur.</T></Screen>;
  }

  const a = nameOf(bet, 'a');
  const b = nameOf(bet, 'b');
  const won = winner(bet);
  const loser = won && nameOf(bet, other(won));

  return (
    <CardScreen
      label={won ? (bet.paidAt ? 'Sözünü tutan' : 'Borçlu') : 'İmzalandı'}
      value={loser ?? dayOf(bet.b.signedAt)}
      paid={won ? !!bet.paidAt : null}
    >
      <BetSlip
        text={bet.text} stake={bet.stake} date={bet.date}
        sides={[[a, opinion(bet.aYes, false)], [b, opinion(!bet.aYes, false)]]}
        // Damgaya uzun ad sığmaz; tam ad imzanın altında yazıyor.
        stamp={won ? `${nameOf(bet, won).split(' ')[0]} kazandı` : null}
      >
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <SignatureView path={bet.a.signature} name={a} />
          <SignatureView path={bet.b.signature} name={b} />
        </View>
      </BetSlip>
    </CardScreen>
  );
}

const dayOf = (at: number) => formatDate(toIso(new Date(at)));

function GroupCard({ group, startedAt }: { group: Group; startedAt: number }) {
  const happened = outcome(group);
  const losers = losersOf(group);
  const debtors = losers.filter(([id]) => !group.paid[id]);
  const names = (debtors.length ? debtors : losers).map(([, p]) => p.name).join(', ');
  const done = happened !== null;
  return (
    <CardScreen
      label={!done ? 'İmzalandı' : debtors.length ? 'Borçlular' : 'Sözünü tutanlar'}
      value={done ? names : dayOf(startedAt)}
      paid={done ? !debtors.length : null}
    >
      <GroupSlip group={group} stamp={done ? (happened ? 'Olur diyenler kazandı' : 'Olmaz diyenler kazandı') : null} />
    </CardScreen>
  );
}

/** paid: sonuç henüz yoksa null. */
type CardProps = { label: string; value: string; paid: boolean | null; children: ReactNode };

function CardScreen({ label, value, paid, children }: CardProps) {
  const card = useRef<HostInstance>(null);
  const { busy, problem, run } = useTask();
  return (
    <Screen
      title="İddia kartı"
      background={color.white}
      footer={
        <>
          <Problem>{problem}</Problem>
          <Button label={busy ? 'Hazırlanıyor…' : 'WhatsApp\'ta paylaş'} disabled={busy} onPress={() => run(() => shareCard(card))} />
        </>
      }
    >
      <T>Bu resmi gruba at, herkes şahit olsun. İmzalarınız da resimde görünür.</T>
      {/* collapsable: Android görünmeyen kutuyu silerse resim çekilemez. */}
      <View ref={card} collapsable={false} style={{ backgroundColor: color.pink }}>
        <View style={{ padding: 20, gap: 16 }}>
          <T style={{ fontFamily: font.title, fontSize: 24, lineHeight: 30 }}>Sözüm Söz</T>
          {children}
        </View>
        <View style={styles.band}>
          <View style={{ flex: 1 }}>
            <T style={styles.bandLabel}>{label}</T>
            <T numberOfLines={3} style={styles.bandValue}>{value}</T>
          </View>
          {paid === null ? null : (
            <T style={[styles.status, { backgroundColor: paid ? color.blue : color.red }]}>{paid ? 'Ödendi' : 'Ödenmedi'}</T>
          )}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  band: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: color.ink, paddingHorizontal: 20, paddingVertical: 16 },
  bandLabel: { color: color.pink, fontSize: 14, lineHeight: 18 },
  bandValue: { color: color.white, fontFamily: font.title, fontSize: 26, lineHeight: 31 },
  status: { color: color.white, fontFamily: font.bold, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 18, overflow: 'hidden' },
});
