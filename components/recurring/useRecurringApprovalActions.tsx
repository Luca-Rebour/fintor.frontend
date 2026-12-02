import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { resolveApiErrorMessage } from "../../i18n/resolve-api-error-message";
import {
  cancelPendingRecurringApproval,
  confirmPendingRecurringPayment,
  refreshRecurringTransactionsData,
} from "../../services/recurringTransactions.service";
import { isApiError } from "../../types/api/api-error";
import { TransactionType } from "../../types/enums/transactionType";
import type { RecurringPendingApprovalApiDTO } from "../../types/recurring";
import { BottomActionMenu } from "../shared/BottomActionMenu";
import { showErrorToast, showSuccessToast } from "../shared/toast";
import { CalendarDateInput } from "../shared/CalendarDateInput";
import { formatCalendarDate, parseCalendarDate, toCalendarDate } from "../shared/calendar-date";
import { RecurringPaymentConversion } from "./RecurringPaymentConversion";

type Approval = RecurringPendingApprovalApiDTO;
type ApprovalDialog =
  | { kind: "approve"; approval: Approval; scheduled: string; today: string }
  | { kind: "reject"; approval: Approval };

export function useRecurringApprovalActions() {
  const { t } = useTranslation();
  const inFlight = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [dialog, setDialog] = useState<ApprovalDialog | null>(null);
  const [dialogError, setDialogError] = useState("");

  async function submit(approval: Approval, kind: "approve" | "reject", date?: string, quoteId?: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setIsSubmitting(true);
    setDialogError("");
    try {
      if (kind === "reject") {
        await cancelPendingRecurringApproval(approval.id);
        showSuccessToast(t("recurring.success.rejectedTitle"), t("recurring.success.rejectedMessage"));
      } else {
        if (!quoteId) return;
        await confirmPendingRecurringPayment(approval.id, quoteId, date);
        showSuccessToast(t("recurring.success.confirmedTitle"), t("recurring.success.confirmedMessage"));
      }
      setDialog(null);
    } catch (error) {
      if (isApiError(error) && error.status === 409) {
        void refreshRecurringTransactionsData().catch(() => {});
        setDialog(null);
        showErrorToast(t("recurring.errors.genericTitle"), t("recurring.errors.approvalConflict"));
      } else {
        const fallback = kind === "reject" ? "recurring.errors.couldNotReject" : "recurring.errors.couldNotConfirm";
        const message = resolveApiErrorMessage(error, t, fallback);
        if (dialog) setDialogError(message);
        else showErrorToast(t("recurring.errors.genericTitle"), message);
      }
    } finally {
      inFlight.current = false;
      setIsSubmitting(false);
    }
  }

  function requestConfirm(approval: Approval) {
    if (inFlight.current || dialog) return;
    const type = String(approval.transactionType).toLowerCase();
    const scheduled = approval.dueDate.slice(0, 10);
    const today = toCalendarDate(new Date());
    setDialogError("");
    const expense = type === String(TransactionType.Expense) || type === "expense" || type === "expenses";
    setDialog({ kind: "approve", approval, scheduled: expense ? scheduled : today, today });
  }

  function requestReject(approval: Approval) {
    if (inFlight.current || dialog) return;
    setDialogError("");
    setDialog({ kind: "reject", approval });
  }

  const approvalDialog = dialog ? (
    <RecurringApprovalDialog
      key={`${dialog.kind}:${dialog.approval.id}`}
      dialog={dialog}
      error={dialogError}
      isSubmitting={isSubmitting}
      onClose={() => { if (!inFlight.current) setDialog(null); }}
      onSubmit={(date, quoteId) => { void submit(dialog.approval, dialog.kind, date, quoteId); }}
    />
  ) : null;

  return { requestConfirm, requestReject, isSubmitting, approvalDialog };
}

