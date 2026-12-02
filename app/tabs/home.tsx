import { useAppTheme } from "../../components/shared/app-theme";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { AppRefreshControl } from "../../components/shared/AppRefreshControl";
import { useTranslation } from "react-i18next";

import { CashFlowSection } from "../../components/home/CashFlowSection";
import { DashboardHeader } from "../../components/home/DashboardHeader";
import { RecentActivity } from "../../components/home/RecentActivity";
import { ActionMenuRow } from "../../components/shared/ActionMenuContent";
import { PendingIncomeCard } from "../../components/home/PendingIncomeCard";
import { useRecurringApprovalActions } from "../../components/recurring/useRecurringApprovalActions";
import { getAuthUserSnapshot, subscribeToAuthUser } from "../../services/auth.service";
import {
	getTransactionsData,
	getTransactionsSnapshot,
	subscribeToTransactions,
} from "../../services/transactions.service";
import {
	getRecurringTransactionsSnapshot,
	refreshRecurringTransactionsData,
	subscribeToRecurringTransactions,
} from "../../services/recurringTransactions.service";
import { calculateMonthlyCashFlow, MonthlyCashFlow } from "../../services/monthly-cash-flow";
import { getExchangeRateForCurrencies } from "../../services/currencies.service";
import { AuthUserModel as User } from "../../types/models/auth.model";
import { RecurringTransactionsData } from "../../types/recurring";
import { PendingTransactionStatus } from "../../types/enums/pendingTransactionStatus";
import { TransactionModel as TransactionDTO } from "../../types/models/transaction.model";
import { resolveApiErrorMessage } from "../../i18n/resolve-api-error-message";

function isPendingStatus(value: unknown): boolean {
	if (typeof value === "number") {
		return value === PendingTransactionStatus.Pending;
	}

	if (typeof value === "string") {
		const normalized = value.trim().toLowerCase();
		return normalized === "pending" || normalized === String(PendingTransactionStatus.Pending);
	}

	return false;
}

function getUserBaseCurrencyCode(user: User | null): string {
	const rawCode =
		(user as unknown as { baseCurrencyCode?: string; BaseCurrencyCode?: string })?.baseCurrencyCode ??
		(user as unknown as { baseCurrencyCode?: string; BaseCurrencyCode?: string })?.BaseCurrencyCode;

	if (typeof rawCode === "string" && rawCode.trim()) {
		return rawCode.trim().toUpperCase();
	}

	return "USD";
}

function formatCurrencyAmount(amount: number, currencyCode: string, locale: string): string {
	try {
		return new Intl.NumberFormat(locale, {
			style: "currency",
			currency: currencyCode,
			maximumFractionDigits: 2,
		}).format(amount);
	} catch {
		return `${currencyCode} ${amount.toFixed(2)}`;
	}
}

