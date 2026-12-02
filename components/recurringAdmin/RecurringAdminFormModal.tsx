import { useAppTheme } from "../shared/app-theme";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { Frequency } from "../../types/enums/frequency";
import { TransactionType } from "../../types/enums/transactionType";
import { CreateRecurringTransactionInput } from "../../types/recurring";
import { AccountOptionModel as AccountOption } from "../../types/models/account.model";
import { CategoryOptionModel as CategoryOption } from "../../types/models/category.model";
import { AppBottomSheetModal } from "../shared/AppBottomSheetModal";
import { getCurrencyOptionsSnapshot, loadCurrencyOptions, subscribeToCurrencyOptions } from "../../services/currencies.service";
import { CalendarDateInput } from "../shared/CalendarDateInput";
import { toCalendarDate } from "../shared/calendar-date";

type GoalOption = {
  value: string;
  label: string;
};

type RecurringAdminFormModalProps = {
  visible: boolean;
  mode: "create" | "edit";
  form: CreateRecurringTransactionInput;
  accountOptions: AccountOption[];
  categoryOptions: CategoryOption[];
  goalOptions: GoalOption[];
  isSubmitting: boolean;
  onClose: () => void;
  onChange: (next: CreateRecurringTransactionInput) => void;
  onSubmit: () => void;
};

const FREQUENCY_OPTIONS: { value: Frequency; labelKey: string }[] = [
  { value: Frequency.Daily, labelKey: "recurringAdmin.item.frequency.daily" },
  { value: Frequency.Weekly, labelKey: "recurringAdmin.item.frequency.weekly" },
  { value: Frequency.BiWeekly, labelKey: "recurringAdmin.item.frequency.biWeekly" },
  { value: Frequency.Monthly, labelKey: "recurringAdmin.item.frequency.monthly" },
  { value: Frequency.Quarterly, labelKey: "recurringAdmin.item.frequency.quarterly" },
  { value: Frequency.Yearly, labelKey: "recurringAdmin.item.frequency.yearly" },
];

function FieldLabel({ children }: { children: string }) {
  return <Text className="mb-2 text-xs font-semibold tracking-wider text-app-textSecondary">{children}</Text>;
}

function InputField(props: {
  value: string | number;
  onChangeText: (value: string) => void;
  placeholder: string;
  keyboardType?: "default" | "numeric" | "decimal-pad";
}) {
  const { colors: themeColors } = useAppTheme();
  return (
    <TextInput
      value={String(props.value)}
      onChangeText={props.onChangeText}
      placeholder={props.placeholder}
      placeholderTextColor={themeColors.textMuted}
      keyboardType={props.keyboardType ?? "default"}
      className="rounded-xl border border-app-border bg-app-bgSecondary px-3 py-3 text-app-textPrimary"
    />
  );
}

