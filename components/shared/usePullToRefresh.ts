import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { resolveApiErrorMessage } from "../../i18n/resolve-api-error-message";
import { showErrorToast } from "./toast";

export function usePullToRefresh(reload: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  const pending = useRef(false);
  const { t } = useTranslation();
  async function onRefresh() {
    if (pending.current) return;
    pending.current = true;
    setRefreshing(true);
    try { await reload(); }
    catch (error) { showErrorToast(t("common.refreshFailed"), resolveApiErrorMessage(error, t, "common.refreshFailed")); }
    finally { pending.current = false; setRefreshing(false); }
  }
  return { refreshing, onRefresh };
}
