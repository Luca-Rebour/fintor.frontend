<section>
  <h2>Fintor</h2>
  <p>
    Fintor is a personal finance management application designed to help users gain
    full visibility and control over their money.
  </p>

  <p>The app allows you to:</p>
  <ul>
    <li>Create and manage multiple accounts (bank accounts, cash, savings, etc.)</li>
    <li>Track one-time and recurring income</li>
    <li>Register recurring transactions and fixed expenses</li>
    <li>Add categorized expenses linked to specific accounts</li>
    <li>Create financial goals (e.g., Buy a car, Buy a house, Travel)</li>
    <li>Allocate funds from accounts to goals while keeping balances clearly separated</li>
    <li>Visualize financial data through charts and summaries</li>
  </ul>

  <p>
    Fintor differentiates between <strong>available money</strong> and
    <strong>allocated money</strong>, so users always know what can be spent and what
    is already committed.
  </p>

  <p>
    The goal of the project is to provide a clear, structured, and practical tool for
    personal financial planning, with a strong focus on usability, transparency, and
    long-term financial organization.
  </p>
</section>

## Reports

In Reports, select **Expenses** or **Income** to view the category breakdown,
total and percentages for the selected period (1 week, 1 month, 6 months or
12 months). Switching the movement type keeps the selected period. Periods
without movements show an empty message for the selected type.

## Environment setup

1. Duplicate `.env.example` as `.env`.
2. Update `EXPO_PUBLIC_API_BASE_URL` with your backend URL.
3. Restart Expo (`npm run start`) to load the new value.

Current API calls in `services/auth.service.ts` now use this env variable.

## PWA and Web Push

Build the web app with `npx expo export --platform web`. Serve the output from the root of an HTTPS origin. When the API is on the same origin, set `EXPO_PUBLIC_API_BASE_URL=/api` at build time. The backend can serve the export by setting `Pwa__Root` to its directory. `http://localhost` works for desktop development.

- On iOS or iPadOS 16.4 or later, add Fintor to the Home Screen and open it from its icon.
- On Android, open Fintor in a Web Push-compatible browser such as Chrome and install it from the browser menu.
- Sign in and open **Settings → Notification Preferences**, then enable notifications and select **Send test notification**. Options apply to the current installation.

The service worker handles push events and does not cache authentication or financial data.

When push notifications are enabled, a daily reminder asks users to log expenses
at their selected local time (20:00 by default). Change it in **Profile → Notification Preferences → Daily reminder** and save.
The app synchronizes its IANA time zone
and selected language on login and foreground resume. Tapping the reminder opens
Movements. Users must open the updated app once to register their time zone.

## Refreshing section data

Movements → Transfer supports moving funds between your accounts or reserving
available money for a goal in the source account. Reservations keep the account's
total balance unchanged. Review the destination amount before confirming;
cross-currency transfers allow a reference or manually entered rate. Transfers
do not count as income or expenses. Accounts refresh on focus, and transfer
creation/deletion invalidates cached goal balances. Deploy the matching backend
and its Transfers SQLite migration before publishing this frontend.

Pull down from the top of a data section to refresh it on Android, iOS, and the web/PWA. This also works when a list is empty or shorter than the screen. Password forms have no remote data to refresh.

Goals reuse an in-memory cache for five minutes when navigating between sections. Pulling down bypasses that cache; successful goal changes and transaction creation, deletion, or recurring payment confirmation invalidate it. Signing out or changing users clears it. Reloading the app starts a new cache.

Run the frontend regression suite with `node --experimental-strip-types --test tests/*.test.mjs`.

## API endpoints used

With `EXPO_PUBLIC_API_BASE_URL`, services call these routes:

- `POST /auth/login`
- `POST /users/add`
- `GET /reports/overview`
- `GET /goals`
- `GET /profile`
- `GET /transactions`

## Session persistence

Web sign-in remembers the session by default. Secure, same-origin API deployments
use the existing HttpOnly session cookie. Other deployments store the bearer token
in localStorage; opting out of remember session uses sessionStorage, which survives
reloads within the current tab. Native apps continue to use Expo SecureStore.
Sign-out clears stored tokens, and session restoration clears tokens rejected with
HTTP 401. Temporary API errors keep credentials available for retry. Stored JWTs
still expire according to the backend token lifetime; storage does not renew them.
Browser privacy settings that disable storage limit the session to the current page.

Run `npm run test:auth` for session restoration and sign-out regression tests.

## Internationalization (i18n)

The app uses `i18next` + `react-i18next` with Expo localization.

- Initialization: `i18n/index.ts`
- Translation resources: `i18n/resources/en.ts` and `i18n/resources/es.ts`
- Typed keys: `i18n/react-i18next.d.ts`

### How language is resolved

1. First, it loads the saved language from AsyncStorage (`app.language`).
2. If there is no saved preference, it uses device locale via `expo-localization`.
3. Fallback language is English (`en`).

### How to add new translations

1. Add the same key in both `en.ts` and `es.ts`.
2. Use `const { t } = useTranslation()` in screens/components.
3. Replace hardcoded strings with `t("your.key")`.

### Runtime switch

The profile screen includes a simple language switch (Español / English), and language changes are persisted automatically.

## Monthly cash flow

The Transactions balance and monthly summary keep amounts unchanged when the
account currency matches the current base currency, even if the transaction
retains an exchange rate from an earlier setting.

The home screen converts current-month movements into the user's base currency
before summing income and expenses. It uses current quotations, with one request
per foreign currency per calculation. Same-currency movements use a factor of 1.
Changing the base currency or refreshing the dashboard recalculates the totals.
A failed or invalid quotation displays an unavailable state instead of a partial
total or a 1:1 conversion. Stored transaction rates are not used here because
older clients saved 1 for foreign currencies and the rate has no target currency.

Run the conversion regression tests with `npm run test:cash-flow` on Node 22.18+
or Node 24. These tests use mocked quotations and do not access the network.

## Dashboard summary

The dashboard summary uses `GET /reports/overview`; there is no `/dashboard`
request or sample financial fallback. Report failures display an error and retry
action. Empty periods remain empty, and a missing period never copies a different
period's figures. The header uses the signed-in user's name and initials.
Run `npm run test:dashboard` to validate report mapping and error propagation.

## Production web export

Set `EXPO_PUBLIC_API_BASE_URL` explicitly to the public HTTPS API, then run
`npm run build:web:production`. This command rejects missing or local API URLs
before Expo can load the development `.env`. Do not publish a development export.
Before deploying, verify the generated endpoint and a real API request from the
hosted origin; mocked UI tests do not verify deployment connectivity.

Run `node --test tests/production-export.test.mjs` for the export configuration checks.
