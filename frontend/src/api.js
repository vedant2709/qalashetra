// Single place that talks to the backend. Handles the two things every
// cross-site request to our API needs:
//   1. credentials: "include"  → send/receive the httpOnly auth cookie
//   2. X-CSRF-Token header      → the double-submit CSRF token on writes
//
// The browser attaches the cookies automatically; we only have to fetch the
// CSRF token once and echo it in the header on POST/PATCH/etc.

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

let csrfToken = null;

async function fetchCsrf() {
  const res = await fetch(`${API}/api/csrf-token`, { credentials: "include" });
  const data = await res.json();
  csrfToken = data.csrfToken;
  return csrfToken;
}

async function getCsrf() {
  return csrfToken || (await fetchCsrf());
}

async function request(path, { method = "GET", body, _retried = false } = {}) {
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
    return request(path, { method, body, _retried: true });
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || `Request failed (${res.status})`);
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
  // catalog + bookings
  catalog: () => request("/api/catalog"),
  createBooking: (body) => request("/api/bookings", { method: "POST", body }),
  myBookings: () => request("/api/bookings/me"),
  getBooking: (id) => request(`/api/bookings/${id}`),
  // payments
  createOrder: (bookingId) => request("/api/payments/order", { method: "POST", body: { bookingId } }),
  verifyPayment: (data) => request("/api/payments/verify", { method: "POST", body: data }),
  // admin
  adminBookings: (status) =>
    request(`/api/admin/bookings${status ? `?status=${status}` : ""}`),
  adminLeads: () => request("/api/admin/leads"),
  adminArtists: () => request("/api/admin/artists"),
  assignArtists: (id, artistIds) =>
    request(`/api/admin/bookings/${id}/assign`, { method: "PATCH", body: { artistIds } }),
  updateStatus: (id, status) =>
    request(`/api/admin/bookings/${id}/status`, { method: "PATCH", body: { status } }),
};
