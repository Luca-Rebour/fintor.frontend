import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

function serviceWithTransport(apiPost) {
  const module = { exports: {} };
  const source = fs.readFileSync(new URL("../services/recurringTransactions.service.ts", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const load = (name) => {
    if (name === "./api.client") return { apiPost, apiGet: async () => [], apiPut: apiPost };
    if (name === "./transactions.service") return { getTransactionsData: async () => [] };
    if (name === "./goals.service") return { invalidateGoalsCache() {} };
    if (name === "./auth.service") return { getAuthUserSnapshot: () => ({ baseCurrencyCode: "USD" }) };
    if (name === "./currencies.service") return { getExchangeRateForCurrencies: async () => { throw new Error("Client must not fetch payment rates"); } };
    throw new Error(`Unexpected dependency ${name}`);
  };
  vm.runInThisContext(`(function(require, module, exports) { ${outputText}\n})`)(load, module, module.exports);
  return module.exports;
}

test("creating a recurring payment preserves the selected currency independently of its account", async () => {
  let sent;
  const service = serviceWithTransport(async (_, payload) => { sent = payload; return {}; });
  await service.createRecurringTransaction({ name: "Netflix", amount: 15, currencyCode: " usd ", description: "Monthly", accountId: "uyu-account", categoryId: "tv", transactionType: 1, frequency: 3, startDate: "2026-12-02", endDate: "2027-12-02" });
  assert.equal(sent.currencyCode, "USD");
  assert.equal(sent.amount, 15);
  assert.equal(sent.accountId, "uyu-account");
});

test("an omitted or cleared end date is sent as null while an explicit end date is preserved", async () => {
  const sent = [];
  const service = serviceWithTransport(async (_, payload) => { sent.push(payload); return {}; });
  const input = { name: "Netflix", amount: 15, description: "Monthly", accountId: "account", categoryId: "tv", transactionType: 1, frequency: 3, startDate: "2026-12-02" };
  await service.createRecurringTransaction(input);
  await service.createRecurringTransaction({ ...input, endDate: "" });
  await service.createRecurringTransaction({ ...input, endDate: "2027-05-31" });
  assert.deepEqual(sent.map((payload) => payload.endDate), [null, null, "2027-05-31"]);
});

test("quote requests send manual rates separately and preserve server conversion", async () => {
  const calls = [];
  const quote = { id: "quote", amount: 600, originalAmount: 15, conversionRate: 40, reportingRate: 0.025, currencyCode: "UYU" };
  const service = serviceWithTransport(async (path, payload) => { calls.push({ path, payload }); return quote; });
  assert.equal(await service.quotePendingRecurringApproval("pending", { conversionRate: 40, reportingRate: 0.025 }), quote);
  assert.deepEqual(calls, [{ path: "/pending-approval-transactions/pending/quote", payload: { conversionRate: 40, reportingRate: 0.025 } }]);
});

test("payment confirms the exact quoted id without sending a client converted amount", async () => {
  let sent;
  const service = serviceWithTransport(async (path, payload) => { sent = { path, payload }; });
  await service.confirmPendingRecurringPayment("pending", "quote", "2026-12-02");
  assert.deepEqual(sent, { path: "/pending-approval-transactions/pending/approve-payment", payload: { quoteId: "quote", transactionDate: "2026-12-02" } });
});

test("provider errors reach the payment dialog", async () => {
  const failure = new Error("Unavailable");
  const service = serviceWithTransport(async () => { throw failure; });
  await assert.rejects(service.quotePendingRecurringApproval("pending"), (error) => error === failure);
});

function conversionForm(quotePendingRecurringApproval) {
  const slots = [];
  let cursor = 0, quoteId = null;
  const effects = [];
  const react = {
    useState(initial) { const index = cursor++; if (!(index in slots)) slots[index] = initial; return [slots[index], (next) => { slots[index] = next; }]; },
    useRef(initial) { const index = cursor++; return slots[index] ??= { current: initial }; },
    useEffect(fn, deps) { const index = cursor++; if (!slots[index]) { slots[index] = deps; effects.push(fn); } },
  };
  const module = { exports: {} };
  const source = fs.readFileSync(new URL("../components/recurring/RecurringPaymentConversion.tsx", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
  const load = (name) => {
    if (name === "react") return react;
    if (name === "react/jsx-runtime") return require(name);
    if (name === "react-native") return { ActivityIndicator: "ActivityIndicator", Pressable: "Pressable", Text: "Text", TextInput: "TextInput", View: "View" };
    if (name === "react-i18next") return { useTranslation: () => ({ t: (key) => key }) };
    if (name.endsWith("recurringTransactions.service")) return { quotePendingRecurringApproval };
    if (name.endsWith("auth.service")) return { getAuthUserSnapshot: () => ({ baseCurrencyCode: "UYU" }) };
    if (name.endsWith("resolve-api-error-message")) return { resolveApiErrorMessage: () => "Unavailable" };
    throw new Error(name);
  };
  vm.runInThisContext(`(function(require, module, exports) { ${outputText}\n})`)(load, module, module.exports);
  function render() {
    cursor = 0;
    return module.exports.RecurringPaymentConversion({ approval: { id: "pending", amount: 15, currencyCode: "USD", accountCurrencyCode: "UYU" }, disabled: false, onQuoteChange: (id) => { quoteId = id; } });
  }
  render(); effects.forEach((effect) => effect());
  return { render, quoteId: () => quoteId };
}

function find(tree, predicate) {
  if (!tree || typeof tree !== "object") return undefined;
  if (predicate(tree)) return tree;
  return [tree.props?.children].flat(Infinity).map((node) => find(node, predicate)).find(Boolean);
}
const field = (tree, label) => find(tree, (node) => node.type === "TextInput" && node.props.accessibilityLabel === label);
const recalculate = (tree) => find(tree, (node) => node.type === "Pressable");
const flush = () => new Promise(setImmediate);
const quote = { id: "quote-1", amount: 600, conversionRate: 40, currencyCode: "UYU", reportingRate: 1, reportingCurrencyCode: "UYU", rateDate: "2026-12-02" };

test("changing the final amount invalidates confirmation until the server requotes", async () => {
  const overrides = [];
  const form = conversionForm(async (_, input) => { overrides.push(input); return { ...quote, id: `quote-${overrides.length}`, amount: input.conversionRate ? 620 : 600 }; });
  await flush();
  assert.equal(form.quoteId(), "quote-1");
  field(form.render(), "recurring.payment.accountAmount").props.onChangeText("620");
  assert.equal(form.quoteId(), null);
  await recalculate(form.render()).props.onPress();
  await flush();
  assert.equal(overrides[1].conversionRate, 620 / 15);
  assert.equal(form.quoteId(), "quote-2");
  assert.equal(field(form.render(), "recurring.payment.accountAmount").props.value, "620.00");
});

test("manual rate recovers from an unavailable provider and invalid input cannot confirm", async () => {
  let calls = 0;
  const form = conversionForm(async (_, input) => { calls++; if (!input.conversionRate) throw new Error("offline"); return quote; });
  await flush();
  assert.equal(form.quoteId(), null);
  field(form.render(), "recurring.payment.rate").props.onChangeText("40");
  recalculate(form.render()).props.onPress();
  await flush();
  assert.equal(form.quoteId(), "quote-1");
  field(form.render(), "recurring.payment.rate").props.onChangeText("0");
  recalculate(form.render()).props.onPress();
  await flush();
  assert.equal(form.quoteId(), null);
  assert.equal(calls, 2);
});
