import { useEffect, useRef, useSyncExternalStore } from "react";
import { ToastContent } from "./ToastContent";
import { getToastSnapshot, subscribeToToast } from "./toast";
import "./toast.css";

export function AppToast() {
  const ref = useRef<HTMLDivElement>(null);
  const notice = useSyncExternalStore(subscribeToToast, getToastSnapshot, () => null);
  useEffect(() => {
    const host = ref.current;
    if (!host || !notice || typeof host.showPopover !== "function") return;
    // Popovers share the browser's top layer with modal dialogs; z-index alone cannot cover them.
    const raise = () => {
      host.hidePopover();
      host.showPopover();
    };
    raise();
    const observer = new MutationObserver((records) => {
      if (records.some((record) => record.target instanceof HTMLDialogElement && record.target.open)) raise();
    });
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
    return () => { observer.disconnect(); host.hidePopover(); };
  }, [notice]);
  return <div ref={ref} popover="manual" className="fintor-toast-host"><ToastContent /></div>;
}
