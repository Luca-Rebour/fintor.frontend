import { useAppTheme } from "../../components/shared/app-theme";
import { Redirect, Tabs, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Pressable,
  Text,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "../../components/shared/AppIcon";
import { ActionMenuRow } from "../../components/shared/ActionMenuContent";
import { BottomActionMenu } from "../../components/shared/BottomActionMenu";

import { loadAuthenticatedUser } from "../../services/auth.service";
import { syncDailyExpenseReminder } from "../../services/notifications.service";
import { useNotificationNavigation } from "../../components/shared/useNotificationNavigation";

const secondaryScreenOptions = {
  tabBarButton: () => null,
  tabBarItemStyle: { display: "none" } as const,
};

export default function ProtectedTabsLayout() {
  const { colors: themeColors } = useAppTheme();
  const { t, i18n } = useTranslation();
  const { bottom } = useSafeAreaInsets();
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isMoreMenuVisible, setIsMoreMenuVisible] = useState(false);
  const router = useRouter();
  useNotificationNavigation(isAuthenticated);

  useEffect(() => {
    if (!isAuthenticated) return;
    const synchronize = () => {
      void syncDailyExpenseReminder(i18n.language).catch(() => {
        console.warn("Could not synchronize the daily reminder time zone.");
      });
    };
    synchronize();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") synchronize();
    });
    return () => subscription.remove();
  }, [isAuthenticated, i18n.language]);

  useEffect(() => {
    let active = true;
    async function checkAuth() {
      try {
        const user = await loadAuthenticatedUser();
        if (active) setIsAuthenticated(Boolean(user));
      } catch {
        if (active) setIsAuthenticated(false);
      } finally {
        if (active) setIsCheckingAuth(false);
      }
    }

    checkAuth();
    return () => { active = false; };
  }, []);

  if (isCheckingAuth) {
    return (
      <View className="flex-1 items-center justify-center bg-app-bgPrimary">
        <ActivityIndicator size="large" color={themeColors.actionPrimary} />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/" />;
  }

  function openMoreMenu() {
    setIsMoreMenuVisible(true);
  }

  function closeMoreMenu() {
    setIsMoreMenuVisible(false);
  }

  function navigateToTab(tabPath: "/tabs/reports" | "/tabs/categories" | "/tabs/profile") {
    closeMoreMenu();
    router.navigate(tabPath);
  }

  return (
    <>
      <Tabs
        backBehavior="history"
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: themeColors.actionPrimary,
          tabBarInactiveTintColor: themeColors.textSecondary,
          tabBarStyle: {
            backgroundColor: themeColors.surfaceCard,
            borderTopWidth: 1,
            borderTopColor: themeColors.border,
            height: 66 + bottom,
            paddingTop: 5,
            paddingBottom: bottom + 6,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: "600",
            marginTop: 2,
          },
        }}
      >
        <Tabs.Screen
          name="home"
          options={{
            title: t("navigation.overview"),
            tabBarIcon: ({ color, focused, size }) => (
              <View className={focused ? "h-7 w-12 items-center justify-center rounded-xl bg-app-primary/10" : "h-7 w-12 items-center justify-center"}>
                <AppIcon name="LayoutDashboard" color={color} size={size} />
              </View>
            ),
          }}
        />
        <Tabs.Screen
          name="transactions"
          options={{
            title: t("navigation.activity"),
            tabBarIcon: ({ color, focused, size }) => (
              <View className={focused ? "h-7 w-12 items-center justify-center rounded-xl bg-app-primary/10" : "h-7 w-12 items-center justify-center"}>
                <AppIcon name="ArrowLeftRight" color={color} size={size} />
              </View>
            ),
          }}
        />
        <Tabs.Screen
          name="accounts"
          options={{
            title: t("tabs.accounts"),
            tabBarIcon: ({ color, focused, size }) => (
              <View className={focused ? "h-7 w-12 items-center justify-center rounded-xl bg-app-primary/10" : "h-7 w-12 items-center justify-center"}>
                <AppIcon name="Wallet" color={color} size={size} />
              </View>
            ),
          }}
        />
        <Tabs.Screen
          name="goals"
          options={{
            title: t("navigation.plan"),
            tabBarIcon: ({ color, focused, size }) => (
              <View className={focused ? "h-7 w-12 items-center justify-center rounded-xl bg-app-primary/10" : "h-7 w-12 items-center justify-center"}>
                <AppIcon name="Target" color={color} size={size} />
              </View>
            ),
          }}
        />
        <Tabs.Screen
          name="more"
          options={{
            title: t("tabs.more"),
            tabBarButton: ({ style }) => (
              <Pressable
                style={style}
                onPress={openMoreMenu}
                accessibilityRole="button"
                accessibilityLabel={t("tabs.openMoreTabOptions")}
                accessibilityState={{ expanded: isMoreMenuVisible }}
                className="items-center justify-center"
              >
                <View className="h-7 w-12 items-center justify-center">
                  <AppIcon name="Ellipsis" color={themeColors.textSecondary} size={22} />
                </View>
                <Text className="mt-0.5 text-[11px] font-semibold text-app-textSecondary">{t("tabs.more")}</Text>
              </Pressable>
            ),
          }}
          listeners={{
            tabPress: (event) => {
              event.preventDefault();
              openMoreMenu();
            },
          }}
        />

        <Tabs.Screen name="reports" options={secondaryScreenOptions} />
        <Tabs.Screen name="recurringTransactions" options={secondaryScreenOptions} />
        <Tabs.Screen name="recurringAdmin" options={secondaryScreenOptions} />
        <Tabs.Screen name="goalTransactions" options={secondaryScreenOptions} />
        <Tabs.Screen name="accountDetails" options={secondaryScreenOptions} />
        <Tabs.Screen name="changePassword" options={secondaryScreenOptions} />
        <Tabs.Screen name="notificationPreferences" options={secondaryScreenOptions} />
        <Tabs.Screen name="categories" options={secondaryScreenOptions} />
        <Tabs.Screen name="profile" options={secondaryScreenOptions} />
      </Tabs>

      <BottomActionMenu visible={isMoreMenuVisible} title={t("tabs.more")} onClose={closeMoreMenu}>
        <View className="gap-1 px-3 py-2">
          <ActionMenuRow icon="ChartNoAxesColumn" label={t("navigation.reports")} onPress={() => navigateToTab("/tabs/reports")} />
          <ActionMenuRow icon="Tag" label={t("tabs.categories")} onPress={() => navigateToTab("/tabs/categories")} />
          <ActionMenuRow icon="Settings" label={t("navigation.settings")} onPress={() => navigateToTab("/tabs/profile")} />
        </View>
      </BottomActionMenu>
    </>
  );
}

