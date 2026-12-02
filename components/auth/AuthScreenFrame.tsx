import { ReactNode } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAppTheme } from "../shared/app-theme";

type AuthScreenFrameProps = {
  variant: "login" | "signup";
  children: ReactNode;
};

export function AuthScreenFrame({ variant, children }: AuthScreenFrameProps) {
  const { colors } = useAppTheme();
  const backgroundColors = variant === "login"
    ? [colors.surfacePrimary, colors.surfaceCard] as const
    : [colors.surfaceCard, colors.surfacePrimary] as const;

  return (
    <View className="flex-1">
      <LinearGradient colors={backgroundColors} style={StyleSheet.absoluteFill} />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          className="flex-1"
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="mx-auto min-h-full w-full max-w-md px-6 py-8"
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
    </View>
  );
}
