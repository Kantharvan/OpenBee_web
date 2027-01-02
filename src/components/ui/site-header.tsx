"use client";
import { homePath, workshopOnly } from "@/lib/catalog";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";

const tabs = [
  [
    workshopOnly ? "Workshops" : "Discover",
    homePath,
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM16 8l-3 5-5 3 3-5Z",
  ],
  [
    "Schedule",
    "/dashboard/bookings",
    "M3 6q0-2 2-2h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2ZM3 10h18M8 2v5m8-5v5",
  ],
  [
    workshopOnly ? "Profile" : "Account",
    workshopOnly ? "/dashboard/profile" : "/dashboard",
    "M17 7a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM3 22a9 8 0 0 1 18 0",
  ],
];

export function SiteHeader({
  location,
  hideTabs = false,
  brandOnly = false,
  right,
}: {
  brandOnly?: boolean;
  right?: ReactNode;
  location?: string;
  hideTabs?: boolean;
}) {
  const { user } = useAuth();
  const path = usePathname();
  const home = path === homePath;
  const workshop = path.startsWith("/workshops/");
  const signIn = workshop
    ? "/login?next=" + encodeURIComponent(path)
    : "/login";
  const active = /^\/dashboard\/(bookings|classes)/.test(path)
    ? "Schedule"
    : path.startsWith("/dashboard")
      ? tabs[2][0]
      : tabs[0][0];
  return (
    <>
      <header
        className={brandOnly ? "site-header site-brand-only" : "site-header"}
      >
        <Link href={homePath} aria-label="OpenBee home" className="wordmark">
          <picture>
            <source
              media="(prefers-color-scheme: dark)"
              srcSet="/bee-dark.png"
            />
            <Image
              src="/bee-192.png"
              unoptimized
              width={36}
              height={36}
              alt=""
              className="brand-icon"
            />
          </picture>
          <span className="brand-name">
            open<span>bee</span>
          </span>
        </Link>
        {!brandOnly && (
          <nav
            aria-label="Main navigation"
            className="flex items-center gap-5 text-sm"
          >
            {location !== undefined && (
              <label className="area-search">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  width="19"
                  height="19"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M12 23S3 14 3 10a9 9 0 1 1 18 0c0 4-9 13-9 13ZM12 6a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7"
                  />
                </svg>
                <span className="sr-only">Where?</span>
                <input
                  key={location}
                  name="location"
                  form="studio-search"
                  defaultValue={location}
                  placeholder="Location"
                  enterKeyHint="search"
                />
              </label>
            )}

            {!home && !workshop && (
              <Link href={homePath} className="header-explore">
                {workshopOnly ? "Workshops" : "Explore studios"}
              </Link>
            )}
            {(home || (workshopOnly && !workshop)) && (
              <Link
                href={
                  user
                    ? "/dashboard/bookings"
                    : "/login?next=%2Fdashboard%2Fbookings"
                }
                className="desktop-action underline underline-offset-4"
              >
                Schedule
              </Link>
            )}
            {right !== undefined ? (
              right
            ) : (
              <Link
                href={
                  user
                    ? workshop
                      ? "/workshops"
                      : workshopOnly
                        ? "/dashboard/profile"
                        : "/dashboard"
                    : signIn
                }
                className={
                  home ? "button-secondary desktop-action" : "button-secondary"
                }
              >
                {user
                  ? workshop
                    ? "Workshops"
                    : workshopOnly
                      ? "Profile"
                      : "My workspace"
                  : "Sign in"}
              </Link>
            )}
          </nav>
        )}
      </header>
      {!hideTabs &&
        /^(\/studios|\/sessions|\/workshops|\/dashboard)(\/|$)/.test(path) && (
          <nav className="app-tabs" aria-label="App navigation">
            {tabs.map(([name, href, icon]) => (
              <Link
                key={name}
                href={
                  name === tabs[2][0] && !user
                    ? signIn
                    : name === "Schedule" && !user
                      ? "/login?next=%2Fdashboard%2Fbookings"
                      : href
                }
                aria-current={active === name ? "page" : undefined}
              >
                <svg
                  width="23"
                  height="23"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d={icon} />
                </svg>
                {name}
              </Link>
            ))}
          </nav>
        )}
    </>
  );
}
