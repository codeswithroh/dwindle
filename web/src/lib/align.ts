export interface Strand {
  text: string;
  stages: (number | null)[];
}

function commonPairs(left: string[], right: string[]): [number, number][] {
  const rows = left.length + 1;
  const columns = right.length + 1;
  const table = new Uint16Array(rows * columns);
  for (let i = left.length - 1; i >= 0; i -= 1) {
    for (let j = right.length - 1; j >= 0; j -= 1) {
      table[i * columns + j] = left[i] === right[j]
        ? table[(i + 1) * columns + j + 1]! + 1
        : Math.max(table[(i + 1) * columns + j]!, table[i * columns + j + 1]!);
    }
  }
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < left.length && j < right.length; ) {
    if (left[i] === right[j]) pairs.push([i++, j++]);
    else if (table[(i + 1) * columns + j]! >= table[i * columns + j + 1]!) i += 1;
    else j += 1;
  }
  return pairs;
}

function addStage(strands: Strand[], tokens: string[], stage: number): Strand[] {
  const pairs = commonPairs(strands.map((strand) => strand.text), tokens);
  const merged: Strand[] = [];
  let left = 0;
  let right = 0;
  const flush = (untilLeft: number, untilRight: number) => {
    while (left < untilLeft) merged.push({ ...strands[left]!, stages: [...strands[left++]!.stages, null] });
    while (right < untilRight) merged.push({ text: tokens[right]!, stages: [...Array<null>(stage).fill(null), right++] });
  };
  for (const [i, j] of pairs) {
    flush(i, j);
    merged.push({ text: tokens[j]!, stages: [...strands[left++]!.stages, right++] });
  }
  flush(strands.length, tokens.length);
  return merged;
}

export function align(versions: string[][]): Strand[] {
  return versions.reduce<Strand[]>(addStage, []);
}
