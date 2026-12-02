import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

export function productionApiUrl(value) {
  if (!value) throw new Error("Set EXPO_PUBLIC_API_BASE_URL explicitly to the public HTTPS API before exporting production web.");
  const url = new URL(value);
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
      !host.includes(".") || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) || url.username || url.password) {
    throw new Error("Production web requires a public HTTPS API, not a local development address.");
  }
  return url.href.replace(/\/$/, "");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const apiUrl = productionApiUrl(process.env.EXPO_PUBLIC_API_BASE_URL);
  execFileSync(process.execPath, ["node_modules/expo/bin/cli", "export", "--platform", "web", ...process.argv.slice(2)], {
    stdio: "inherit",
    env: { ...process.env, EXPO_PUBLIC_API_BASE_URL: apiUrl },
  });
}
