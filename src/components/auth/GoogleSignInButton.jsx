import { useEffect, useRef, useState } from "react";
import { api, saveSession } from "../../lib/api";

let googleScriptPromise;

function loadGoogleIdentityServices() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (googleScriptPromise) return googleScriptPromise;

  googleScriptPromise = new Promise((resolve, reject) => {
    let script = document.querySelector('script[data-google-identity="true"]');
    const handleLoad = () => {
      if (window.google?.accounts?.id) resolve();
      else reject(new Error("Layanan login Google gagal dimuat."));
    };
    const handleError = () => {
      googleScriptPromise = undefined;
      reject(new Error("Tidak dapat memuat layanan login Google. Periksa koneksi internet lalu coba lagi."));
    };

    if (!script) {
      script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.dataset.googleIdentity = "true";
    }

    script.addEventListener("load", handleLoad, { once: true });
    script.addEventListener("error", handleError, { once: true });
    if (!script.isConnected) document.head.appendChild(script);
  });

  return googleScriptPromise;
}

export default function GoogleSignInButton({ rememberMe = false, onAuthenticated }) {
  const buttonRef = useRef(null);
  const [setupToken, setSetupToken] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) return undefined;

    const button = buttonRef.current;
    let active = true;
    loadGoogleIdentityServices()
      .then(() => {
        if (!active || !button) return;

        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async ({ credential }) => {
            if (!credential) {
              alert("Google tidak mengirimkan credential login. Silakan coba lagi.");
              return;
            }

            setIsLoading(true);
            try {
              const data = await api("/auth/google", {
                method: "POST",
                body: { credential, rememberMe },
              });
              if (data.setupRequired) {
                setSetupToken(data.setupToken);
                return;
              }

              saveSession(data, rememberMe);
              onAuthenticated?.(data);
            } catch (error) {
              alert(error.message || "Login Google gagal. Silakan coba lagi.");
            } finally {
              setIsLoading(false);
            }
          },
        });
        window.google.accounts.id.renderButton(button, {
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "rectangular",
          logo_alignment: "left",
          width: Math.min(button.clientWidth || 360, 400),
        });
      })
      .catch((error) => {
        if (active) alert(error.message);
      });

    return () => {
      active = false;
      button?.replaceChildren();
    };
  }, [rememberMe, onAuthenticated]);

  const handleSetupSubmit = async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") || "");
    if (password.length < 8 || password.length > 128) {
      alert("Password harus berisi 8 hingga 128 karakter.");
      return;
    }
    if (password !== form.get("confirmPassword")) {
      alert("Konfirmasi password tidak sama.");
      return;
    }

    setIsLoading(true);
    try {
      const data = await api("/auth/google/complete-setup", {
        method: "POST",
        body: { setupToken, password, rememberMe },
      });
      saveSession(data, rememberMe);
      onAuthenticated?.(data);
    } catch (error) {
      alert(error.message || "Password gagal disimpan. Silakan coba login Google kembali.");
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
        <p className="text-xs text-grey-2 text-center">
          Login Google belum dikonfigurasi oleh administrator.
        </p>
      )}

      {setupToken && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSetupSubmit}
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h2 className="mb-2 text-lg font-bold text-black">Buat Password Rata.in</h2>
            <p className="mb-5 text-sm text-grey-2">
              Buat password untuk menyelesaikan pendaftaran akun Google Anda.
            </p>
            <label className="mb-3 block text-sm font-semibold text-black">
              Password
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                className="mt-1 w-full rounded-xl border border-grey px-4 py-3 font-normal"
              />
            </label>
            <label className="mb-5 block text-sm font-semibold text-black">
              Konfirmasi password
              <input
                type="password"
                name="confirmPassword"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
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
              onClick={() => setSetupToken("")}
              className="mt-3 w-full py-2 text-sm font-semibold text-grey-2"
            >
              Batal
            </button>
          </form>
        </div>
      )}
    </>
  );
}
