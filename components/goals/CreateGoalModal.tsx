import { useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import { resolveApiErrorMessage } from "../../i18n/resolve-api-error-message";
import { getAccountsData } from "../../services/account.service";
import { getAuthUserSnapshot } from "../../services/auth.service";
import { getExchangeRateForCurrencies } from "../../services/currencies.service";
import type { AccountOptionModel } from "../../types/models/account.model";
import type { CreateGoalInputModel, GoalReminderFrequency } from "../../types/models/goal.model";
import { GoalReminderOptions, goalReminderLabel } from "./GoalReminderOptions";
import { AppIcon } from "../shared/AppIcon";
import { BottomActionMenu } from "../shared/BottomActionMenu";
import { CalendarDateInput } from "../shared/CalendarDateInput";
import { formatCalendarDate, toCalendarDate } from "../shared/calendar-date";
import { ICON_COLOR_OPTIONS, IconColorPicker } from "../shared/IconColorPicker";
import { useAppTheme } from "../shared/app-theme";

const DEFAULT_ICON = "Target";
const DEFAULT_COLOR = ICON_COLOR_OPTIONS[7];
const DATE_MIN = "1970-01-01";
const DATE_MAX = "2100-12-31";

type Section = "form" | "account" | "date" | "appearance" | "reminder";

function accountLabel(account: AccountOptionModel) {
  return account.currencyCode ? account.label + " (" + account.currencyCode + ")" : account.label;
}

export function CreateGoalModal({ visible, onClose, onCreateTarget }: {
  visible: boolean;
  onClose: () => void;
  onCreateTarget: (payload: CreateGoalInputModel) => Promise<void>;
}) {
  const { colors } = useAppTheme();
  const { t, i18n } = useTranslation();
  const [section, setSection] = useState<Section>("form");
  const [accounts, setAccounts] = useState<AccountOptionModel[]>([]);
  const [accountId, setAccountId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [currentAmount, setCurrentAmount] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [reminderFrequency, setReminderFrequency] = useState<GoalReminderFrequency | null>(null);
  const [draftDate, setDraftDate] = useState("");
  const [icon, setIcon] = useState(DEFAULT_ICON);
  const [accentColor, setAccentColor] = useState<string>(DEFAULT_COLOR);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitting = useRef(false);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    void getAccountsData().then((data) => {
      if (!active) return;
      setAccounts(data);
      setAccountId((current) => data.some((account) => account.value === current) ? current : data[0]?.value ?? "");
    });
    return () => { active = false; };
  }, [visible]);

  const selectedAccount = accounts.find((account) => account.value === accountId);
  const isDraftDateValid = draftDate.length === 10 && draftDate >= DATE_MIN && draftDate <= DATE_MAX;

  function closeForm() {
    setSection("form");
    setTitle("");
    setDescription("");
    setTargetAmount("");
    setCurrentAmount("");
    setTargetDate("");
    setReminderFrequency(null);
    setIcon(DEFAULT_ICON);
    setAccentColor(DEFAULT_COLOR);
    setAccountId("");
    setError("");
    onClose();
  }

  async function saveGoal() {
    if (submitting.current) return;
    const name = title.trim();
    const target = Number(targetAmount.replace(",", "."));
    const current = Number(currentAmount.replace(",", "."));
    if (!name) return setError(t("goals.form.validation.titleRequired"));
    if (!Number.isFinite(target) || target <= 0) return setError(t("goals.form.validation.targetAmountInvalid"));
    if (!Number.isFinite(current) || current < 0) return setError(t("goals.form.validation.currentAmountInvalid"));
    if (!targetDate) return setError(t("goals.form.validation.targetDateRequired"));
    if (!selectedAccount) return setError(t("goals.form.validation.accountRequired"));

    submitting.current = true;
    setIsSubmitting(true);
    setError("");
    try {
      const baseCurrency = getAuthUserSnapshot()?.baseCurrencyCode?.trim().toUpperCase() || "USD";
      const currency = selectedAccount.currencyCode?.trim().toUpperCase() || "USD";
      const exchangeRate = await getExchangeRateForCurrencies(currency, baseCurrency);
      if (exchangeRate === null || exchangeRate <= 0) {
        setError(t("goals.form.validation.exchangeRateUnavailable"));
        return;
      }

      await onCreateTarget({
        title: name, description: description.trim(), targetAmount: target, currentAmount: current,
        targetDate, accountId, icon, accentColor, exchangeRate, reminderFrequency,
      });
      closeForm();
    } catch (saveError) {
      setError(resolveApiErrorMessage(saveError, t, "goals.errors.failedToCreateTarget"));
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }

  const sectionTitles = {
    form: t("goals.form.title"),
    account: t("goals.form.selectAccount"),
    date: t("goals.form.fields.targetDate"),
    appearance: t("common.iconPicker.selectIconTitle"),
    reminder: t("goals.reminders.title"),
  };

  return (
    <BottomActionMenu visible={visible} title={sectionTitles[section]} avoidKeyboard dismissible={!isSubmitting} onClose={() => {
      if (!submitting.current) closeForm();
    }}>
      <View className="gap-3 px-5 pb-5 pt-4">
        {section !== "form" ? (
          <Pressable accessibilityRole="button" onPress={() => setSection("form")} className="min-h-11 flex-row items-center gap-2 self-start">
            <AppIcon name="ArrowLeft" size={16} color={colors.actionPrimary} />
            <Text className="text-sm font-semibold text-app-primary">{t("navigation.back")}</Text>
          </Pressable>
        ) : null}

        {section === "form" ? (
          <>
            {[
              { label: t("goals.form.fields.title"), value: title, change: setTitle, placeholder: t("goals.form.placeholders.title"), decimal: false },
              { label: t("goals.form.fields.descriptionOptional"), value: description, change: setDescription, placeholder: t("goals.form.placeholders.description"), decimal: false },
              { label: t("goals.form.fields.targetAmount"), value: targetAmount, change: setTargetAmount, placeholder: t("goals.form.placeholders.amount"), decimal: true },
              { label: t("goals.form.fields.currentAmount"), value: currentAmount, change: setCurrentAmount, placeholder: t("goals.form.placeholders.amount"), decimal: true },
            ].map(({ label, value, change, placeholder, decimal }) => (
              <View key={label} className="gap-1">
                <Text className="text-sm font-medium text-app-textPrimary">{label}</Text>
                <TextInput accessibilityLabel={label} value={value} onChangeText={(text) => { change(text); setError(""); }}
                  editable={!isSubmitting} placeholder={placeholder} placeholderTextColor={colors.textMuted}
                  keyboardType={decimal ? "decimal-pad" : "default"}
                  className="min-h-12 rounded-xl border border-app-border bg-app-surface px-3 text-base text-app-textPrimary" />
              </View>
            ))}
            <View className="gap-1">
              <Text className="text-sm font-medium text-app-textPrimary">{t("goals.form.fields.targetDate")}</Text>
              <GoalFormOption label={targetDate ? formatCalendarDate(targetDate, i18n.language, true) : t("goals.form.placeholders.targetDate")} icon="Calendar" disabled={isSubmitting} onPress={() => {
                setDraftDate(targetDate || toCalendarDate(new Date()));
                setSection("date");
              }} />
            </View>
            <View className="gap-1">
              <Text className="text-sm font-medium text-app-textPrimary">{t("goals.form.fields.account")}</Text>
              <GoalFormOption label={selectedAccount ? accountLabel(selectedAccount) : t("goals.form.selectAccount")} icon="WalletCards" disabled={isSubmitting} onPress={() => setSection("account")} />
            </View>
            <GoalFormOption label={t("common.iconPicker.openSelector")} icon={icon} disabled={isSubmitting} onPress={() => setSection("appearance")} />
            <View className="gap-1">
              <Text className="text-sm font-medium text-app-textPrimary">{t("goals.reminders.title")}</Text>
              <GoalFormOption label={t(goalReminderLabel(reminderFrequency))} icon="Bell" disabled={isSubmitting} onPress={() => setSection("reminder")} />
            </View>
            {error ? <Text accessibilityRole="alert" className="text-sm text-app-danger">{error}</Text> : null}
            <Pressable accessibilityRole="button" disabled={isSubmitting} onPress={saveGoal} className="min-h-12 items-center justify-center rounded-xl bg-app-actionFill px-4 disabled:opacity-50">
              <Text className="text-base font-semibold text-white">{t(isSubmitting ? "goals.form.actions.saving" : "goals.form.actions.create")}</Text>
            </Pressable>
          </>
        ) : null}

        {section === "date" ? (
          <>
            <CalendarDateInput label={sectionTitles.date} value={draftDate} minimum={DATE_MIN} maximum={DATE_MAX} disabled={false} onChange={setDraftDate} />
            <Pressable accessibilityRole="button" disabled={!isDraftDateValid} onPress={() => { setTargetDate(draftDate); setError(""); setSection("form"); }} className="min-h-11 items-center justify-center rounded-xl bg-app-actionFill disabled:opacity-50">
              <Text className="font-semibold text-white">{t("common.done")}</Text>
            </Pressable>
          </>
        ) : null}

        {section === "account" ? (
          accounts.length ? accounts.map((account) => (
            <Pressable key={account.value} accessibilityRole="button" onPress={() => { setAccountId(account.value); setError(""); setSection("form"); }} className="min-h-11 flex-row items-center justify-between rounded-xl border border-app-border px-3">
              <Text className="text-sm text-app-textPrimary">{accountLabel(account)}</Text>
              {account.value === accountId ? <AppIcon name="Check" size={16} color={colors.actionPrimary} /> : null}
            </Pressable>
          )) : <Text className="py-4 text-center text-app-textSecondary">{t("accounts.empty")}</Text>
        ) : null}

        {section === "reminder" ? (
          <GoalReminderOptions selected={reminderFrequency} onChoose={(frequency) => { setReminderFrequency(frequency); setSection("form"); }} />
        ) : null}

        {section === "appearance" ? (
          <>
            <IconColorPicker selectedIcon={icon} selectedColor={accentColor} onChangeIcon={setIcon} onChangeColor={setAccentColor} />
            <Pressable accessibilityRole="button" onPress={() => setSection("form")} className="min-h-11 items-center justify-center rounded-xl bg-app-actionFill">
              <Text className="font-semibold text-white">{t("common.done")}</Text>
            </Pressable>
          </>
        ) : null}
      </View>
    </BottomActionMenu>
  );
}

function GoalFormOption({ label, icon, disabled, onPress }: { label: string; icon: string; disabled: boolean; onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} className="min-h-12 flex-row items-center gap-2 rounded-xl border border-app-border bg-app-surface px-3">
      <AppIcon name={icon} size={18} color={colors.actionPrimary} />
      <Text className="flex-1 text-sm text-app-textPrimary">{label}</Text>
      <AppIcon name="ChevronRight" size={16} color={colors.textSecondary} />
    </Pressable>
  );
}
