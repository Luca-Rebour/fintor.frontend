import type { TransactionModel } from "../types/models/transaction.model";

type CashFlowTransaction = Pick<TransactionModel, "date" | "amount" | "currencyCode" | "transactionType">;
export type MonthlyCashFlow = { totalIncome: number; totalExpenses: number };
type RateResolver = (source: string, target: string) => Promise<number | null>;

// Value all movements in the current base currency using current quotations.
// Stored exchange rates can refer to a previous base currency (and older clients
// saved 1 for foreign currencies), so they cannot safely value this summary.
export async function calculateMonthlyCashFlow(
  transactions: readonly CashFlowTransaction[],
  baseCurrencyCode: string,
  resolveRate: RateResolver,
  now = new Date(),
): Promise<MonthlyCashFlow | null> {
  const base = baseCurrencyCode.trim().toUpperCase();
  if (!base) return null;

  const monthly = transactions.filter((transaction) => {
    if (transaction.transactionType === 2) return false;
    const date = new Date(transaction.date);
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  });
  const rates = new Map<string, number>();
  const currencies = new Set(monthly.map((transaction) => transaction.currencyCode.trim().toUpperCase()));

  try {
    await Promise.all([...currencies].map(async (currency) => {
      if (!currency) return;
      const rate = currency === base ? 1 : await resolveRate(currency, base);
      if (typeof rate === "number" && Number.isFinite(rate) && rate > 0) rates.set(currency, rate);
    }));
  } catch {
    return null;
  }

  const totals = { totalIncome: 0, totalExpenses: 0 };
  for (const transaction of monthly) {
    const rate = rates.get(transaction.currencyCode.trim().toUpperCase());
    if (rate === undefined || !Number.isFinite(transaction.amount)) return null;
    const amount = Math.abs(transaction.amount) * rate;
    if (transaction.transactionType === 0) totals.totalIncome += amount;
    if (transaction.transactionType === 1) totals.totalExpenses += amount;
  }
  return Number.isFinite(totals.totalIncome) && Number.isFinite(totals.totalExpenses) ? totals : null;
}
