const API_BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\+$/, "");
const TOKEN_KEY = "ratain_token";
export const getToken = () =>
  localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
export const hasSession = () => Boolean(getToken());
export async function api(path, { method = "GET", body, ...options } = {}) {
  const headers = { ...options.headers };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (getToken()) headers.Authorization = `Bearer ${getToken()}`;
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api${path}`, {
      method,
      ...options,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    if (error instanceof TypeError) {
      throw new Error(
        "Tidak dapat terhubung ke server. Pastikan backend berjalan, lalu coba lagi.",
        { cause: error },
      );
    }
    throw error;
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Terjadi kesalahan jaringan");
  return data;
}
export function saveSession(data, rememberMe = false) {
  const destination = rememberMe ? localStorage : sessionStorage;
  const other = rememberMe ? sessionStorage : localStorage;
  other.removeItem(TOKEN_KEY);
  other.removeItem("isLoggedIn");
  destination.setItem(TOKEN_KEY, data.token);
  destination.setItem("isLoggedIn", "true");
  window.dispatchEvent(new Event("authChange"));
}
export async function logout() {
  try {
    await api("/auth/logout", { method: "POST" });
  } catch {
    /* clear local credentials regardless */
  }
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem("isLoggedIn");
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem("isLoggedIn");
  window.dispatchEvent(new Event("authChange"));
}
export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
