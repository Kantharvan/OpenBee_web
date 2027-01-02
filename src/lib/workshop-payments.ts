import { useEffect, useRef, useState } from "react";
import { when, type Workshop } from "./workshops";
import { useRead, type Transport } from "./api/use-read";

import { openCheckout, type Order } from "./standard-checkout";
const labels = {
  pending: "Awaiting test payment",
  paid: "Test payment verified",
  review: "Host review required",
  refunding: "Refund pending confirmation",
  refunded: "Test refund processed",
  expired: "Checkout expired",
};
type Payment = {
  id: string;
  amount: number;
  name?: string;
  reference?: string;
  state: keyof typeof labels;
  expiresAt: string;
  url?: string;
  checkout?: Order;
  processing?: boolean;
};
type Choice = { label: string; secondary?: boolean } & (
  { run: () => void } | { submit: "check" | "refund" | "start"; id?: string }
);

export function usePayments(
  w: Workshop,
  request: Transport,
  signedIn: boolean,
  enabled: boolean,
  reload: () => void,
) {
  const path = "/workshops/" + w.id + "/payments";
  const [revision, refresh] = useState(0);
  const { data, failed } = useRead<Payment[]>(
    request,
    signedIn && (w.testPayment || w.livePayment) ? path : "",
    revision,
  );
  const [review, ask] = useState<Payment | "start">();

  const [message, say] = useState("");
  const [busy, wait] = useState(false);
  const lock = useRef(false);
  const [now, tick] = useState(() => Date.now());
  useEffect(() => {
    if (!data?.some((p) => p.state === "pending")) return;
    const timer = setInterval(() => tick(Date.now()), 5000);
    return () => clearInterval(timer);
  }, [data]);
  function trigger(choice: Choice) {
    if ("submit" in choice) void send(choice.submit, choice.id);
    else choice.run();
  }
  const choices: Choice[] = [];
  const notes: string[] = [];
  const active =
    w.open &&
    !w.cancelled &&
    !w.draft &&
    !w.joined &&
    !w.hosting &&
    w.going < w.capacity;
  const cutoff = Date.parse(w.startsAt) - 30 * 60000;
  const live = !!w.livePayment;
  const supported = live || !!w.testPayment;
  const allowed = enabled && active && supported;
  const [phone, setPhone] = useState("");
  const [consent, allow] = useState(false);
  const current = data?.find(
    (p) =>
      p.state === "pending" ||
      p.state === "paid" ||
      p.state === "refunding" ||
      p.state === "review",
  );
  const collect =
    review === "start" &&
    allowed &&
    !!w.mobileContactAllowed &&
    !!w.contactAllowed &&
    !(current && Date.parse(current.expiresAt) > now);
  const retry = () => {
    ask(undefined);
    refresh((n) => n + 1);
  };
  async function send(action: "start" | "refund" | "check", id?: string) {
    if (lock.current || (action === "start" && !allowed)) return;
    const number = phone.trim().replace(/[ -]/g, "").replace(/^\+91/, "");
    const sharing =
      action === "start" && collect && (!!phone.trim() || consent);
    if (sharing && !/^[6-9]\d{9}$/.test(number)) {
      say(
        "Enter a 10-digit Indian mobile number or clear the field and turn off WhatsApp.",
      );
      return;
    }
    lock.current = true;
    wait(true);
    say("");

    ask(undefined);
    try {
      const result = await request<Payment>(
        path + (id ? "/" + id + "/" + action : ""),
        {
          method: "POST",
          body: {
            confirm: true,
            ...(action === "start" ? { checkout: "standard" } : {}),
            ...(live && action !== "check"
              ? {
                  livePayment: true,
                  amountPaise:
                    action === "refund" && review && review !== "start"
                      ? review.amount
                      : w.fee * 100,
                }
              : {}),
            ...(sharing
              ? { contact: { mobile: "+91" + number, futureWhatsapp: consent } }
              : {}),
          },
        },
      );
      if (action === "start" && result.state === "pending") {
        if (result.amount !== w.fee * 100) throw Error();
        if (result.processing) {
          say(
            "Your bank is processing this payment. Check status before paying again.",
          );
          retry();
          return;
        }
        if (result.checkout) {
          const contact =
            sharing || (current && !collect && /^[6-9]\d{9}$/.test(number))
              ? "+91" + number
              : undefined;
          say("Opening Razorpay…");
          const receipt = await openCheckout(
            result.checkout,
            live,
            result.amount,
            result.expiresAt,
            contact,
          );
          if (!receipt) {
            say(
              "Checkout closed. If you paid, check status before trying again.",
            );
            retry();
            return;
          }
          say("Verifying payment…");
          let verified = await request<Payment>(
            path + "/" + result.id + "/verify",
            { method: "POST", body: receipt },
          );
          // Capture and the webhook can trail a successful widget response.
          for (const delay of [800, 1800, 3200]) {
            if (verified.state !== "pending") break;
            await new Promise((resolve) => setTimeout(resolve, delay));
            verified = await request<Payment>(
              path + "/" + result.id + "/check",
              { method: "POST", body: { confirm: true } },
            );
          }
          if (verified.state === "pending") {
            say(
              "Payment verification is pending. Check status before paying again.",
            );
            retry();
          } else reload();
          return;
        }
        // A reservation opened by an older client may still have a hosted link.
        if (
          !result.url ||
          !/^https:\/\/(rzp\.io|rzp\.in|razorpay\.com)\//.test(result.url) ||
          !(Date.parse(result.expiresAt) > Date.now())
        )
          throw Error();

        window.location.assign(result.url);
        retry();
      } else if (result.state === "pending") {
        say("Still waiting for Razorpay. Check again after checkout.");
        retry();
      } else reload();
    } catch (error) {
      say(
        error instanceof Error && error.message === "Checkout unavailable"
          ? "Razorpay couldn’t open. Check your connection and resume checkout."
          : action === "refund"
            ? "Refund unconfirmed. Check the payment and balance in Razorpay before retrying here."
            : "Couldn’t confirm. Check the latest status before retrying. Seats may be held by other students.",
      );
      retry();
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  if (!supported)
    notes.push(
      "Registration unavailable for this older fee listing. Contact the host.",
    );
  else {
    if (!w.joined || !live)
      notes.push(
        live
          ? w.joined || w.hosting
            ? "Workshop fee · ₹" + w.fee + " · Razorpay"
            : "Pay ₹" +
              w.fee +
              " through Razorpay. Your spot is confirmed after payment verification."
          : "Razorpay test mode · No real money changes hands.",
      );
    if (w.hosting)
      notes.push(
        "Refunds require your confirmation. The seat stays registered until Razorpay processes the refund.",
      );
    if (!enabled && active && signedIn)
      notes.push(
        live ? "Checkout unavailable." : "New test payments are paused.",
      );
    if (failed) {
      notes.push("Couldn’t load payment history.");
      choices.push({ label: "Retry payment history", run: retry });
    } else if (signedIn && !data) notes.push("Checking payments…");
    else if (data) {
      for (const p of data) {
        const expired = p.state === "pending" && Date.parse(p.expiresAt) <= now;
        notes.push(
          [
            p.name,
            "₹" + p.amount / 100,
            expired
              ? labels.expired
              : live
                ? ((
                    {
                      paid: "Payment verified",
                      pending: "Awaiting payment",
                      refunded: "Refund processed",
                    } as Record<string, string>
                  )[p.state] ?? labels[p.state])
                : labels[p.state],
            p.reference,
          ]
            .filter(Boolean)
            .join(" · "),
        );
        if (w.hosting && ["review", "paid", "refunding"].includes(p.state))
          choices.push({
            label:
              (p.state === "refunding" ? "Check or retry refund" : "Refund") +
              " · " +
              (p.name || "Member") +
              " · " +
              p.reference,
            run: () => ask(p),
            secondary: true,
          });
        if (!w.hosting && p.state === "pending") {
          if (!expired)
            notes.push(
              "Seat held until " +
                when(p.expiresAt) +
                ". Check status if you’ve already paid.",
            );
          choices.push({
            label: "Check payment status",
            submit: "check",
            id: p.id,
            secondary: true,
          });
        }
      }
      const canStart =
        allowed &&
        (!current || current.state === "pending") &&
        (now < cutoff || (!!current && Date.parse(current.expiresAt) > now));
      if (allowed && !canStart && now >= cutoff && !current)
        notes.push("Checkout closed 30 minutes before the workshop.");
      if (canStart) {
        const resume = current && Date.parse(current.expiresAt) > now;
        choices.push({
          label: resume
            ? live
              ? "Resume checkout"
              : "Resume test checkout"
            : (live ? "Review payment · ₹" : "Review test payment · ₹") + w.fee,
          run: () => ask("start"),
        });
      }
      if (w.hosting)
        choices.push({
          label: "Refresh payments",
          run: reload,
          secondary: true,
        });
      if (review && (review !== "start" || canStart)) {
        choices.length = 0;
        notes.push(
          review === "start"
            ? live
              ? "Your spot is held for 30 minutes. The host can see your name and email. Razorpay opens here."
              : "Reserve one place for 30 minutes. Only a verified test payment registers you. The host can see your name and email."
            : "Refund ₹" +
                review.amount / 100 +
                " to " +
                (review.name || "this member") +
                "? " +
                review.reference,
        );
        choices.push({
          label:
            review === "start"
              ? (live ? "Pay ₹" : "Confirm test payment · ₹") + w.fee
              : live
                ? "Confirm refund · ₹" + review.amount / 100
                : "Confirm test refund",
          submit: review === "start" ? "start" : "refund",
          id: review === "start" ? undefined : review.id,
        });
        choices.push({
          label: "Go back",
          secondary: true,
          run: () => {
            setPhone("");
            allow(false);
            say("");
            ask(undefined);
          },
        });
      }
    }
  }
  return {
    collect,
    phone,
    setPhone,
    consent,
    allow,
    trigger,
    notes,
    choices,
    busy,
    message,
    say,
    login: active && supported && !signedIn,
  };
}
