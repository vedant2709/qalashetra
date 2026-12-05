import { api } from "../api";

// Runs the full Razorpay checkout for a booking stage:
//   create order (advance | balance) → open Razorpay → verify signature server-side.
// Resolves on a verified payment; rejects if cancelled or verification fails.
export function payForBooking(bookingId, user, phase = "advance") {
  return new Promise((resolve, reject) => {
    api
      .createOrder(bookingId, phase)
      .then((order) => {
        if (!window.Razorpay) {
          return reject(new Error("Payment library failed to load — check your connection."));
        }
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
