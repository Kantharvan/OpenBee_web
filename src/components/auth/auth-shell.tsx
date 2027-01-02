import Link from "next/link";
import { InfoLinks } from "@/components/ui/info-links";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/ui/site-header";
export function AuthShell({
  title,
  description,
  workshop,
  children,
}: {
  title: string;
  description: string;
  workshop?: string;
  children: ReactNode;
}) {
  if (workshop) {
    return (
      <>
        <main className="m-auto w-full max-w-[472px] px-4 py-6">
          <SiteHeader brandOnly />
          <section className="auth-panel text-center" aria-label={title}>
            <h1 className="text-[clamp(1.45rem,6vw,1.875rem)] font-bold tracking-tight text-balance">{title}</h1>
            <p className="mx-auto mt-2 mb-6 max-w-xs text-sm leading-relaxed text-balance text-text-secondary">
              {description}
            </p>
            {children}
            <Link href={workshop} className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-brand-soft underline-offset-4 hover:underline">
              Back to workshop
            </Link>
          </section>
        </main>
        <footer className="workshop-login-footer"><InfoLinks /></footer>
      </>
    );
  }
  return (
    <>
      <SiteHeader />
      <main className="auth-layout">
        <section className="auth-story">
          <p className="eyebrow">BE OPEN TO YOUR NEXT THING</p>
          <h1>
            A little space.
            <br />
            <span>A lot of possibility.</span>
          </h1>
          <p>Make room for practice, people and your next big idea.</p>
          <div className="auth-art" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </section>
        <section className="auth-panel" aria-label={title}>
          <p className="eyebrow">WELCOME TO OPENBEE</p>
          <h2>{title}</h2>
          <p className="page-description">{description}</p>
          {children}
        </section>
      </main>
    </>
  );
}
