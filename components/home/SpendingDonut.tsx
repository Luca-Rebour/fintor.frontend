import { Text, View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";

const CENTER = 110;
const RADIUS = 91;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export type SpendingSlice = { color: string; share: number; offset: number };

export function SpendingDonut({ slices, totalLabel, total, accessibilityLabel }: {
  slices: readonly SpendingSlice[];
  totalLabel: string;
  total: string;
  accessibilityLabel: string;
}) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      className="mx-auto my-5 aspect-square w-full max-w-[220px] justify-center"
    >
      <Svg width="100%" height="100%" viewBox="0 0 220 220" aria-hidden>
        <G transform={`rotate(-90 ${CENTER} ${CENTER})`}>
          {slices.map(({ color, share, offset }) => (
            <Circle
              key={offset}
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              fill="none"
              stroke={color}
              strokeWidth={22}
              strokeDasharray={share < 1 ? [share * CIRCUMFERENCE, CIRCUMFERENCE] : undefined}
              strokeDashoffset={-offset * CIRCUMFERENCE}
            />
          ))}
        </G>
      </Svg>
      <View className="absolute inset-0 items-center justify-center px-10" pointerEvents="none" aria-hidden>
        <Text className="text-xs text-app-textSecondary">{totalLabel}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.55} className="mt-1 max-w-full text-center text-2xl font-semibold tabular-nums text-app-textPrimary">
          {total}
        </Text>
      </View>
    </View>
  );
}
