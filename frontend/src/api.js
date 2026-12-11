// Single place that talks to the backend. Handles the two things every
// cross-site request to our API needs:
//   1. credentials: "include"  → send/receive the httpOnly auth cookie
//   2. X-CSRF-Token header      → the double-submit CSRF token on writes
//
// The browser attaches the cookies automatically; we only have to fetch the
// CSRF token once and echo it in the header on POST/PATCH/etc.

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

let csrfToken = null;
let catalogCache = null; // the catalog is static — fetch it once per session

async function fetchCsrf() {
  const res = await fetch(`${API}/api/csrf-token`, { credentials: "include" });
  const data = await res.json();
  csrfToken = data.csrfToken;
  return csrfToken;
}

async function getCsrf() {
  return csrfToken || (await fetchCsrf());
}

// Endpoints that must NOT trigger the auto-refresh dance (they ARE the auth
// lifecycle — a 401 here is a real "wrong credentials / no session", not an
// expired access token).
const NO_REFRESH = new Set([
  "/api/auth/refresh",
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/logout",
]);

// One in-flight refresh shared across concurrent requests, so a burst of 401s
// (e.g. several queries firing at once) rotates the refresh token only once
// instead of racing and invalidating each other.
let refreshing = null;

async function tryRefresh() {
  if (!refreshing) {
    refreshing = fetch(`${API}/api/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers: { "X-CSRF-Token": await getCsrf() },
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

async function request(path, { method = "GET", body, _retried = false, _refreshed = false } = {}) {
  const isWrite = method !== "GET" && method !== "HEAD";
  const headers = {};
  const opts = { method, credentials: "include", headers };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  if (isWrite) headers["X-CSRF-Token"] = await getCsrf();

  const res = await fetch(`${API}${path}`, opts);

  // CSRF token can go stale (server restart etc.) — refresh once and retry
  if (res.status === 403 && isWrite && !_retried) {
    csrfToken = null;
    return request(path, { method, body, _retried: true, _refreshed });
  }

  // Access token expired → silently rotate via /auth/refresh and retry once.
  if (res.status === 401 && !_refreshed && !NO_REFRESH.has(path)) {
    const ok = await tryRefresh();
    if (ok) return request(path, { method, body, _retried, _refreshed: true });
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data?.code; // e.g. EMAIL_NOT_VERIFIED
    throw err;
  }
  return data;
}

// multipart/form-data upload (files) — sets CSRF + cookie, lets the browser
// set the multipart boundary itself (so NO Content-Type header here).
async function uploadFile(path, file, field = "portfolio") {
  const form = new FormData();
  form.append(field, file);
  const headers = { "X-CSRF-Token": await getCsrf() };
  let res = await fetch(`${API}${path}`, { method: "POST", credentials: "include", headers, body: form });
  if (res.status === 403) {
    csrfToken = null;
    headers["X-CSRF-Token"] = await getCsrf();
    res = await fetch(`${API}${path}`, { method: "POST", credentials: "include", headers, body: form });
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || `Upload failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  // auth
  register: (body) => request("/api/auth/register", { method: "POST", body }),
  login: (body) => request("/api/auth/login", { method: "POST", body }),
  logout: () => request("/api/auth/logout", { method: "POST" }),
  me: () => request("/api/auth/me"),
  verifyEmail: (token) => request("/api/auth/verify-email", { method: "POST", body: { token } }),
  verifyEmailCode: (code) => request("/api/auth/verify-email-code", { method: "POST", body: { code } }),
  resendVerification: () => request("/api/auth/resend-verification", { method: "POST" }),
  // catalog + bookings
  catalog: async () => (catalogCache ||= await request("/api/catalog")),
  checkAvailability: (date) => request(`/api/catalog/availability?date=${encodeURIComponent(date)}`),
  createBooking: (body) => request("/api/bookings", { method: "POST", body }),
  myBookings: () => request("/api/bookings/me"),
  getBooking: (id) => request(`/api/bookings/${id}`),
  applyPromo: (id, code) => request(`/api/bookings/${id}/apply-promo`, { method: "POST", body: { code } }),
  removePromo: (id) => request(`/api/bookings/${id}/remove-promo`, { method: "POST" }),
  // payments
  createOrder: (bookingId, phase = "advance") =>
    request("/api/payments/order", { method: "POST", body: { bookingId, phase } }),
  verifyPayment: (data) => request("/api/payments/verify", { method: "POST", body: data }),
  // admin
  adminBookings: (status) =>
    request(`/api/admin/bookings${status ? `?status=${status}` : ""}`),
  adminLeads: () => request("/api/admin/leads"),
  adminEarnings: () => request("/api/admin/earnings"),
  adminEmailStats: () => request("/api/admin/email-stats"),
  adminArtists: (status) =>
    request(`/api/admin/artists${status ? `?status=${status}` : ""}`),
  setArtistApproval: (id, status) =>
    request(`/api/admin/artists/${id}/approval`, { method: "PATCH", body: { status } }),
  assignArtists: (id, artistIds) =>
    request(`/api/admin/bookings/${id}/assign`, { method: "PATCH", body: { artistIds } }),
  updateStatus: (id, status) =>
    request(`/api/admin/bookings/${id}/status`, { method: "PATCH", body: { status } }),
  collectBalance: (id) =>
    request(`/api/admin/bookings/${id}/collect-balance`, { method: "PATCH" }),
  // admin: promo codes
  adminPromos: () => request("/api/admin/promos"),
  createPromo: (body) => request("/api/admin/promos", { method: "POST", body }),
  updatePromo: (id, body) => request(`/api/admin/promos/${id}`, { method: "PATCH", body }),
  // artist
  artistDashboard: () => request("/api/artist/dashboard"),
  startGig: (id) => request(`/api/artist/gigs/${id}/start`, { method: "POST" }),
  endGig: (id) => request(`/api/artist/gigs/${id}/end`, { method: "POST" }),
  artistProfile: () => request("/api/artist/profile"),
  updateArtistProfile: (body) => request("/api/artist/profile", { method: "PUT", body }),
  uploadPortfolio: (file) => uploadFile("/api/artist/portfolio", file),
  submitForApproval: () => request("/api/artist/submit", { method: "POST" }),
};
