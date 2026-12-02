import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ToastContent } from "./ToastContent";

export function AppToast() {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 2147483647, elevation: 9999 }]}>
      <View pointerEvents="none" style={{ position: "absolute", top: insets.top + 12, left: 16, right: 16, alignItems: "center" }}>
        <ToastContent />
      </View>
    </View>
  );
}
