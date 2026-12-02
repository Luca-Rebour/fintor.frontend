import test from "node:test";
import assert from "node:assert/strict";
import { productionApiUrl } from "../scripts/export-production-web.mjs";

for (const value of [undefined, "", "http://192.168.1.27:5000/api", "https://192.168.1.27/api", "https://localhost/api", "https://127.0.0.1/api", "https://10.0.0.1/api", "https://172.16.1.1/api"]) {
  test(`production export rejects ${String(value)}`, () => assert.throws(() => productionApiUrl(value)));
}
test("production export keeps the explicit public HTTPS API", () => {
  assert.equal(productionApiUrl("https://api.example.com/api/"), "https://api.example.com/api");
});
