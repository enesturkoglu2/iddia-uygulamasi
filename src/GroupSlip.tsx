import { View } from 'react-native';
import { BetSlip } from './BetSlip';
import { sideOf, type Group } from './group';
import { SignatureView } from './Signature';
import { color } from './theme';
import { T } from './ui';

/** Grubun iddia kağıdı: solda "olur", sağda "olmaz" diyenlerin imzaları. uid verilirse o kişi "Sen" diye yazılır. */
export function GroupSlip({ group, uid, stamp }: { group: Group; uid?: string | null; stamp?: string | null }) {
  return (
    <BetSlip text={group.text} stake={group.stake} date={group.date} sides={[]} stamp={stamp}>
      <View style={{ flexDirection: 'row', gap: 16 }}>
        {[true, false].map((yes) => {
          const people = sideOf(group, yes);
          return (
            <View key={String(yes)} style={{ flex: 1, gap: 12 }}>
              <T kind="label">{yes ? 'Olur diyenler' : 'Olmaz diyenler'}</T>
              {people.map(([id, p]) => (
                <View key={id} style={{ flexDirection: 'row' }}>
                  <SignatureView path={p.signature} name={id === uid ? 'Sen' : p.name} />
                </View>
              ))}
              {people.length ? null : <T style={{ color: color.muted }}>Henüz kimse yok</T>}
            </View>
          );
        })}
      </View>
    </BetSlip>
  );
}
