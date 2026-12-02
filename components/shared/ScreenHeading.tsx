import type { ReactNode } from "react";
import { Text, View } from "react-native";

export function ScreenHeading({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View className="mb-5 min-h-12 flex-row items-center justify-between gap-3">
      <Text accessibilityRole="header" className="flex-1 text-3xl font-semibold tracking-tight text-app-textPrimary">
        {title}
      </Text>
      {action}
    </View>
  );
}
