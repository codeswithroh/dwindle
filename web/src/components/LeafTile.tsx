import { useMemo } from "react";
import { Link } from "wouter";
import { align } from "../lib/align";
import { layout } from "../lib/layout";
import { tokenize } from "../lib/lexer";
import { jobName, type Job } from "../lib/jobs";
import type { Best } from "../lib/ledger";

const COLUMNS = 44;
const ROW = 9;
const PAD = 30;
const TONES = ["ink", "slate", "rust", "mist"] as const;

export function LeafTile({ job, best, index }: { job: Job; best: Best; index: number }) {
  const bars = useMemo(() => {
    const strands = align([tokenize(job.source, job), tokenize(best.source, job)]);
    const versions = [0, 1].map((stage) => layout(strands.filter((s) => s.stages[stage] !== null).map((s) => s.text), COLUMNS));
    return strands.flatMap((strand, key) => {
      const [from, to] = strand.stages;
      if (from === null || from === undefined) return [];
      const start = versions[0]![from]!;
      const end = to === null || to === undefined ? null : versions[1]![to]!;
      return [{ key, start, end, length: strand.text.length }];
    });
  }, [job, best]);
  const height = Math.max(26, ...bars.map((bar) => bar.start.line + 3)) * ROW;

  return (
    <Link href={`/bench/${job.id}`} className={`leaf leaf-${index % 2 ? "b" : "a"} tone-${TONES[index % TONES.length]}`} aria-label={`Open crash ${jobName(job)}`}>
      <svg viewBox={`0 0 ${COLUMNS * 5 + 2 * PAD} ${height}`} preserveAspectRatio="xMinYMin slice" aria-hidden>
        {bars.map(({ key, start, end, length }) => (
          <rect
            key={key}
            className={end ? "bar-kept" : "bar-cut"}
            x={PAD + start.column * 5}
            y={PAD + 8 + start.line * ROW}
            width={length * 5 - 1.5}
            height={5}
            rx={2.5}
            style={end ? { "--dx": `${(end.column - start.column) * 5}px`, "--dy": `${(end.line - start.line) * ROW}px` } as React.CSSProperties : { "--fall": `${20 + (key % 7) * 9}px` } as React.CSSProperties}
          />
        ))}
      </svg>
      <span className="leaf-count"><b>{job.start_tokens}</b><i>{best.tokens}</i></span>
    </Link>
  );
}
