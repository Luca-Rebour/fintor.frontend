import { useEffect, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { ActionMenuProps } from "./ActionMenuContent";
import { AppIcon } from "./AppIcon";
import "./bottom-action-menu.css";

export function BottomActionMenu({ visible, title, onClose, dismissible = true, children }: ActionMenuProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  const titleId = useId();
  const { t } = useTranslation();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.setAttribute("closedby", dismissible ? "closerequest" : "none");
    if (visible && !dialog.open) dialog.showModal();
    if (!visible && dialog.open) dialog.close();
  }, [visible, dismissible]);

  function isOutside(dialog: HTMLDialogElement, x: number, y: number) {
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    return x < left || x > right || y < top || y > bottom;
  }

  return (
    <dialog
      ref={dialogRef}
      className="fintor-action-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => { if (!dismissible) event.preventDefault(); }}
      onClose={(event) => {
        if (visible && !event.currentTarget.open) onClose();
      }}
      onPointerDown={({ currentTarget, clientX, clientY }) => {
        pressedOutside.current = dismissible && isOutside(currentTarget, clientX, clientY);
      }}
      onClick={(event) => {
        const outside = isOutside(event.currentTarget, event.clientX, event.clientY);
        if (outside) {
          // Keep the dialog modal until the click is consumed; closing on pointerup
          // lets the following click activate the account or button underneath.
          event.preventDefault();
          event.stopPropagation();
          if (dismissible && pressedOutside.current) event.currentTarget.close();
        }
        pressedOutside.current = false;
      }}
      onPointerCancel={() => { pressedOutside.current = false; }}
    >
      <header className="fintor-action-dialog-header">
        <h1 id={titleId}>{title}</h1>
        <button type="button" aria-label={t("common.close")} disabled={!dismissible} onClick={() => dialogRef.current?.close()}>
          <AppIcon name="X" size={19} color="currentColor" />
        </button>
      </header>
      {children}
    </dialog>
  );
}
