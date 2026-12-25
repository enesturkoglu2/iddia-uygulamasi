import { BetSlip, Sides, type Stamp } from './BetSlip';
import { sideOf, type Group } from './group';

/** Grubun iddia kağıdı. uid verilirse o kişi "Sen" diye yazılır. */
export function GroupSlip({ group, uid, stamp }: { group: Group; uid?: string | null; stamp?: Stamp | null }) {
  return (
    <BetSlip text={group.text} stake={group.stake} date={group.date} stamp={stamp}>
      <Sides
        columns={[true, false].map((yes) => ({
          yes,
          title: yes ? 'Olur diyenler' : 'Olmaz diyenler',
          signers: sideOf(group, yes).map(([id, p]) => ({ id, name: id === uid ? 'Sen' : p.name, signature: p.signature })),
        }))}
      />
    </BetSlip>
  );
}
