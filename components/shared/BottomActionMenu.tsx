import { useReducedMotion } from "react-native-reanimated";
import { AppToast } from "./AppToast";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "./app-theme";
import { ActionMenuHeader, type ActionMenuProps } from "./ActionMenuContent";

export function BottomActionMenu({ visible, title, onClose, dismissible = true, avoidKeyboard = false, children }: ActionMenuProps) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  return (
    <Modal visible={visible} animationType={reduceMotion ? "none" : "slide"} transparent onRequestClose={() => { if (dismissible) onClose(); }}>
      <KeyboardAvoidingView enabled={avoidKeyboard} behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          accessibilityLabel={t("common.cancel")}
          disabled={!dismissible}
          onPress={onClose}
        />
        <View accessibilityViewIsModal style={[styles.panel, { backgroundColor: colors.surfaceCard, paddingBottom: Math.max(insets.bottom, 12) }]}>
          <ActionMenuHeader title={title} onClose={onClose} dismissible={dismissible} />
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
      {visible ? <AppToast /> : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" },
  panel: { width: "100%", maxWidth: 520, maxHeight: "80%", alignSelf: "center", borderTopLeftRadius: 24, borderTopRightRadius: 24 },
});
