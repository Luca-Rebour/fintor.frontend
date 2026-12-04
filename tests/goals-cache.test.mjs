import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
function setup(transport) {
  const modules = new Map();
  let authObserver;
  let now = 0;
  function load(file) {
    if (modules.has(file)) return modules.get(file).exports;
    const module = { exports: {} };
    modules.set(file, module);
    const { outputText } = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    const require = (name) => {
      if (name === "./api.client") return transport;
      if (name === "./auth.service") return { subscribeToAuthUser(observer) { authObserver = observer; observer({ id: "user-1" }); } };
      return load(path.resolve(path.dirname(file), `${name}.ts`));
    };
    vm.runInNewContext(`(function(require, module, exports) { ${outputText}\n})`, {
      Date: class extends Date { static now() { return now; } },
    })(require, module, module.exports);
    return module.exports;
  }
  return {
    goals: load(path.join(root, "services/goals.service.ts")),
    transactions: () => load(path.join(root, "services/transactions.service.ts")),
    recurring: () => load(path.join(root, "services/recurringTransactions.service.ts")),
    setUser: (user) => authObserver(user),
    advance: (ms) => { now += ms; },
  };
}
const row = (id = "goal-1", currentAmount = 10) => ({ id, title: "Viaje", targetAmount: 100, currentAmount });

test("reopening goals reuses cached data, including an empty list", async () => {
  for (const payload of [[row()], []]) {
    let requests = 0;
    const { goals } = setup({ apiGet: async () => { requests++; return payload; } });
    const first = await goals.getGoalsData();
    assert.equal(await goals.getGoalsData(), first);
    assert.equal(requests, 1);
    assert.equal(goals.getGoalsSnapshot(), first);
  }
});

test("simultaneous consumers share one request", async () => {
  let requests = 0;
  const resolvers = [];
  const { goals } = setup({ apiGet: () => { requests++; return new Promise((done) => { resolvers.push(done); }); } });
  const first = goals.getGoalsData();
  const second = goals.getGoalsData();
  for (const resolve of resolvers) resolve([row()]);
  assert.equal(await first, await second);
  assert.equal(requests, 1);
});

test("manual refresh bypasses a fresh cache", async () => {
  let requests = 0;
  const { goals } = setup({ apiGet: async () => [row("goal-1", ++requests)] });
  assert.equal((await goals.getGoalsData())[0].currentAmount, 1);
  assert.equal((await goals.getGoalsData(true))[0].currentAmount, 2);
});

test("expired data refreshes and failed refreshes retain the previous snapshot", async () => {
  let requests = 0;
  const failure = new Error("offline");
  const { goals, advance } = setup({ apiGet: async () => { if (++requests > 1) throw failure; return [row()]; } });
  const cached = await goals.getGoalsData();
  advance(5 * 60 * 1000);
  await assert.rejects(goals.getGoalsData(), (error) => error === failure);
  assert.equal(goals.getGoalsSnapshot(), cached);
});

test("failed initial requests can be retried and are not cached as empty success", async () => {
  let requests = 0;
  const { goals } = setup({ apiGet: async () => { if (++requests === 1) throw new Error("offline"); return [row()]; } });
  await assert.rejects(goals.getGoalsData(), /offline/);
  assert.equal((await goals.getGoalsData()).length, 1);
});

test("goal mutations refresh cached data on the next visit", async () => {
  let payload = [row()];
  const { goals } = setup({
    apiGet: async () => payload,
    apiPost: async () => { payload = [row("new"), ...payload]; return payload[0]; },
    apiPut: async () => { payload = [row("new", 50), row()]; return payload[0]; },
    apiDelete: async () => { payload = [row()]; },
  });
  await goals.getGoalsData();
  await goals.createGoal({ title: "New" });
  assert.equal((await goals.getGoalsData()).length, 2);
  await goals.updateGoal("new", { title: "Updated" });
  assert.equal((await goals.getGoalsData())[0].currentAmount, 50);
  await goals.deleteGoal("new");
  assert.equal((await goals.getGoalsData()).length, 1);
});

test("creating and deleting transactions invalidate goal balances", async () => {
  let amount = 10;
  const { goals, transactions } = setup({
    apiGet: async () => [row("goal-1", amount)],
    apiPost: async () => { amount = 20; return { id: "tx-1" }; },
    apiDelete: async () => { amount = 10; },
  });
  await goals.getGoalsData();
  await transactions().addNewTransaction({ transactionType: 1 });
  assert.equal((await goals.getGoalsData())[0].currentAmount, 20);
  await transactions().deleteTransactionById("tx-1");
  assert.equal((await goals.getGoalsData())[0].currentAmount, 10);
});

test("logout clears data and an old session request cannot populate the new cache", async () => {
  let resolve;
  const { goals, setUser } = setup({ apiGet: () => new Promise((done) => { resolve = done; }) });
  const pending = goals.getGoalsData();
  setUser(null);
  setUser({ id: "user-2" });
  resolve([row()]);
  await pending;
  assert.equal(goals.getGoalsSnapshot(), null);
});

test("confirming a recurring payment invalidates cached goal balances", async () => {
  let amount = 10;
  const { goals, recurring } = setup({
    apiGet: async (url) => url === "/goals" ? [row("goal-1", amount)] : [],
    apiPost: async () => { amount = 30; },
  });
  await goals.getGoalsData();
  await recurring().confirmPendingRecurringPayment("approval-1", "quote-1");
  assert.equal((await goals.getGoalsData())[0].currentAmount, 30);
});

test("an outdated in-flight response cannot overwrite a manual refresh", async () => {
  const resolvers = [];
  const { goals } = setup({ apiGet: () => new Promise((resolve) => resolvers.push(resolve)) });
  const old = goals.getGoalsData();
  const fresh = goals.getGoalsData(true);
  resolvers[1]([row("goal-1", 50)]);
  await fresh;
  resolvers[0]([row("goal-1", 10)]);
  await old;
  assert.equal(goals.getGoalsSnapshot()[0].currentAmount, 50);
});

test("transfer creation preserves its type and destination and refreshes goal progress", async () => {
  let amount = 0;
  let posted;
  const { goals, transactions } = setup({
    apiGet: async () => [{ ...row("goal-1", amount), accountId: "account-1" }],
    apiPost: async (url, body) => {
      posted = { url, body }; amount = 250;
      return { id: "transfer-1", transactionType: 2, amount: 250, accountId: "account-1",
        goalId: "goal-1", goalTitle: "Viaje", isGoalAllocation: true };
    },
  });
  await goals.getGoalsData();
  const input = { requestId: "request-1", accountId: "account-1", goalId: "goal-1", amount: 250 };
  const created = await transactions().addNewTransfer(input);
  assert.equal(posted.url, "/transfers");
  assert.equal(posted.body.requestId, "request-1");
  assert.equal(created.transactionType, 2);
  assert.equal(created.accountId, "account-1");
  assert.equal(created.isGoalAllocation, true);
  assert.equal((await goals.getGoalsData())[0].currentAmount, 250);
  assert.equal(goals.getGoalsSnapshot()[0].accountId, "account-1");
});
