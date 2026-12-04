import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useFocusEffect } from "expo-router";

import { getDashboardData } from "../../services/dashboard.service";
import { resolveApiErrorMessage } from "../../i18n/resolve-api-error-message";
import {
  mapOverviewSpendingToChartData,
  ReportFilterDays,
  ReportMovementType,
} from "../../services/reports.service";
import type { FinancialSummaryDTO } from "../../types/api/report";
import { getAuthUserSnapshot, subscribeToAuthUser } from "../../services/auth.service";
import { subscribeToExpenseCreated, subscribeToTransactionDeleted } from "../../services/transactions.service";
import { AuthUserModel as User } from "../../types/models/auth.model";
import { useAppTheme } from "../shared/app-theme";
import { SpendingDonut } from "./SpendingDonut";

const FILTER_OPTIONS: { days: ReportFilterDays; key: "week1" | "month1" | "months6" | "months12" }[] = [
  { days: 7, key: "week1" },
  { days: 30, key: "month1" },
  { days: 182, key: "months6" },
  { days: 365, key: "months12" },
];

const DEFAULT_VISIBLE_CATEGORIES = 3;

function formatMoney(value: number, currencyCode: string, locale: string) {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency: currencyCode, maximumFractionDigits: 2 }).format(value);
  } catch {
    return `${currencyCode} ${value.toFixed(2)}`;
  }
}

export type ExpenseChartHandle = { refresh: () => Promise<void> };

