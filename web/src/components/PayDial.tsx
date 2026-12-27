import { useState } from "react";
import { halvings, poolShare } from "../lib/pay";

const BEFORE = 128;
const SMALLEST = 8;

export function PayDial() {
  const [after, setAfter] = useState(64);
  const earned = halvings(BEFORE, after);
  const share = Math.round(poolShare(earned) * 100);
  return (
    <div className="pay">
      <div className="pay-bars" aria-hidden>
        {Array.from({ length: BEFORE }, (_, index) => <i key={index} className={index < after ? "" : "gone"} />)}
      </div>
      <label className="pay-slider">
        <span>Best known program: {BEFORE} tokens. Yours: <b>{after}</b></span>
        <input type="range" min={SMALLEST} max={BEFORE} value={BEFORE + SMALLEST - after} onChange={(event) => setAfter(BEFORE + SMALLEST - Number(event.target.value))} aria-label="Tokens removed" aria-valuetext={`${after} tokens`} />
      </label>
      <div className="pay-split" role="img" aria-label={`You earn ${share}% of the miners' share. ${100 - share}% is burned.`}>
        <span className="pay-you" style={{ flexGrow: Math.max(share, 0.001) }}>{share >= 12 && <b>You {share}%</b>}</span>
        <span className="pay-burn" style={{ flexGrow: Math.max(100 - share, 0.001) }}>{share <= 85 && <b>Burned {100 - share}%</b>}</span>
      </div>
    </div>
  );
}
