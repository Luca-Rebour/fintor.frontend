import { useAppTheme } from "../shared/app-theme";
import { APP_COLORS } from "../../constants/colors";
import { useMemo, useRef } from "react";
import { Animated, PanResponder, Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { AppIcon } from "../shared/AppIcon";

import { TransactionModel as TransactionDTO } from "../../types/models/transaction.model";

type TransactionListItemProps = {
  transaction: TransactionDTO;
  isExpanded: boolean;
  onToggle: (id: string) => void;
  onSwipeLeft?: (id: string) => void;
  onDeleteRequest?: (id: string) => void;
  onSwipeGestureChange?: (isSwiping: boolean) => void;
  displayAmount?: number;
  displayCurrencyCode?: string;
};

function getCategoryTint(color?: string, alpha = 0.12) {
  const hex = (color ?? "").trim();

  if (/^#([0-9a-fA-F]{3})$/.test(hex)) {
    const [r, g, b] = hex
      .slice(1)
      .split("")
      .map((c) => parseInt(c + c, 16));
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  if (/^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(hex)) {
    const raw = hex.slice(1, 7);
    const r = parseInt(raw.slice(0, 2), 16);
    const g = parseInt(raw.slice(2, 4), 16);
    const b = parseInt(raw.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  const rgbMatch = hex.match(/^rgba?\((\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    const [, r, g, b] = rgbMatch;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  return "rgba(36, 79, 186, 0.10)";
}

function TransactionExpandedDetails({
  transaction,
  onDeleteRequest,
}: {
  transaction: TransactionDTO;
  onDeleteRequest?: (id: string) => void;
}) {
  const { t } = useTranslation();
  const txnDate = new Date(transaction.date);

  return (
    <View className="px-4 pb-4 pt-2 border-t border-app-border">
      <View className="rounded-xl p-3">
        {transaction.transactionType === 2 && transaction.destinationAmount != null ? <View className="mb-3 gap-1">
          <Text className="text-sm text-app-textPrimary">{t("transfers.destinationAmount")}: {transaction.destinationAmount.toFixed(2)} {transaction.destinationCurrencyCode}</Text>
          {transaction.conversionRate != null ? <Text className="text-xs text-app-textSecondary">{t("transfers.rate")}: {transaction.conversionRate}</Text> : null}
        </View> : null}
        {transaction.originalAmount != null && transaction.originalCurrencyCode && transaction.conversionRate != null ? (
          <View className="mb-3 gap-1">
            <Text className="text-sm text-app-textPrimary">{t("recurring.payment.history", {
              amount: transaction.originalAmount, currency: transaction.originalCurrencyCode, rate: transaction.conversionRate,
            })}</Text>
            <Text className="text-xs text-app-textSecondary">{t("recurring.payment.historyQuote", {
              source: t(transaction.conversionSource === "manual" ? "recurring.payment.manual" : "recurring.payment.reference"),
              date: transaction.conversionRateDate || "",
            })}</Text>
          </View>
        ) : null}
        <View className="flex-row items-start justify-between">
          <View className="flex-1 pr-3">
            <Text className="text-[11px] uppercase tracking-wide text-app-textSecondary">
              {t("transactions.fields.description")}
            </Text>
            <Text className="text-sm text-app-textPrimary mt-1 leading-5">
              {transaction.description?.trim() || t("transactions.labels.noDescription")}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("transactions.delete.title")}
            onPress={() => onDeleteRequest?.(transaction.id)}
            className="h-9 w-9 items-center justify-center rounded-lg border border-red-500/40 bg-red-500/10"
          >
            <AppIcon name="Trash2" size={16} color="#F87171" />
          </Pressable>
        </View>

        <View className="mt-3 pt-3 border-t border-app-border flex-row">
          <View className="flex-1 pr-2">
            <Text className="text-[11px] uppercase tracking-wide text-app-textSecondary">
              {t("transactions.fields.date")}
            </Text>
            <Text className="text-sm text-app-textPrimary mt-1">
              {txnDate.toLocaleDateString("es-ES", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
              })}
            </Text>
          </View>

          <View className="flex-1 pl-2">
            <Text className="text-[11px] uppercase tracking-wide text-app-textSecondary">
              {t("transactions.fields.time")}
            </Text>
            <Text className="text-sm text-app-textPrimary mt-1">
              {txnDate.toLocaleTimeString("es-ES", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

export function TransactionListItem({
  transaction,
  isExpanded,
  onToggle,
  onSwipeLeft,
  onDeleteRequest,
  onSwipeGestureChange,
  displayAmount,
  displayCurrencyCode,
}: TransactionListItemProps) {
  const { colors: themeColors } = useAppTheme();
  const { t } = useTranslation();
  const SWIPE_TRIGGER_DISTANCE = 72;
  const translateX = useRef(new Animated.Value(0)).current;
  const deleteRevealOpacity = translateX.interpolate({
    inputRange: [-110, -18, 0],
    outputRange: [1, 0.25, 0],
    extrapolate: "clamp",
  });

  const deleteRevealScale = translateX.interpolate({
    inputRange: [-110, -18, 0],
    outputRange: [1, 0.88, 0.75],
    extrapolate: "clamp",
  });

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gestureState) => {
          const horizontalGesture = Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.15;
          return horizontalGesture && gestureState.dx < -8;
        },
        onPanResponderGrant: () => {
          onSwipeGestureChange?.(true);
        },
        onPanResponderMove: (_, gestureState) => {
          const clampedDx = Math.max(-110, Math.min(0, gestureState.dx));
          translateX.setValue(clampedDx);
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderRelease: (_, gestureState) => {
          const didSwipeLeft = gestureState.dx <= -SWIPE_TRIGGER_DISTANCE;

          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
            bounciness: 0,
            speed: 22,
          }).start();

          onSwipeGestureChange?.(false);

          if (didSwipeLeft) {
            onSwipeLeft?.(transaction.id);
          }
        },
        onPanResponderTerminate: () => {
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
            bounciness: 0,
            speed: 22,
          }).start();
          onSwipeGestureChange?.(false);
        },
      }),
    [onSwipeGestureChange, onSwipeLeft, transaction.id, translateX],
  );

  const color = transaction.categoryColor || themeColors.actionPrimary;
  const isTransfer = transaction.transactionType === 2;
  const categoryLabel = isTransfer ? t(transaction.isGoalAllocation ? "transfers.allocation" : "transfers.between")
    : transaction.categoryName?.trim() || t("transactions.labels.otherCategory");
  const accountLabel = isTransfer
    ? `${transaction.accountName ?? ""} → ${transaction.isGoalAllocation
      ? transaction.goalId ? transaction.goalTitle ?? "" : t("transfers.released")
      : transaction.destinationAccountName ?? ""}`
    : transaction.accountName?.trim() || t("transactions.labels.mainAccount");
  const currencyCode = displayCurrencyCode?.trim().toUpperCase() || transaction.currencyCode?.trim().toUpperCase() || "USD";
  const amountToDisplay = Number.isFinite(displayAmount) ? Math.abs(displayAmount as number) : Math.abs(transaction.amount);

  return (
    <View className="mb-3 overflow-hidden rounded-2xl border border-app-border bg-app-card">
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          width: 110,
          backgroundColor: APP_COLORS.dangerDark,
          alignItems: "center",
          justifyContent: "center",
          opacity: deleteRevealOpacity,
        }}
      >
        <Animated.View style={{ transform: [{ scale: deleteRevealScale }] }}>
          <AppIcon name="Trash2" size={22} color={APP_COLORS.onAction} />
        </Animated.View>
      </Animated.View>

      <Animated.View
        {...panResponder.panHandlers}
        style={{ transform: [{ translateX }] }}
      >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: isExpanded }}
        onPress={() => onToggle(transaction.id)}
        className="py-5 px-4 flex-row items-center"
      >
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 999,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: getCategoryTint(color),
            marginRight: 10,
          }}
        >
          
          <AppIcon
            name={isTransfer ? "ArrowRightLeft" : transaction.icon as any}
            color={transaction.categoryColor || themeColors.actionPrimary}
            size={20}
          />
        </View>

        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text
            numberOfLines={1}
            className="text-base font-semibold text-app-textPrimary"
          >
            {categoryLabel}
          </Text>
          <Text className="text-xs text-app-textSecondary mt-1">
            {accountLabel} -{" "}
            {new Date(transaction.date).toLocaleTimeString("es-ES", {
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
            })}
          </Text>
        </View>

        <View style={{ width: 90, alignItems: "flex-end" }}>
          <Text
            className={`text-base font-semibold tabular-nums ${
              isTransfer ? "text-app-primary" : transaction.transactionType == 1 ? "text-app-danger" : "text-app-success"
            }`}
          >
            {isTransfer ? transaction.isGoalAllocation ? "" : transaction.isIncomingTransfer ? "+" : "−" : transaction.transactionType == 1 ? "-" : "+"}
            {amountToDisplay.toFixed(2)}
          </Text>
          <Text className="mt-1 text-[10px] uppercase tracking-wide text-app-textSecondary">
            {currencyCode}
          </Text>
        </View>
      </Pressable>
      </Animated.View>

      {isExpanded ? (
        <TransactionExpandedDetails
          transaction={transaction}
          onDeleteRequest={onDeleteRequest}
        />
      ) : null}
    </View>
  );
}

