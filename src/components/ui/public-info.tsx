import { InfoLinks, type InfoPage } from "./info-links";
import Link from "next/link";
import { SiteHeader } from "./site-header";

const pages = {
  about: {
    title: "About OpenBee",
    intro: "You don’t have to be good at it to be part of it.",
    sections: [
      [
        "Start with dance",
        "OpenBee helps you find dance workshops in Bengaluru. Look for a style, level and time that feel right for you.",
      ],
      [
        "Your first workshop",
        "Open an invitation to see the venue, timing and experience level. Sign in to register. Once confirmed, show your QR code from your email or your OpenBee pass at the door.",
      ],
      [
        "Who’s behind it",
        "Navavasagam Kantharvan runs OpenBee as a sole proprietorship in Bengaluru, India. OpenBee currently hosts its own workshops.",
      ],
    ],
  },
  contact: {
    title: "Contact OpenBee",
    intro:
      "Need help with a workshop or your account? Write to us in Bengaluru.",
    sections: [
      [
        "Workshop help",
        "For registration, a missing pass or venue questions, include the workshop name and date. If you’re at the venue, ask the host to check your name on the list.",
      ],
      [
        "Missing confirmation?",
        "Check Updates, Promotions and Spam for workshops@openbee.in. You can also sign in with the account you used to register and reopen your workshop.",
      ],
      [
        "Accounts and privacy",
        "For account access, privacy requests, or feedback, contact OpenBee in Bengaluru, India. Include only what we need to identify the issue.",
      ],
      [
        "Keep your pass private",
        "Never email your sign-in code, password, QR pass, identity documents or bank details.",
      ],
    ],
  },
  privacy: {
    title: "Privacy policy",
    intro:
      "What OpenBee uses to run your account and workshop registrations.",
    sections: [
      [
        "Browsing and sign-in",
        "You can view public invitations without signing in. When you sign in, we use account details such as your name, email, sign-in identifier and role. Phone sign-in, where available, uses your mobile number. We store session and preference data on your device.",
      ],
      [
        "Registering and checking in",
        "We use your name, email, mobile number, registration and attendance to manage your workshop. Your host can use your contact details for that workshop. A mobile number is required for web registration. You can update or remove your number on your pass.",
      ],
      [
        "Workshop insights and feedback",
        "We store a random identifier per workshop on your browser or app to estimate visits and free registrations. We record a coded identifier, visit count, first source category and whether it converted. Hosts see totals. Optional ratings and comments are linked to your registration and shown to your host without your name. Avoid including identifying details.",
      ],
      [
        "Service providers",
        "Google helps with sign-in and delivers embedded venue maps. Loading a map shares your IP address and browser information with Google. Song links open YouTube only when selected. Razorpay processes paid workshop checkouts. We store payment references, amounts and status for verification and support. Vercel, Railway and Cloudflare support hosting, storage and security. Resend or Amazon SES delivers service emails, which can include your private QR pass. Choosing Google Calendar opens Google with the workshop name, time and venue. Providers may process data outside India.",
      ],
      [
        "Security and retention",
        "We use technical data such as IP addresses, request logs and error reports to protect the service and resolve problems. We keep account and activity records for service, support, security and legal needs.",
      ],
      [
        "Your choices",
        "Contact OpenBee to request access, correction or deletion, withdraw optional consent or raise a privacy concern. Use your account email where possible so we can verify the request. We may need to retain some records for legal or security reasons.",
      ],
    ],
  },
  terms: {
    title: "Terms of use",
    intro:
      "These terms cover using OpenBee to join workshops.",
    sections: [
      [
        "Your account",
        "Use accurate details and keep your sign-in and workshop pass private. Use only your own account. Do not misuse another person’s information or try to bypass registration limits.",
      ],
      [
        "Workshop registrations",
        "Check the date, time, level and venue before confirming. A shared link alone does not reserve a place. Your place is reserved once OpenBee confirms your registration. Each registration covers one person. Paid registration requires a verified payment. If you were charged without receiving a pass, check payment status and contact us before paying again.",
      ],
      [
        "Refunds",
        "If OpenBee cancels a workshop, you’ll receive a full refund. For other requests, contact us with your workshop name and date. We review each request individually.",
      ],
      [
        "Taking part",
        "Respect other participants, the host and the venue. Ask before photographing or recording others. Tell the host if you need help or an adjustment. Stop if you feel unsafe.",
      ],
      [
        "Changes and questions",
        "Check the workshop page for changes before travelling. Contact OpenBee if a listing looks inaccurate, you have a complaint or you need help.",
      ],
    ],
  },
} as const;

export function Info({ page }: { page: InfoPage }) {
  const { title, intro, sections } = pages[page];

  return (
    <>
      <SiteHeader hideTabs />
      <main className="mx-auto w-full max-w-2xl px-5 pt-8 pb-12">
        <div className="mb-4">
          <div className="w-10 h-1.5 bg-brand rounded-full mb-5" />
          <h1 className="text-4xl font-bold tracking-tight">{title}</h1>
          {page === "contact" && (
            <a href="https://wa.me/919481830029" className="button-primary mt-5" target="_blank" rel="noopener noreferrer">
              WhatsApp us · +91 94818 30029
            </a>
          )}
          <p className="mt-3 text-lg text-text-secondary leading-relaxed">
            {intro}
          </p>
          {page !== "contact" && page !== "about" && (
            <p className="text-sm mt-3 text-text-secondary">
              Last updated <time dateTime="2027-01-02">2 January 2027</time>
            </p>
          )}
        </div>
        <div className="divide-y divide-border">
          {sections.map(([heading, body], i) => {
            const address =
              page === "contact"
                ? i === 0
                  ? "workshops"
                  : i === 2
                    ? "hello"
                    : null
                : null;
            return (
              <section className="py-5" key={heading}>
                <h2 className="text-xl font-semibold">{heading}</h2>
                <p className="mt-2 text-text-secondary leading-7">{body}</p>
                {heading === "Refunds" && (
                  <Link href="/contact" className="inline-flex items-center min-h-11 font-semibold underline underline-offset-4">Contact OpenBee</Link>
                )}
                {address && (
                  <a
                    className="inline-block py-3 font-semibold underline underline-offset-4"
                    href={"mailto:" + address + "@openbee.in"}
                  >
                    {address}@openbee.in
                  </a>
                )}
              </section>
            );
          })}
        </div>
        {page !== "contact" && (
          <div className="rounded-2xl bg-bg-card border border-border p-5 mb-7">
            <h2 className="text-lg font-semibold">
              {page === "about" ? "Ready to join?" : "Questions?"}
            </h2>
            {page === "about" ? (
              <Link
                className="inline-block py-3 font-semibold underline"
                href="/workshops"
              >
                Explore workshops →
              </Link>
            ) : (
              <a
                className="inline-block py-3 underline"
                href="mailto:hello@openbee.in"
              >
                hello@openbee.in
              </a>
            )}
          </div>
        )}
        <InfoLinks current={page} />
      </main>
    </>
  );
}
