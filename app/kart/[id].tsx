import { useLocalSearchParams } from 'expo-router';
import { useRef } from 'react';
import { View, type HostInstance } from 'react-native';
import { BetSlip, opinion } from '../../src/BetSlip';
import { nameOf, other, toIso, winner } from '../../src/domain';
import { shareCard } from '../../src/shareCard';
import { SignatureView } from '../../src/Signature';
import { useStore } from '../../src/store';
import { color, font } from '../../src/theme';
import { dative, formatDate } from '../../src/turkce';
import { Button, Problem, Screen, T, useTask } from '../../src/ui';

/** Gruba atılacak resim. Okuyan üçüncü kişi olduğu için "sen" demez, adları yazar. */
export default function Card() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { bets } = useStore();
  const card = useRef<HostInstance>(null);
  const { busy, problem, run } = useTask();

  const bet = bets.find((b) => b.id === id);
  if (!bet?.b) {
    return <Screen title="İddia kartı"><T>Kart, iki taraf da imzalayınca hazır olur.</T></Screen>;
  }

  const a = nameOf(bet, 'a');
  const b = nameOf(bet, 'b');
  const won = winner(bet);
  const loser = won && nameOf(bet, other(won));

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
      <View ref={card} collapsable={false} style={{ backgroundColor: color.pink, padding: 20, gap: 16 }}>
        <T style={{ fontFamily: font.title, fontSize: 24, lineHeight: 30 }}>Sözüm Söz</T>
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
        <T kind="strong">
          {!won ? `${formatDate(toIso(new Date(bet.b.signedAt)))} günü imzalandı.`
            : bet.paidAt ? `${loser} sözünü tuttu.`
            : `${loser}, ${dative(nameOf(bet, won))} borçlu.`}
        </T>
      </View>
    </Screen>
  );
}
