import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "vitest";
import { align } from "./align";
import { decodeWeights, expectedWeights, publicKey, sameWeights } from "./chain";
import type { Ledger } from "./ledger";
import { render } from "./layout";
import { tokenize } from "./lexer";

const DATA = "../subnet/tests/data";
const sources = readdirSync(DATA).map((file) => readFileSync(`${DATA}/${file}`, "utf8"));
const tricky = ["fn f<'a>(x: &'a u8, y: &'a u8) {}", 'r"\\" ; x', "/* /* n */ fn */ x", "/// doc\nx", "1.5e3 + 0..2", "let c = 'x'; '\\n'"];

test.each([...sources, ...tricky])("matches the validator's lexer", (source) => {
  const script = "import sys,json; from dwindle.lexer import tokenize; print(json.dumps(tokenize(sys.stdin.read())))";
  const python = process.env.PYTHON ?? "python3";
  const expected = JSON.parse(execFileSync(python, ["-c", script], { input: source, cwd: "../subnet", encoding: "utf8" })) as string[];
  expect(tokenize(source)).toEqual(expected);
});

test.each(sources)("layout keeps every token", (source) => {
  const tokens = tokenize(source);
  expect(tokenize(render(tokens))).toEqual(tokens);
});

test("alignment replays each version", () => {
  const versions = [["a", "b", "c", "d"], ["a", "c"], ["a", "x", "c"]];
  const strands = align(versions);
  versions.forEach((version, stage) => {
    expect(strands.filter((s) => s.stages[stage] !== null).map((s) => s.text)).toEqual(version);
  });
});

test("the site and the validator use the same settings", () => {
  expect(JSON.parse(readFileSync("src/data/subnet.json", "utf8"))).toEqual(JSON.parse(readFileSync("../subnet/data/subnet.json", "utf8")));
});

test("weights are recomputed exactly as the chain stores them", () => {
  const ledger = JSON.parse(readFileSync("src/data/ledger.json", "utf8")) as Ledger;
  const round = ledger.rounds.find(({ index }) => index === 3)!;
  const seats = new Map([["5F9iyAz6aNnpBCaztzf2vkWqNFzmConWktzbqP6MMvpzPqdg", 1], ["5FpS5qU9tKN6NNMaTjzPxcPHv8Fhfrj6djnCfcUekfEz4fy5", 2]]);
  expect(sameWeights(expectedWeights(round.awards, (miner) => seats.get(miner)), decodeWeights("0x0c000001000100feb40200004b"))).toBe(true);
});

test("addresses decode to the public key on chain", () => {
  expect(publicKey("5CD2qisqrrNqyjhH6PacuyCcFxv2wKTaPvWWkMkNwqwWEmzm")).toBe("0659de378d90b0d745db98d7f8c1d56f7c2d33e39b30cb6106a0fcce6e61cc24");
});
