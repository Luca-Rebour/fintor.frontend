import { createElement, useState, type ChangeEvent } from "react";
import { Platform, Pressable, Text } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useAppTheme } from "./app-theme";

export function ReminderTimeInput({ label, value, disabled, onChange }: {
  label: string; value: string; disabled: boolean; onChange: (value: string) => void;
}) {
  const { colors, scheme } = useAppTheme();
  const [open, setOpen] = useState(false);
  if (Platform.OS === "web") return createElement("input", {
    type: "time", "aria-label": label, value, disabled, required: true, step: 60,
    onChange: (event: ChangeEvent<HTMLInputElement>) => onChange(event.currentTarget.value),
    style: {
      display: "block", width: "100%", minWidth: 0, minHeight: 44, boxSizing: "border-box",
      borderRadius: 12, border: `1px solid ${colors.border}`, padding: "10px 12px",
      backgroundColor: colors.surfaceCard, color: colors.textPrimary, font: "inherit", colorScheme: scheme,
    },
  });
  const [hours, minutes] = value.split(":").map(Number);
  const date = new Date(2000, 0, 15, hours, minutes);
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value}`} disabled={disabled}
      onPress={() => setOpen((current) => !current)} className="min-h-11 justify-center rounded-xl border border-app-border bg-app-surface px-3">
      <Text className="text-base text-app-textPrimary">{value}</Text>
    </Pressable>
    {open ? <DateTimePicker accessibilityLabel={label} value={date} mode="time" display={Platform.OS === "ios" ? "spinner" : "default"}
      disabled={disabled} themeVariant={scheme} onChange={(_, selected) => {
        if (Platform.OS !== "ios") setOpen(false);
        if (selected) onChange(`${String(selected.getHours()).padStart(2, "0")}:${String(selected.getMinutes()).padStart(2, "0")}`);
      }} /> : null}
  </>;
}
