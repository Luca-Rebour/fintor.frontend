import { useAppTheme } from "../../components/shared/app-theme";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, ScrollView, Text, View } from "react-native";
import { AppRefreshControl } from "../../components/shared/AppRefreshControl";
import { useTranslation } from "react-i18next";
import { AppIcon } from "../../components/shared/AppIcon";
import {
  addNewTransaction,
  addNewTransfer,
  deleteTransactionById,
  getTransactionsData,
  subscribeToTransactions,
} from "../../services/transactions.service";
import { createAccount, getAccountsData } from "../../services/account.service";
import { getExchangeRateForCurrencies, loadCurrencyOptions } from "../../services/currencies.service";
import { getAuthUserSnapshot, subscribeToAuthUser } from "../../services/auth.service";
import {
  CreateTransactionInputModel as CreateTransactionDTO,
  TransactionModel as TransactionDTO,
} from "../../types/models/transaction.model";
import {
  AccountOptionModel as AccountOption,
  CreateAccountInputModel as CreateAccountDTO,
} from "../../types/models/account.model";
import { AuthUserModel as User } from "../../types/models/auth.model";
import { createCategory } from "../../services/categories.service";
import { CreateCategoryInputModel as CreateCategoryDTO } from "../../types/models/category.model";
import {
  CreateExpenseModal,
} from "../../components/transactions/CreateExpenseModal";
import { TransactionActionButtons } from "../../components/transactions/TransactionActionButtons";
import { CreateIncomeModal} from "../../components/transactions/CreateIncomeModal";
import { CreateTransferModal } from "../../components/transactions/CreateTransferModal";
import type { TransferInputModel } from "../../types/models/transaction.model";
import { CreateAccountModal } from "../../components/transactions/CreateAccountModal";
import { CreateCategoryModal } from "../../components/transactions/CreateCategoryModal";
import { TransactionListItem } from "../../components/transactions/TransactionListItem";
import { TransactionSummaryCards } from "../../components/transactions/TransactionSummaryCards";
import { AppBottomSheetModal } from "../../components/shared/AppBottomSheetModal";
import { BottomActionMenu } from "../../components/shared/BottomActionMenu";
import { showErrorToast, showSuccessToast } from "../../components/shared/toast";
import { resolveApiErrorMessage } from "../../i18n/resolve-api-error-message";

type TransactionGroup = {
  dateKey: string;
  title: string;
  items: TransactionDTO[];
};

type TransactionListRow =
  | {
      id: string;
      kind: "group";
      title: string;
    }
  | {
      id: string;
      kind: "transaction";
      transaction: TransactionDTO;
    };

const ALL_ACCOUNTS_VALUE = "__all_accounts__";
  type AmountDisplayCurrency = "BASE" | "USD";

function getSelectedAccountLabel(options: AccountOption[], selectedAccountValue: string) {
  return options.find((option) => option.value === selectedAccountValue)?.label ?? "";
}

