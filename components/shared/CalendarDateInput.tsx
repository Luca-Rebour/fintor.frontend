import { useState } from "react";
import { Platform, Pressable, Text } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "./app-theme";
import { formatCalendarDate, parseCalendarDate, toCalendarDate } from "./calendar-date";

export type CalendarDateInputProps = {
  label: string;
  value: string;
  maximum: string;
  minimum?: string;
  disabled: boolean;
  onChange: (value: string) => void;
};

export function CalendarDateInput({ label, value, maximum, minimum, disabled, onChange }: CalendarDateInputProps) {
  const { i18n } = useTranslation();
  const { scheme } = useAppTheme();
  const [isOpen, setIsOpen] = useState(false);
  const isIos = Platform.OS === "ios";

  return (
    <>
      {!isIos ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}, ${formatCalendarDate(value, i18n.language, true)}`}
          disabled={disabled}
          onPress={() => setIsOpen(true)}
          className="min-h-11 justify-center rounded-xl border border-app-border bg-app-surface px-3"
        >
          <Text className="text-sm text-app-textPrimary">{formatCalendarDate(value, i18n.language, true)}</Text>
        </Pressable>
      ) : null}
      {isIos || isOpen ? (
        <DateTimePicker
          accessibilityLabel={label}
          value={parseCalendarDate(value)}
          maximumDate={parseCalendarDate(maximum)}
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
