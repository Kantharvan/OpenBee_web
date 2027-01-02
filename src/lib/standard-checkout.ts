export type Order = { key: string; orderId: string; currency: "INR" };
type Receipt = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};
type Checkout = new (options: {
  key: string;
  order_id: string;
  currency: string;
  amount: number;
  name: string;
  description: string;
  prefill?: { contact: string };
  timeout: number;
  theme: { color: string };
  modal: { ondismiss: () => void };
  handler: (response: Receipt) => void;
}) => { open(): void };

let loading: Promise<Checkout> | undefined;
function sdk() {
  if (!loading) {
    loading = new Promise<Checkout>((resolve, reject) => {
      const script = document.createElement("script");
      const fail = () => {
        clearTimeout(timer);
        script.remove();
        loading = undefined;
        reject(new Error("Checkout unavailable"));
      };
      const timer = setTimeout(fail, 15000);
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onerror = fail;
      script.onload = () => {
        clearTimeout(timer);
        const ctor = (window as Window & { Razorpay?: Checkout }).Razorpay;
        if (typeof ctor === "function") resolve(ctor);
        else fail();
      };
      document.head.appendChild(script);
    });
  }
  return loading;
}

// The widget only supplies proof. Admission always comes from the API.
export async function openCheckout(
  order: Order,
  live: boolean,
  amount: number,
  expiresAt: string,
  contact?: string,
) {
  if (
    !/^order_[A-Za-z0-9]+$/.test(order.orderId) ||
    order.currency !== "INR" ||
    !(live ? /^rzp_live_[A-Za-z0-9]+$/ : /^rzp_test_[A-Za-z0-9]+$/).test(
      order.key,
    )
  )
    throw Error();
  const Razorpay = await sdk();
  const timeout = Math.floor((Date.parse(expiresAt) - Date.now()) / 1000);
  if (!Number.isFinite(timeout) || timeout <= 0) throw Error();
  return new Promise<Receipt | null>((resolve, reject) => {
    new Razorpay({
      key: order.key,
      order_id: order.orderId,
      amount,
      currency: "INR",
      name: "OpenBee",
      description: live
        ? "Workshop registration"
        : "Test workshop registration",
      timeout,
      theme: { color: "#ed5700" },
      ...(contact ? { prefill: { contact } } : {}),
      modal: { ondismiss: () => resolve(null) },
      handler: ({
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
      }) => {
        if (
          razorpay_order_id !== order.orderId ||
          !/^pay_[a-zA-Z0-9]+$/.test(razorpay_payment_id) ||
          !/^[a-f0-9]{64}$/.test(razorpay_signature)
        )
          return reject(new Error("Invalid checkout response"));
        resolve({ razorpay_order_id, razorpay_payment_id, razorpay_signature });
      },
    }).open();
  });
}