export default function HomeScreen() {
  const { colors: themeColors } = useAppTheme();
	const { t, i18n } = useTranslation();
	const router = useRouter();
	const [recurringData, setRecurringData] = useState<RecurringTransactionsData>(getRecurringTransactionsSnapshot());
	const [transactionsData, setTransactionsData] = useState<TransactionDTO[]>(getTransactionsSnapshot());
	const [authUser, setAuthUser] = useState<User | null>(getAuthUserSnapshot());
	const [isLoading, setIsLoading] = useState(true);
	const [isRefreshing, setIsRefreshing] = useState(false);
	const { requestConfirm, requestReject, isSubmitting, approvalDialog } = useRecurringApprovalActions();
	const [chartRefreshKey, setChartRefreshKey] = useState(0);
	const [error, setError] = useState("");

	async function loadDashboard(showInitialLoader = true) {
		try {
			if (showInitialLoader) {
				setIsLoading(true);
			}
			setError("");
			await Promise.all([
				refreshRecurringTransactionsData(),
				getTransactionsData(),
			]);
		} catch (loadError) {
			const message = resolveApiErrorMessage(loadError, t, "home.errors.failedToLoadDashboard");
			setError(message);
		} finally {
			if (showInitialLoader) {
				setIsLoading(false);
			}
		}
	}

	async function handleRefresh() {
		setIsRefreshing(true);
		await loadDashboard(false);
		setChartRefreshKey((previous) => previous + 1);
		setIsRefreshing(false);
	}

	useEffect(() => {
		const unsubscribeAuth = subscribeToAuthUser((user) => {
			setAuthUser(user);
		});

		const unsubscribeTransactions = subscribeToTransactions((transactions) => {
			setTransactionsData(transactions);
		});

		const unsubscribeRecurring = subscribeToRecurringTransactions((data) => {
			setRecurringData(data);
		});

		loadDashboard();

		return () => {
			unsubscribeAuth();
			unsubscribeTransactions();
			unsubscribeRecurring();
		};
	}, []);

	const currencyCode = getUserBaseCurrencyCode(authUser);
	const [cashFlow, setCashFlow] = useState<{
		transactions: TransactionDTO[];
		currencyCode: string;
		refreshKey: number;
		totals: MonthlyCashFlow | null;
	} | null>(null);

	useEffect(() => {
		let cancelled = false;
		calculateMonthlyCashFlow(transactionsData, currencyCode, getExchangeRateForCurrencies)
			.then((totals) => {
				if (!cancelled) setCashFlow({ transactions: transactionsData, currencyCode, refreshKey: chartRefreshKey, totals });
			});
		return () => { cancelled = true; };
	}, [transactionsData, currencyCode, chartRefreshKey]);

	const current = cashFlow?.transactions === transactionsData &&
		cashFlow.currencyCode === currencyCode && cashFlow.refreshKey === chartRefreshKey;
	const totals = current ? cashFlow.totals : null;
	const cashFlowMetrics = useMemo(() => {
		const placeholder = t(current ? "home.cashFlow.unavailable" : "home.cashFlow.loading");
		return [
			{
				id: "income",
				label: t("transactions.summary.monthlyIncome"),
				amount: totals ? formatCurrencyAmount(totals.totalIncome, currencyCode, i18n.language) : placeholder,
				trend: "up" as const,
			},
			{
				id: "expenses",
				label: t("transactions.summary.monthlySpending"),
				amount: totals ? formatCurrencyAmount(totals.totalExpenses, currencyCode, i18n.language) : placeholder,
				trend: "down" as const,
			},
		];
	}, [current, totals, currencyCode, i18n.language, t]);

	const pendingTransactions = useMemo(
		() =>
			recurringData.pendingApprovals
				.filter((pendingApproval) => isPendingStatus(pendingApproval.status))
				.sort((left, right) => +new Date(left.dueDate) - +new Date(right.dueDate)),
		[recurringData],
	);

	const recentTransactions = useMemo(() => [...transactionsData]
		.sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
		.slice(0, 5), [transactionsData]);
	const period = new Intl.DateTimeFormat(i18n.language, { month: "long", year: "numeric" }).format(new Date());
	const balance = totals ? formatCurrencyAmount(totals.totalIncome - totals.totalExpenses, currencyCode, i18n.language) : undefined;
	const userDisplayName = `${authUser?.name ?? ""} ${authUser?.lastName ?? ""}`.trim();

	if (isLoading) {
		return (
			<View className="flex-1 items-center justify-center bg-app-bgPrimary">
				<ActivityIndicator size="large" color={themeColors.actionPrimary} />
			</View>
		);
	}

	return (
		<View className="flex-1 bg-app-bgPrimary px-4">
			<ScrollView
				alwaysBounceVertical
				showsVerticalScrollIndicator={false}
				contentContainerClassName="mx-auto w-full max-w-2xl pb-16 pt-4"
				refreshControl={
					<AppRefreshControl
						refreshing={isRefreshing}
						onRefresh={handleRefresh}
						tintColor={themeColors.actionPrimary}
						colors={[themeColors.actionPrimary]}
					/>
				}
			>
				<DashboardHeader userName={userDisplayName} />
				{error ? (
					<View className="mb-4 flex-row flex-wrap items-center justify-between gap-2 rounded-xl border border-app-border bg-app-card px-4 py-2">
						<Text accessibilityRole="alert" className="flex-1 text-sm text-app-textPrimary">{error}</Text>
						<Pressable accessibilityRole="button" onPress={handleRefresh} className="min-h-11 justify-center px-2">
							<Text className="font-semibold text-app-primary">{t("common.retry")}</Text>
						</Pressable>
					</View>
				) : null}

				<CashFlowSection metrics={cashFlowMetrics} period={period} balance={balance} />
				<PendingIncomeCard
					pendingTransactions={pendingTransactions}
					onConfirm={requestConfirm}
					onReject={requestReject}
					isSubmitting={isSubmitting}
				/>
				<RecentActivity transactions={recentTransactions} onViewActivity={() => router.navigate("/tabs/transactions")} />
				<ActionMenuRow card icon="ChartNoAxesColumn" label={t("navigation.reports")} onPress={() => router.navigate("/tabs/reports")} />
			</ScrollView>
			{approvalDialog}
		</View>
	);
}


