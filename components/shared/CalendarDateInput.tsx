import { createElement, useState, type ChangeEvent } from "react";
import { Platform, Pressable, Text } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "./app-theme";
import { formatCalendarDate, parseCalendarDate, toCalendarDate } from "./calendar-date";

export type CalendarDateInputProps = {
  label: string;
  value: string;
  maximum?: string;
  minimum?: string;
  disabled: boolean;
  onChange: (value: string) => void;
};

export function CalendarDateInput({ label, value, maximum, minimum, disabled, onChange }: CalendarDateInputProps) {
  const { i18n } = useTranslation();
  const { scheme, colors } = useAppTheme();
  const [isOpen, setIsOpen] = useState(false);
  const isIos = Platform.OS === "ios";

  if (Platform.OS === "web") {
    return createElement("input", {
      type: "date", "aria-label": label, value, min: minimum, max: maximum, disabled,
      onChange: (event: ChangeEvent<HTMLInputElement>) => onChange(event.currentTarget.value),
      style: {
        display: "block", width: "100%", minWidth: 0, minHeight: 44, boxSizing: "border-box",
        borderRadius: 12, border: `1px solid ${colors.border}`, padding: "10px 12px",
        backgroundColor: colors.surfaceCard, color: colors.textPrimary, font: "inherit", colorScheme: scheme,
      },
    });
  }

  const parsed = value ? parseCalendarDate(value) : new Date();
  let pickerDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  if (minimum && pickerDate < parseCalendarDate(minimum)) pickerDate = parseCalendarDate(minimum);
  if (maximum && pickerDate > parseCalendarDate(maximum)) pickerDate = parseCalendarDate(maximum);
  const displayValue = value ? formatCalendarDate(value, i18n.language, true) : label;

  return (
    <>
      {!isIos ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}, ${displayValue}`}
          disabled={disabled}
          onPress={() => setIsOpen(true)}
          className="min-h-11 justify-center rounded-xl border border-app-border bg-app-surface px-3"
        >
          <Text className="text-sm text-app-textPrimary">{displayValue}</Text>
        </Pressable>
      ) : null}
      {isIos || isOpen ? (
        <DateTimePicker
          accessibilityLabel={label}
          value={pickerDate}
          maximumDate={maximum ? parseCalendarDate(maximum) : undefined}
          minimumDate={minimum ? parseCalendarDate(minimum) : undefined}
          mode="date"
          display={isIos ? "spinner" : "default"}
          themeVariant={isIos ? scheme : undefined}
          disabled={disabled}
          onChange={(_, date) => {
            setIsOpen(false);
            if (date) onChange(toCalendarDate(date));
          }}
        />
      ) : null}
    </>
  );
}
