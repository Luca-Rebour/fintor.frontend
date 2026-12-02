import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function store() {
  const module = { exports: {} };
  const timers = new Map();
  let id = 0;
  const source = fs.readFileSync(new URL("../components/shared/toast.ts", import.meta.url), "utf8");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  vm.runInNewContext(`(function(require,module,exports){${output}\n})`, {
    setTimeout(fn, duration) { timers.set(++id, { fn, duration }); return id; },
    clearTimeout(id) { timers.delete(id); },
  })(() => ({ default: { show() {} } }), module, module.exports);
  return { ...module.exports, timers };
}

test("success and error notices share state between root and modal hosts", () => {
  const api = store();
  let root, modal;
  const stopRoot = api.subscribeToToast(() => { root = api.getToastSnapshot(); });
  const stopModal = api.subscribeToToast(() => { modal = api.getToastSnapshot(); });
  api.showSuccessToast("Saved", "Category created");
  assert.equal(root.title, "Saved");
  assert.equal(root.type, "success");
  assert.equal(root, modal);
  stopModal();
  assert.equal(api.getToastSnapshot(), root, "closing a modal must preserve the notice");
  api.showErrorToast("Failed");
  assert.equal(root.type, "error");
  stopRoot();
});

test("a replacement notice gets its full duration and expires for every host", () => {
  const api = store();
  api.showSuccessToast("Saved");
  assert.equal([...api.timers.values()][0].duration, 2600);
  api.showErrorToast("Failed", "Try again");
  assert.equal(api.timers.size, 1);
  const timer = [...api.timers.values()][0];
  assert.equal(timer.duration, 3200);
  timer.fn();
  assert.equal(api.getToastSnapshot(), null);
});
