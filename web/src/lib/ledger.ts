import { useEffect, useState } from "react";
import snapshot from "../data/ledger.json";
import { jobs, type Job } from "./jobs";

export interface Award {
  job_id: string;
  miner: string;
  before: number;
  after: number;
  halvings: number;
  source: string;
}

export interface Round {
  index: number;
  closes: number;
  awards: Award[];
  refused: { miner: string; reason: string }[];
  results: { job: string; miner: string; tokens: number; reason: string }[];
}

export interface Ledger {
  best: Record<string, { tokens: number; miner: string; source: string }>;
  rounds: Round[];
  netuid?: number;
  names?: Record<string, string>;
}

export interface Best {
  tokens: number;
  source: string;
  miner: string | null;
}

const LIVE_LEDGER = "https://raw.githubusercontent.com/codeswithroh/dwindle/ledger/ledger.json";
export const bundled = snapshot as Ledger;

export function useLedger() {
  const [state, setState] = useState<{ ledger: Ledger; live: boolean; loading: boolean }>({ ledger: bundled, live: false, loading: true });
  useEffect(() => {
    const controller = new AbortController();
    fetch(LIVE_LEDGER, { signal: controller.signal })
      .then((response) => (response.ok ? (response.json() as Promise<Ledger>) : Promise.reject(new Error("offline"))))
      .then((ledger) => setState({ ledger, live: true, loading: false }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ ledger: bundled, live: false, loading: false });
      });
    return () => controller.abort();
  }, []);
  return state;
}

export function bestFor(job: Job, ledger: Ledger): Best {
  const best = ledger.best[job.id];
  return best ?? { tokens: job.baseline_tokens, source: job.baseline_source, miner: null };
}

export function minerName(address: string, ledger: Ledger): string {
  return ledger.names?.[address] ?? `${address.slice(0, 5)}…${address.slice(-4)}`;
}

export function byMostSaved(ledger: Ledger): Job[] {
  const saved = (job: Job) => job.baseline_tokens / bestFor(job, ledger).tokens;
  return [...jobs].sort((a, b) => saved(b) - saved(a) || b.start_tokens - a.start_tokens);
}
