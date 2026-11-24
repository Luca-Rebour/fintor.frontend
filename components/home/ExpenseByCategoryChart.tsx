import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";
import { useTranslation } from "react-i18next";

import { getDashboardData } from "../../services/dashboard.service";
import { resolveApiErrorMessage } from "../../i18n/resolve-api-error-message";
import { APP_COLORS } from "../../constants/colors";
import {
  mapOverviewSpendingToChartData,
  OverviewCategoryExpense,
  ReportFilterDays,
} from "../../services/reports.service";
import { getAuthUserSnapshot, subscribeToAuthUser } from "../../services/auth.service";
import { subscribeToExpenseCreated, subscribeToTransactionDeleted } from "../../services/transactions.service";
import { AuthUserModel as User } from "../../types/models/auth.model";

type ExpenseByCategory = OverviewCategoryExpense;

type ChartSegment = ExpenseByCategory & {
  segmentLength: number;
  segmentOffset: number;
};

const FILTER_OPTIONS: { days: ReportFilterDays; key: "week1" | "month1" | "months6" | "months12" }[] = [
  { days: 7, key: "week1" },
  { days: 30, key: "month1" },
  { days: 182, key: "months6" },
  { days: 365, key: "months12" },
];

const CHART_SIZE = 190;
const CHART_STROKE_WIDTH = 26;
const CHART_RADIUS = (CHART_SIZE - CHART_STROKE_WIDTH) / 2;
const CHART_CENTER = CHART_SIZE / 2;
const DEFAULT_VISIBLE_CATEGORIES = 3;

function formatMoney(value: number, currencyCode: string) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currencyCode, maximumFractionDigits: 2 }).format(value);
  } catch {
    return `${currencyCode} ${value.toFixed(2)}`;
  }
}

type NetWorthSectionProps = {
  refreshKey?: number;
};

