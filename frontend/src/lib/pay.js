import { api } from "../api";

// Runs the full Razorpay checkout for a booking:
//   create order → open Razorpay → verify signature on the server.
// Resolves on a verified payment; rejects if cancelled or verification fails.
export function payForBooking(bookingId, user) {
  return new Promise((resolve, reject) => {
    api
      .createOrder(bookingId)
      .then((order) => {
        if (!window.Razorpay) {
          return reject(new Error("Payment library failed to load — check your connection."));
        }
        const rzp = new window.Razorpay({
          key: order.keyId,
          amount: order.amount,
          currency: order.currency,
          name: "Qalashetra",
          description: "Event artist booking",
          order_id: order.orderId,
          prefill: { name: user?.name || "", email: user?.email || "" },
          theme: { color: "#805533" },
          handler: (resp) => {
            // resp has razorpay_order_id / _payment_id / _signature
            api.verifyPayment({ bookingId, ...resp }).then(resolve).catch(reject);
          },
          modal: { ondismiss: () => reject(new Error("Payment cancelled")) },
        });
        rzp.open();
      })
      .catch(reject);
  });
}
