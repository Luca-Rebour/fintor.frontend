export type ToastNotice = { type: "success" | "error"; title: string; message?: string };

let notice: ToastNotice | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

export function getToastSnapshot() {
  return notice;
}

export function subscribeToToast(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function showToast(type: ToastNotice["type"], title: string, message: string | undefined, duration: number) {
  clearTimeout(timer);
  notice = { type, title, message };
  listeners.forEach((listener) => listener());
  timer = setTimeout(() => {
    notice = null;
    listeners.forEach((listener) => listener());
  }, duration);
}

export function showSuccessToast(title: string, message?: string) {
  showToast("success", title, message, 2600);
}

export function showErrorToast(title: string, message?: string) {
  showToast("error", title, message, 3200);
}
