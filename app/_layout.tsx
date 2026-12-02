import "react-native-gesture-handler";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter } from "expo-router";
import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { Platform, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import Toast, { BaseToast, ErrorToast } from "react-native-toast-message";
import "../i18n";
import "../global.css";
import { AppThemeProvider, useAppTheme } from "../components/shared/app-theme";

function LayoutWithInsets() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  useEffect(() => {
    if (Platform.OS !== "web") return;

    const mobileTouch = window.matchMedia("(hover: none) and (pointer: coarse)");
    const viewport = document.querySelector('meta[name="viewport"]');
    const originalViewport = viewport?.getAttribute("content") ?? "width=device-width, initial-scale=1";
    const updateViewport = () => {
      viewport?.setAttribute("content", mobileTouch.matches
        ? `${originalViewport}, minimum-scale=1, maximum-scale=1, user-scalable=no`
        : originalViewport);
    };
    // Safari also exposes native pinch gestures independently of touch-action.
    const preventGestureZoom = (event: Event) => {
      if (mobileTouch.matches) event.preventDefault();
    };

    updateViewport();
    mobileTouch.addEventListener("change", updateViewport);
    document.addEventListener("gesturestart", preventGestureZoom, { passive: false });
    document.addEventListener("gesturechange", preventGestureZoom, { passive: false });
    return () => {
      viewport?.setAttribute("content", originalViewport);
      mobileTouch.removeEventListener("change", updateViewport);
      document.removeEventListener("gesturestart", preventGestureZoom);
      document.removeEventListener("gesturechange", preventGestureZoom);
    };
  }, []);
  useEffect(() => {
    if (Platform.OS !== "web" || !("serviceWorker" in navigator)) return;
    const onNotificationOpen = (event: MessageEvent) => {
      if (event.data?.type !== "fintor-notification-open") return;
      const url = event.data.url;
      if (url === "/tabs/recurringTransactions" || url === "/tabs/notificationPreferences" || url === "/tabs/goals" || url === "/") router.navigate(url);
    };
    navigator.serviceWorker.addEventListener("message", onNotificationOpen);
    return () => navigator.serviceWorker.removeEventListener("message", onNotificationOpen);
  }, [router]);
  const { colors, scheme } = useAppTheme();
  const baseTheme = scheme === "dark" ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...baseTheme,
    colors: {
      primary: colors.actionPrimary,
      background: colors.surfacePrimary,
      card: colors.surfaceCard,
      text: colors.textPrimary,
      border: colors.border,
      notification: colors.danger,
    },
  };
  return (
    <ThemeProvider value={navigationTheme}>
      <View style={{ flex: 1, backgroundColor: colors.surfacePrimary, paddingTop: insets.top }}>
        <StatusBar style={scheme === "dark" ? "light" : "dark"} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surfacePrimary } }} />
        <Toast
          bottomOffset={insets.bottom + 12}
          config={{
            success: (props) => (
              <BaseToast
                {...props}
                style={{ backgroundColor: colors.surfaceCard, borderLeftColor: colors.success }}
                text1Style={{ color: colors.textPrimary }}
                text2Style={{ color: colors.textSecondary }}
              />
            ),
            error: (props) => (
              <ErrorToast
                {...props}
                style={{ backgroundColor: colors.surfaceCard, borderLeftColor: colors.danger }}
                text1Style={{ color: colors.textPrimary }}
                text2Style={{ color: colors.textSecondary }}
              />
            ),
          }}
        />
      </View>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppThemeProvider>
          <BottomSheetModalProvider>
            <LayoutWithInsets />
          </BottomSheetModalProvider>
        </AppThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
