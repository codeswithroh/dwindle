import subnet from "../data/subnet.json";
import type { Award, Round } from "./ledger";
import { halvings, poolShare } from "./pay";

const ENDPOINT = "wss://test.finney.opentensor.ai:443";
const PALLET = "0x658faa385070e074c85bf6b568cf0555";
const WEIGHTS = `${PALLET}a1e7036061f484bc3048a64b64e35ec4`;
const KEYS = `${PALLET}9f99a2ce711f3a31b2fc05604c93f179`;
const FULL_WEIGHT = 65_535;
const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const KEY_HEX_LENGTH = 64;

export const BLOCK_SECONDS = 12;

export interface Clock {
  block: number;
  round: number;
  closes: number;
  opens: number;
}

export type WeightRow = Map<number, number>;

function u16(value: number): string {
  return [value & 255, value >> 8].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function littleEndian(hex: string): number {
  return parseInt(hex.match(/../g)!.reverse().join(""), 16);
}

export function decodeWeights(hex: string | null): WeightRow {
  const body = (hex ?? "0x00").slice(2);
  const pairs = body.length % 8 === 2 ? body.slice(2) : body.slice(4);
  return new Map((pairs.match(/.{8}/g) ?? []).map((pair) => [littleEndian(pair.slice(0, 4)), littleEndian(pair.slice(4))]));
}

export function publicKey(address: string): string {
  const value = [...address].reduce((sum, character) => sum * 58n + BigInt(ALPHABET.indexOf(character)), 0n);
  return value.toString(16).padStart(KEY_HEX_LENGTH + 6, "0").slice(2, 2 + KEY_HEX_LENGTH);
}

export function clockAt(block: number): Clock {
  const round = Math.floor((block - subnet.start_block) / subnet.round_blocks);
  const opens = subnet.start_block + round * subnet.round_blocks;
  return { block, round, opens, closes: opens + subnet.round_blocks - subnet.reveal_gap };
}

export function lastBlockOf(round: Round): number {
  return round.closes + subnet.round_blocks;
}

export function expectedWeights(awards: Award[], uidOf: (miner: string) => number | undefined): WeightRow {
  const earned = new Map<number, number>();
  for (const award of awards) {
    const uid = uidOf(award.miner);
    if (uid !== undefined) earned.set(uid, (earned.get(uid) ?? 0) + halvings(award.before, award.after));
  }
  const everyone = [...earned.values()].reduce((sum, value) => sum + value, 0);
  const row: WeightRow = new Map([...earned].map(([uid, value]) => [uid, Math.floor(FULL_WEIGHT * poolShare(value, everyone))]));
  const rest = FULL_WEIGHT - [...row.values()].reduce((sum, value) => sum + value, 0);
  if (rest > 0) row.set(subnet.burn_uid, rest);
  return row;
}

export function sameWeights(left: WeightRow, right: WeightRow): boolean {
  return left.size === right.size && [...left].every(([uid, weight]) => right.get(uid) === weight);
}

export class Chain {
  private socket = new WebSocket(ENDPOINT);
  private waiting = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();
  private listeners = new Set<(block: number) => void>();
  private next = 0;
  private open = new Promise<void>((resolve, reject) => {
    this.socket.onopen = () => resolve();
    this.socket.onerror = () => reject(new Error("The testnet did not answer"));
  });

  constructor() {
    this.open.catch(() => undefined);
    this.socket.onmessage = ({ data }) => this.receive(JSON.parse(data as string));
    this.socket.onclose = () => this.waiting.forEach(({ reject }) => reject(new Error("The testnet closed the connection")));
  }

  private receive(message: { id?: number; result?: unknown; error?: { message: string }; params?: { result: { number: string } } }) {
    if (message.params) {
      const block = Number(message.params.result.number);
      this.listeners.forEach((listener) => listener(block));
      return;
    }
    const call = this.waiting.get(message.id!);
    this.waiting.delete(message.id!);
    if (message.error) call?.reject(new Error(message.error.message));
    else call?.resolve(message.result);
  }

  private async call<T>(method: string, params: unknown[] = []): Promise<T> {
    await this.open;
    const id = (this.next += 1);
    return new Promise<T>((resolve, reject) => {
      this.waiting.set(id, { resolve: resolve as (value: unknown) => void, reject });
      this.socket.send(JSON.stringify({ id, jsonrpc: "2.0", method, params }));
    });
  }

  async watch(listener: (block: number) => void) {
    this.listeners.add(listener);
    await this.call("chain_subscribeNewHeads");
  }

  async weightsAt(block: number): Promise<{ row: WeightRow; uids: Map<string, number> }> {
    const hash = await this.call<string>("chain_getBlockHash", [block]);
    const row = decodeWeights(await this.call<string | null>("state_getStorage", [WEIGHTS + u16(subnet.netuid) + u16(subnet.burn_uid), hash]));
    const keys = await Promise.all([...row.keys()].map(async (uid) =>
      [((await this.call<string | null>("state_getStorage", [KEYS + u16(subnet.netuid) + u16(uid), hash])) ?? "").slice(2), uid] as const));
    return { row, uids: new Map(keys) };
  }

  close() {
    this.socket.close();
  }
}