function getLocalDateKey(input: string) {
  const d = new Date(input);
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getGroupTitle(dateKey: string, todayLabel: string, yesterdayLabel: string) {
  const todayKey = getLocalDateKey(new Date().toISOString());
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayKey = getLocalDateKey(yesterdayDate.toISOString());

  if (dateKey === todayKey) {
    return todayLabel;
  }

  if (dateKey === yesterdayKey) {
    return yesterdayLabel;
  }

  return new Date(`${dateKey}T00:00:00`).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export default function TransactionsScreen() {
  const { colors: themeColors } = useAppTheme();
  const { t } = useTranslation();
  const [transactionsData, setTransactionsData] = useState<TransactionDTO[]>(
    [],
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [expandedTransactionId, setExpandedTransactionId] = useState<
    string | null
  >(null);
  const [accountOptions, setAccountOptions] = useState<AccountOption[]>([]);
  const [selectedAccountValue, setSelectedAccountValue] = useState<string>(ALL_ACCOUNTS_VALUE);
  const [isFiltersMenuOpen, setIsFiltersMenuOpen] = useState(false);
  const [isAccountFilterSheetOpen, setIsAccountFilterSheetOpen] = useState(false);
  const [amountDisplayCurrency, setAmountDisplayCurrency] =
    useState<AmountDisplayCurrency>("BASE");
  const [isCreateExpenseModalVisible, setIsCreateExpenseModalVisible] =
    useState(false);
  const [isCreateIncomeModalVisible, setIsCreateIncomeModalVisible] =
    useState(false);
  const [isCreateTransferModalVisible, setIsCreateTransferModalVisible] = useState(false);
  const [isCreateAccountModalVisible, setIsCreateAccountModalVisible] =
    useState(false);
  const [isCreateCategoryModalVisible, setIsCreateCategoryModalVisible] =
    useState(false);
  const [isItemSwipeActive, setIsItemSwipeActive] = useState(false);
  const [transactionIdToDelete, setTransactionIdToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const deletionInProgress = useRef(false);
  const [authUser, setAuthUser] = useState<User | null>(getAuthUserSnapshot());
  const [baseToUsdRate, setBaseToUsdRate] = useState<number | null>(null);
  const [transferDisplayRates, setTransferDisplayRates] = useState<Record<string, number>>({});

  function toggleFiltersMenu() {
    setIsFiltersMenuOpen((previous) => {
      const nextValue = !previous;

      if (!nextValue) {
        setIsAccountFilterSheetOpen(false);
      }

      return nextValue;
    });
  }

  function getUserBaseCurrencyCode(user: User | null) {
    const rawCode =
      (user as unknown as { baseCurrencyCode?: string; BaseCurrencyCode?: string })?.baseCurrencyCode ??
      (user as unknown as { baseCurrencyCode?: string; BaseCurrencyCode?: string })?.BaseCurrencyCode;

    if (typeof rawCode === "string" && rawCode.trim()) {
      return rawCode.trim().toUpperCase();
    }

    return "USD";
  }

  const baseCurrencyCode = getUserBaseCurrencyCode(authUser);

  function getAccountCurrencyCode(accountId: string) {
    return (
      accountOptions
        .find((account) => account.value === accountId)
        ?.currencyCode?.trim()
        .toUpperCase() || "USD"
    );
  }

  async function resolveExchangeRateForAccount(accountId: string): Promise<number | null> {
    const accountCurrencyCode = getAccountCurrencyCode(accountId);

    const baseCurrencyCode = getUserBaseCurrencyCode(authUser);

    if (accountCurrencyCode === baseCurrencyCode) {
      return null;
    }

    return getExchangeRateForCurrencies(accountCurrencyCode, baseCurrencyCode);
  }

  function getAmountInBaseCurrency(transaction: TransactionDTO) {
    const amount = Math.abs(transaction.amount);
    // Amount is already in the account currency; an old quotation must not
    // convert it again when that currency matches the current base currency.
    if (transaction.currencyCode.trim().toUpperCase() === baseCurrencyCode) return amount;
    const exchangeRate = Number(transaction.exchangeRate);

    if (Number.isFinite(exchangeRate) && exchangeRate > 0) {
      return amount * exchangeRate;
    }

    return amount;
  }

  function getDisplayAmount(transaction: TransactionDTO) {
    if (transaction.transactionType === 2) {
      const currency = transaction.currencyCode?.trim().toUpperCase() || "USD";
      const target = amountDisplayCurrency === "USD" ? "USD" : baseCurrencyCode;
      return Math.abs(transaction.amount) * (currency === target ? 1 : transferDisplayRates[`${currency}:${target}`] ?? NaN);
    }
    const amountInBaseCurrency = getAmountInBaseCurrency(transaction);

    if (amountDisplayCurrency === "BASE") {
      return amountInBaseCurrency;
    }

    if (baseCurrencyCode === "USD") {
      return amountInBaseCurrency;
    }

    const transactionCurrencyCode = transaction.currencyCode?.trim().toUpperCase() || "USD";
    if (transactionCurrencyCode === "USD") {
      return Math.abs(transaction.amount);
    }

    if (Number.isFinite(baseToUsdRate) && (baseToUsdRate ?? 0) > 0) {
      return amountInBaseCurrency * (baseToUsdRate as number);
    }

    return amountInBaseCurrency;
  }

  const summaryCurrencyCode = amountDisplayCurrency === "USD" ? "USD" : baseCurrencyCode;
  useEffect(() => {
    let active = true;
    const currencies = new Set(transactionsData.filter((item) => item.transactionType === 2)
      .flatMap((item) => [item.currencyCode, item.destinationCurrencyCode ?? item.currencyCode]));
    void Promise.all([...currencies].map(async (currency) => {
      const rate = currency === summaryCurrencyCode ? 1 : await getExchangeRateForCurrencies(currency, summaryCurrencyCode);
      return [currency, rate] as const;
    })).then((entries) => {
      if (active) setTransferDisplayRates(Object.fromEntries(entries.filter((entry) => entry[1] != null)
        .map(([currency, rate]) => [`${currency}:${summaryCurrencyCode}`, rate as number])));
    });
    return () => { active = false; };
  }, [transactionsData, summaryCurrencyCode]);

  async function buildTransactionPayload(
    payload: CreateTransactionDTO,
    transactionType: 0 | 1,
  ): Promise<CreateTransactionDTO | null> {
    const accountCurrencyCode = getAccountCurrencyCode(payload.accountId);
    const baseCurrencyCode = getUserBaseCurrencyCode(authUser);
    const exchangeRate = await resolveExchangeRateForAccount(payload.accountId);

    if (exchangeRate === null && accountCurrencyCode !== baseCurrencyCode) {
      showErrorToast(t("transactions.errors.genericTitle"), t("transactions.errors.exchangeRateForTransaction"));
      return null;
    }

    return {
      amount: payload.amount,
      description: payload.description,
      categoryId: payload.categoryId,
      transactionType,
      icon: payload.icon,
      accountId: payload.accountId,
      goalId: payload.goalId ?? null,
      exchangeRate,
    };
  }

  async function loadAccounts() {
    const data = await getAccountsData();
    setAccountOptions(data);
    setSelectedAccountValue((previous) =>
      previous === ALL_ACCOUNTS_VALUE || data.some((option) => option.value === previous)
        ? previous
        : ALL_ACCOUNTS_VALUE,
    );
  }

  async function loadTransactions(showInitialLoader = true) {
    try {
      if (showInitialLoader) {
        setIsLoading(true);
      }
      setError("");
      await getTransactionsData();
    } catch (loadError) {
      const message = resolveApiErrorMessage(loadError, t, "transactions.errors.failedToLoad");
      setError(message);
    } finally {
      if (showInitialLoader) {
        setIsLoading(false);
      }
    }
  }

  async function handleRefresh() {
    setIsRefreshing(true);
    await Promise.all([loadTransactions(false), loadAccounts()]);
    setIsRefreshing(false);
  }

  useEffect(() => {
    const unsubscribe = subscribeToTransactions((transactions) => {
      setTransactionsData(transactions);
    });
    const unsubscribeAuth = subscribeToAuthUser((user) => {
      setAuthUser(user);
    });

    loadCurrencyOptions();
    loadAccounts();
    loadTransactions();

    return () => {
      unsubscribe();
      unsubscribeAuth();
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadBaseToUsdRate() {
      if (amountDisplayCurrency !== "USD") {
        return;
      }

      if (baseCurrencyCode === "USD") {
        setBaseToUsdRate(1);
        return;
      }

      const rate = await getExchangeRateForCurrencies(baseCurrencyCode, "USD");
      if (!isMounted) {
        return;
      }

      setBaseToUsdRate(rate);
    }

    loadBaseToUsdRate();

    return () => {
      isMounted = false;
    };
  }, [amountDisplayCurrency, baseCurrencyCode]);

  const filteredTransactions = useMemo(() => {
    if (selectedAccountValue === ALL_ACCOUNTS_VALUE) {
      return transactionsData;
    }

    const selectedLabel = accountOptions.find((option) => option.value === selectedAccountValue)?.label;
    if (!selectedLabel) {
      return transactionsData;
    }

    const normalizedSelectedAccount = selectedLabel.trim().toLowerCase();
    return transactionsData.filter((transaction) => transaction.accountId === selectedAccountValue ||
      transaction.destinationAccountId === selectedAccountValue ||
      (!transaction.accountId && transaction.accountName?.trim().toLowerCase() === normalizedSelectedAccount))
      .map((transaction) => transaction.destinationAccountId === selectedAccountValue ? {
        ...transaction, amount: transaction.destinationAmount ?? 0,
        currencyCode: transaction.destinationCurrencyCode ?? transaction.currencyCode, isIncomingTransfer: true,
      } : transaction);
  }, [transactionsData, accountOptions, selectedAccountValue]);

  const monthlySummary = useMemo(
    () => calculateMonthlySummary(filteredTransactions),
    [filteredTransactions, amountDisplayCurrency, baseToUsdRate, baseCurrencyCode],
  );

  const groupedTransactions = useMemo<TransactionGroup[]>(() => {
    const map = new Map<string, TransactionDTO[]>();

    for (const txn of filteredTransactions) {
      const key = getLocalDateKey(txn.date);
      const current = map.get(key) ?? [];
      current.push(txn);
      map.set(key, current);
    }

    return [...map.entries()]
      .sort((a, b) => (a[0] < b[0] ? 1 : -1)) // fecha descendente
      .map(([dateKey, items]) => ({
        dateKey,
        title: getGroupTitle(dateKey, t("transactions.groups.today"), t("transactions.groups.yesterday")),
        items: items.sort((a, b) => +new Date(b.date) - +new Date(a.date)),
      }));
  }, [filteredTransactions, t]);

  const transactionRows = useMemo<TransactionListRow[]>(() => {
    return groupedTransactions.flatMap((group) => {
      const groupHeader: TransactionListRow = {
        id: `group-${group.dateKey}`,
        kind: "group",
        title: group.title,
      };

      const groupItems: TransactionListRow[] = group.items.map((txn) => ({
        id: `txn-${txn.id}`,
        kind: "transaction",
        transaction: txn,
      }));

      return [groupHeader, ...groupItems];
    });
  }, [groupedTransactions]);

  const overallBalance = useMemo(() => {
    return filteredTransactions.reduce<number | null>((balance, transaction) => {
      if (balance === null) return null;
      if (transaction.transactionType === 2) {
        if (selectedAccountValue === ALL_ACCOUNTS_VALUE || transaction.isGoalAllocation) return balance;
        const transferAmount = getDisplayAmount(transaction);
        if (!Number.isFinite(transferAmount)) return null;
        return balance + (transaction.isIncomingTransfer ? transferAmount : -transferAmount);
      }
      const amount = getDisplayAmount(transaction);

      if (transaction.transactionType === 0) {
        return balance + amount;
      }

      if (transaction.transactionType === 1) {
        return balance - amount;
      }

      return balance;
    }, 0);
  }, [filteredTransactions, amountDisplayCurrency, baseToUsdRate, baseCurrencyCode, selectedAccountValue, transferDisplayRates]);

  const toggleExpanded = (id: string) => {
    setExpandedTransactionId((prev) => (prev === id ? null : id));
  };

  async function handleCreateExpense(payload: CreateTransactionDTO) {
    try {
      const toCreate = await buildTransactionPayload(payload, 1);
      if (!toCreate) {
        return;
      }

      await addNewTransaction(toCreate);
      showSuccessToast(t("transactions.success.transactionCreatedTitle"), t("transactions.success.transactionCreatedMessage"));
    } catch (createError) {
      const message = resolveApiErrorMessage(createError, t, "transactions.errors.createTransactionFailed");
      showErrorToast(t("transactions.errors.genericTitle"), message);
      throw createError;
    }
  }

  async function handleCreateTransfer(payload: TransferInputModel) {
    await addNewTransfer(payload);
    void loadAccounts();
    showSuccessToast(t("transfers.success"), t("transfers.successMessage"));
  }

  async function handleCreateIncome(payload: CreateTransactionDTO) {
    try {
      const toCreate = await buildTransactionPayload(payload, 0);
      if (!toCreate) {
        return;
      }

      await addNewTransaction(toCreate);
      showSuccessToast(t("transactions.success.transactionCreatedTitle"), t("transactions.success.transactionCreatedMessage"));
    } catch (createError) {
      const message = resolveApiErrorMessage(createError, t, "transactions.errors.createTransactionFailed");
      showErrorToast(t("transactions.errors.genericTitle"), message);
      throw createError;
    }
  }

  async function handleCreateAccount(payload: Omit<CreateAccountDTO, "exchangeRate">) {
    try {
      const normalizedInitialBalance = Number(payload.initialBalance);

      if (!Number.isFinite(normalizedInitialBalance)) {
        showErrorToast(t("transactions.errors.genericTitle"), t("transactions.errors.invalidInitialBalance"));
        return;
      }

      const accountCurrencyCode = payload.currencyCode.trim().toUpperCase() || "USD";
      const userBaseCurrencyCode = getUserBaseCurrencyCode(authUser);

      let exchangeRate = 1;
      if (accountCurrencyCode !== userBaseCurrencyCode) {
        const resolvedRate = await getExchangeRateForCurrencies(accountCurrencyCode, userBaseCurrencyCode);

        if (resolvedRate === null) {
          showErrorToast(t("transactions.errors.genericTitle"), t("transactions.errors.exchangeRateForAccount"));
          return;
        }

        exchangeRate = resolvedRate;
      }

      await createAccount({
        ...payload,
        initialBalance: normalizedInitialBalance,
        currencyCode: accountCurrencyCode,
        exchangeRate,
      });
      await loadAccounts();
      setSelectedAccountValue(ALL_ACCOUNTS_VALUE);
      showSuccessToast(t("transactions.success.accountCreatedTitle"), t("transactions.success.accountCreatedMessage"));
    } catch (createError) {
      const message = resolveApiErrorMessage(createError, t, "transactions.errors.createAccountFailed");
      showErrorToast(t("transactions.errors.genericTitle"), message);
    }
  }

  async function handleCreateCategory(payload: CreateCategoryDTO) {
    try {
      await createCategory(payload);
      showSuccessToast(
        t("transactions.success.categoryCreatedTitle"),
        t("transactions.success.categoryCreatedMessage", { name: payload.name }),
      );
    } catch (createError) {
      const message = resolveApiErrorMessage(createError, t, "transactions.errors.createCategoryFailed");
      showErrorToast(t("transactions.errors.genericTitle"), message);
    }
  }

  function handleRequestDeleteTransaction(transactionId: string) {
    if (deletionInProgress.current) return;
    setDeleteError("");
    setTransactionIdToDelete(transactionId);
  }

  function closeDeleteConfirmation() {
    if (!deletionInProgress.current) setTransactionIdToDelete(null);
  }

  async function handleConfirmDeleteTransaction() {
    if (!transactionIdToDelete || deletionInProgress.current) return;

    deletionInProgress.current = true;
    setIsDeleting(true);
    setDeleteError("");
    try {
      await deleteTransactionById(transactionIdToDelete);
      setExpandedTransactionId((previous) => previous === transactionIdToDelete ? null : previous);
      setTransactionIdToDelete(null);
      showSuccessToast(t("transactions.success.transactionDeletedTitle"), t("transactions.success.transactionDeletedMessage"));
    } catch (error) {
      setDeleteError(resolveApiErrorMessage(error, t, "transactions.errors.deleteTransactionFailed"));
    } finally {
      deletionInProgress.current = false;
      setIsDeleting(false);
    }
  }

  function calculateMonthlySummary(transactions: TransactionDTO[]) {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    let totalSpending = 0;
    let totalIncome = 0;

    for (const txn of transactions) {
      const txnDate = new Date(txn.date);
      if (
        txnDate.getMonth() === currentMonth &&
        txnDate.getFullYear() === currentYear
      ) {
        const convertedAmount = getDisplayAmount(txn);

        if (txn.transactionType == 1) {
          totalSpending += convertedAmount;
        } else if (txn.transactionType == 0) {
          totalIncome += convertedAmount;
        }
      }
    }

    return { totalSpending, totalIncome };
  }

  return (
    <View className="flex-1 bg-app-bgPrimary">
      <FlatList
        data={!isLoading && !error ? transactionRows : []}
        alwaysBounceVertical
        refreshControl={<AppRefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        scrollEnabled={!isItemSwipeActive}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={7}
        removeClippedSubviews
        contentContainerStyle={{ paddingBottom: 110 }}
        ListHeaderComponent={
          <>
            <View className="px-4 py-3 border-b border-app-border">
              <View className="flex-row items-center justify-between">
                <Text className="text-lg font-semibold text-app-textPrimary">
                  {t("transactions.title")}
                </Text>

                <Pressable
                  onPress={toggleFiltersMenu}
                  className="h-10 w-10 items-center justify-center rounded-xl border border-app-border bg-app-surface"
                >
                  <AppIcon
                    name="Filter"
                    size={16}
                    color={isFiltersMenuOpen ? themeColors.actionPrimary : themeColors.textSecondary}
                  />
                </Pressable>
              </View>

              {isFiltersMenuOpen ? (
                <>
                  <View className="mt-3 relative">
                    <Text className="text-app-textSecondary text-xs uppercase mb-2">{t("transactions.filters.account")}</Text>
                    <Pressable
                      onPress={() => setIsAccountFilterSheetOpen(true)}
                      className="bg-app-surface border border-app-border rounded-xl px-3 py-3 flex-row items-center justify-between"
                    >
                      <Text className="text-app-textPrimary text-sm">
                        {selectedAccountValue === ALL_ACCOUNTS_VALUE
                          ? t("transactions.filters.allAccounts")
                          : getSelectedAccountLabel(accountOptions, selectedAccountValue) || t("transactions.filters.allAccounts")}
                      </Text>
                      <AppIcon
                        name="ChevronDown"
                        size={16}
                        color={themeColors.textSecondary}
                      />
                    </Pressable>
                  </View>

                  <View className="mt-3">
                    <Text className="text-app-textSecondary text-xs uppercase mb-2">{t("transactions.filters.amountCurrency")}</Text>
                    <View className="flex-row gap-2">
                      <Pressable
                        onPress={() => setAmountDisplayCurrency("BASE")}
                        className={`flex-1 rounded-xl px-3 py-2 border ${
                          amountDisplayCurrency === "BASE"
                            ? "bg-app-accentBlue/20 border-app-accentBlue"
                            : "bg-app-surface border-app-border"
                        }`}
                      >
                        <Text
                          className={`text-center text-sm ${
                            amountDisplayCurrency === "BASE"
                              ? "text-app-primary font-semibold"
                              : "text-app-textPrimary"
                          }`}
                        >
                          {t("transactions.filters.primaryCurrency", { code: baseCurrencyCode })}
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => setAmountDisplayCurrency("USD")}
                        className={`flex-1 rounded-xl px-3 py-2 border ${
                          amountDisplayCurrency === "USD"
                            ? "bg-app-accentBlue/20 border-app-accentBlue"
                            : "bg-app-surface border-app-border"
                        }`}
                      >
                        <Text
                          className={`text-center text-sm ${
                            amountDisplayCurrency === "USD"
                              ? "text-app-primary font-semibold"
                              : "text-app-textPrimary"
                          }`}
                        >
                          USD
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                </>
              ) : null}
            </View>

              <View className="mb-4">
            <TransactionSummaryCards
              monthlySpending={monthlySummary.totalSpending}
              monthlyIncome={monthlySummary.totalIncome}
              balance={overallBalance}
              currencyCode={summaryCurrencyCode}
            /></View>
          </>
        }
        ListEmptyComponent={
          isLoading ? (
            <View className="items-center justify-center mt-10">
              <ActivityIndicator size="large" color={themeColors.actionPrimary} />
            </View>
          ) : error ? (
            <View className="items-center justify-center px-6 mt-8">
              <Text className="text-center text-base text-app-textPrimary">
                {error}
              </Text>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => {
          if (item.kind === "group") {
            return (
              <View className="mb-1 px-4">
                <Text className="text-app-textSecondary text-xs uppercase mb-2">
                  {item.title}
                </Text>
              </View>
            );
          }

          return (
            <View className="px-2">
              <TransactionListItem
                transaction={item.transaction}
                isExpanded={expandedTransactionId === item.transaction.id}
                onToggle={toggleExpanded}
                onSwipeLeft={handleRequestDeleteTransaction}
                onDeleteRequest={handleRequestDeleteTransaction}
                onSwipeGestureChange={setIsItemSwipeActive}
              />
            </View>
          );
        }}
      />

      {transactionIdToDelete !== null ? (
        <BottomActionMenu
          visible
          title={t("transactions.delete.title")}
          dismissible={!isDeleting}
          onClose={closeDeleteConfirmation}
        >
          <View className="gap-4 px-5 py-4">
            <Text className="text-sm text-app-textPrimary">{t("transactions.delete.message")}</Text>
            {deleteError ? <Text accessibilityRole="alert" className="text-sm text-app-danger">{deleteError}</Text> : null}
            <View className="flex-row gap-2">
              <Pressable
                accessibilityRole="button"
                disabled={isDeleting}
                onPress={closeDeleteConfirmation}
                className="min-h-11 flex-1 items-center justify-center rounded-xl border border-app-border px-3 py-2"
              >
                <Text className="font-semibold text-app-textPrimary">{t("common.cancel")}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: isDeleting, busy: isDeleting }}
                disabled={isDeleting}
                onPress={handleConfirmDeleteTransaction}
                className="min-h-11 flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-app-dangerFill px-3 py-2 disabled:opacity-50"
              >
                {isDeleting ? <ActivityIndicator size="small" color="#FFFFFF" /> : null}
                <Text className="font-semibold text-white">{t("transactions.delete.confirm")}</Text>
              </Pressable>
            </View>
          </View>
        </BottomActionMenu>
      ) : null}

      <TransactionActionButtons
        onAddExpense={() => setIsCreateExpenseModalVisible(true)}
        onAddIncome={() => setIsCreateIncomeModalVisible(true)}
        onAddTransfer={() => setIsCreateTransferModalVisible(true)}
        onAddCategory={() => setIsCreateCategoryModalVisible(true)}
        onMenuOpen={() => {
          loadCurrencyOptions();
        }}
      />

      <CreateExpenseModal
        visible={isCreateExpenseModalVisible}
        onClose={() => setIsCreateExpenseModalVisible(false)}
        onCreateExpense={handleCreateExpense}
      />

      <CreateIncomeModal
        visible={isCreateIncomeModalVisible}
        onClose={() => setIsCreateIncomeModalVisible(false)}
        onCreateIncome={handleCreateIncome}
      />
      <CreateTransferModal visible={isCreateTransferModalVisible} onClose={() => setIsCreateTransferModalVisible(false)} onCreateTransfer={handleCreateTransfer} />

      <CreateAccountModal
        visible={isCreateAccountModalVisible}
        onClose={() => setIsCreateAccountModalVisible(false)}
        onCreateAccount={handleCreateAccount}
      />

      <CreateCategoryModal
        visible={isCreateCategoryModalVisible}
        onClose={() => setIsCreateCategoryModalVisible(false)}
        onCreateCategory={handleCreateCategory}
      />

      <AppBottomSheetModal
        visible={isAccountFilterSheetOpen}
        onClose={() => setIsAccountFilterSheetOpen(false)}
        snapPoints={["50%"]}
        debugName="Transactions:AccountFilter"
      >
        <View className="px-5 pt-4 pb-2 border-b border-app-border">
          <Text className="text-app-textPrimary text-lg font-semibold">{t("transactions.filters.selectAccount")}</Text>
        </View>
        <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
          {[{ value: ALL_ACCOUNTS_VALUE, label: t("transactions.filters.allAccounts") }, ...accountOptions].map((option) => {
            const isSelected = option.value === selectedAccountValue;
            return (
              <Pressable
                key={option.value}
                onPress={() => {
                  setSelectedAccountValue(option.value);
                  setIsAccountFilterSheetOpen(false);
                }}
                className="px-5 py-4 flex-row items-center justify-between border-b border-app-border"
              >
                <Text className={`text-sm ${isSelected ? "text-app-primary font-semibold" : "text-app-textPrimary"}`}>
                  {option.label}
                </Text>
                {isSelected ? <AppIcon name="Check" size={16} color={themeColors.actionPrimary} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </AppBottomSheetModal>
    </View>
  );
}

