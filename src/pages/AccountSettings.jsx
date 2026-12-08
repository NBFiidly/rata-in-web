import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Navbar from "../components/layout/Navbar";
import { api, hasSession } from "../lib/api";
import { notify } from "../lib/notifications";

const openLogin = () => {
  window.dispatchEvent(
    new CustomEvent("openAuthModal", {
      detail: { type: "login", direction: "none" },
    }),
  );
};

const inputClass =
  "w-full rounded-xl border border-grey px-4 py-3 text-sm text-black outline-none transition focus:border-green focus:ring-1 focus:ring-green";

export default function AccountSettings() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isLoggedIn, setIsLoggedIn] = useState(hasSession);
  const [user, setUser] = useState(null);
  const [name, setName] = useState("");
  const [pendingEmail, setPendingEmail] = useState("");
  const [otp, setOtp] = useState(["", "", "", ""]);
  const otpRefs = useRef([]);
  const [isLoading, setIsLoading] = useState(hasSession);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isRequestingEmail, setIsRequestingEmail] = useState(false);
  const [isVerifyingEmail, setIsVerifyingEmail] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  useEffect(() => {
    const updateLoginStatus = () => {
      const loggedIn = hasSession();
      setIsLoggedIn(loggedIn);
      setIsLoading(loggedIn);
      if (!loggedIn) {
        setUser(null);
        setName("");
      }
    };
    window.addEventListener("storage", updateLoginStatus);
    window.addEventListener("authChange", updateLoginStatus);
    return () => {
      window.removeEventListener("storage", updateLoginStatus);
      window.removeEventListener("authChange", updateLoginStatus);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!isLoggedIn) return undefined;
    api("/auth/me")
      .then(({ user: account }) => {
        if (cancelled) return;
        setUser(account);
        setName(account.name);
      })
      .catch((error) => {
        if (!cancelled) notify(error.message);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isLoggedIn]);

  const saveProfile = async (event) => {
    event.preventDefault();
    setIsSavingProfile(true);
    try {
      const { user: updatedUser } = await api("/auth/me", {
        method: "PATCH",
        body: { name },
      });
      setUser(updatedUser);
      setName(updatedUser.name);
      notify("Nama akun berhasil diperbarui.", "success");
    } catch (error) {
      notify(error.message);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const requestEmailChange = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const email = String(form.get("email") || "").trim();
    setIsRequestingEmail(true);
    try {
      await api("/auth/email-change/request", {
        method: "POST",
        body: {
          email,
          currentPassword: form.get("currentPassword"),
        },
      });
      setPendingEmail(email);
      setOtp(["", "", "", ""]);
      formElement.reset();
      notify("Kode verifikasi dikirim ke email baru.", "success");
    } catch (error) {
      notify(error.message);
    } finally {
      setIsRequestingEmail(false);
    }
  };

  const verifyEmailChange = async (event) => {
    event.preventDefault();
    setIsVerifyingEmail(true);
    try {
      const { user: updatedUser } = await api("/auth/email-change/complete", {
        method: "POST",
        body: { otp: otp.join("") },
      });
      setUser(updatedUser);
      setPendingEmail("");
      setOtp(["", "", "", ""]);
      notify("Email akun berhasil diperbarui.", "success");
    } catch (error) {
      notify(error.message);
    } finally {
      setIsVerifyingEmail(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    if (form.get("newPassword") !== form.get("confirmPassword")) {
      notify("Konfirmasi password baru tidak sama.");
      return;
    }
    setIsChangingPassword(true);
    try {
      await api("/auth/me/password", {
        method: "PATCH",
        body: {
          currentPassword: form.get("currentPassword"),
          newPassword: form.get("newPassword"),
        },
      });
      formElement.reset();
      notify(
        "Password berhasil diubah. Sesi di perangkat lain telah dikeluarkan.",
        "success",
      );
    } catch (error) {
      notify(error.message);
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleOtpChange = (index, value) => {
    if (value && !/^\d$/.test(value)) return;
    const nextOtp = [...otp];
    nextOtp[index] = value;
    setOtp(nextOtp);
    if (value && index < 3) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index, event) => {
    if (event.key === "Backspace" && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (event) => {
    event.preventDefault();
    const digits = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 4)
      .split("");
    if (!digits.length) return;
    setOtp(["", "", "", ""].map((_, index) => digits[index] || ""));
    otpRefs.current[Math.min(digits.length, 3)]?.focus();
  };

  const joinedDate = user?.created_at
    ? new Date(`${user.created_at.replace(" ", "T")}Z`).toLocaleDateString(
        "id-ID",
        { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" },
      )
    : "-";

  const handleBack = () => {
    if (location.key !== "default") {
      navigate(-1);
      return;
    }
    navigate("/", { replace: true });
  };

  return (
    <div className="h-dvh overflow-hidden bg-grey-light font-inter md:h-auto md:min-h-screen md:overflow-visible">
      <Navbar />
      <main className="mobile-route-scroll flex flex-col items-center px-4 pb-10 pt-6 md:pt-28 md:pb-12">
        <div className="w-full max-w-3xl">
          <div className="mb-6">
            <div className="mb-2 flex items-center gap-3 md:mb-1">
              <button
                type="button"
                onClick={handleBack}
                aria-label="Kembali"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-grey bg-white text-black shadow-sm transition active:scale-95 hover:border-green hover:text-green md:hidden"
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.25"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="15 18 9 12 15 6"></polyline>
                </svg>
              </button>
              <div>
                <p className="mb-1 text-sm font-semibold text-green">Akun Anda</p>
                <h1 className="text-2xl font-bold text-black md:text-3xl">
                  Pengaturan Akun
                </h1>
              </div>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-grey-2">
              Kelola informasi profil, email, dan keamanan akun Rata.in Anda.
            </p>
          </div>

          {!isLoggedIn ? (
            <section className="rounded-2xl border border-grey bg-white p-6 text-center shadow-sm md:p-8">
              <h2 className="text-lg font-bold text-black">
                Masuk untuk mengatur akun
              </h2>
              <p className="mt-2 text-sm text-grey-2">
                Silakan masuk terlebih dahulu untuk melihat dan mengubah data akun.
              </p>
              <button
                type="button"
                onClick={openLogin}
                className="mt-5 min-h-11 rounded-xl bg-green px-5 py-3 text-sm font-bold text-white transition hover:opacity-90"
              >
                Masuk
              </button>
            </section>
          ) : isLoading ? (
            <div className="rounded-2xl border border-grey bg-white p-6 text-sm text-grey-2 shadow-sm">
              Memuat data akun...
            </div>
          ) : user ? (
            <div className="flex flex-col gap-5">
              <section className="rounded-2xl border border-grey bg-white p-5 shadow-sm md:p-6">
                <div className="mb-5 flex items-center gap-4 border-b border-grey-light pb-5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-green/20 bg-soft-green">
                    <span className="text-xl font-bold uppercase text-green">
                      {user.name.slice(0, 1)}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-bold text-black">
                      {user.name}
                    </h2>
                    <p className="truncate text-sm text-grey-2">{user.email}</p>
                    <p className="mt-1 text-xs font-semibold text-green">
                      {user.role === "admin" ? "Administrator" : "Citizen Contributor"}
                    </p>
                  </div>
                </div>
                <div className="grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-grey-2">Bergabung sejak</p>
                    <p className="mt-1 font-semibold text-black">{joinedDate}</p>
                  </div>
                  <div>
                    <p className="text-grey-2">Email saat ini</p>
                    <p className="mt-1 break-all font-semibold text-black">{user.email}</p>
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-grey bg-white p-5 shadow-sm md:p-6">
                <h2 className="text-lg font-bold text-black">Informasi profil</h2>
                <p className="mt-1 text-sm text-grey-2">
                  Perbarui nama yang ditampilkan pada akun Anda.
                </p>
                <form onSubmit={saveProfile} className="mt-5 flex flex-col gap-4">
                  <label className="flex flex-col gap-2 text-sm font-semibold text-black">
                    Nama lengkap
                    <input
                      className={inputClass}
                      name="name"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      maxLength={120}
                      autoComplete="name"
                      required
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={isSavingProfile || name.trim() === user.name}
                    className="min-h-11 self-start rounded-xl bg-green px-5 py-3 text-sm font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSavingProfile ? "Menyimpan..." : "Simpan nama"}
                  </button>
                </form>
              </section>

              <section className="rounded-2xl border border-grey bg-white p-5 shadow-sm md:p-6">
                <h2 className="text-lg font-bold text-black">Ubah email</h2>
                <p className="mt-1 text-sm leading-relaxed text-grey-2">
                  Untuk menjaga keamanan akun, email baru harus diverifikasi dan
                  password saat ini perlu dikonfirmasi.
                </p>
                {!pendingEmail ? (
                  <form
                    onSubmit={requestEmailChange}
                    className="mt-5 flex flex-col gap-4"
                  >
                    <label className="flex flex-col gap-2 text-sm font-semibold text-black">
                      Email baru
                      <input
                        className={inputClass}
                        type="email"
                        name="email"
                        placeholder="nama@email.com"
                        autoComplete="email"
                        maxLength={254}
                        required
                      />
                    </label>
                    <label className="flex flex-col gap-2 text-sm font-semibold text-black">
                      Password saat ini
                      <input
                        className={inputClass}
                        type="password"
                        name="currentPassword"
                        autoComplete="current-password"
                        maxLength={128}
                        required
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={isRequestingEmail}
                      className="min-h-11 self-start rounded-xl border border-green px-5 py-3 text-sm font-bold text-green transition hover:bg-soft-green disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isRequestingEmail ? "Mengirim kode..." : "Kirim kode verifikasi"}
                    </button>
                  </form>
                ) : (
                  <form
                    onSubmit={verifyEmailChange}
                    className="mt-5 flex flex-col gap-4"
                  >
                    <p className="rounded-xl bg-soft-green p-3 text-sm text-black">
                      Kode 4 digit dikirim ke <strong>{pendingEmail}</strong>.
                      Kode berlaku selama 10 menit.
                    </p>
                    <label className="flex flex-col gap-2 text-sm font-semibold text-black">
                      Kode verifikasi
                      <div
                        className="flex justify-center gap-2 sm:justify-start"
                        onPaste={handleOtpPaste}
                        role="group"
                        aria-label="Kode verifikasi 4 digit"
                      >
                        {otp.map((digit, index) => (
                          <input
                            key={index}
                            ref={(element) => {
                              otpRefs.current[index] = element;
                            }}
                            className="h-12 w-12 rounded-xl border border-grey bg-white text-center text-xl font-bold text-black outline-none transition focus:border-green focus:ring-1 focus:ring-green"
                            type="text"
                            name={`otp-${index + 1}`}
                            inputMode="numeric"
                            pattern="[0-9]"
                            autoComplete={index === 0 ? "one-time-code" : "off"}
                            maxLength={1}
                            value={digit}
                            onChange={(event) =>
                              handleOtpChange(index, event.target.value.replace(/\D/g, "").slice(-1))
                            }
                            onKeyDown={(event) => handleOtpKeyDown(index, event)}
                            aria-label={`Digit OTP ${index + 1}`}
                            required
                          />
                        ))}
                      </div>
                    </label>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="submit"
                        disabled={isVerifyingEmail || otp.join("").length !== 4}
                        className="min-h-11 rounded-xl bg-green px-5 py-3 text-sm font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isVerifyingEmail ? "Memverifikasi..." : "Verifikasi email"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingEmail("");
                          setOtp(["", "", "", ""]);
                        }}
                        className="min-h-11 rounded-xl px-4 py-3 text-sm font-semibold text-grey-2 transition hover:bg-grey-light"
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                )}
              </section>

              <section className="rounded-2xl border border-grey bg-white p-5 shadow-sm md:p-6">
                <h2 className="text-lg font-bold text-black">Keamanan password</h2>
                <p className="mt-1 text-sm leading-relaxed text-grey-2">
                  Gunakan password minimal 8 karakter. Setelah diganti, sesi di
                  perangkat lain akan dikeluarkan.
                </p>
                <form
                  onSubmit={changePassword}
                  className="mt-5 flex flex-col gap-4"
                >
                  <label className="flex flex-col gap-2 text-sm font-semibold text-black">
                    Password saat ini
                    <input
                      className={inputClass}
                      type="password"
                      name="currentPassword"
                      autoComplete="current-password"
                      maxLength={128}
                      required
                    />
                  </label>
                  <label className="flex flex-col gap-2 text-sm font-semibold text-black">
                    Password baru
                    <input
                      className={inputClass}
                      type="password"
                      name="newPassword"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                      required
                    />
                  </label>
                  <label className="flex flex-col gap-2 text-sm font-semibold text-black">
                    Konfirmasi password baru
                    <input
                      className={inputClass}
                      type="password"
                      name="confirmPassword"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                      required
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={isChangingPassword}
                    className="min-h-11 self-start rounded-xl bg-green px-5 py-3 text-sm font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isChangingPassword ? "Mengubah password..." : "Ubah password"}
                  </button>
                </form>
              </section>
            </div>
          ) : (
            <section className="rounded-2xl border border-grey bg-white p-6 text-center shadow-sm">
              <h2 className="text-lg font-bold text-black">
                Data akun tidak dapat dimuat
              </h2>
              <p className="mt-2 text-sm text-grey-2">
                Periksa koneksi dan coba muat ulang halaman.
              </p>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
