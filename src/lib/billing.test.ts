import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAmount, toDecimalString, toPaise } from "./money";
import { billableDays, computeFinalBill, lineNet } from "./billing";

test("parseAmount accepts up to two decimals and rejects everything else", () => {
  assert.equal(parseAmount("1200"), 120000);
  assert.equal(parseAmount("0.1"), 10);
  assert.equal(parseAmount(" 99.99 "), 9999);
  for (const bad of ["", "-5", "1.234", "1e3", "abc", "1,000"]) {
    assert.equal(parseAmount(bad), null, bad);
  }
});

test("toPaise and toDecimalString round-trip without float drift", () => {
  assert.equal(toPaise("0.30"), 30);
  assert.equal(toPaise("-12.05"), -1205);
  assert.equal(toDecimalString(toPaise("0.1") + toPaise("0.2")), "0.30");
  assert.equal(toDecimalString(-5), "-0.05");
});

test("billableDays counts each started 24-hour period, minimum one", () => {
  const admitted = new Date(2026, 11, 1, 22, 0);
  assert.equal(billableDays(admitted, new Date(2026, 11, 2, 10, 0)), 1);
  assert.equal(billableDays(admitted, new Date(2026, 11, 3, 23, 0)), 3);
  assert.equal(billableDays(admitted, admitted), 1);
});

test("computeFinalBill returns payable when advance is less than net", () => {
  const totals = computeFinalBill({ charges: [500000, 20000], doctorCharges: [100000], discount: 20000, advance: 300000 });
  assert.equal(totals.gross, 620000);
  assert.equal(totals.net, 600000);
  assert.equal(totals.payable, 300000);
  assert.equal(totals.refund, 0);
});

test("computeFinalBill returns a refund when advance exceeds net", () => {
  const totals = computeFinalBill({ charges: [100000], doctorCharges: [], discount: 0, advance: 150000 });
  assert.equal(totals.payable, 0);
  assert.equal(totals.refund, 50000);
});

test("computeFinalBill rejects discounts above the total and negative amounts", () => {
  assert.throws(() => computeFinalBill({ charges: [100], doctorCharges: [], discount: 101, advance: 0 }));
  assert.throws(() => computeFinalBill({ charges: [-1], doctorCharges: [], discount: 0, advance: 0 }));
});

test("lineNet rejects discounts above the amount", () => {
  assert.equal(lineNet(1000, 100), 900);
  assert.throws(() => lineNet(1000, 1001));
});
