const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const BASE = API_URL ? `${API_URL}/api` : "/api";

export function getToken() {
  return sessionStorage.getItem("lb_token") || localStorage.getItem("lb_token");
}

export function setToken(token, remember) {
  const store = remember ? localStorage : sessionStorage;
  const other = remember ? sessionStorage : localStorage;
  other.removeItem("lb_token");
  if (token) store.setItem("lb_token", token);
  else { localStorage.removeItem("lb_token"); sessionStorage.removeItem("lb_token"); }
}

export function clearToken() {
  localStorage.removeItem("lb_token");
  sessionStorage.removeItem("lb_token");
}

export async function api(path, options = {}) {
  const token = getToken();
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || "Something went wrong.");
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export function formatRs(amount) {
  const n = Number(amount || 0);
  return `Rs. ${n.toLocaleString("en-PK")}`;
}
