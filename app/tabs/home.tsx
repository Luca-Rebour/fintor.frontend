import { APP_COLORS } from "../../constants/colors";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, RefreshControl, ScrollView, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { CashFlowSection } from "../../components/home/CashFlowSection";
import { DashboardHeader } from "../../components/home/DashboardHeader";
import { GoalSection } from "../../components/home/GoalSection";
import { NetWorthSection } from "../../components/home/ExpenseByCategoryChart";
import { PendingIncomeCard } from "../../components/home/PendingIncomeCard";
import { getAuthUserSnapshot, subscribeToAuthUser } from "../../services/auth.service";
import { getGoalsData } from "../../services/goals.service";
import {
	getTransactionsData,
	getTransactionsSnapshot,
	subscribeToTransactions,
} from "../../services/transactions.service";
import {
	confirmPendingRecurringApproval,
	getRecurringTransactionsSnapshot,
	refreshRecurringTransactionsData,
	subscribeToRecurringTransactions,
} from "../../services/recurringTransactions.service";
import { calculateMonthlyCashFlow, MonthlyCashFlow } from "../../services/monthly-cash-flow";
import { getExchangeRateForCurrencies } from "../../services/currencies.service";
import { AuthUserModel as User } from "../../types/models/auth.model";
import { GoalModel as GoalApi } from "../../types/models/goal.model";
import { RecurringPendingApprovalApiDTO, RecurringTransactionsData } from "../../types/recurring";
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

function formatCurrencyAmount(amount: number, currencyCode: string): string {
	try {
		return new Intl.NumberFormat(undefined, {
			style: "currency",
			currency: currencyCode,
			maximumFractionDigits: 2,
		}).format(amount);
	} catch {
		return `${currencyCode} ${amount.toFixed(2)}`;
	}
}

