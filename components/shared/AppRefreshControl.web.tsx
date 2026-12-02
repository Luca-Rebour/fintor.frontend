import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { ActivityIndicator, Text, View, type RefreshControlProps } from "react-native";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "./app-theme";

// React Native Web places the ScrollView inside its refresh control.
export function AppRefreshControl({ children, refreshing, onRefresh, enabled = true, style }: RefreshControlProps & { children?: ReactNode }) {
  const host = useRef<ComponentRef<typeof View>>(null);
  const busy = useRef(false);
  const [distance, setDistance] = useState(0);
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  useEffect(() => {
    const element = host.current as unknown as HTMLElement | null;
    if (!element || !enabled) return;
    const scrollElement = element.lastElementChild as HTMLElement | null;
    const previousOverscroll = scrollElement?.style.overscrollBehaviorY;
    if (scrollElement) scrollElement.style.overscrollBehaviorY = "contain";
    let start: { x: number; y: number } | null = null;
    let pulled = 0;
    const reset = () => { start = null; pulled = 0; setDistance(0); };
    const touchStart = (event: TouchEvent) => {
      reset();
      const scroll = element.lastElementChild as HTMLElement | null;
      if (refreshing || busy.current || event.touches.length !== 1 || !scroll || scroll.scrollTop > 0) return;
      let target = event.target as HTMLElement | null;
      while (target && target !== element) {
        if (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.scrollTop > 0) return;
        target = target.parentElement;
      }
      start = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    };
    const touchMove = (event: TouchEvent) => {
      if (!start) return;
      if (event.touches.length !== 1) { reset(); return; }
      const dy = event.touches[0].clientY - start.y;
      const dx = Math.abs(event.touches[0].clientX - start.x);
      if (dy < 0 || dx > Math.max(10, dy)) { reset(); return; }
      if (dy > 10 && event.cancelable) event.preventDefault();
      pulled = Math.min(100, dy / 2);
      setDistance(pulled);
    };
    const touchEnd = () => {
      const shouldRefresh = pulled >= 60 && !refreshing && !busy.current;
      reset();
      if (!shouldRefresh || !onRefresh) return;
      busy.current = true;
      void Promise.resolve().then(onRefresh).finally(() => { busy.current = false; }).catch(() => {});
    };
    element.addEventListener("touchstart", touchStart, { passive: true });
    element.addEventListener("touchmove", touchMove, { passive: false });
    element.addEventListener("touchend", touchEnd);
    element.addEventListener("touchcancel", reset);
    return () => {
      if (scrollElement) scrollElement.style.overscrollBehaviorY = previousOverscroll ?? "";
      element.removeEventListener("touchstart", touchStart);
      element.removeEventListener("touchmove", touchMove);
      element.removeEventListener("touchend", touchEnd);
      element.removeEventListener("touchcancel", reset);
    };
  }, [enabled, refreshing, onRefresh]);

  return (
    <View ref={host} style={[{ flex: 1, minHeight: 0 }, style]}>
      {refreshing || distance > 0 ? <View accessibilityRole="progressbar" accessibilityLabel={t("common.refreshing")} style={{ height: refreshing ? 44 : distance, alignItems: "center", justifyContent: "center" }}>
        {refreshing ? <ActivityIndicator color={colors.actionPrimary} /> : <Text style={{ color: colors.actionPrimary }}>{t(distance >= 60 ? "common.releaseToRefresh" : "common.pullToRefresh")}</Text>}
      </View> : null}
      {children}
    </View>
  );
}
