import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "vitest";
import { align } from "./align";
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
