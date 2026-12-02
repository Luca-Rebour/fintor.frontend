import { useRouter } from "expo-router";
import { ScrollView } from "react-native";
import { useTranslation } from "react-i18next";
import { ExpenseByCategoryChart } from "../../components/home/ExpenseByCategoryChart";
import { ActionMenuRow } from "../../components/shared/ActionMenuContent";
import { ScreenHeading } from "../../components/shared/ScreenHeading";

export default function ReportsScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <ScrollView className="flex-1 bg-app-bgPrimary" contentContainerClassName="mx-auto w-full max-w-2xl px-4 pb-8 pt-4">
      <ScreenHeading title={t("navigation.reports")} />
      <ExpenseByCategoryChart />
      <ActionMenuRow card icon="ArrowLeftRight" label={t("navigation.activity")} onPress={() => router.navigate("/tabs/transactions")} />
    </ScrollView>
  );
}
