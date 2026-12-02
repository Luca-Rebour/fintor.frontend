import { useAppTheme } from "./app-theme";
import type { CalendarDateInputProps } from "./CalendarDateInput";

export function CalendarDateInput({ label, value, maximum, minimum = "0001-01-02", disabled, onChange }: CalendarDateInputProps) {
  const { colors } = useAppTheme();

  return (
    <input
      type="date"
      aria-label={label}
      value={value}
      min={minimum}
      max={maximum}
      disabled={disabled}
      onChange={(event) => onChange(event.currentTarget.value)}
      style={{
        width: "100%", minHeight: 44, padding: "0 12px", borderRadius: 12,
        border: `1px solid ${colors.border}`, color: colors.textPrimary, background: colors.surfaceElevated,
      }}
    />
  );
}
