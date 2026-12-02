import { useEffect, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";

import { ProfileHeader } from "../../components/profile/ProfileHeader";
import { ThemeSettings } from "../../components/profile/ThemeSettings";
import { ActionMenuRow } from "../../components/shared/ActionMenuContent";
import { getAuthUserSnapshot, me, signOut, subscribeToAuthUser } from "../../services/auth.service";
import { AppRefreshControl } from "../../components/shared/AppRefreshControl";
import { usePullToRefresh } from "../../components/shared/usePullToRefresh";
import { areNotificationsEnabledOnDevice, isRunningInExpoGo, requestPushNotificationPermissionAndToken } from "../../services/notification-permissions.service";
import { getServerNotificationPreferencesEnabled, sendNotificationTokenToBackend } from "../../services/notifications.service";
import { AuthUserModel as User } from "../../types/models/auth.model";
import { resolveApiErrorMessage } from "../../i18n/resolve-api-error-message";
import { disableWebPush } from "../../services/web-push.service";

export default function ProfileScreen() {
	const { t, i18n } = useTranslation();
	const router = useRouter();
	const refresh = usePullToRefresh(me);

	const [authUser, setAuthUser] = useState<User | null>(getAuthUserSnapshot());

	const [isOpeningNotifications, setIsOpeningNotifications] = useState(false);


	useEffect(() => subscribeToAuthUser(setAuthUser), []);

	const fullNameFromAuth = `${authUser?.name ?? ""} ${authUser?.lastName ?? ""}`.trim();

	async function handleLogout() {
		if (Platform.OS === "web") await disableWebPush().catch(() => {});
		try {
			await signOut();
		} catch (error) {
			Alert.alert(t("profile.logout.failureTitle"), resolveApiErrorMessage(error, t, "profile.logout.failed"));
			return;
		}
		Alert.alert(t("profile.logout.title"), t("profile.logout.message"));
		router.replace("/");
	}

	const currentLanguage = (i18n.resolvedLanguage ?? i18n.language).startsWith("es") ? "es" : "en";

	function handleLanguageChange(language: "es" | "en") {
		void i18n.changeLanguage(language);
	}

	async function handleOpenNotificationPreferences() {
		if (Platform.OS === "web" || isRunningInExpoGo()) {
			router.push("/tabs/notificationPreferences");
			return;
		}
		try {
			setIsOpeningNotifications(true);

			const isServerEnabled = await getServerNotificationPreferencesEnabled();
			const isDeviceEnabled = await areNotificationsEnabledOnDevice();

			if (isServerEnabled && isDeviceEnabled) {
				router.push({ pathname: "/tabs/notificationPreferences", params: { mode: "enabled" } });
				return;
			}

			const permissionResult = await requestPushNotificationPermissionAndToken();

			if (!permissionResult.granted) {
				router.push({ pathname: "/tabs/notificationPreferences", params: { mode: "disabled" } });
				return;
			}

			if (!permissionResult.expoPushToken) {
				Alert.alert(t("notifications.errorTitle"), t("notifications.tokenUnavailable"));
				router.push({ pathname: "/tabs/notificationPreferences", params: { mode: "disabled" } });
				return;
			}

			await sendNotificationTokenToBackend(permissionResult.expoPushToken);
			router.push({ pathname: "/tabs/notificationPreferences", params: { mode: "enabled" } });
		} catch (loadError) {
			const message = resolveApiErrorMessage(loadError, t, "notifications.enableFailed");
			Alert.alert(t("notifications.errorTitle"), message);
		} finally {
			setIsOpeningNotifications(false);
		}
	}


	return (
		<View className="flex-1 bg-app-bgPrimary px-4">
			<ScrollView alwaysBounceVertical refreshControl={<AppRefreshControl {...refresh} />} showsVerticalScrollIndicator={false} contentContainerClassName="mx-auto w-full max-w-2xl pb-8 pt-4">
				<ProfileHeader fullName={fullNameFromAuth} email={authUser?.email} />
				<View className="mb-4 gap-2">
					<ActionMenuRow card icon="KeyRound" label={t("profile.changePassword.title")} onPress={() => router.push("/tabs/changePassword")} />
					<ActionMenuRow card icon="Bell" disabled={isOpeningNotifications} label={t("notifications.title")} onPress={handleOpenNotificationPreferences} />
				</View>
				<ThemeSettings />
				<View className="mb-4 rounded-2xl bg-app-cardSoft px-4 py-4">
					<Text className="text-base font-semibold text-app-textPrimary">{t("profile.language.title")}</Text>
					<View className="mt-3 flex-row gap-2">
						<Pressable
							onPress={() => handleLanguageChange("es")}
							className={`rounded-full px-4 py-2 ${currentLanguage === "es" ? "bg-app-actionFill" : "bg-app-card"}`}
						>
							<Text className={`text-sm font-semibold ${currentLanguage === "es" ? "text-white" : "text-app-textPrimary"}`}>
								{t("profile.language.spanish")}
							</Text>
						</Pressable>
						<Pressable
							onPress={() => handleLanguageChange("en")}
							className={`rounded-full px-4 py-2 ${currentLanguage === "en" ? "bg-app-actionFill" : "bg-app-card"}`}
						>
							<Text className={`text-sm font-semibold ${currentLanguage === "en" ? "text-white" : "text-app-textPrimary"}`}>
								{t("profile.language.english")}
							</Text>
						</Pressable>
					</View>
				</View>

					<Pressable onPress={handleLogout} className="rounded-xl border border-app-border bg-app-card py-4">
						<Text className="text-center text-base font-semibold text-app-danger">{t("profile.logout.button")}</Text>
					</Pressable>

			</ScrollView>
		</View>
	);
}


