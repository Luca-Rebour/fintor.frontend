import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, Text, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { EditGoalModal } from "../../components/goals/EditGoalModal";
import { GoalTargetCard } from "../../components/goals/GoalTargetCard";
import { ActionMenuRow } from "../../components/shared/ActionMenuContent";
import { AppIcon } from "../../components/shared/AppIcon";
import { BottomActionMenu } from "../../components/shared/BottomActionMenu";
import { useAppTheme } from "../../components/shared/app-theme";
import { TransactionListItem } from "../../components/transactions/TransactionListItem";
import { AppRefreshControl } from "../../components/shared/AppRefreshControl";
import { usePullToRefresh } from "../../components/shared/usePullToRefresh";
import { deleteGoal, getGoal, getGoalTransactionsData } from "../../services/goals.service";
import { getTransactionsData } from "../../services/transactions.service";
import type { GoalModel } from "../../types/models/goal.model";
import type { TransactionModel } from "../../types/models/transaction.model";
import { resolveApiErrorMessage } from "../../i18n/resolve-api-error-message";

export default function GoalTransactionsScreen() {
  const { colors } = useAppTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ goalId?: string | string[] }>();
  const goalId = (Array.isArray(params.goalId) ? params.goalId[0] : params.goalId)?.trim();
  const [goal, setGoal] = useState<GoalModel | null>(null);
  const [transactions, setTransactions] = useState<TransactionModel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [expandedTransactionId, setExpandedTransactionId] = useState<string | null>(null);
  const [isItemSwipeActive, setIsItemSwipeActive] = useState(false);
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const deleting = useRef(false);
  const refresh = usePullToRefresh(async () => {
    if (!goalId) return;
    const [details, movements] = await Promise.all([getGoal(goalId), getGoalTransactionsData(goalId)]);
    setGoal(details);
    setTransactions(movements);
    setError("");
  });

  useFocusEffect(useCallback(() => {
    if (!goalId) {
      setError(t("goals.errors.failedToLoad"));
      setIsLoading(false);
      return;
    }
    let active = true;
    setError("");
    setIsLoading(true);
    void Promise.all([getGoal(goalId), getGoalTransactionsData(goalId)]).then(([details, movements]) => {
      if (!active) return;
      setGoal(details);
      setTransactions(movements);
    }).catch((loadError) => {
      if (active) setError(resolveApiErrorMessage(loadError, t, "goals.errors.failedToLoad"));
    }).finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [goalId, t, attempt]));

  async function removeGoal() {
    if (!goal || deleting.current) return;
    deleting.current = true;
    setIsDeleting(true);
    setDeleteError("");
    try {
      await deleteGoal(goal.id);
      setDialog(null);
      void getTransactionsData();
      router.navigate("/tabs/goals");
    } catch (removeError) {
      setDeleteError(resolveApiErrorMessage(removeError, t, "goals.details.deleteFailed"));
    } finally {
      deleting.current = false;
      setIsDeleting(false);
    }
  }

  return (
    <View className="flex-1 bg-app-bgPrimary px-4 pt-3">
      <View className="mb-3 flex-row items-center gap-3">
        <Pressable accessibilityRole="button" accessibilityLabel={t("navigation.back")} onPress={() => router.navigate("/tabs/goals")}
          className="h-11 w-11 items-center justify-center rounded-full bg-app-surface">
          <AppIcon name="ArrowLeft" size={18} color={colors.textPrimary} />
        </Pressable>
        <Text accessibilityRole="header" className="flex-1 text-lg font-bold text-app-textPrimary">{t("goals.details.title")}</Text>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.actionPrimary} />
        </View>
      ) : error || !goal ? (
        <View className="items-center gap-2 rounded-2xl border border-app-border bg-app-card p-4">
          <Text accessibilityRole="alert" className="text-center text-app-textSecondary">{error}</Text>
          <Pressable accessibilityRole="button" onPress={() => setAttempt((value) => value + 1)} className="min-h-11 justify-center">
            <Text className="font-semibold text-app-primary">{t("common.retry")}</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          alwaysBounceVertical
          refreshControl={<AppRefreshControl {...refresh} />}
          data={transactions}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 24, gap: 10 }}
          showsVerticalScrollIndicator={false}
          scrollEnabled={!isItemSwipeActive}
          ListHeaderComponent={
            <View className="gap-2">
              <GoalTargetCard goal={goal} />
              <ActionMenuRow card icon="Pencil" label={t("goals.details.edit")} onPress={() => setDialog("edit")} />
              <ActionMenuRow card icon="Trash2" color={colors.danger} label={t("goals.details.delete")} onPress={() => {
                setDeleteError("");
                setDialog("delete");
              }} />
            </View>
          }
          ListEmptyComponent={<Text className="mt-2 rounded-2xl border border-app-border bg-app-card p-4 text-center text-app-textSecondary">
            {t("goals.details.empty")}
          </Text>}
          renderItem={({ item }) => (
            <TransactionListItem transaction={item} isExpanded={expandedTransactionId === item.id}
              onToggle={(id) => setExpandedTransactionId((current) => current === id ? null : id)}
              onSwipeGestureChange={setIsItemSwipeActive} />
          )}
        />
      )}

      {goal && dialog === "edit" ? <EditGoalModal goal={goal} onClose={() => setDialog(null)} onSave={(updated) => {
        setGoal(updated);
        setDialog(null);
      }} /> : null}
      {goal && dialog === "delete" ? (
        <BottomActionMenu visible title={t("goals.details.delete")} dismissible={!isDeleting} onClose={() => setDialog(null)}>
          <View className="gap-4 px-5 py-4">
            <Text className="text-sm text-app-textPrimary">{t("goals.details.deleteConfirm", { title: goal.title })}</Text>
            {deleteError ? <Text accessibilityRole="alert" className="text-sm text-app-danger">{deleteError}</Text> : null}
            <View className="flex-row flex-wrap gap-2">
              <Pressable accessibilityRole="button" disabled={isDeleting} onPress={() => setDialog(null)}
                className="min-h-11 flex-1 items-center justify-center rounded-xl border border-app-border px-3 py-2">
                <Text className="font-semibold text-app-textPrimary">{t("common.cancel")}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={isDeleting} onPress={removeGoal}
                className="min-h-11 flex-1 items-center justify-center rounded-xl bg-app-dangerFill px-3 py-2 disabled:opacity-50">
                <Text className="font-semibold text-white">{t(isDeleting ? "goals.details.deleting" : "goals.details.delete")}</Text>
              </Pressable>
            </View>
          </View>
        </BottomActionMenu>
      ) : null}
    </View>
  );
}