export function ExpenseByCategoryChart({ ref, showMovementSelector = false }: {
  ref?: Ref<ExpenseChartHandle>;
  showMovementSelector?: boolean;
} = {}) {
  const { colors: themeColors } = useAppTheme();
  const { t, i18n } = useTranslation();
  const [overviewByDays, setOverviewByDays] = useState<Record<ReportFilterDays, FinancialSummaryDTO> | null>(null);
  const [movementType, setMovementType] = useState<ReportMovementType>("expense");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const requestId = useRef(0);
  const [selectedFilterDays, setSelectedFilterDays] = useState<ReportFilterDays>(30);
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(getAuthUserSnapshot());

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

  const loadOverviewDataset = useCallback(async () => {
    const currentRequest = ++requestId.current;
    try {
      setIsLoading(true);
      setLoadError(null);
      const dataset = await getDashboardData();
      if (currentRequest !== requestId.current) return;

      setOverviewByDays(dataset);
    } catch (error) {
      if (currentRequest === requestId.current) setLoadError(error);
    } finally {
      if (currentRequest === requestId.current) setIsLoading(false);
    }
  }, [authUser?.id, baseCurrencyCode]);

  useImperativeHandle(ref, () => ({ refresh: loadOverviewDataset }), [loadOverviewDataset]);

  useFocusEffect(useCallback(() => {
    loadOverviewDataset();
    return () => { requestId.current++; };
  }, [loadOverviewDataset]));

  useEffect(() => {
    const unsubscribe = subscribeToExpenseCreated(() => {
      loadOverviewDataset();
    });

    const unsubscribeDeleted = subscribeToTransactionDeleted(() => {
      loadOverviewDataset();
    });

    return () => {
      unsubscribe();
      unsubscribeDeleted();
    };
  }, [loadOverviewDataset]);

  useEffect(() => {
    const unsubscribe = subscribeToAuthUser((user) => {
      setAuthUser(user);
    });

    return unsubscribe;
  }, []);


  const expensesByCategory = useMemo(
    () => overviewByDays ? mapOverviewSpendingToChartData(overviewByDays[selectedFilterDays], movementType) : [],
    [overviewByDays, selectedFilterDays, movementType],
  );

  const totalExpenses = useMemo(
    () => expensesByCategory.reduce((sum, item) => sum + item.amount, 0),
    [expensesByCategory],
  );

  const percentFormat = useMemo(
    () => new Intl.NumberFormat(i18n.language, { style: "percent", maximumFractionDigits: 1 }),
    [i18n.language],
  );
  const slices = useMemo(() => {
    let offset = 0;
    return expensesByCategory.map((item) => {
      const share = item.amount / totalExpenses;
      const slice = { ...item, share, offset, percent: percentFormat.format(share) };
      offset += share;
      return slice;
    });
  }, [expensesByCategory, percentFormat, totalExpenses]);
  const visibleSlices = isDetailsExpanded ? slices : slices.slice(0, DEFAULT_VISIBLE_CATEGORIES);
  const total = formatMoney(totalExpenses, baseCurrencyCode, i18n.language);
  const totalLabel = t("home.expenseChart.total");

  useEffect(() => {
    setIsDetailsExpanded(false);
  }, [selectedFilterDays, movementType]);

  return (
    <View className="mb-5 rounded-2xl border border-app-border bg-app-card p-4">
      <Text accessibilityRole="header" className="text-xl font-semibold text-app-textPrimary">
        {t(movementType === "income" ? "home.expenseChart.incomeTitle" : "home.expenseChart.title")}
      </Text>

      {showMovementSelector ? (
        <View className="mt-4 flex-row gap-2">
          {(["expense", "income"] as const).map((type) => {
            const isSelected = movementType === type;
            return (
              <Pressable
                key={type}
                onPress={() => setMovementType(type)}
                accessibilityRole="button"
                aria-pressed={isSelected}
                accessibilityState={{ selected: isSelected }}
                className={`min-h-11 flex-1 items-center justify-center rounded-xl px-3 ${isSelected ? "bg-app-actionFill" : "bg-app-cardSoft"}`}
              >
                <Text className={`text-sm font-semibold ${isSelected ? "text-white" : "text-app-textSecondary"}`}>
                  {t(`home.expenseChart.movementTypes.${type}`)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View className="mt-4 flex-row flex-wrap gap-2">
        {FILTER_OPTIONS.map((option) => {
          const isSelected = selectedFilterDays === option.days;
          return (
            <Pressable
              key={option.days}
              onPress={() => setSelectedFilterDays(option.days)}
              accessibilityRole="button"
              aria-pressed={isSelected}
              accessibilityState={{ selected: isSelected }}
              className={`min-h-11 justify-center rounded-xl px-3 ${isSelected ? "bg-app-actionFill" : "bg-app-cardSoft"}`}
            >
              <Text className={`text-xs font-semibold ${isSelected ? "text-white" : "text-app-textSecondary"}`}>
                {t(`home.expenseChart.filters.${option.key}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {isLoading ? (
        <View className="mt-6 items-center justify-center py-6">
          <ActivityIndicator color={themeColors.actionPrimary} />
        </View>
      ) : loadError ? (
        <View className="mt-6 items-center rounded-2xl bg-app-cardSoft px-4 py-8">
          <Text className="text-center text-sm text-app-textSecondary">
            {resolveApiErrorMessage(loadError, t, "home.errors.failedToLoadDashboard")}
          </Text>
          <Pressable onPress={loadOverviewDataset} className="mt-3 px-4 py-2">
            <Text className="text-sm font-semibold text-app-primary">{t("common.retry")}</Text>
          </Pressable>
        </View>
      ) : expensesByCategory.length === 0 ? (
        <View className="mt-6 items-center justify-center rounded-2xl bg-app-cardSoft px-4 py-8">
          <Text className="text-center text-sm text-app-textSecondary">
            {t(movementType === "income" ? "home.expenseChart.noIncomeInPeriod" : "home.expenseChart.noExpensesInPeriod")}
          </Text>
        </View>
      ) : (
        <>
          <SpendingDonut
            slices={slices}
            totalLabel={totalLabel}
            total={total}
            accessibilityLabel={t(movementType === "income" ? "home.expenseChart.incomeDistribution" : "home.expenseChart.distribution", {
              totalLabel,
              total,
              categories: slices.map((item) => `${item.category} ${item.percent}`).join(", "),
            })}
          />
          <View className="border-t border-app-border pt-1">
            {visibleSlices.map((item) => (
              <View key={item.offset} className="min-h-11 flex-row flex-wrap items-center gap-x-2 gap-y-1 py-2">
                <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                <Text className="shrink text-sm font-medium text-app-textPrimary">{item.category}</Text>
                <Text className="ml-auto text-sm tabular-nums text-app-textSecondary">
                  {formatMoney(item.amount, baseCurrencyCode, i18n.language)}
                </Text>
                <Text className="min-w-[52px] text-right text-sm font-semibold tabular-nums text-app-textPrimary">
                  {item.percent}
                </Text>
              </View>
            ))}
            {slices.length > DEFAULT_VISIBLE_CATEGORIES ? (
              <Pressable
                onPress={() => setIsDetailsExpanded((previous) => !previous)}
                accessibilityRole="button"
                aria-expanded={isDetailsExpanded}
                className="mt-1 items-center justify-center rounded-xl border border-app-border bg-app-cardSoft px-3 py-2"
              >
                <Text className="text-sm font-semibold text-app-primary">
                  {isDetailsExpanded ? t("home.expenseChart.showLess") : t("home.expenseChart.showAll")}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </>
      )}
    </View>
  );
}