export function NetWorthSection({ refreshKey = 0 }: NetWorthSectionProps) {
  const { t } = useTranslation();
  const [overviewByDays, setOverviewByDays] = useState<Record<ReportFilterDays, ExpenseByCategory[]>>({
    7: [],
    30: [],
    182: [],
    365: [],
  });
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

      setOverviewByDays({
        7: mapOverviewSpendingToChartData(dataset[7]),
        30: mapOverviewSpendingToChartData(dataset[30]),
        182: mapOverviewSpendingToChartData(dataset[182]),
        365: mapOverviewSpendingToChartData(dataset[365]),
      });
    } catch (error) {
      if (currentRequest === requestId.current) setLoadError(error);
    } finally {
      if (currentRequest === requestId.current) setIsLoading(false);
    }
  }, [authUser?.id, baseCurrencyCode]);

  useEffect(() => {
    loadOverviewDataset();
    return () => { requestId.current++; };
  }, [loadOverviewDataset]);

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

  useEffect(() => {
    if (refreshKey > 0) {
      loadOverviewDataset();
    }
  }, [refreshKey, loadOverviewDataset]);

  const expensesByCategory = useMemo(
    () => overviewByDays[selectedFilterDays] ?? [],
    [overviewByDays, selectedFilterDays],
  );

  const totalExpenses = useMemo(
    () => expensesByCategory.reduce((sum, item) => sum + item.amount, 0),
    [expensesByCategory],
  );

  const circumference = 2 * Math.PI * CHART_RADIUS;

  const chartSegments = useMemo<ChartSegment[]>(() => {
    if (totalExpenses <= 0) {
      return [];
    }

    let accumulatedLength = 0;

    return expensesByCategory.map((item) => {
      const ratio = item.amount / totalExpenses;
      const segmentLength = ratio * circumference;
      const segmentOffset = -accumulatedLength;

      accumulatedLength += segmentLength;

      return {
        ...item,
        segmentLength,
        segmentOffset,
      };
    });
  }, [expensesByCategory, totalExpenses, circumference]);

  const visibleExpensesByCategory = useMemo(
    () => (isDetailsExpanded ? expensesByCategory : expensesByCategory.slice(0, DEFAULT_VISIBLE_CATEGORIES)),
    [expensesByCategory, isDetailsExpanded],
  );

  useEffect(() => {
    setIsDetailsExpanded(false);
  }, [selectedFilterDays]);

  return (
    <View className="mb-4 rounded-3xl bg-app-card/50 p-4">
      <Text className="text-sm text-app-textSecondary">{t("home.expenseChart.title")}</Text>

      <View className="mt-4 flex-row flex-wrap gap-2">
        {FILTER_OPTIONS.map((option) => {
          const isSelected = selectedFilterDays === option.days;
          return (
            <Pressable
              key={option.days}
              onPress={() => setSelectedFilterDays(option.days)}
              className={`rounded-full px-3 py-1.5 ${isSelected ? "bg-app-primary" : "bg-app-cardSoft"}`}
            >
              <Text className={`text-xs font-semibold ${isSelected ? "text-app-surface" : "text-app-textSecondary"}`}>
                {t(`home.expenseChart.filters.${option.key}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {isLoading ? (
        <View className="mt-6 items-center justify-center py-6">
          <ActivityIndicator color={APP_COLORS.actionPrimary} />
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
          <Text className="text-center text-sm text-app-textSecondary">{t("home.expenseChart.noExpensesInPeriod")}</Text>
        </View>
      ) : (
        <>
          <View className="mt-6 items-center justify-center">
            <View style={{ width: CHART_SIZE, height: CHART_SIZE }}>
              <Svg width={CHART_SIZE} height={CHART_SIZE}>
                <Circle
                  cx={CHART_CENTER}
                  cy={CHART_CENTER}
                  r={CHART_RADIUS}
                  strokeWidth={CHART_STROKE_WIDTH}
                  stroke="rgba(255,255,255,0.1)"
                  fill="none"
                />

                <G transform={`rotate(-90 ${CHART_CENTER} ${CHART_CENTER})`}>
                  {chartSegments.map((item) => (
                    <Circle
                      key={item.category}
                      cx={CHART_CENTER}
                      cy={CHART_CENTER}
                      r={CHART_RADIUS}
                      stroke={item.color}
                      strokeWidth={CHART_STROKE_WIDTH}
                      strokeLinecap="butt"
                      fill="none"
                      strokeDasharray={[item.segmentLength, circumference]}
                      strokeDashoffset={item.segmentOffset}
                    />
                  ))}
                </G>
              </Svg>

              <View
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text className="text-xs text-app-textSecondary">{t("home.expenseChart.total")}</Text>
                <Text className="mt-1 text-base font-bold text-app-textPrimary">{formatMoney(totalExpenses, baseCurrencyCode)}</Text>
                <Text className="mt-1 text-[11px] font-semibold text-app-textSecondary">{baseCurrencyCode}</Text>
              </View>
            </View>
          </View>

          <View className="mt-5 gap-2">
            {visibleExpensesByCategory.map((item) => {
              const percent = totalExpenses > 0 ? (item.amount / totalExpenses) * 100 : 0;
              return (
                <View key={item.category} className="flex-row items-center justify-between rounded-xl bg-app-cardSoft px-3 py-2">
                  <View className="flex-row items-center">
                    <View
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 999,
                        backgroundColor: item.color,
                        marginRight: 8,
                      }}
                    />
                    <Text className="text-sm text-app-textPrimary">{item.category}</Text>
                  </View>

                  <View className="items-end">
                    <Text className="text-sm font-semibold text-app-textPrimary">{formatMoney(item.amount, baseCurrencyCode)}</Text>
                    <Text className="text-xs text-app-textSecondary">{percent.toFixed(1)}%</Text>
                  </View>
                </View>
              );
            })}

            {expensesByCategory.length > DEFAULT_VISIBLE_CATEGORIES ? (
              <Pressable
                onPress={() => setIsDetailsExpanded((previous) => !previous)}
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
