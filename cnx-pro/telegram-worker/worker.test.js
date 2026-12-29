import test from "node:test";
import assert from "node:assert/strict";
import { parseCnxAlert, readLimitedText } from "./worker.js";

test("parses ordinary CNX alerts without ambiguous whitespace patterns", () => {
  const alert = parseCnxAlert("CNX PRO v3 LONG | US100 | 15 | Entry 29789.85 | SL 29714.20 | Score 5/7");
  assert.equal(alert?.direction, "LONG");
  assert.equal(alert?.entry, "29789.85");
  assert.equal(alert?.score, "5/7");
});

test("malformed long headers and fields are rejected safely", () => {
  const hostile = `${"A".repeat(20_000)}${" ".repeat(20_000)}NOPE | US100 | 15 | ${"ENTRY ".repeat(20_000)}x`;
  assert.equal(parseCnxAlert(hostile), null);
});

test("request bodies are bounded while streaming", async () => {
  const small = new Request("https://worker.test", { method: "POST", body: "signal" });
  assert.equal(await readLimitedText(small, 16), "signal");
  const large = new Request("https://worker.test", { method: "POST", body: "x".repeat(100) });
  assert.equal(await readLimitedText(large, 16), null);
});