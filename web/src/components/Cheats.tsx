import { Copy, Ghost, PencilLine, Scissors, Shuffle, UsersThree, type Icon } from "@phosphor-icons/react";
import { useState } from "react";

interface Cheat {
  name: string;
  icon: Icon;
  move: string;
  answer: string;
  verdict: string;
}

const CHEATS: Cheat[] = [
  { name: "The bug swapper", icon: Shuffle, move: "Sends a tiny program that crashes the compiler somewhere else.", answer: "The crash has to be at the same line, inside the same compiler query.", verdict: "crashes somewhere else" },
  { name: "The impostor", icon: Ghost, move: "Finds a different bug that happens to hit the same line.", answer: "Four compiler versions run it. A different bug starts and stops at different versions.", verdict: "behaves like a different bug on other compiler versions" },
  { name: "The forger", icon: PencilLine, move: "Types a fake crash report into a program that never crashes.", answer: "Compilers print your code back in their errors. We only read the lines the compiler wrote itself.", verdict: "does not crash" },
  { name: "The copier", icon: Copy, move: "Copies another miner's sealed entry off the chain.", answer: "Every entry is locked until the round closes and names its owner inside.", verdict: "payload was sealed by another miner" },
  { name: "The golfer", icon: Scissors, move: "Strips spaces and comments and calls it smaller.", answer: "Size is counted in tokens. Spaces and comments are already worth nothing.", verdict: "not smaller than the best known program" },
  { name: "The crowd", icon: UsersThree, move: "Sends one answer from ten identities.", answer: "Only the smallest, earliest entry on each crash is paid. The other nine get nothing.", verdict: "beaten by a smaller or earlier entry" },
];

export function Cheats() {
  const [open, setOpen] = useState(0);
  const cheat = CHEATS[open]!;
  return (
    <div className="cheats">
      <div className="cheat-tabs" role="tablist" aria-label="Ways to cheat">
        {CHEATS.map(({ name, icon: Mark }, index) => (
          <button key={name} role="tab" type="button" aria-selected={index === open} onClick={() => setOpen(index)} onPointerEnter={(event) => event.pointerType === "mouse" && setOpen(index)}>
            <Mark size={26} weight={index === open ? "fill" : "light"} />
            <span>{name}</span>
          </button>
        ))}
      </div>
      <div className="cheat-panel" role="tabpanel" key={cheat.name}>
        <p className="cheat-move">{cheat.move}</p>
        <p className="cheat-answer">{cheat.answer}</p>
        <p className="cheat-verdict"><span>0</span>{cheat.verdict}</p>
      </div>
    </div>
  );
}
