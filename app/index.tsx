import { useAppTheme } from "../components/shared/app-theme";
import { APP_COLORS } from "../constants/colors";
import { Link, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { AuthInput } from "../components/auth/AuthInput";
import { AuthPrimaryButton } from "../components/auth/AuthPrimaryButton";
import { AuthScreenFrame } from "../components/auth/AuthScreenFrame";
import { AppIcon } from "../components/shared/AppIcon";
import { APP_GRADIENTS } from "../constants/colors";
import { loadAuthenticatedUser, signInWithEmail } from "../services/auth.service";
import { resolveApiErrorMessage } from "../i18n/resolve-api-error-message";

export default function Index() {
  const { colors: themeColors } = useAppTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [rememberSession, setRememberSession] = useState(true);
  const [authMessage, setAuthMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        if (await loadAuthenticatedUser() && active) {
          router.replace("/tabs/home");
          return;
        }
      } catch (error) {
        if (active) setAuthMessage(resolveApiErrorMessage(error, t, "auth.errors.unableToSignIn"));
      }
      if (active) setIsCheckingSession(false);
    }
    void restoreSession();
    return () => { active = false; };
  }, [router, t]);

  async function handleSignIn() {
    
    setIsSubmitting(true);
    setAuthMessage("");

    try {
      await signInWithEmail(email, password, rememberSession);
      router.replace("/tabs/home");
      
    } catch (error) {
      const message = resolveApiErrorMessage(error, t, "auth.errors.unableToSignIn");
      setAuthMessage(`${message}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isCheckingSession) {
    return (
      <View className="flex-1 items-center justify-center bg-app-bgPrimary">
        <ActivityIndicator size="large" color={themeColors.actionPrimary} />
      </View>
    );
  }

  return (
    <AuthScreenFrame variant="login">
      <View className="mt-4 flex-1 justify-between">
        <View>
          <View className="mx-auto mb-8 h-16 w-16 items-center justify-center rounded-2xl border border-app-border bg-app-cardSoft">
            <AppIcon name="Wallet" size={24} color={themeColors.actionPrimary} />
          </View>

          <Text className="text-center text-4xl font-semibold tracking-tight text-app-textPrimary">Fintor</Text>
          <Text className="mt-3 text-center text-base text-app-textSecondary">
            {t("navigation.loginIntro")}
          </Text>

          <View className="mt-10">
            <AuthInput
              label={t("auth.login.emailLabel")}
              placeholder={t("auth.login.emailPlaceholder")}
              icon="Mail"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <AuthInput
              label={t("auth.login.passwordLabel")}
              placeholder={t("auth.login.passwordPlaceholder")}
              icon="Lock"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              isPasswordVisible={isPasswordVisible}
              onTogglePasswordVisibility={() => setIsPasswordVisible((current) => !current)}
            />
            {Platform.OS === "web" && (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: rememberSession }}
                aria-checked={rememberSession}
                onPress={() => setRememberSession((current) => !current)}
                className="mb-4 min-h-11 flex-row items-center gap-3"
              >
                <View
                  className="h-5 w-5 items-center justify-center rounded border"
                  style={{
                    backgroundColor: rememberSession ? themeColors.actionPrimary : "transparent",
                    borderColor: rememberSession ? themeColors.actionPrimary : themeColors.textSecondary,
                  }}
                >
                  {rememberSession && <AppIcon name="Check" size={14} color={APP_COLORS.onAction} />}
                </View>
                <Text className="text-sm font-medium text-app-textSecondary">{t("auth.login.rememberSession")}</Text>
              </Pressable>
            )}
          </View>

          {authMessage ? (
            <Text className="mb-4 text-center text-sm font-medium text-app-textPrimary">{authMessage}</Text>
          ) : null}

          <AuthPrimaryButton
            label={isSubmitting ? t("auth.login.signingIn") : t("auth.login.signIn")}
            colors={APP_GRADIENTS.actionPrimary}
            iconRight={isSubmitting ? null : <AppIcon name="ArrowRight" size={18} color={APP_COLORS.onAction} />}
            onPress={handleSignIn}
            disabled={isSubmitting}
          />
        </View>

        <View className="mt-10">

          <Text className="text-center text-sm text-app-textSecondary">
            {t("auth.login.noAccount")} {" "}
            <Link href="/signup" className="font-bold text-app-primary">
              {t("auth.login.signUp")}
            </Link>
          </Text>
        </View>
      </View>
    </AuthScreenFrame>
  );
}