export function RecurringAdminFormModal({
  visible,
  mode,
  form,
  accountOptions,
  categoryOptions,
  goalOptions,
  isSubmitting,
  onClose,
  onChange,
  onSubmit,
}: RecurringAdminFormModalProps) {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [amountInput, setAmountInput] = useState("");
  const [currencies, setCurrencies] = useState(getCurrencyOptionsSnapshot);
  const [currencySearch, setCurrencySearch] = useState("");
  const [isCurrencyPickerOpen, setIsCurrencyPickerOpen] = useState(false);
  const accountCurrency = accountOptions.find((account) => account.value === form.accountId)?.currencyCode || "USD";
  const selectedCurrency = form.currencyCode || accountCurrency;

  useEffect(() => subscribeToCurrencyOptions(setCurrencies), []);
  useEffect(() => {
    if (visible) void loadCurrencyOptions();
    else { setIsCurrencyPickerOpen(false); setCurrencySearch(""); }
  }, [visible]);

  function toSafeAmountString(value: unknown): string {
    if (typeof value === "number") {
      return Number.isFinite(value) ? String(value) : "";
    }

    if (typeof value === "string") {
      const normalized = normalizeAmountInput(value);
      return normalized;
    }

    return "";
  }

  useEffect(() => {
    if (!visible) {
      return;
    }

    setAmountInput(toSafeAmountString(form.amount));
  }, [visible, mode]);

  function normalizeAmountInput(rawValue: string): string {
    const normalizedDecimal = rawValue.replace(/,/g, ".");
    const digitsAndDotsOnly = normalizedDecimal.replace(/[^\d.]/g, "");

    const [integerPart = "", ...fractionParts] = digitsAndDotsOnly.split(".");
    if (fractionParts.length === 0) {
      return integerPart;
    }

    return `${integerPart}.${fractionParts.join("")}`;
  }

  function handleAmountChange(rawValue: string) {
    const normalizedValue = normalizeAmountInput(rawValue);
    setAmountInput(normalizedValue);

    if (!normalizedValue || normalizedValue === ".") {
      onChange({ ...form, amount: 0 });
      return;
    }

    const parsedAmount = Number(normalizedValue);
    if (Number.isFinite(parsedAmount)) {
      onChange({ ...form, amount: parsedAmount });
    }
  }

  return (
    <AppBottomSheetModal visible={visible} onClose={onClose} snapPoints={["88%"]} debugName="RecurringAdminFormModal">
        <View style={{ flex: 1, minHeight: 0 }}>
          <View style={{ flex: 1, minHeight: 0, paddingBottom: Math.max(insets.bottom, 16) }} className="rounded-t-3xl border border-app-border bg-app-bgPrimary p-4">
            <View className="mb-4 flex-row items-center justify-between">
              <Text className="text-lg font-bold text-app-textPrimary">
                {mode === "create" ? t("recurringAdmin.form.createTitle") : t("recurringAdmin.form.editTitle")}
              </Text>
              <Pressable onPress={onClose} className="h-8 w-8 items-center justify-center rounded-full bg-app-bgSecondary">
                <Text className="text-base font-bold text-app-textSecondary">×</Text>
              </Pressable>
            </View>

            <BottomSheetScrollView
              style={{ flex: 1, minHeight: 0 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 16 }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
            <FieldLabel>{t("recurringAdmin.form.fields.name")}</FieldLabel>
            <InputField
              value={form.name}
              onChangeText={(name) => onChange({ ...form, name })}
              placeholder={t("recurringAdmin.form.placeholders.name")}
            />

            <View className="mt-4">
              <FieldLabel>{t("recurringAdmin.form.fields.description")}</FieldLabel>
              <InputField
                value={form.description}
                onChangeText={(description) => onChange({ ...form, description })}
                placeholder={t("recurringAdmin.form.placeholders.description")}
              />
            </View>

            <View className="mt-4">
              <FieldLabel>{t("recurringAdmin.form.fields.amount")}</FieldLabel>
              <InputField
                value={amountInput}
                onChangeText={handleAmountChange}
                placeholder={t("recurringAdmin.form.placeholders.amount")}
                keyboardType="decimal-pad"
              />
            </View>

            <View className="mt-4">
              <FieldLabel>{t("recurring.payment.currency")}</FieldLabel>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: isCurrencyPickerOpen }}
                disabled={isSubmitting} onPress={() => setIsCurrencyPickerOpen(!isCurrencyPickerOpen)}
                className="min-h-12 justify-center rounded-xl border border-app-border bg-app-bgSecondary px-3 py-3">
                <Text className="text-app-textPrimary">{selectedCurrency}</Text>
              </Pressable>
              <Text className="mt-2 text-xs text-app-textSecondary">{t("recurring.payment.currencyHint")}</Text>
              {isCurrencyPickerOpen ? (
                <View className="mt-2 gap-1">
                  <TextInput accessibilityLabel={t("transactions.placeholders.searchCurrency")}
                    placeholder={t("transactions.placeholders.searchCurrency")} value={currencySearch} onChangeText={setCurrencySearch}
                    className="min-h-11 rounded-xl border border-app-border px-3 text-app-textPrimary" />
                  <ScrollView style={{ maxHeight: 220 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                    {[...new Map([{ code: accountCurrency, name: accountCurrency }, ...currencies].map((currency) => [currency.code, currency])).values()]
                      .filter(({ code, name }) => /^[A-Z]{3}$/.test(code) && `${code} ${name}`.toLowerCase().includes(currencySearch.trim().toLowerCase()))
                      .map(({ code, name }) => (
                        <Pressable key={code} accessibilityRole="button" disabled={isSubmitting}
                          onPress={() => { onChange({ ...form, currencyCode: code }); setIsCurrencyPickerOpen(false); }}
                          className="min-h-11 justify-center border-b border-app-border px-3 py-2">
                          <Text className="text-app-textPrimary">{code} — {name}</Text>
                        </Pressable>
                      ))}
                  </ScrollView>
                </View>
              ) : null}
            </View>

            <View className="mt-4 flex-row gap-3">
              <Pressable
                onPress={() => onChange({ ...form, transactionType: TransactionType.Income })}
                className={`flex-1 rounded-xl px-3 py-3 ${
                  form.transactionType === TransactionType.Income ? "bg-app-actionFill" : "bg-app-bgSecondary"
                }`}
              >
                <Text
                  className={`text-center text-sm font-semibold ${
                    form.transactionType === TransactionType.Income ? "text-white" : "text-app-textSecondary"
                  }`}
                >
                  {t("recurringAdmin.form.transactionType.income")}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => onChange({ ...form, transactionType: TransactionType.Expense })}
                className={`flex-1 rounded-xl px-3 py-3 ${
                  form.transactionType === TransactionType.Expense ? "bg-app-actionFill" : "bg-app-bgSecondary"
                }`}
              >
                <Text
                  className={`text-center text-sm font-semibold ${
                    form.transactionType === TransactionType.Expense ? "text-white" : "text-app-textSecondary"
                  }`}
                >
                  {t("recurringAdmin.form.transactionType.expense")}
                </Text>
              </Pressable>
            </View>

            <View className="mt-4">
              <FieldLabel>{t("recurringAdmin.form.fields.frequency")}</FieldLabel>
              <View className="flex-row flex-wrap gap-2">
                {FREQUENCY_OPTIONS.map((option) => {
                  const isActive = option.value === form.frequency;

                  return (
                    <Pressable
                      key={option.value}
                      onPress={() => onChange({ ...form, frequency: option.value })}
                      className={`rounded-full px-3 py-2 ${isActive ? "bg-app-actionFill" : "bg-app-bgSecondary"}`}
                    >
                      <Text className={`text-xs font-semibold ${isActive ? "text-white" : "text-app-textSecondary"}`}>
                        {t(option.labelKey as any)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View className="mt-4">
              <FieldLabel>{t("recurringAdmin.form.fields.account")}</FieldLabel>
              <View className="rounded-xl border border-app-border bg-app-bgSecondary p-2">
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {accountOptions.map((account) => {
                    const isSelected = form.accountId === account.value;

                    return (
                      <Pressable
                        key={account.value}
                        onPress={() => onChange({ ...form, accountId: account.value })}
                        className={`mr-2 rounded-lg px-3 py-2 ${isSelected ? "bg-app-actionFill" : "bg-app-border"}`}
                      >
                        <Text className={`text-xs font-semibold ${isSelected ? "text-white" : "text-app-textPrimary"}`}>
                          {account.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            </View>

            <View className="mt-4">
              <FieldLabel>{t("recurringAdmin.form.fields.category")}</FieldLabel>
              <View className="rounded-xl border border-app-border bg-app-bgSecondary p-2">
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {categoryOptions.map((category) => {
                    const isSelected = form.categoryId === category.value;

                    return (
                      <Pressable
                        key={category.value}
                        onPress={() => onChange({ ...form, categoryId: category.value })}
                        className={`mr-2 rounded-lg px-3 py-2 ${isSelected ? "bg-app-actionFill" : "bg-app-border"}`}
                      >
                        <Text className={`text-xs font-semibold ${isSelected ? "text-white" : "text-app-textPrimary"}`}>
                          {category.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            </View>

            <View className="mt-4">
              <FieldLabel>Goal (optional)</FieldLabel>
              <View className="rounded-xl border border-app-border bg-app-bgSecondary p-2">
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {goalOptions.map((goal) => {
                    const isSelected = (form.goalId ?? "") === goal.value;

                    return (
                      <Pressable
                        key={goal.value || "no-goal"}
                        onPress={() => onChange({ ...form, goalId: goal.value || null })}
                        className={`mr-2 rounded-lg px-3 py-2 ${isSelected ? "bg-app-actionFill" : "bg-app-border"}`}
                      >
                        <Text className={`text-xs font-semibold ${isSelected ? "text-white" : "text-app-textPrimary"}`}>
                          {goal.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            </View>



            <View className="mt-4">
              <FieldLabel>{t("recurringAdmin.form.fields.startDate")}</FieldLabel>
              <CalendarDateInput label={t("recurringAdmin.form.fields.startDate")} value={form.startDate}
                disabled={isSubmitting} onChange={(startDate) => onChange({ ...form, startDate })} />
            </View>

            <View className="mt-4">
              <FieldLabel>{t("recurringAdmin.form.optionalEndDate")}</FieldLabel>
              {form.endDate ? (
                <CalendarDateInput label={t("recurringAdmin.form.fields.endDate")} value={form.endDate}
                  minimum={form.startDate || undefined} disabled={isSubmitting}
                  onChange={(endDate) => onChange({ ...form, endDate })} />
              ) : <Text className="text-sm text-app-textSecondary">{t("recurringAdmin.form.noEndDate")}</Text>}
              <Pressable accessibilityRole="button" disabled={isSubmitting}
                onPress={() => onChange({ ...form, endDate: form.endDate ? "" : form.startDate || toCalendarDate(new Date()) })}
                className="mt-2 min-h-11 justify-center rounded-xl border border-app-border px-3 py-2">
                <Text className="text-sm font-semibold text-app-primary">{t(form.endDate ? "recurringAdmin.form.removeEndDate" : "recurringAdmin.form.addEndDate")}</Text>
              </Pressable>
            </View>
            </BottomSheetScrollView>

            <View className="mt-2 flex-row gap-3">
              <Pressable
                onPress={onClose}
                disabled={isSubmitting}
                className="flex-1 rounded-xl bg-app-bgSecondary px-4 py-3"
              >
                <Text className="text-center text-sm font-semibold text-app-textSecondary">{t("common.cancel")}</Text>
              </Pressable>

              <Pressable
                onPress={onSubmit}
                disabled={isSubmitting}
                className="flex-1 rounded-xl bg-app-actionFill px-4 py-3"
              >
                <Text className="text-center text-sm font-semibold text-white">
                  {isSubmitting ? t("recurringAdmin.form.actions.saving") : mode === "create" ? t("recurringAdmin.form.actions.create") : t("recurringAdmin.form.actions.save")}
                </Text>
              </Pressable>
            </View>
          </View>

        </View>
    </AppBottomSheetModal>
  );
}

