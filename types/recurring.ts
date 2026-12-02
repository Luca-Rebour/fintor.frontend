import { GetRecurringTransactionDTO } from "./api/recurringTransaction";
import { Frequency } from "./enums/frequency";
import { TransactionType } from "./enums/transactionType";

export type RecurringPendingApprovalApiDTO = {
  id: string;
  dueDate: string;
  status: number;
  description: string;
  transactionType: TransactionType;
  amount: number;
  categoryName: string;
  icon: string;
  accountName: string;
  currencyCode: string;
  accountCurrencyCode?: string;
};

export type RecurringTransactionApiDTO = GetRecurringTransactionDTO;

export type RecurringTransactionsData = {
  pendingApprovals: RecurringPendingApprovalApiDTO[];
  recurringTransactions: RecurringTransactionApiDTO[];
};

export type UpdateRecurringTransactionInput = {
  currencyCode?: string;
  name: string;
  amount: number;
  description: string;
  transactionType: TransactionType;
  frequency: Frequency;
  startDate: string;
  endDate?: string | null;
  lastGeneratedAt: string;
  accountId: string;
  categoryId: string;
  goalId?: string | null;
};

export type CreateRecurringTransactionInput = {
  currencyCode?: string;
  name: string;
  amount: number;
  description: string;
  transactionType: TransactionType;
  frequency: Frequency;
  startDate: string;
  endDate?: string | null;
  accountId: string;
  categoryId: string;
  goalId?: string | null;
};

export type PaymentQuote = {
  id: string;
  originalAmount: number;
  originalCurrencyCode: string;
  amount: number;
  currencyCode: string;
  conversionRate: number;
  reportingRate: number;
  reportingCurrencyCode: string;
  source: string;
  rateDate: string;
  quotedAt: string;
  expiresAt: string;
};

export type PaymentQuoteOverrides = { conversionRate?: number; reportingRate?: number };
