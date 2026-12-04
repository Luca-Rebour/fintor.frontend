import { useAppTheme } from "../shared/app-theme";
import { APP_COLORS } from "../../constants/colors";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { AppIcon } from "../shared/AppIcon";
import { ActionMenuRow } from "../shared/ActionMenuContent";
import { BottomActionMenu } from "../shared/BottomActionMenu";

type TransactionActionButtonsProps = {
  onAddExpense?: () => void;
  onAddIncome?: () => void;
  onAddTransfer?: () => void;
  onAddCategory?: () => void;
  onMenuOpen?: () => void;
};

export function TransactionActionButtons({
  onAddExpense,
  onAddIncome,
  onAddTransfer,
  onAddCategory,
  onMenuOpen,
}: TransactionActionButtonsProps) {
  const { colors: themeColors } = useAppTheme();
  const { t } = useTranslation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  function handleActionPress(action?: () => void) {
    setIsMenuOpen(false);
    action?.();
  }

  return (
    <>
      <View className="absolute bottom-6 right-4 items-end">
        <Pressable
          onPress={() => {
            setIsMenuOpen(true);
            onMenuOpen?.();
          }}
          accessibilityRole="button"
          accessibilityLabel={t("transactions.actions.menuTitle")}
          style={{ backgroundColor: themeColors.actionFill }}
          className="h-16 w-16 items-center justify-center rounded-full border border-app-border"
        >
          <AppIcon name="Plus" size={26} color={APP_COLORS.onAction} />
        </Pressable>
      </View>

      <BottomActionMenu
        visible={isMenuOpen}
        title={t("transactions.actions.menuTitle")}
        onClose={() => setIsMenuOpen(false)}
      >
        <View className="gap-1 px-3 py-2">
          <ActionMenuRow icon="DollarSign" color={themeColors.success} label={t("transactions.actions.addIncome")} onPress={() => handleActionPress(onAddIncome)} />
          <ActionMenuRow icon="CircleMinus" color={themeColors.danger} label={t("transactions.actions.addExpense")} onPress={() => handleActionPress(onAddExpense)} />
          <ActionMenuRow icon="ArrowRightLeft" label={t("transfers.title")} onPress={() => handleActionPress(onAddTransfer)} />
          <ActionMenuRow icon="Tag" label={t("transactions.actions.addCategory")} onPress={() => handleActionPress(onAddCategory)} />
        </View>
      </BottomActionMenu>
    </>
  );
}

