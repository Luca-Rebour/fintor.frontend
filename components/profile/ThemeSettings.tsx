import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useAppTheme, type ThemePreference } from "../shared/app-theme";

const choices: ThemePreference[] = ["system", "light", "dark"];

export function ThemeSettings() {
  const { t } = useTranslation();
  const { preference, setPreference } = useAppTheme();

  return (
    <View className="mb-4 rounded-2xl border border-app-border bg-app-card p-4">
      <Text accessibilityRole="header" className="text-base font-semibold text-app-textPrimary">
        {t("profile.appearance.title")}
      </Text>
      <View className="mt-3 flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel={t("profile.appearance.title")}>
        {choices.map((choice) => {
          const selected = preference === choice;
          return (
            <Pressable
              key={choice}
              accessibilityRole="radio"
              aria-checked={selected}
              onPress={() => setPreference(choice)}
              className={`min-h-11 justify-center rounded-xl px-4 ${selected ? "bg-app-actionFill" : "bg-app-surface"}`}
            >
              <Text className={`text-sm font-semibold ${selected ? "text-white" : "text-app-textPrimary"}`}>
                {t(`profile.appearance.${choice}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
