import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import { resolveApiErrorMessage } from "../../i18n/resolve-api-error-message";
import { getCurrencyOptionsSnapshot, subscribeToCurrencyOptions } from "../../services/currencies.service";
import { getTransactionsData } from "../../services/transactions.service";
import type { CreateAccountInputModel } from "../../types/models/account.model";
import { useAppTheme } from "../shared/app-theme";
import { AppIcon } from "../shared/AppIcon";
import { BottomActionMenu } from "../shared/BottomActionMenu";
import { IconColorPicker } from "../shared/IconColorPicker";

type AccountDraft = Omit<CreateAccountInputModel, "exchangeRate">;
type Section = "form" | "currency" | "icon";

export function CreateAccountModal({ visible, onClose, onCreateAccount }: {
  visible: boolean;
  onClose: () => void;
  onCreateAccount: (payload: AccountDraft) => Promise<void>;
}) {
  const { colors } = useAppTheme();
  const { t } = useTranslation();
  const [section, setSection] = useState<Section>("form");
  const [accountName, setAccountName] = useState("");
  const [balance, setBalance] = useState("");
  const [currencyCode, setCurrencyCode] = useState("USD");
  const [icon, setIcon] = useState("WalletCards");
  const [currencies, setCurrencies] = useState(getCurrencyOptionsSnapshot);
  const [currencySearch, setCurrencySearch] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitting = useRef(false);

  useEffect(() => subscribeToCurrencyOptions(setCurrencies), []);

  const selectedCurrency = currencies.find((currency) => currency.code === currencyCode);
  const currencyQuery = currencySearch.trim().toLowerCase();
  const matchingCurrencies = currencies.filter(({ code, name }) => `${code} ${name}`.toLowerCase().includes(currencyQuery));

  function closeForm() {
    setSection("form");
    setAccountName("");
    setBalance("");
    setCurrencyCode("USD");
    setIcon("WalletCards");
    setCurrencySearch("");
    setError("");
    onClose();
  }

  async function saveAccount() {
    if (submitting.current) return;
    const name = accountName.trim();
    const initialBalance = Number(balance.trim().replace(",", "."));
    if (!name) {
      setError(t("transactions.errors.accountNameRequired"));
      return;
    }
    if (!Number.isFinite(initialBalance) || initialBalance < 0) {
      setError(t("transactions.errors.initialBalanceRequired"));
      return;
    }

    submitting.current = true;
    setIsSubmitting(true);
    setError("");
    try {
      await onCreateAccount({ name, initialBalance, currencyCode, icon });
      closeForm();
      void getTransactionsData();
    } catch (saveError) {
      setError(resolveApiErrorMessage(saveError, t, "transactions.errors.createAccountFailed"));
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }

  const title = section === "currency" ? t("transactions.createAccount.selectCurrencyTitle")
    : section === "icon" ? t("transactions.createAccount.selectedAccountIcon")
    : t("transactions.createAccount.title");

  return (
    <BottomActionMenu visible={visible} title={title} avoidKeyboard dismissible={!isSubmitting} onClose={() => {
      if (!submitting.current) closeForm();
    }}>
      <View className="gap-4 px-5 pb-5 pt-4">
        {section !== "form" ? (
          <Pressable accessibilityRole="button" onPress={() => setSection("form")} className="min-h-11 flex-row items-center gap-2 self-start">
            <AppIcon name="ArrowLeft" color={colors.actionPrimary} size={16} />
            <Text className="text-sm font-semibold text-app-primary">{t("navigation.back")}</Text>
          </Pressable>
        ) : null}

        {section === "form" ? (
          <>
            <Text className="text-sm text-app-textSecondary">{t("transactions.createAccount.subtitle")}</Text>
            <View className="gap-2">
              <Text className="text-sm font-medium text-app-textPrimary">{t("transactions.fields.accountName")}</Text>
              <TextInput
                accessibilityLabel={t("transactions.fields.accountName")}
                placeholder={t("transactions.placeholders.accountNameExample")}
                placeholderTextColor={colors.textMuted}
                value={accountName}
                editable={!isSubmitting}
                onChangeText={(name) => { setAccountName(name); setError(""); }}
                className="min-h-12 rounded-xl border border-app-border bg-app-surface px-3 text-base text-app-textPrimary"
              />
            </View>
            <View className="gap-2">
              <Text className="text-sm font-medium text-app-textPrimary">{t("transactions.fields.initialBalance")}</Text>
              <TextInput
                accessibilityLabel={t("transactions.fields.initialBalance")}
                placeholder={t("transactions.placeholders.amount")}
                placeholderTextColor={colors.textMuted}
                value={balance}
                editable={!isSubmitting}
                onChangeText={(value) => { setBalance(value); setError(""); }}
                keyboardType="decimal-pad"
                className="min-h-12 rounded-xl border border-app-border bg-app-surface px-3 text-base text-app-textPrimary"
              />
            </View>
            <View className="gap-2">
              <Text className="text-sm font-medium text-app-textPrimary">{t("transactions.fields.currency")}</Text>
              <AccountOption label={selectedCurrency ? `${currencyCode} - ${selectedCurrency.name}` : currencyCode} disabled={isSubmitting} onPress={() => {
                setCurrencySearch("");
                setSection("currency");
              }} />
              <AccountOption label={t("common.iconPicker.openSelector")} icon={icon} disabled={isSubmitting} onPress={() => setSection("icon")} />
            </View>
            {error ? <Text accessibilityRole="alert" className="text-sm text-app-danger">{error}</Text> : null}
            <Pressable accessibilityRole="button" accessibilityLabel={t("transactions.createAccount.createButton")} disabled={isSubmitting} onPress={saveAccount} className="min-h-12 items-center justify-center rounded-xl bg-app-actionFill px-4 disabled:opacity-50">
              {isSubmitting ? <ActivityIndicator color={colors.onAction} /> : <Text className="text-base font-semibold text-white">{t("transactions.createAccount.createButton")}</Text>}
            </Pressable>
          </>
        ) : section === "currency" ? (
          <>
            <TextInput
              accessibilityLabel={t("transactions.placeholders.currencySearch")}
              placeholder={t("transactions.placeholders.currencySearch")}
              placeholderTextColor={colors.textMuted}
              value={currencySearch}
              onChangeText={setCurrencySearch}
              autoCapitalize="none"
              className="min-h-12 rounded-xl border border-app-border bg-app-surface px-3 text-base text-app-textPrimary"
            />
            {matchingCurrencies.length ? matchingCurrencies.map(({ code, name }) => (
              <Pressable key={code} accessibilityRole="button" onPress={() => { setCurrencyCode(code); setSection("form"); }} className="min-h-11 flex-row items-center justify-between border-b border-app-border px-2 py-2">
                <Text className="flex-1 text-sm text-app-textPrimary">{code} - {name}</Text>
                {code === currencyCode ? <AppIcon name="Check" size={16} color={colors.actionPrimary} /> : null}
              </Pressable>
            )) : <Text className="py-4 text-center text-app-textSecondary">{t("transactions.errors.noCurrenciesFound")}</Text>}
          </>
        ) : (
          <IconColorPicker
            selectedIcon={icon}
            selectedColor={colors.actionPrimary}
            onChangeIcon={(value) => { setIcon(value); setSection("form"); }}
            onChangeColor={() => {}}
            selectedIconLabel={t("transactions.createAccount.selectedAccountIcon")}
            searchPlaceholder={t("transactions.createAccount.searchAccountIcon")}
            iconSectionLabel={t("transactions.createAccount.accountIcons")}
            showColorSection={false}
          />
        )}
      </View>
    </BottomActionMenu>
  );
}

function AccountOption({ label, icon, disabled, onPress }: { label: string; icon?: string; disabled: boolean; onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} className="min-h-12 flex-row items-center gap-2 rounded-xl border border-app-border bg-app-surface px-3">
      {icon ? <AppIcon name={icon} size={18} color={colors.actionPrimary} /> : null}
      <Text className="flex-1 text-sm text-app-textPrimary">{label}</Text>
      <AppIcon name="ChevronRight" size={16} color={colors.textSecondary} />
    </Pressable>
  );
}
