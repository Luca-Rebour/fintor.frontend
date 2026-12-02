import { useAppTheme } from "../../components/shared/app-theme";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useFocusEffect, useRouter } from "expo-router";
import { resolveApiErrorMessage } from "../../i18n/resolve-api-error-message";
import { showErrorToast, showSuccessToast } from "../../components/shared/toast";

import { CreateGoalModal } from "../../components/goals/CreateGoalModal";
import { GoalTargetCard } from "../../components/goals/GoalTargetCard";
import { ScreenHeading } from "../../components/shared/ScreenHeading";
import { ActionMenuRow } from "../../components/shared/ActionMenuContent";
import { AppRefreshControl } from "../../components/shared/AppRefreshControl";
import { createGoal, getGoalsData, getGoalsSnapshot } from "../../services/goals.service";
import {
	CreateGoalInputModel as CreateGoalDTO,
	GoalModel as GoalApi,
} from "../../types/models/goal.model";

export default function GoalsScreen() {
  const { colors: themeColors } = useAppTheme();
	const { t } = useTranslation();
	const router = useRouter();
	const [goalsData, setGoalsData] = useState<GoalApi[]>(() => getGoalsSnapshot() ?? []);
	const [isLoading, setIsLoading] = useState(() => getGoalsSnapshot() === null);
	const [isCreateModalVisible, setIsCreateModalVisible] = useState(false);
	const [error, setError] = useState("");
	const [isRefreshing, setIsRefreshing] = useState(false);

	const loadGoals = useCallback(async (isActive: () => boolean = () => true, forceRefresh = false) => {
		const cached = getGoalsSnapshot();
		setGoalsData(cached ?? []);
		try {
			setIsLoading(cached === null);
			setError("");
			const data = await getGoalsData(forceRefresh);
			if (isActive()) setGoalsData(data);
		} catch (loadError) {
			const message = resolveApiErrorMessage(loadError, t, "goals.errors.failedToLoad");
			if (isActive() && cached === null) setError(message);
			else if (isActive() && forceRefresh) showErrorToast(t("common.refreshFailed"), message);
		} finally {
			if (isActive()) setIsLoading(false);
		}
	}, [t]);

	async function handleRefresh() {
		setIsRefreshing(true);
		try { await loadGoals(() => true, true); }
		finally { setIsRefreshing(false); }
	}

	useFocusEffect(useCallback(() => {
		let active = true;
		void loadGoals(() => active);
		return () => { active = false; };
	}, [loadGoals]));

	async function handleCreateTarget(payload: CreateGoalDTO) {
		const createdGoal = await createGoal(payload);
		setGoalsData((previous) => [createdGoal, ...previous]);
		showSuccessToast(t("goals.success.targetCreatedTitle"), t("goals.success.targetCreatedMessage", { title: payload.title }));
	}

	function handleGoalPress(goal: GoalApi) {
		router.push({
			pathname: "/tabs/goalTransactions",
			params: {
				goalId: goal.id,
			},
		});
	}

	return (
		<View className="flex-1 bg-app-bgPrimary">
			<View className="px-4 pt-4"><ScreenHeading title={t("navigation.plan")} /></View>

			{isLoading ? (
				<View className="flex-1 items-center justify-center">
					<ActivityIndicator size="large" color={themeColors.actionPrimary} />
				</View>
			) : error ? (
				<View className="flex-1 items-center justify-center px-6">
					<Text className="text-center text-base text-app-textPrimary">{error}</Text>
					<Pressable
						onPress={() => void loadGoals()}
						className="mt-4 rounded-xl bg-app-bgSecondary border border-app-border px-4 py-2"
					>
						<Text className="text-app-primary font-semibold">{t("common.retry")}</Text>
					</Pressable>
				</View>
			) : (
				<ScrollView
					alwaysBounceVertical
					refreshControl={<AppRefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
					showsVerticalScrollIndicator={false}
					contentContainerStyle={{
						paddingHorizontal: 16,
						paddingTop: 14,
						paddingBottom: 24,
					}}
				>
					<Text accessibilityRole="header" className="mb-2 text-xl font-semibold text-app-textPrimary">{t("navigation.recurring")}</Text>
					<View className="gap-2">
						<ActionMenuRow card icon="CalendarClock" label={t("tabs.recurringTransactions")} onPress={() => router.push("/tabs/recurringTransactions")} />
						<ActionMenuRow card icon="Repeat" label={t("tabs.manageRecurring")} onPress={() => router.push("/tabs/recurringAdmin")} />
					</View>
					<View className="mb-3 mt-7 flex-row flex-wrap items-center justify-between gap-2">
						<Text className="text-2xl font-bold text-app-textPrimary">{t("goals.targetsTitle")}</Text>
						<Pressable
							accessibilityRole="button"
							onPress={() => setIsCreateModalVisible(true)}
							className="min-h-11 justify-center rounded-lg border border-app-border bg-app-bgSecondary px-3 py-2"
						>
							<Text className="text-sm font-semibold text-app-primary">{t("goals.actions.createTarget")}</Text>
						</Pressable>
					</View>

					<View className="gap-4">
						{goalsData.length === 0 ? <Text className="rounded-2xl border border-app-border bg-app-card p-4 text-app-textSecondary">{t("home.goals.emptySubtitle")}</Text> : null}
						{goalsData.map((goal) => (
							<GoalTargetCard key={goal.id} goal={goal} onPress={handleGoalPress} />
						))}
					</View>
				</ScrollView>
			)}

			<CreateGoalModal
				visible={isCreateModalVisible}
				onClose={() => setIsCreateModalVisible(false)}
				onCreateTarget={handleCreateTarget}
			/>
		</View>
	);
}

