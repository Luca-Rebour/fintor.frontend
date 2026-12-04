import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import { AppBottomSheetModal } from "../shared/AppBottomSheetModal";
import { useAppTheme } from "../shared/app-theme";
import { getAccountsSummaryData } from "../../services/account.service";
import { getGoalsData } from "../../services/goals.service";
import { getExchangeRateForCurrencies } from "../../services/currencies.service";
import { apiPost } from "../../services/api.client";
import { resolveApiErrorMessage } from "../../i18n/resolve-api-error-message";
import { isApiError } from "../../types/api/api-error";
import type { AccountSummaryModel } from "../../types/models/account.model";
import type { GoalModel } from "../../types/models/goal.model";
import type { TransferInputModel } from "../../types/models/transaction.model";

type Preview = { amount: number; currencyCode: string; conversionRate: number; destinationAmount: number | null; destinationCurrencyCode: string | null };
type Props = { visible: boolean; onClose: () => void; onCreateTransfer: (input: TransferInputModel) => Promise<void> };

function newRequestId() {
  return globalThis.crypto?.randomUUID?.() ?? "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (character) => {
    const value = Math.floor(Math.random() * 16);
    return (character === "x" ? value : (value & 3) | 8).toString(16);
  });
}

export function CreateTransferModal({ visible, onClose, onCreateTransfer }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [accounts, setAccounts] = useState<AccountSummaryModel[]>([]);
  const [goals, setGoals] = useState<GoalModel[]>([]);
  const [sourceId, setSourceId] = useState("");
  const [kind, setKind] = useState<"account" | "goal">("account");
  const [destinationId, setDestinationId] = useState("");
  const [amount, setAmount] = useState("");
  const [rate, setRate] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [quoting, setQuoting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [review, setReview] = useState<{ input: TransferInputModel; preview: Preview } | null>(null);
  const submitting = useRef(false);
  const intent = useRef<{ fingerprint: string; id: string } | null>(null);
  const unresolved = useRef<{ input: TransferInputModel; preview: Preview } | null>(null);
  const source = accounts.find((account) => account.value === sourceId);
  const destination = accounts.find((account) => account.value === destinationId);
  const crossCurrency = kind === "account" && Boolean(source && destination && source.currencyCode !== destination.currencyCode);
  const destinations = kind === "account"
    ? accounts.filter((account) => account.value !== sourceId).map((account) => ({ id: account.value, label: `${account.label} (${account.currencyCode})` }))
    : goals.filter((goal) => goal.accountId === sourceId).map((goal) => ({ id: goal.id, label: goal.title }));

  useEffect(() => {
    if (!visible) return;
    let active = true;
    setLoading(true); setError("");
    const pending = unresolved.current;
    setReview(pending);
    if (pending) {
      setSourceId(pending.input.accountId); setKind(pending.input.goalId ? "goal" : "account");
      setDestinationId(pending.input.goalId ?? pending.input.destinationAccountId ?? "");
      setAmount(String(pending.input.amount)); setRate(String(pending.input.conversionRate ?? 1)); setDescription(pending.input.description ?? "");
    } else { setAmount(""); setDescription(""); setDestinationId(""); intent.current = null; }
    void Promise.all([getAccountsSummaryData(), getGoalsData(true)]).then(([nextAccounts, nextGoals]) => {
      if (!active) return;
      setAccounts(nextAccounts); setGoals(nextGoals); setSourceId(pending?.input.accountId ?? nextAccounts[0]?.value ?? "");
    }).catch((failure) => { if (active) setError(resolveApiErrorMessage(failure, t, "transfers.failed")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [visible, t]);

  useEffect(() => {
    if (unresolved.current) return;
    setReview(null); setRate(""); setQuoting(false);
    if (!visible || !crossCurrency || !source || !destination) return;
    let active = true;
    setQuoting(true);
    void getExchangeRateForCurrencies(source.currencyCode, destination.currencyCode).then((nextRate) => {
      if (active && nextRate != null) setRate(String(nextRate));
    }).finally(() => { if (active) setQuoting(false); });
    return () => { active = false; };
  }, [visible, sourceId, destinationId, crossCurrency, source?.currencyCode, destination?.currencyCode]);

  function close() { if (!submitting.current) onClose(); }
  function edit() { setReview(null); setError(""); }

  async function submit() {
    if (submitting.current) return;
    setError("");
    if (review) {
      submitting.current = true; setBusy(true);
      unresolved.current = review;
      try { await onCreateTransfer(review.input); unresolved.current = null; onClose(); }
      catch (failure) {
        // Auth, throttling and gateway responses do not establish whether an earlier attempt committed.
        if (isApiError(failure) && (failure.status === 400 || failure.status === 422) &&
            (failure.code === "InsufficientBalance" || failure.code === "ValidationError")) unresolved.current = null;
        setError(resolveApiErrorMessage(failure, t, "transfers.failed"));
      }
      finally { submitting.current = false; setBusy(false); }
      return;
    }
    const parsedAmount = Number(amount.replace(",", "."));
    const parsedRate = crossCurrency ? Number(rate.replace(",", ".")) : 1;
    if (!source || !destinations.some((option) => option.id === destinationId) || !Number.isFinite(parsedAmount) ||
        parsedAmount <= 0 || !/^\d+([.,]\d{1,2})?$/.test(amount.trim()) || !Number.isFinite(parsedRate) || parsedRate <= 0) {
      setError(t("transfers.invalid")); return;
    }
    if (parsedAmount > source.availableBalance) { setError(t("transfers.insufficient")); return; }
    const fields = { accountId: sourceId, destinationAccountId: kind === "account" ? destinationId : null,
      goalId: kind === "goal" ? destinationId : null, amount: parsedAmount, conversionRate: parsedRate, description: description.trim() };
    const fingerprint = JSON.stringify(fields);
    if (intent.current?.fingerprint !== fingerprint) intent.current = { fingerprint, id: newRequestId() };
    const input = { ...fields, requestId: intent.current.id };
    submitting.current = true; setBusy(true);
    try {
      const preview = await apiPost<Preview>("/transfers/preview", input);
      setReview({ input, preview });
    } catch (failure) { setError(resolveApiErrorMessage(failure, t, "transfers.failed")); }
    finally { submitting.current = false; setBusy(false); }
  }

  function option(id: string, label: string, selected: boolean, onPress: () => void) {
    return <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={label}
      disabled={busy} onPress={onPress} className="mb-2 min-h-12 justify-center rounded-xl border px-3 py-3"
      style={{ borderColor: selected ? colors.actionPrimary : colors.border, backgroundColor: selected ? colors.surfaceCard : colors.surfaceElevated }}>
      <Text className="text-app-textPrimary">{selected ? "● " : "○ "}{label}</Text>
    </Pressable>;
  }

  const inputStyle = { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.surfaceElevated };
  return <AppBottomSheetModal visible={visible} onClose={close} snapPoints={["92%"]} debugName="CreateTransferModal">
    <View className="flex-1 bg-app-bgSecondary">
      <View className="flex-row items-center justify-between border-b border-app-border px-5 py-4">
        <Text accessibilityRole="header" className="text-xl font-bold text-app-textPrimary">{t("transfers.title")}</Text>
        <Pressable accessibilityRole="button" disabled={busy} onPress={close} className="min-h-11 justify-center px-2">
          <Text className="text-app-primary">{t("common.close")}</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        {loading ? <ActivityIndicator color={colors.actionPrimary} /> : <>
          {review ? <View className="gap-3 rounded-2xl border border-app-border bg-app-surface p-4">
            <Text accessibilityRole="header" className="text-lg font-semibold text-app-textPrimary">{t("transfers.review")}</Text>
            <Text className="text-app-textPrimary">{source?.label} → {destinations.find((item) => item.id === destinationId)?.label}</Text>
            <Text className="text-app-textPrimary">{t("transfers.sourceAmount")}: {review.preview.amount.toFixed(2)} {review.preview.currencyCode}</Text>
            {review.preview.destinationAmount != null ? <>
              <Text className="text-app-textPrimary">{t("transfers.destinationAmount")}: {review.preview.destinationAmount.toFixed(2)} {review.preview.destinationCurrencyCode}</Text>
              {crossCurrency ? <Text className="text-app-textSecondary">1 {review.preview.currencyCode} = {review.preview.conversionRate} {review.preview.destinationCurrencyCode}</Text> : null}
            </> : <Text className="text-app-textSecondary">{t("transfers.reserveHint")}</Text>}
            {unresolved.current ? <Text className="text-app-textSecondary">{t("transfers.pendingHint")}</Text> :
              <Pressable accessibilityRole="button" disabled={busy} onPress={edit} className="min-h-11 justify-center"><Text className="text-app-primary">{t("transfers.edit")}</Text></Pressable>}
          </View> : <>
            <Text className="mb-2 font-semibold text-app-textPrimary">{t("transfers.source")}</Text>
            {accounts.map((account) => option(account.value, `${account.label} · ${account.availableBalance.toFixed(2)} ${account.currencyCode} ${t("transfers.available")}`,
              sourceId === account.value, () => { setSourceId(account.value); setDestinationId(""); edit(); }))}
            <Text className="mb-2 mt-4 font-semibold text-app-textPrimary">{t("transfers.destination")}</Text>
            <View className="flex-row gap-2">
              {(["account", "goal"] as const).map((value) => <View key={value} className="flex-1">{option(value, t(`transfers.${value}`), kind === value,
                () => { setKind(value); setDestinationId(""); edit(); })}</View>)}
            </View>
            {destinations.map((item) => option(item.id, item.label, destinationId === item.id, () => { setDestinationId(item.id); edit(); }))}
            {destinations.length === 0 ? <Text className="mb-3 text-app-textSecondary">{t(kind === "goal" ? "transfers.noGoals" : "transfers.noAccounts")}</Text> : null}
            {kind === "goal" ? <Text className="mb-3 text-app-textSecondary">{t("transfers.reserveHint")}</Text> : null}
            <Text className="mb-2 mt-3 font-semibold text-app-textPrimary">{t("transfers.amount")} ({source?.currencyCode ?? ""})</Text>
            <TextInput accessibilityLabel={t("transfers.amount")} value={amount} onChangeText={(value) => { setAmount(value); edit(); }} editable={!busy}
              keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={colors.textSecondary} style={inputStyle} className="min-h-12 rounded-xl border px-3 py-3" />
            {crossCurrency ? <>
              <Text className="mb-2 mt-4 font-semibold text-app-textPrimary">{t("transfers.rate")} · 1 {source?.currencyCode} → {destination?.currencyCode}</Text>
              {quoting ? <ActivityIndicator color={colors.actionPrimary} /> : <TextInput accessibilityLabel={t("transfers.rate")} value={rate}
                onChangeText={(value) => { setRate(value); edit(); }} editable={!busy} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={colors.textSecondary}
                style={inputStyle} className="min-h-12 rounded-xl border px-3 py-3" />}
              <Text className="mt-2 text-xs text-app-textSecondary">{t("transfers.rateHint")}</Text>
            </> : null}
            <Text className="mb-2 mt-4 font-semibold text-app-textPrimary">{t("transfers.description")}</Text>
            <TextInput accessibilityLabel={t("transfers.description")} value={description} onChangeText={(value) => { setDescription(value); edit(); }} editable={!busy}
              maxLength={250} style={inputStyle} className="min-h-12 rounded-xl border px-3 py-3" />
          </>}
          {error ? <Text accessibilityRole="alert" className="mt-4 text-app-danger">{error}</Text> : null}
          <Pressable accessibilityRole="button" disabled={busy || quoting || !source} onPress={() => void submit()}
            className="mt-5 min-h-12 items-center justify-center rounded-xl px-4 py-3" style={{ backgroundColor: colors.actionPrimary, opacity: busy || quoting || !source ? 0.5 : 1 }}>
            {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={{ color: "#FFFFFF" }} className="font-semibold">{t(review ? "transfers.confirm" : "transfers.review")}</Text>}
          </Pressable>
        </>}
      </ScrollView>
    </View>
  </AppBottomSheetModal>;
}
