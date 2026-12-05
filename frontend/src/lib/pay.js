import { api } from "../api";

const RAZORPAY_SRC = "https://checkout.razorpay.com/v1/checkout.js";
let razorpayPromise = null;

// Inject the Razorpay checkout script on first use (cached thereafter), so it's
// not loaded on every page — only when someone actually pays.
export function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayPromise) return razorpayPromise;
  razorpayPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = RAZORPAY_SRC;
    s.onload = () => resolve(true);
    s.onerror = () => {
      razorpayPromise = null; // allow a retry next time
      reject(new Error("Payment library failed to load — check your connection."));
    };
    document.body.appendChild(s);
  });
  return razorpayPromise;
}

// Runs the full Razorpay checkout for a booking stage:
//   create order (advance | balance) + load SDK → open Razorpay → verify server-side.
// Resolves on a verified payment; rejects if cancelled or verification fails.
export function payForBooking(bookingId, user, phase = "advance") {
  return new Promise((resolve, reject) => {
    // Create the order and load the SDK concurrently so on-demand loading adds
    // no perceptible delay.
    Promise.all([api.createOrder(bookingId, phase), loadRazorpay()])
      .then(([order]) => {
        const rzp = new window.Razorpay({
          key: order.keyId,
          amount: order.amount,
          currency: order.currency,
          name: "Qalashetra",
          description: phase === "balance" ? "Event balance payment" : "Event booking advance",
          order_id: order.orderId,
          prefill: { name: user?.name || "", email: user?.email || "" },
          theme: { color: "#805533" },
          handler: (resp) => {
            // resp has razorpay_order_id / _payment_id / _signature
            api.verifyPayment({ bookingId, phase, ...resp }).then(resolve).catch(reject);
          },
          modal: { ondismiss: () => reject(new Error("Payment cancelled")) },
        });
        rzp.open();
      })
      .catch(reject);
  });
}
