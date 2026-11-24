export type CreateTransactionRequestDTO = {
  accountId: string;
  categoryId: string;
  recurringTransactionId: string | null;
  goalId: string | null;
  amount: number;
  description: string;
  exchangeRate: number;
  transactionType: number;
};

export type CreateTransactionResponseDTO = {
  goalId?: string | null;
  id: string;
  amount: number;
  description: string;
  date: string; // ISO string
  transactionType: number;
  isRecurringTransaction: boolean;
  categoryName: string;
  accountName: string;
  exchangeRate: number;
  currencyCode: string | null;
  icon: string;
  categoryColor?: string | null;
};

export type GetTransactionDTO = {
  goalId?: string | null;
  id: string;
  amount: number;
  description: string;
  date: string; // ISO string
  transactionType: number;
  isRecurringTransaction: boolean;
  categoryName: string;
  accountName: string | null;
  exchangeRate: number;
  currencyCode: string | null;
  icon: string;
  categoryColor?: string | null;
};

export type GetTransactionsResponseDTO = GetTransactionDTO[];
