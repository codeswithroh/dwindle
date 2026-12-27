import { useState } from "react";
import { minerName, type Award, type Ledger } from "../lib/ledger";
import { FULL_BUDGET_HALVINGS } from "../lib/pay";

const RADIUS = 84;
const LENGTH = 2 * Math.PI * RADIUS;
const GAP = 4;
const TONES = ["var(--rust)", "var(--ink)", "var(--slate)", "#e59a7c", "#9aa0b2"];

export function ShareRing({ awards, ledger }: { awards: Award[]; ledger: Ledger }) {
  const [near, setNear] = useState<string | null>(null);
  const totals = new Map<string, number>();
  for (const award of awards) totals.set(award.miner, (totals.get(award.miner) ?? 0) + award.halvings);
  const pool = Math.max([...totals.values()].reduce((sum, value) => sum + value, 0), FULL_BUDGET_HALVINGS);
  const slices = [...totals].sort((a, b) => b[1] - a[1]).map(([miner, earned], index) => ({ miner, share: earned / pool, tone: TONES[index % TONES.length]! }));
  const paid = slices.reduce((sum, slice) => sum + slice.share, 0);
  const shown = slices.find((slice) => slice.miner === near);
  let offset = 0;
  return (
    <figure className="ring">
      <svg viewBox="0 0 200 200" role="img" aria-label={`${Math.round(paid * 100)}% paid to miners, the rest burned`}>
        <circle cx="100" cy="100" r={RADIUS} className="ring-burn" />
        {slices.map(({ miner, share, tone }) => {
          const start = offset;
          offset += share * LENGTH;
          return (
            <circle
              key={miner} cx="100" cy="100" r={RADIUS} stroke={tone} className={near && near !== miner ? "is-dim" : ""}
              strokeDasharray={`${Math.max(1, share * LENGTH - GAP)} ${LENGTH}`} strokeDashoffset={-start}
              onPointerEnter={() => setNear(miner)} onPointerLeave={() => setNear(null)}
            ><title>{minerName(miner, ledger)}</title></circle>
          );
        })}
      </svg>
      <figcaption><b>{Math.round((shown?.share ?? paid) * 100)}%</b>{shown ? minerName(shown.miner, ledger) : "paid out"}</figcaption>
    </figure>
  );
}
