import { useRouter } from "expo-router";
import { useRef } from "react";
import { ScrollView } from "react-native";
import { useTranslation } from "react-i18next";
import { ExpenseByCategoryChart } from "../../components/home/ExpenseByCategoryChart";
import { ActionMenuRow } from "../../components/shared/ActionMenuContent";
import { ScreenHeading } from "../../components/shared/ScreenHeading";
import { AppRefreshControl } from "../../components/shared/AppRefreshControl";
import { usePullToRefresh } from "../../components/shared/usePullToRefresh";
import type { ExpenseChartHandle } from "../../components/home/ExpenseByCategoryChart";

export default function ReportsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const chart = useRef<ExpenseChartHandle>(null);
  const refresh = usePullToRefresh(async () => { await chart.current?.refresh(); });

  return (
    <ScrollView alwaysBounceVertical refreshControl={<AppRefreshControl {...refresh} />} className="flex-1 bg-app-bgPrimary" contentContainerClassName="mx-auto w-full max-w-2xl px-4 pb-8 pt-4">
      <ScreenHeading title={t("navigation.reports")} />
      <ExpenseByCategoryChart ref={chart} showMovementSelector />
      <ActionMenuRow card icon="ArrowLeftRight" label={t("navigation.activity")} onPress={() => router.navigate("/tabs/transactions")} />
    </ScrollView>
  );
}
