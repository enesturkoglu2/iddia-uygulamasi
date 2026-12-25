import { useLocalSearchParams } from 'expo-router';
import { useRef, type ReactNode } from 'react';
import { StyleSheet, View, type HostInstance } from 'react-native';
import { BetSlip, opinion, Sides } from '../../src/BetSlip';
import { nameOf, other, toIso, winner } from '../../src/domain';
import { losersOf, outcome, type Group } from '../../src/group';
import { GroupSlip } from '../../src/GroupSlip';
import { Logo } from '../../src/Logo';
import { shareCard } from '../../src/shareCard';
import { useStore } from '../../src/store';
import { color, defaultGround, font, Ground } from '../../src/theme';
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
        // Damgaya uzun ad sığmaz; tam ad imzanın altında yazıyor.
        stamp={won ? { text: `${nameOf(bet, won).split(' ')[0]} kazandı`, still: true } : null}
      >
        <Sides
          columns={[
            { yes: bet.aYes, title: opinion(bet.aYes, false), signers: [{ id: 'a', name: a, signature: bet.a.signature }] },
            { yes: !bet.aYes, title: opinion(!bet.aYes, false), signers: [{ id: 'b', name: b, signature: bet.b.signature }] },
          ]}
        />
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
      <GroupSlip group={group} stamp={done ? { text: happened ? 'Olur diyenler kazandı' : 'Olmaz diyenler kazandı', still: true } : null} />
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
      {/* Paylaşılan kart, kişi hangi rengi seçerse seçsin uygulamanın kendi renginde. */}
      <Ground value={defaultGround}>
        {/* collapsable: Android görünmeyen kutuyu silerse resim çekilemez. */}
        <View ref={card} collapsable={false} style={{ backgroundColor: defaultGround.base }}>
          <View style={{ padding: 20, gap: 16 }}>
            <Logo size={24} />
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
      </Ground>
    </Screen>
  );
}

const styles = StyleSheet.create({
  band: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: color.ink, paddingHorizontal: 20, paddingVertical: 16 },
  bandLabel: { color: defaultGround.base, fontSize: 14, lineHeight: 18 },
  bandValue: { color: color.white, fontFamily: font.title, fontSize: 26, lineHeight: 31 },
  status: { color: color.white, fontFamily: font.bold, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 18, overflow: 'hidden' },
});
