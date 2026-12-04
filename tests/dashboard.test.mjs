import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));

// Run the actual service and mapper with only the HTTP transport replaced.
// Transpiling in memory avoids importing Expo's native token storage in Node.
function dashboardWithTransport(apiGet, entry = "services/dashboard.service.ts") {
  const modules = new Map();
  function load(file) {
    if (modules.has(file)) return modules.get(file).exports;
    const module = { exports: {} };
    modules.set(file, module);
    const source = fs.readFileSync(file, "utf8");
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    const require = (specifier) => {
      if (specifier === "./api.client") return { apiGet };
      if (!specifier.startsWith(".")) throw new Error(`Unexpected dependency: ${specifier}`);
      return load(path.resolve(path.dirname(file), `${specifier}.ts`));
    };
    vm.runInThisContext(`(function(require, module, exports) { ${outputText}\n})`, { filename: file })(require, module, module.exports);
    return module.exports;
  }
  return load(path.join(root, entry));
}

const row = (daysAgo, totalExpense) => ({
  daysAgo, totalBalance: 100 - totalExpense, totalIncome: 100, totalExpense,
  categorySpending: [{ categoryId: "food", categoryName: "Food", categoryColor: "#123456", total: totalExpense }],
  categoryEarning: [],
});

test("dashboard requests the real report endpoint and preserves each period", async () => {
  const calls = [];
  const service = dashboardWithTransport(async (url) => {
    calls.push(url);
    return [row(365, 40), row(7, 10), row(182, 30), row(30, 20)];
  });
  const result = await service.getDashboardData();
  assert.deepEqual(calls, ["/reports/overview"]);
  assert.deepEqual(Object.values(result).map((item) => item.totalExpense), [10, 20, 30, 40]);
  assert.equal(result[30].categorySpending[0].categoryColor, "#123456");
});

test("missing periods do not borrow another period's amounts", async () => {
  const result = await dashboardWithTransport(async () => [row(7, 55)]).getDashboardData();
  assert.equal(result[7].totalExpense, 55);
  assert.equal(result[30].totalExpense, 0);
  assert.deepEqual(result[30].categorySpending, []);
});

test("genuinely empty reports return empty periods without sample data", async () => {
  const result = await dashboardWithTransport(async () => []).getDashboardData();
  for (const period of Object.values(result)) {
    assert.equal(period.totalIncome, 0);
    assert.equal(period.totalExpense, 0);
    assert.deepEqual(period.categorySpending, []);
  }
});

test("HTTP and network errors reach the UI without mock or zero fallbacks", async () => {
  for (const status of [0, 401, 500]) {
    const failure = { status, message: "Report failed" };
    await assert.rejects(dashboardWithTransport(async () => { throw failure; }).getDashboardData(),
      (error) => error === failure);
  }
});

test("malformed report payloads fail rather than showing an empty success", async () => {
  for (const payload of [null, {}, "invalid"]) {
    await assert.rejects(dashboardWithTransport(async () => payload).getDashboardData(), /Invalid overview response/);
  }
});

test("reports map income and expenses independently for every period", async () => {
  const apiGet = async () => [7, 30, 182, 365].map((days) => ({
    ...row(days, days),
    categoryEarning: [
      { categoryName: "Salary", categoryColor: "#abcdef", total: days * 10 },
      { categoryName: "Refund", categoryColor: "#123456", total: 5 },
      { categoryName: "Empty", total: 0 },
    ],
  }));
  const service = dashboardWithTransport(apiGet, "services/reports.service.ts");
  const dataset = await service.getOverviewDataset();
  for (const days of [7, 30, 182, 365]) {
    const income = service.mapOverviewSpendingToChartData(dataset[days], "income");
    assert.deepEqual(income.map((item) => item.category), ["Salary", "Refund"]);
    assert.equal(income[0].amount, days * 10);
    assert.equal(income[0].color, "#abcdef");
    const expenses = service.mapOverviewSpendingToChartData(dataset[days]);
    assert.deepEqual(expenses.map((item) => item.category), ["Food"]);
    assert.equal(expenses[0].amount, days);
  }
});

test("income reports stay empty when the period only has expenses", () => {
  const service = dashboardWithTransport(async () => [], "services/reports.service.ts");
  assert.deepEqual(service.mapOverviewSpendingToChartData(row(30, 50), "income"), []);
});
