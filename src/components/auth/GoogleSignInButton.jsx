import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api, saveSession } from "../../lib/api";
import { notify } from "../../lib/notifications";

let googleScriptPromise;

function loadGoogleIdentityServices() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (googleScriptPromise) return googleScriptPromise;

  googleScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = resolve;
    script.onerror = () => {
      googleScriptPromise = undefined;
      reject(new Error("Tidak dapat memuat layanan login Google. Periksa koneksi internet lalu coba lagi."));
    };
    document.head.appendChild(script);
  });

  return googleScriptPromise;
}

export default function GoogleSignInButton({ rememberMe = false, onAuthenticated }) {
  const buttonRef = useRef(null);
  const rememberMeRef = useRef(rememberMe);
  const onAuthenticatedRef = useRef(onAuthenticated);
  const [setupToken, setSetupToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    rememberMeRef.current = rememberMe;
    onAuthenticatedRef.current = onAuthenticated;
  }, [rememberMe, onAuthenticated]);

  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) return undefined;

    const googleButton = buttonRef.current;
    let active = true;
    loadGoogleIdentityServices()
      .then(() => {
        if (!active || !googleButton) return;

        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async ({ credential }) => {
            if (!credential) {
              notify("Google tidak mengirimkan credential login. Silakan coba lagi.");
              return;
            }

            setIsLoading(true);
            try {
              const data = await api("/auth/google", {
                method: "POST",
                body: { credential },
              });
              if (data.setupRequired) {
                setSetupToken(data.setupToken);
                return;
              }

              saveSession(data, rememberMeRef.current);
              onAuthenticatedRef.current?.(data);
            } catch (error) {
              notify(error.message);
            } finally {
              setIsLoading(false);
            }
          },
        });
        window.google.accounts.id.renderButton(googleButton, {
          theme: "outline",
          size: "large",
          text: "signin_with",
          shape: "rectangular",
          logo_alignment: "left",
          width: Math.min(googleButton.clientWidth, 400),
        });
      })
      .catch((error) => {
        if (active) notify(error.message);
      });

    return () => {
      active = false;
      googleButton?.replaceChildren();
    };
  }, []);

  const handleSetupSubmit = async (event) => {
    event.preventDefault();
    if (!password.trim() || password.length < 8 || password.length > 128) {
      notify("Password harus berisi 8 hingga 128 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      notify("Konfirmasi password tidak sama.");
      return;
    }

    setIsLoading(true);
    try {
      const data = await api("/auth/google/complete-setup", {
        method: "POST",
        body: { setupToken, password },
      });
      setSetupToken("");
      setPassword("");
      setConfirmPassword("");
      saveSession(data, rememberMe);
      onAuthenticated?.(data);
    } catch (error) {
      notify(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {import.meta.env.VITE_GOOGLE_CLIENT_ID ? (
        <div
          ref={buttonRef}
          className={`w-full flex justify-center ${isLoading ? "pointer-events-none opacity-60" : ""}`}
        />
      ) : (
        <button
          type="button"
          onClick={() => notify("Google Sign-In belum dikonfigurasi. Administrator perlu mengatur VITE_GOOGLE_CLIENT_ID.")}
          className="w-full py-3 bg-white border border-grey rounded-xl flex items-center justify-center gap-3 hover:bg-grey-light transition-colors shadow-sm font-bold text-[13px] text-black"
        >
          <GoogleIcon />
          Masuk dengan Google
        </button>
      )}

      {setupToken &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-black/50 p-4">
            <form
              onSubmit={handleSetupSubmit}
              className="my-auto w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            >
            <h2 className="mb-2 text-lg font-bold text-black">Buat Password Rata.in</h2>
            <p className="mb-5 text-sm text-grey-2">
              Buat password untuk menyelesaikan pendaftaran akun Google Anda.
            </p>
            <label className="mb-3 block text-sm font-semibold text-black">
              Password
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1 w-full rounded-xl border border-grey px-4 py-3 font-normal"
              />
            </label>
            <label className="mb-5 block text-sm font-semibold text-black">
              Konfirmasi password
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="mt-1 w-full rounded-xl border border-grey px-4 py-3 font-normal"
              />
            </label>
            <button
              type="submit"
              disabled={isLoading}
              className="w-full rounded-xl bg-green py-3 font-bold text-white disabled:opacity-60"
            >
              {isLoading ? "Menyimpan..." : "Simpan password"}
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => {
                setSetupToken("");
                setPassword("");
                setConfirmPassword("");
              }}
              className="mt-3 w-full py-2 text-sm font-semibold text-grey-2"
            >
              Batal
            </button>
            </form>
          </div>,
          document.body,
        )}
    </>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" width="18" height="18">
      <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z" />
      <path fill="#FF3D00" d="m6.306 14.691 6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4c-7.682 0-14.344 4.337-17.694 10.691z" />
      <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
      <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z" />
    </svg>
  );
}
