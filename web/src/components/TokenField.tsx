import { useMemo, type CSSProperties } from "react";
import type { Strand } from "../lib/align";
import { layout, type Placed } from "../lib/layout";

interface Props {
  strands: Strand[];
  stage: number;
  columns?: number;
  weight: number;
}

function stagePositions(strands: Strand[], stages: number, columns: number): Placed[][] {
  return Array.from({ length: stages }, (_, stage) =>
    layout(strands.filter((strand) => strand.stages[stage] !== null).map((strand) => strand.text), columns));
}

export function TokenField({ strands, stage, columns = 56, weight }: Props) {
  const stages = strands[0]?.stages.length ?? 0;
  const placed = useMemo(() => stagePositions(strands, stages, columns), [strands, stages, columns]);
  const heights = placed.map((version) => (version.at(-1)?.line ?? 0) + 1);
  const style = { "--lines": heights[stage] ?? 1, "--columns": columns, fontWeight: weight } as CSSProperties;

  return (
    <div className="token-field" style={style}>
      {strands.map((strand, index) => {
        const here = strand.stages[stage] ?? null;
        const nearest = here !== null ? stage : strand.stages.findIndex((position) => position !== null);
        const spot = placed[nearest]![strand.stages[nearest]!]!;
        const isNew = strand.stages[0] === null;
        return (
          <span
            key={index}
            className={`token ${here === null ? "is-cut" : ""} ${isNew ? "is-new" : ""}`}
            style={{ "--x": spot.column, "--y": spot.line, transitionDelay: `${(index % 23) * 14}ms` } as CSSProperties}
            aria-hidden={here === null}
          >
            {strand.text}
          </span>
        );
      })}
    </div>
  );
}
