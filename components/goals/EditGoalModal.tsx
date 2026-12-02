import { useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import { resolveApiErrorMessage } from "../../i18n/resolve-api-error-message";
import type { GoalModel, UpdateGoalInputModel } from "../../types/models/goal.model";
import { updateGoal } from "../../services/goals.service";
import { BottomActionMenu } from "../shared/BottomActionMenu";
import { ActionMenuRow } from "../shared/ActionMenuContent";
import { useAppTheme } from "../shared/app-theme";
import { GoalReminderOptions, goalReminderLabel } from "./GoalReminderOptions";

export function EditGoalModal({ goal, onClose, onSave }: { goal: GoalModel; onClose: () => void; onSave: (updated: GoalModel) => void }) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [draft, setDraft] = useState<UpdateGoalInputModel>({
    title: goal.title, description: goal.description, targetAmount: goal.targetAmount, reminderFrequency: goal.reminderFrequency,
  });
  const [amount, setAmount] = useState(String(goal.targetAmount));
  const [showFrequencies, setShowFrequencies] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const sending = useRef(false);

  async function save() {
    if (sending.current) return;
    const title = draft.title.trim();
    const amountInput = amount.trim().replace(",", ".");
    const targetAmount = Number(amountInput);
    if (!title) return setError(t("goals.form.validation.titleRequired"));
    if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(amountInput) || !Number.isFinite(targetAmount) || targetAmount <= 0)
      return setError(t("goals.form.validation.targetAmountInvalid"));

    sending.current = true;
    setSaving(true);
    setError("");
    try {
      const updated = await updateGoal(goal.id, { ...draft, title, description: draft.description.trim(), targetAmount });
      onSave(updated);
    } catch (saveError) {
      setError(resolveApiErrorMessage(saveError, t, "goals.details.editFailed"));
    } finally {
      sending.current = false;
      setSaving(false);
    }
  }

  const fields = [
    { label: t("goals.form.fields.title"), value: draft.title, onChange: (title: string) => setDraft((previous) => ({ ...previous, title })) },
    { label: t("goals.form.fields.descriptionOptional"), value: draft.description, onChange: (description: string) => setDraft((previous) => ({ ...previous, description })) },
    { label: t("goals.form.fields.targetAmount"), value: amount, onChange: setAmount, decimal: true },
  ];

  return (
    <BottomActionMenu visible title={t(showFrequencies ? "goals.reminders.title" : "goals.details.edit")} avoidKeyboard dismissible={!saving} onClose={onClose}>
      <View className="gap-3 px-5 py-4">
        {showFrequencies ? (
          <>
            <Pressable accessibilityRole="button" onPress={() => setShowFrequencies(false)} className="min-h-11 justify-center self-start">
              <Text className="font-semibold text-app-primary">{t("navigation.back")}</Text>
            </Pressable>
            <GoalReminderOptions selected={draft.reminderFrequency} onChoose={(frequency) => {
              setDraft((previous) => ({ ...previous, reminderFrequency: frequency }));
              setShowFrequencies(false);
            }} />
          </>
        ) : (
          <>
            {fields.map(({ label, value, onChange, decimal }) => (
              <View key={label} className="gap-1">
                <Text className="text-sm font-medium text-app-textPrimary">{label}</Text>
                <TextInput accessibilityLabel={label} editable={!saving} value={value} onChangeText={onChange}
                  keyboardType={decimal ? "decimal-pad" : "default"} selectionColor={colors.actionPrimary}
                  className="min-h-12 rounded-xl border border-app-border bg-app-surface px-3 text-base text-app-textPrimary" />
              </View>
            ))}
            <Text className="text-sm font-medium text-app-textPrimary">{t("goals.reminders.title")}</Text>
            <ActionMenuRow card icon="Bell" label={t(goalReminderLabel(draft.reminderFrequency))} disabled={saving} onPress={() => setShowFrequencies(true)} />
            {error ? <Text accessibilityRole="alert" className="text-sm text-app-danger">{error}</Text> : null}
            <Pressable accessibilityRole="button" onPress={save} disabled={saving} className="min-h-12 items-center justify-center rounded-xl bg-app-actionFill disabled:opacity-50">
              <Text className="font-semibold text-white">{t(saving ? "goals.form.actions.saving" : "goals.details.save")}</Text>
            </Pressable>
          </>
        )}
      </View>
    </BottomActionMenu>
  );
}
