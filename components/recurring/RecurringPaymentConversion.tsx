import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { PaymentQuote, RecurringPendingApprovalApiDTO } from "../../types/recurring";
import { quotePendingRecurringApproval } from "../../services/recurringTransactions.service";
import { getAuthUserSnapshot } from "../../services/auth.service";
import { resolveApiErrorMessage } from "../../i18n/resolve-api-error-message";

export function RecurringPaymentConversion({ approval, disabled, onQuoteChange }: {
  approval: RecurringPendingApprovalApiDTO;
  disabled: boolean;
  onQuoteChange: (quoteId: string | null) => void;
}) {
  const { t } = useTranslation();
  const [quote, setQuote] = useState<PaymentQuote | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rate, setRate] = useState("");
  const [amount, setAmount] = useState("");
  const [reportingRate, setReportingRate] = useState("");
  const [manualConversion, setManualConversion] = useState(false);
  const [manualReporting, setManualReporting] = useState(false);
  const requestVersion = useRef(0);
  const target = quote?.currencyCode || approval.accountCurrencyCode || approval.currencyCode;
  const base = quote?.reportingCurrencyCode || getAuthUserSnapshot()?.baseCurrencyCode || "USD";
  const sameCurrency = approval.currencyCode === target;
  const number = (value: string) => Number(value.replace(",", "."));

  async function calculate(initial = false) {
    const version = ++requestVersion.current;
    setLoading(true); setError(""); onQuoteChange(null);
    try {
      const overrides = {
        ...(!initial && manualConversion ? { conversionRate: number(rate) } : {}),
        ...(!initial && manualReporting ? { reportingRate: number(reportingRate) } : {}),
      };
      if (Object.values(overrides).some((value) => !Number.isFinite(value) || value <= 0))
        throw new Error(t("recurring.payment.invalidRate"));
      const next = await quotePendingRecurringApproval(approval.id, overrides);
      if (version !== requestVersion.current) return;
      setQuote(next); setRate(String(next.conversionRate)); setAmount(next.amount.toFixed(2));
      setReportingRate(String(next.reportingRate)); onQuoteChange(next.id);
    } catch (failure) {
      if (version === requestVersion.current)
        setError(failure instanceof Error && failure.message === t("recurring.payment.invalidRate")
          ? failure.message : resolveApiErrorMessage(failure, t, "recurring.payment.unavailable"));
    } finally { if (version === requestVersion.current) setLoading(false); }
  }

  useEffect(() => {
    void calculate(true);
    return () => { requestVersion.current++; };
  }, [approval.id]);

  function changeRate(value: string) {
    setRate(value); setManualConversion(true); onQuoteChange(null);
    const parsed = number(value);
    setAmount(Number.isFinite(parsed) && parsed > 0 ? (approval.amount * parsed).toFixed(2) : "");
  }

  return (
    <View className="gap-3 rounded-xl border border-app-border bg-app-bgSecondary p-3">
      <Text className="text-sm text-app-textPrimary">{t("recurring.payment.original", { amount: approval.amount, currency: approval.currencyCode })}</Text>
      <Text className="text-sm text-app-textSecondary">{approval.accountName} · {target}</Text>
      {loading ? <ActivityIndicator accessibilityLabel={t("recurring.payment.loading")} /> : null}
      {!sameCurrency ? (
        <>
          <Text className="text-sm text-app-textPrimary">{t("recurring.payment.rate", { source: approval.currencyCode, target })}</Text>
          <TextInput accessibilityLabel={t("recurring.payment.rate", { source: approval.currencyCode, target })}
            value={rate} onChangeText={changeRate} keyboardType="decimal-pad" editable={!disabled && !loading}
            className="min-h-11 rounded-xl border border-app-border bg-app-surface px-3 text-app-textPrimary" />
        </>
      ) : null}
      <Text className="text-sm font-semibold text-app-textPrimary">{t("recurring.payment.accountAmount", { currency: target })}</Text>
      <TextInput accessibilityLabel={t("recurring.payment.accountAmount", { currency: target })}
        value={amount} keyboardType="decimal-pad" editable={!sameCurrency && !disabled && !loading}
        onChangeText={(value) => {
          setAmount(value); setManualConversion(true); onQuoteChange(null);
          const parsed = number(value);
          setRate(Number.isFinite(parsed) && parsed > 0 ? String(parsed / approval.amount) : "");
        }} className="min-h-11 rounded-xl border border-app-border bg-app-surface px-3 text-app-textPrimary" />
      {target !== base ? (
        <>
          <Text className="text-xs text-app-textSecondary">{t("recurring.payment.reportingRate", { source: target, target: base })}</Text>
          <TextInput accessibilityLabel={t("recurring.payment.reportingRate", { source: target, target: base })}
            value={reportingRate} keyboardType="decimal-pad" editable={!disabled && !loading}
            onChangeText={(value) => { setReportingRate(value); setManualReporting(true); onQuoteChange(null); }}
            className="min-h-11 rounded-xl border border-app-border bg-app-surface px-3 text-app-textPrimary" />
        </>
      ) : null}
      <Text className="text-xs text-app-textSecondary">{t("recurring.payment.referenceHint")}</Text>
      {quote ? <Text className="text-xs text-app-textSecondary">{t("recurring.payment.quoted", { date: quote.rateDate, source: t(quote.source === "manual" ? "recurring.payment.manual" : "recurring.payment.reference") })}</Text> : null}
      {error ? <Text accessibilityRole="alert" className="text-sm text-app-danger">{error}</Text> : null}
      <Pressable accessibilityRole="button" disabled={disabled || loading} onPress={() => { void calculate(); }}
        className="min-h-11 items-center justify-center rounded-xl border border-app-border px-3 py-2 disabled:opacity-50">
        <Text className="font-semibold text-app-primary">{t("recurring.payment.recalculate")}</Text>
      </Pressable>
    </View>
  );
}
