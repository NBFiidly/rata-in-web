const NOTIFICATION_EVENT = "rata-in-notification";

export function notify(message, type = "error") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(NOTIFICATION_EVENT, {
    detail: { message, type },
  }));
}

export { NOTIFICATION_EVENT };
