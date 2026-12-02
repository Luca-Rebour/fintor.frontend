import { apiDelete, apiGet, apiPost, apiPut } from "./api.client";
import { getAuthUserSnapshot, loadAuthenticatedUser } from "./auth.service";
import { getExchangeRateForCurrencies } from "./currencies.service";
import { getTransactionsData } from "./transactions.service";
import { invalidateGoalsCache } from "./goals.service";
import {
  CreateRecurringTransactionInput,
  RecurringPendingApprovalApiDTO,
  RecurringTransactionApiDTO,
  RecurringTransactionsData,
  UpdateRecurringTransactionInput,
} from "../types/recurring";

const RECURRING_ENDPOINT_PATH = "/recurring-transactions";
const RECURRING_PENDING_ACTIONS_PATH = "/pending-approval-transactions";

type RecurringTransactionsObserver = (data: RecurringTransactionsData) => void;

type RecurringTransactionsResponse = RecurringTransactionApiDTO[];
type PendingApprovalsResponse = RecurringPendingApprovalApiDTO[];

let recurringTransactionsStore: RecurringTransactionsData = {
  recurringTransactions: [],
  pendingApprovals: [],
};

const recurringTransactionsObservers = new Set<RecurringTransactionsObserver>();
let approvalRevision = 0;

function toRecurringSnapshot(data: RecurringTransactionsData): RecurringTransactionsData {
  return {
    recurringTransactions: [...data.recurringTransactions],
    pendingApprovals: [...data.pendingApprovals],
  };
}

function notifyRecurringTransactionsObservers() {
  const snapshot = toRecurringSnapshot(recurringTransactionsStore);

  for (const observer of recurringTransactionsObservers) {
    observer(snapshot);
  }
}

function setRecurringTransactionsStore(data: RecurringTransactionsData) {
  recurringTransactionsStore = toRecurringSnapshot(data);
  notifyRecurringTransactionsObservers();
}

export function subscribeToRecurringTransactions(
  observer: RecurringTransactionsObserver,
): () => void {
  recurringTransactionsObservers.add(observer);
  observer(toRecurringSnapshot(recurringTransactionsStore));

  return () => {
    recurringTransactionsObservers.delete(observer);
  };
}

export function getRecurringTransactionsSnapshot(): RecurringTransactionsData {
  return toRecurringSnapshot(recurringTransactionsStore);
}

