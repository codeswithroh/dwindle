import { ArrowsClockwise, Robot, Scissors, Terminal, type Icon } from "@phosphor-icons/react";
import { useState } from "react";
import { Link } from "wouter";
import { REPOSITORY } from "../lib/site";
import { Command } from "./Command";

interface Way {
  name: string;
  icon: Icon;
  line: string;
  command: string;
}

const SETUP = `git clone ${REPOSITORY}\ncd dwindle/subnet && ./setup.sh`;
const AGENT = JSON.stringify({ mcpServers: { dwindle: { command: "/path/to/dwindle/subnet/.venv/bin/dwindle", args: ["agent", "--wallet", "<name>"] } } }, null, 2);

const WAYS: Way[] = [
  { name: "By hand", icon: Terminal, line: "Write a smaller program in your editor. The miner checks it here first, then seals it on chain.", command: `${SETUP}\n.venv/bin/dwindle jobs\n.venv/bin/dwindle mine --wallet <name> <job> smaller.rs` },
  { name: "On autopilot", icon: ArrowsClockwise, line: "One command walks through every open crash and seals whatever it shrinks. Swap in your own solver with --solver.", command: `${SETUP}\n.venv/bin/dwindle hunt --wallet <name>` },
  { name: "With an AI assistant", icon: Robot, line: "Give this to any assistant that speaks MCP. It can list the crashes, read one, check a program and send it.", command: AGENT },
];

export function WaysToMine() {
  const [picked, setPicked] = useState(0);
  const way = WAYS[picked]!;
  return (
    <div className="ways">
      <div className="ways-tabs" role="tablist" aria-label="Ways to mine">
        {WAYS.map(({ name, icon: Mark }, index) => (
          <button key={name} type="button" role="tab" aria-selected={index === picked} onClick={() => setPicked(index)}>
            <Mark size={24} weight={index === picked ? "fill" : "light"} />{name}
          </button>
        ))}
        <Link href="/bench" title="Cut a program in the browser. No wallet needed"><Scissors size={24} weight="light" />In the browser</Link>
      </div>
      <div className="ways-panel" role="tabpanel" key={way.name}>
        <p>{way.line}</p>
        <Command text={way.command} />
      </div>
    </div>
  );
}