function RecurringApprovalDialog({ dialog, error, isSubmitting, onClose, onSubmit }: {
  dialog: ApprovalDialog;
  error: string;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (date?: string, quoteId?: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const [quoteId, setQuoteId] = useState<string | null>(null);
  const [choice, setChoice] = useState<"scheduled" | "today" | "custom">("scheduled");
  const [customDate, setCustomDate] = useState(dialog.kind === "approve" ? (
    dialog.scheduled <= dialog.today ? dialog.scheduled : dialog.today
  ) : "");
  const isReject = dialog.kind === "reject";
  const selectedDate = isReject ? undefined : choice === "custom" ? customDate : dialog[choice];
  const invalidDate = !isReject && choice === "custom" && (!customDate || customDate <= "0001-01-01" || customDate > dialog.today);

  return (
    <BottomActionMenu visible dismissible={!isSubmitting} title={t(isReject ? "recurring.rejection.title" : "recurring.payment.title")} onClose={onClose}>
      <View className="gap-3 px-5 py-4">
        <Text className="text-sm font-semibold text-app-textPrimary">{dialog.approval.description}</Text>
        {isReject ? (
          <Text className="text-sm text-app-textSecondary">{t("recurring.rejection.message")}</Text>
        ) : (
          <>
            <RecurringPaymentConversion approval={dialog.approval} disabled={isSubmitting} onQuoteChange={setQuoteId} />
            <View accessibilityRole="radiogroup" className="gap-2">
              {(["scheduled", "today", "custom"] as const).map((option) => {
                const selected = option === choice;
                return (
                  <Pressable
                    key={option}
                    accessibilityRole="radio"
                    aria-checked={selected}
                    disabled={isSubmitting}
                    onPress={() => setChoice(option)}
                    className={`min-h-12 flex-row items-center gap-3 rounded-xl border px-3 py-2 ${selected ? "border-app-primary bg-app-surface" : "border-app-border"}`}
                  >
                    <View className={`h-5 w-5 items-center justify-center rounded-full border ${selected ? "border-app-primary" : "border-app-textMuted"}`}>
                      {selected ? <View className="h-2.5 w-2.5 rounded-full bg-app-actionFill" /> : null}
                    </View>
                    <View className="flex-1">
                      <Text className="text-sm font-semibold text-app-textPrimary">{t(`recurring.approvalDate.${option}`)}</Text>
                      {option !== "custom" ? (
                        <Text className="text-sm text-app-textSecondary">{formatCalendarDate(dialog[option], i18n.language, true)}</Text>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
            {choice === "custom" ? (
              <CalendarDateInput
                label={t("recurring.approvalDate.customLabel")}
                value={customDate}
                maximum={dialog.today}
                disabled={isSubmitting}
                onChange={setCustomDate}
              />
            ) : null}
          </>
        )}
        {error ? <Text accessibilityRole="alert" className="text-sm text-app-danger">{error}</Text> : null}
        <View className="flex-row flex-wrap gap-2">
          <Pressable accessibilityRole="button" disabled={isSubmitting} onPress={onClose} className="min-h-11 flex-1 items-center justify-center rounded-xl border border-app-border px-3 py-2">
            <Text className="text-sm font-semibold text-app-textPrimary">{t(isReject ? "recurring.actions.keep" : "common.cancel")}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={isSubmitting || invalidDate || (!isReject && !quoteId)}
            onPress={() => onSubmit(selectedDate, quoteId ?? undefined)}
            className={`min-h-11 flex-1 items-center justify-center rounded-xl px-3 py-2 disabled:opacity-50 ${isReject ? "bg-app-dangerFill" : "bg-app-actionFill"}`}
          >
            <Text className="text-sm font-semibold text-white">
              {isSubmitting ? "…" : t(isReject ? "recurring.actions.reject" : "recurring.approvalDate.submit")}
            </Text>
          </Pressable>
        </View>
      </View>
    </BottomActionMenu>
  );
}