function toApiDateString(value: string): string {
  const trimmedValue = String(value ?? "").trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmedValue)) {
    return trimmedValue;
  }

  const parsedDate = new Date(trimmedValue);

  if (Number.isNaN(parsedDate.getTime())) {
    throw new Error("Invalid date format");
  }

  const year = parsedDate.getUTCFullYear();
  const month = String(parsedDate.getUTCMonth() + 1).padStart(2, "0");
  const day = String(parsedDate.getUTCDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function toApiUpsertPayload(input: CreateRecurringTransactionInput): CreateRecurringTransactionInput {
  const normalizedName = String(input.name ?? "").trim();
  const normalizedDescription = String(input.description ?? "").trim();
  const accountId = input.accountId;
  const normalizedAmount = Number(input.amount);

  if (!normalizedName) {
    throw new Error("Name is required");
  }

  if (!normalizedDescription) {
    throw new Error("Description is required");
  }

  if (!Number.isFinite(normalizedAmount) || normalizedAmount <= 0) {
    throw new Error("Amount must be greater than zero");
  }

  return {
    currencyCode: input.currencyCode?.trim().toUpperCase() || undefined,
    name: normalizedName,
    amount: normalizedAmount,
    description: normalizedDescription,
    transactionType: input.transactionType,
    frequency: input.frequency,
    startDate: toApiDateString(input.startDate),
    endDate: input.endDate?.trim() ? toApiDateString(input.endDate) : null,
    accountId: accountId,
    categoryId: input.categoryId,
    goalId: input.goalId ? String(input.goalId).trim() : null,
  };
}

export async function getRecurringTransactionsData(): Promise<RecurringTransactionsData> {
  const revision = approvalRevision;
  const [recurringTransactionsResponse, pendingApprovalsResponse] = await Promise.all([
    apiGet<RecurringTransactionsResponse>(RECURRING_ENDPOINT_PATH),
    apiGet<PendingApprovalsResponse>(RECURRING_PENDING_ACTIONS_PATH),
  ]);

  if (revision !== approvalRevision) return getRecurringTransactionsSnapshot();

  const data: RecurringTransactionsData = {
    recurringTransactions: recurringTransactionsResponse,
    pendingApprovals: pendingApprovalsResponse,
  };

  setRecurringTransactionsStore(data);

  return toRecurringSnapshot(data);
}

export async function refreshRecurringTransactionsData(): Promise<RecurringTransactionsData> {
  return getRecurringTransactionsData();
}

export async function getRecurringTransactionsList(): Promise<RecurringTransactionApiDTO[]> {
  const response = await apiGet<RecurringTransactionsResponse>(RECURRING_ENDPOINT_PATH);
  return response;
}

export async function getPendingRecurringApprovalsList(): Promise<RecurringPendingApprovalApiDTO[]> {
  const response = await apiGet<PendingApprovalsResponse>(RECURRING_PENDING_ACTIONS_PATH);
  return response;
}

function ensurePendingApprovalId(approvalId: string): string {
  const normalizedId = String(approvalId ?? "").trim();

  if (!normalizedId) {
    throw new Error("Pending approval id is required");
  }

  return encodeURIComponent(normalizedId);
}

async function getLoggedUserBaseCurrencyCode(): Promise<string> {
  const authUser = getAuthUserSnapshot();

  if (authUser?.baseCurrencyCode?.trim()) {
    return authUser.baseCurrencyCode.trim().toUpperCase();
  }

  try {
    const loadedUser = await loadAuthenticatedUser();
    if (loadedUser?.baseCurrencyCode?.trim()) {
      return loadedUser.baseCurrencyCode.trim().toUpperCase();
    }
  } catch {
  }

  return "USD";
}

function removeHandledApproval(approvalId: string) {
  approvalRevision++;
  setRecurringTransactionsStore({
    ...recurringTransactionsStore,
    pendingApprovals: recurringTransactionsStore.pendingApprovals.filter((approval) => approval.id !== approvalId),
  });
}

export async function confirmPendingRecurringApproval(
  approvalId: string,
  sourceCurrencyCode: string,
  transactionDate?: string,
): Promise<void> {
  const encodedId = ensurePendingApprovalId(approvalId);
  const sourceCurrency = String(sourceCurrencyCode ?? "").trim().toUpperCase();

  if (!sourceCurrency) {
    throw new Error("Source currency code is required");
  }

  const baseCurrencyCode = await getLoggedUserBaseCurrencyCode();
  const exchangeRate = await getExchangeRateForCurrencies(sourceCurrency, baseCurrencyCode);

  const dateQuery = transactionDate ? `?transactionDate=${encodeURIComponent(transactionDate)}` : "";
  await apiPost<unknown>(`${RECURRING_PENDING_ACTIONS_PATH}/${encodedId}/approve${dateQuery}`, exchangeRate ?? null);
  invalidateGoalsCache();
  removeHandledApproval(approvalId);
  void getTransactionsData();
}

export async function quotePendingRecurringApproval(
  approvalId: string,
  overrides: import("../types/recurring").PaymentQuoteOverrides = {},
): Promise<import("../types/recurring").PaymentQuote> {
  return apiPost(`${RECURRING_PENDING_ACTIONS_PATH}/${ensurePendingApprovalId(approvalId)}/quote`, overrides);
}

export async function confirmPendingRecurringPayment(approvalId: string, quoteId: string, transactionDate?: string): Promise<void> {
  await apiPost(`${RECURRING_PENDING_ACTIONS_PATH}/${ensurePendingApprovalId(approvalId)}/approve-payment`, { quoteId, transactionDate });
  invalidateGoalsCache();
  removeHandledApproval(approvalId);
  void getTransactionsData();
}

export async function reschedulePendingRecurringApproval(approvalId: string, dueDate: string): Promise<void> {
  const encodedId = ensurePendingApprovalId(approvalId);
  await apiPost<unknown>(
    `${RECURRING_PENDING_ACTIONS_PATH}/${encodedId}/reschedule`,
    toApiDateString(dueDate),
  );
  await refreshRecurringTransactionsData();
}

export async function cancelPendingRecurringApproval(approvalId: string): Promise<void> {
  const encodedId = ensurePendingApprovalId(approvalId);
  await apiPost<unknown>(`${RECURRING_PENDING_ACTIONS_PATH}/${encodedId}/cancel`, {});
  removeHandledApproval(approvalId);
}

export async function createRecurringTransaction(
  input: CreateRecurringTransactionInput,
): Promise<RecurringTransactionApiDTO> {
  const payload = toApiUpsertPayload(input);
  const created = await apiPost<RecurringTransactionApiDTO>(RECURRING_ENDPOINT_PATH, payload);
  await refreshRecurringTransactionsData();
  return created;
}

export async function updateRecurringTransaction(
  transactionId: string,
  input: UpdateRecurringTransactionInput,
): Promise<RecurringTransactionApiDTO> {
  const normalizedId = String(transactionId ?? "").trim();

  if (!normalizedId) {
    throw new Error("Recurring transaction id is required");
  }

  const payload = toApiUpsertPayload(input);
  const updated = await apiPut<RecurringTransactionApiDTO>(
    `${RECURRING_ENDPOINT_PATH}/${encodeURIComponent(normalizedId)}`,
    payload,
  );
  await refreshRecurringTransactionsData();
  return updated;
}

export async function deleteRecurringTransaction(transactionId: string): Promise<void> {
  const normalizedId = String(transactionId ?? "").trim();

  if (!normalizedId) {
    throw new Error("Recurring transaction id is required");
  }
  
  await apiDelete<unknown>(`${RECURRING_ENDPOINT_PATH}/${encodeURIComponent(normalizedId)}`);
  await refreshRecurringTransactionsData();
}
