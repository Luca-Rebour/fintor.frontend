import { Text, View } from "react-native";
import type { AppDatePickerProps } from "./DatePicker";
import { CalendarDateInput } from "./CalendarDateInput";
import { toCalendarDate } from "./calendar-date";

// Browser date controls support typing and calendar selection without a native module.
export function AppDatePicker({
  label, value, disabled = false, minimumDate, maximumDate, onChange,
}: AppDatePickerProps) {
  return (
    <View className="mt-3">
      <Text className="text-app-textSecondary text-xs uppercase mb-2">{label}</Text>
      <CalendarDateInput
        label={label}
        value={value}
        minimum={minimumDate ? toCalendarDate(minimumDate) : undefined}
        maximum={maximumDate ? toCalendarDate(maximumDate) : "9999-12-31"}
        disabled={disabled}
        onChange={onChange}
      />
    </View>
  );
}
