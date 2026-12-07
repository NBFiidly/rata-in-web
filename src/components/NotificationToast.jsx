import { useEffect, useState } from "react";
import { NOTIFICATION_EVENT } from "../lib/notifications";

const notificationStyles = {
  error: {
    title: "Terjadi kesalahan",
    icon: "!",
    colors: "bg-soft-red text-red",
    role: "alert",
  },
  success: {
    title: "Berhasil",
    icon: "✓",
    colors: "bg-soft-green text-green",
    role: "status",
  },
  info: {
    title: "Informasi",
    icon: "i",
    colors: "bg-soft-green text-green",
    role: "status",
  },
};

export default function NotificationToast() {
  const [notification, setNotification] = useState(null);

  useEffect(() => {
    const handleNotification = (event) => {
      const { message, type = "error" } = event.detail || {};
      if (typeof message !== "string" || !message.trim()) return;
      setNotification({
        id: Date.now(),
        message,
        type: notificationStyles[type] ? type : "info",
      });
    };
    const handleInvalid = (event) => {
      const field = event.target;
      event.preventDefault();
      let message = "Periksa kembali data yang dimasukkan.";
      if (field.type === "checkbox") {
        message = "Centang kotak persetujuan untuk melanjutkan.";
      } else if (field.validity.valueMissing) {
        message = field.type === "email"
          ? "Masukkan alamat email terlebih dahulu."
          : "Lengkapi kolom ini terlebih dahulu.";
      } else if (field.validity.typeMismatch && field.type === "email") {
        message = "Masukkan alamat email dengan format yang benar.";
      } else if (field.validity.tooShort) {
        message = `Masukkan minimal ${field.minLength} karakter.`;
      }
      setNotification({ id: Date.now(), message, type: "error" });
    };

    window.addEventListener(NOTIFICATION_EVENT, handleNotification);
    document.addEventListener("invalid", handleInvalid, true);
    return () => {
      window.removeEventListener(NOTIFICATION_EVENT, handleNotification);
      document.removeEventListener("invalid", handleInvalid, true);
    };
  }, []);

  useEffect(() => {
    if (!notification) return undefined;
    const timeout = window.setTimeout(() => setNotification(null), 5000);
    return () => window.clearTimeout(timeout);
  }, [notification]);

  if (!notification) return null;
  const style = notificationStyles[notification.type];

  return (
    <div className="fixed inset-x-0 top-0 z-[10000] flex justify-center px-4 pt-4 sm:justify-end sm:pr-6"
      style={{ paddingTop: "max(1rem, env(safe-area-inset-top))" }}>
      <div role={style.role} aria-live={style.role === "alert" ? "assertive" : "polite"}
        className="flex w-full max-w-md items-start gap-3 rounded-2xl border border-grey-1/20 bg-white p-4 text-left shadow-[0_12px_40px_rgba(0,0,0,0.16)]">
        <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base font-bold ${style.colors}`}>
          {style.icon}
        </span>
        <div className="min-w-0 flex-1 pt-0.5">
          <p className="text-sm font-bold text-black">{style.title}</p>
          <p className="mt-1 break-words text-sm leading-relaxed text-grey-2">{notification.message}</p>
        </div>
        <button type="button" onClick={() => setNotification(null)} aria-label="Tutup notifikasi"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-grey-2 hover:bg-grey-light hover:text-black">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="m18 6-12 12M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}
