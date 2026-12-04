import test from "node:test";
import assert from "node:assert/strict";
import { calculateMonthlyCashFlow } from "../services/monthly-cash-flow.ts";

const now = new Date(2026, 10, 24);
const movement = (amount, currencyCode, transactionType = 0, date = new Date(2026, 10, 5).toISOString()) =>
  ({ amount, currencyCode, transactionType, date });

test("transfers never enter cash flow or require exchange quotations", async () => {
  const result = await calculateMonthlyCashFlow([movement(100, "USD"), movement(999, "EUR", 2)], "USD",
    async () => { throw new Error("Transfers must not request a rate"); }, now);
  assert.deepEqual(result, { totalIncome: 100, totalExpenses: 0 });
});

test("converts USD and UYU before adding and requests each foreign rate once", async () => {
  const calls = [];
  const totals = await calculateMonthlyCashFlow([
    movement(100, "USD"), movement(4000, "UYU"), movement(2000, " uyu ", 1), movement(10, "USD", 1),
  ], "usd", async (source, target) => { calls.push([source, target]); return 0.025; }, now);
  assert.deepEqual(totals, { totalIncome: 200, totalExpenses: 60 });
  assert.deepEqual(calls, [["UYU", "USD"]]);
});

test("base currency changes recompute conversion in the correct direction", async () => {
  assert.deepEqual(await calculateMonthlyCashFlow([movement(100, "USD"), movement(1000, "UYU")],
    "UYU", async (source, target) => {
      assert.deepEqual([source, target], ["USD", "UYU"]); return 40;
    }, now), { totalIncome: 5000, totalExpenses: 0 });
});

test("same currency needs no quotation, regardless of stored rate", async () => {
  assert.deepEqual(await calculateMonthlyCashFlow([{ ...movement(50, "USD"), exchangeRate: 40 }], "USD",
    async () => { throw new Error("Must not request a quotation"); }, now), { totalIncome: 50, totalExpenses: 0 });
});

test("foreign currency uses a real quotation even if the old client stored 1", async () => {
  assert.deepEqual(await calculateMonthlyCashFlow([{ ...movement(4000, "UYU"), exchangeRate: 1 }],
    "USD", async () => 0.025, now), { totalIncome: 100, totalExpenses: 0 });
});

test("only the current local calendar month contributes", async () => {
  assert.deepEqual(await calculateMonthlyCashFlow([
    movement(10, "USD", 0, new Date(2026, 10, 1).toISOString()),
    movement(20, "USD", 1, new Date(2026, 10, 30, 23, 59).toISOString()),
    movement(999, "EUR", 0, new Date(2026, 9, 31).toISOString()),
    movement(999, "EUR", 0, new Date(2025, 10, 5).toISOString()),
    movement(999, "EUR", 0, "invalid"),
  ], "USD", async () => { throw Error("No foreign movements this month"); }, now),
  { totalIncome: 10, totalExpenses: 20 });
});

test("empty month has zero totals", async () => {
  assert.deepEqual(await calculateMonthlyCashFlow([], "USD", async () => null, now),
    { totalIncome: 0, totalExpenses: 0 });
});

for (const rate of [null, 0, -1, NaN, Infinity]) {
  test(`invalid or missing quotation ${rate} does not produce a partial total`, async () => {
    assert.equal(await calculateMonthlyCashFlow([movement(100, "USD"), movement(50, "EUR")],
      "USD", async () => rate, now), null);
  });
}

test("quotation failure returns unavailable", async () => {
  assert.equal(await calculateMonthlyCashFlow([movement(10, "EUR")], "USD",
    async () => { throw new Error("Offline"); }, now), null);
});

test("unknown currency or non-finite amount does not become a fake zero", async () => {
  assert.equal(await calculateMonthlyCashFlow([movement(10, "")], "USD", async () => 1, now), null);
  assert.equal(await calculateMonthlyCashFlow([movement(Infinity, "USD")], "USD", async () => 1, now), null);
  assert.equal(await calculateMonthlyCashFlow([], "", async () => 1, now), null);
});
