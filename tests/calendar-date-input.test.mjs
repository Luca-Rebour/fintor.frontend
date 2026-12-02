import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

function dateInput(platform) {
  const react = require("react");
  const module = { exports: {} };
  const source = fs.readFileSync(new URL("../components/shared/CalendarDateInput.tsx", import.meta.url), "utf8");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const load = (name) => {
    if (name === "react") return { ...react, useState: (value) => [value, () => {}] };
    if (name === "react/jsx-runtime") return require(name);
    if (name === "react-native") return { Platform: { OS: platform }, Pressable: "Pressable", Text: "Text" };
    if (name === "@react-native-community/datetimepicker") return { __esModule: true, default: "DateTimePicker" };
    if (name === "react-i18next") return { useTranslation: () => ({ i18n: { language: "es" } }) };
    if (name === "./app-theme") return { useAppTheme: () => ({ scheme: "dark", colors: { textPrimary: "#fff", surfaceCard: "#111", border: "#555" } }) };
    if (name === "./calendar-date") return { parseCalendarDate: (value) => new Date(`${value}T12:00:00`), formatCalendarDate: (value) => value, toCalendarDate: (date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}` };
    throw new Error(name);
  };
  vm.runInThisContext(`(function(require, module, exports) { ${output}\n})`)(load, module, module.exports);
  return module.exports.CalendarDateInput;
}

test("web renders a native browser date input and propagates the selected calendar day", () => {
  let selected;
  const node = dateInput("web")({ label: "Start date", value: "2026-12-02", disabled: false, onChange: (date) => { selected = date; } });
  assert.equal(node.type, "input");
  assert.equal(node.props.type, "date");
  assert.equal(node.props.value, "2026-12-02");
  node.props.onChange({ currentTarget: { value: "2027-01-03" } });
  assert.equal(selected, "2027-01-03");
  assert.equal(node.props.max, undefined);
});

test("web preserves bounds, disabled state and an empty optional date", () => {
  const node = dateInput("web")({ label: "End date", value: "", minimum: "2026-12-02", maximum: "2027-12-02", disabled: true, onChange() {} });
  assert.equal(node.type, "input");
  assert.equal(node.props.value, "");
  assert.equal(node.props.min, "2026-12-02");
  assert.equal(node.props.max, "2027-12-02");
  assert.equal(node.props.disabled, true);
});

test("iOS uses a valid native date when the field starts empty and has no maximum", () => {
  const tree = dateInput("ios")({ label: "Start date", value: "", minimum: "2027-01-03", disabled: false, onChange() {} });
  const picker = [tree.props.children].flat(Infinity).find((node) => node?.type === "DateTimePicker");
  assert.ok(picker);
  assert.ok(Number.isFinite(picker.props.value.getTime()));
  assert.equal(picker.props.maximumDate, undefined);
  assert.ok(picker.props.value >= picker.props.minimumDate);
});