export default function HomeScreen() {
	const { t } = useTranslation();
	const [goalsData, setGoalsData] = useState<GoalApi[]>([]);
	const [recurringData, setRecurringData] = useState<RecurringTransactionsData>(getRecurringTransactionsSnapshot());
	const [transactionsData, setTransactionsData] = useState<TransactionDTO[]>(getTransactionsSnapshot());
	const [authUser, setAuthUser] = useState<User | null>(getAuthUserSnapshot());
	const [isLoading, setIsLoading] = useState(true);
	const [isRefreshing, setIsRefreshing] = useState(false);
	const [isConfirmingPending, setIsConfirmingPending] = useState(false);
	const [chartRefreshKey, setChartRefreshKey] = useState(0);
	const [error, setError] = useState("");

	async function loadDashboard(showInitialLoader = true) {
		try {
			if (showInitialLoader) {
				setIsLoading(true);
			}
			setError("");
			const [goals] = await Promise.all([
				getGoalsData(),
				refreshRecurringTransactionsData(),
				getTransactionsData(),
			]);
			setGoalsData(goals);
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

	async function handleConfirmPendingTransaction(pendingTransaction: RecurringPendingApprovalApiDTO) {
		if (isConfirmingPending) {
			return;
		}

		try {
			setIsConfirmingPending(true);
			await confirmPendingRecurringApproval(pendingTransaction.id, pendingTransaction.currencyCode);
			await loadDashboard(false);
			setChartRefreshKey((previous) => previous + 1);
		} catch (confirmError) {
			const message = resolveApiErrorMessage(confirmError, t, "home.errors.couldNotConfirmPending");
			Alert.alert(t("home.errors.genericTitle"), message);
		} finally {
			setIsConfirmingPending(false);
		}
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

	const cashFlowMetrics = useMemo(() => {
		const current = cashFlow?.transactions === transactionsData &&
			cashFlow.currencyCode === currencyCode && cashFlow.refreshKey === chartRefreshKey;
		const totals = current ? cashFlow.totals : null;
		const placeholder = t(current ? "home.cashFlow.unavailable" : "home.cashFlow.loading");
		return [
			{
				id: "income",
				label: t("transactions.summary.monthlyIncome"),
				amount: totals ? formatCurrencyAmount(totals.totalIncome, currencyCode) : placeholder,
				trend: "up" as const,
			},
			{
				id: "expenses",
				label: t("transactions.summary.monthlySpending"),
				amount: totals ? formatCurrencyAmount(totals.totalExpenses, currencyCode) : placeholder,
				trend: "down" as const,
			},
		];
	}, [cashFlow, transactionsData, currencyCode, chartRefreshKey, t]);

	const pendingTransactions = useMemo(
		() =>
			recurringData.pendingApprovals
				.filter((pendingApproval) => isPendingStatus(pendingApproval.status))
				.sort((left, right) => +new Date(left.dueDate) - +new Date(right.dueDate)),
		[recurringData],
	);

	const topGoalForHome = useMemo(() => {
		if (!goalsData.length) {
			return null;
		}

		const goalWithHighestProgress = goalsData.reduce((bestGoal, candidateGoal) => {
			const candidateTarget = Math.max(0, Number(candidateGoal.targetAmount) || 0);
			const candidateCurrent = Math.max(0, Number(candidateGoal.currentAmount) || 0);
			const candidateProgress = candidateTarget > 0 ? (candidateCurrent / candidateTarget) * 100 : 0;

			const bestTarget = Math.max(0, Number(bestGoal.targetAmount) || 0);
			const bestCurrent = Math.max(0, Number(bestGoal.currentAmount) || 0);
			const bestProgress = bestTarget > 0 ? (bestCurrent / bestTarget) * 100 : 0;

			return candidateProgress > bestProgress ? candidateGoal : bestGoal;
		});

		const current = Math.max(0, Number(goalWithHighestProgress.currentAmount) || 0);
		const target = Math.max(0, Number(goalWithHighestProgress.targetAmount) || 0);
		const progressPercent = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;

		return {
			title: goalWithHighestProgress.title,
			current,
			target,
			progressPercent,
		};
	}, [goalsData]);

	const userDisplayName = `${authUser?.name ?? ""} ${authUser?.lastName ?? ""}`.trim();

	if (isLoading) {
		return (
			<View className="flex-1 items-center justify-center bg-app-bgPrimary">
				<ActivityIndicator size="large" color={APP_COLORS.actionPrimary} />
			</View>
		);
	}

	if (error) {
		return (
			<View className="flex-1 items-center justify-center bg-app-bgPrimary px-6">
				<Text className="text-center text-base text-app-textPrimary">{error}</Text>
			</View>
		);
	}

	return (
		<View className="flex-1 bg-app-bgPrimary px-4">
			<ScrollView
				showsVerticalScrollIndicator={false}
				contentContainerClassName="pb-20 pt-2"
				refreshControl={
					<RefreshControl
						refreshing={isRefreshing}
						onRefresh={handleRefresh}
						tintColor={APP_COLORS.actionPrimary}
						colors={[APP_COLORS.actionPrimary]}
					/>
				}
			>
				<DashboardHeader userName={userDisplayName} />

				<NetWorthSection refreshKey={chartRefreshKey} />

				<PendingIncomeCard
					pendingTransactions={pendingTransactions}
					onConfirm={handleConfirmPendingTransaction}
					isSubmitting={isConfirmingPending}
				/>

				<CashFlowSection metrics={cashFlowMetrics} />
				{topGoalForHome ? (
					<GoalSection goal={topGoalForHome} />
				) : (
					<View className="mb-8 rounded-2xl bg-app-cardSoft p-4">
						<Text className="text-base font-semibold text-app-textPrimary">{t("home.goals.emptyTitle")}</Text>
						<Text className="mt-1 text-sm text-app-textSecondary">{t("home.goals.emptySubtitle")}</Text>
					</View>
				)}
			</ScrollView>
		</View>
	);
}


