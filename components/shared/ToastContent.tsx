import { useSyncExternalStore } from "react";
import { BaseToast } from "react-native-toast-message";
import { useAppTheme } from "./app-theme";
import { getToastSnapshot, subscribeToToast } from "./toast";

export function ToastContent() {
  const notice = useSyncExternalStore(subscribeToToast, getToastSnapshot, () => null);
  const { colors } = useAppTheme();
  if (!notice) return null;
  return (
    <BaseToast
      text1={notice.title}
      text2={notice.message}
      text1NumberOfLines={2}
      text2NumberOfLines={3}
      touchableContainerProps={{ accessible: true, accessibilityRole: "alert", accessibilityLiveRegion: "polite" }}
      style={{ width: "100%", maxWidth: 440, height: "auto", minHeight: 60, paddingVertical: 12,
        backgroundColor: colors.surfaceCard, borderLeftColor: notice.type === "success" ? colors.success : colors.danger }}
      text1Style={{ color: colors.textPrimary }}
      text2Style={{ color: colors.textSecondary }}
    />
  );
}
