import { RefreshControl, type RefreshControlProps } from "react-native";
import { useAppTheme } from "./app-theme";

export function AppRefreshControl(props: RefreshControlProps) {
  const { colors } = useAppTheme();
  return <RefreshControl tintColor={colors.actionPrimary} colors={[colors.actionPrimary]} {...props} />;
}
