export type TransactionTypeModel = 0 | 1 | 2;

export type TransferInputModel = {
  requestId: string;
  accountId: string;
  destinationAccountId?: string | null;
  goalId?: string | null;
  amount: number;
  conversionRate?: number | null;
  description?: string;
};

export type TransferDetails = {
  accountId?: string;
  destinationAccountId?: string | null;
  destinationAccountName?: string | null;
  destinationCurrencyCode?: string | null;
  destinationAmount?: number | null;
  isGoalAllocation?: boolean;
  isIncomingTransfer?: boolean;
};

export type TransactionModel = TransferDetails & {
  id: string;
  date: string;
  amount: number;
  originalAmount?: number | null;
  originalCurrencyCode?: string | null;
  conversionRate?: number | null;
  conversionRateDate?: string | null;
  conversionSource?: string | null;
  description: string;
  categoryName: string;
  transactionType: TransactionTypeModel;
  icon: string;
  accountName: string;
  categoryColor: string;
  currencyCode: string;
  isRecurringTransaction?: boolean;
  exchangeRate?: number | null;
  goalId?: string;
  goalTitle?: string;
};

export type CreateTransactionInputModel = {
  accountId: string;
  categoryId: string;
  recurringTransactionId?: string | null;
  goalId?: string | null;
  amount: number;
  description: string;
  exchangeRate: number | null;
  transactionType: TransactionTypeModel;
  icon?: string;
};
