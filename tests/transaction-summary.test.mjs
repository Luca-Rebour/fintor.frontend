import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);

function summary(transactions, baseCurrencyCode) {
  let stateIndex = 0;
  const hooks = {
    useState: (initial) => [stateIndex++ === 0 ? transactions : initial, () => {}],
    useRef: (initial) => ({ current: initial }),
    useMemo: (calculate) => calculate(),
    useEffect() {},
  };
  const source = fs.readFileSync(new URL("../app/tabs/transactions.tsx", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  const module = { exports: {} };
  const load = (name) => {
    if (name === "react") return hooks;
    if (name === "react/jsx-runtime") return require(name);
    if (name === "react-native") return new Proxy({}, { get: (_, key) => key });
    if (name === "react-i18next") return { useTranslation: () => ({ t: (key) => key }) };
    if (name.endsWith("app-theme")) return { useAppTheme: () => ({ colors: {} }) };
    if (name.endsWith("auth.service")) return { getAuthUserSnapshot: () => ({ baseCurrencyCode }) };
    return new Proxy({}, { get: (_, key) => key });
  };
  vm.runInThisContext(`(function(require, module, exports) { ${outputText}\n})`)(load, module, module.exports);
  function find(tree, type) {
    if (!tree || typeof tree !== "object") return undefined;
    if (tree.type === type) return tree;
    return [tree.props?.children].flat(Infinity).map((child) => find(child, type)).find(Boolean);
  }
  const list = find(module.exports.default(), "FlatList");
  return find(list.props.ListHeaderComponent, "TransactionSummaryCards").props;
}

const movement = (amount, transactionType, exchangeRate = 1, currencyCode = "UYU") => ({
  id: `${transactionType}-${amount}`, amount, transactionType, exchangeRate, currencyCode,
  date: new Date().toISOString(),
});

test("the summary matches peso movements even when they retain an old exchange rate", () => {
  const result = summary([
    movement(584, 0, 40.75), movement(2257, 0), movement(15000, 0),
    movement(600, 0), movement(5370, 0), movement(22, 1, 40.75), movement(120, 1),
  ], "UYU");
  assert.equal(result.monthlyIncome, 23811);
  assert.equal(result.monthlySpending, 142);
  assert.equal(result.balance, 23669);
});

test("foreign currency movements still use their conversion rate", () => {
  const result = summary([movement(100, 0, 40.75, "USD"), movement(75, 1)], "UYU");
  assert.equal(result.monthlyIncome, 4075);
  assert.equal(result.monthlySpending, 75);
  assert.equal(result.balance, 4000);
});
