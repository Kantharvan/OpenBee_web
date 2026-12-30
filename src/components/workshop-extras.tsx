"use client";
import Image from "next/image";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/lib/api/client";
import { useRead } from "@/lib/api/use-read";
import {
  type Guide,
  type Workshop,
  guideFields,
  directions,
  price,
  when,
  usePassTools,
  status,
} from "@/lib/workshops";

export function GuideForm({
  guide,
  set,
}: {
  guide: Guide;
  set: (g: Guide) => void;
}) {
  return (
    <details className="surface-card p-4">
      <summary className="font-bold cursor-pointer">
        Instructor & preparation · optional
      </summary>
      {guideFields.map(([key, label, max]) => (
        <label key={key} className="block mt-4">
          {label}
          <textarea
            className="block w-full bg-bg-input rounded-xl p-3"
            rows={key === "instagram" ? 1 : 3}
            maxLength={max + Number(key === "instagram")}
            value={guide[key] ?? ""}
            onChange={(e) => set({ ...guide, [key]: e.target.value })}
          />
        </label>
      ))}
      <label className="block mt-4">
        <input
          type="checkbox"
          checked={!!guide.showPhoto}
          onChange={(e) => set({ ...guide, showPhoto: e.target.checked })}
        />{" "}
        Show my Google profile photo publicly if available
      </label>
    </details>
  );
}
function Instructor({ w }: { w: Workshop }) {
  const handle = w.guide?.instagram;
  return (
    <div className="flex items-center gap-4">
      {w.hostPhoto ? (
        <Image
          unoptimized
          referrerPolicy="no-referrer"
          alt=""
          src={w.hostPhoto}
          width={54}
          height={54}
          className="rounded-full"
        />
      ) : (
        <span className="rounded-full bg-brand/15 size-13 shrink-0 grid place-items-center text-xl font-bold">
          {w.host.slice(0, 1)}
        </span>
      )}
      <div>
        <p className="text-xs uppercase tracking-widest text-text-secondary">
          Meet your instructor
        </p>
        <strong className="text-lg">{w.host}</strong>
        {handle && (
          <a
            href={
              "https://www.instagram.com/" + encodeURIComponent(handle) + "/"
            }
            className="ml-2 underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            @{handle}
          </a>
        )}
        {w.guide?.bio && <p>{w.guide.bio}</p>}
      </div>
    </div>
  );
}
export function Prepare({ w }: { w: Workshop }) {
  return (
    <section className="surface-card p-5 space-y-4 break-words">
      {(w.guide?.bio || w.guide?.instagram || w.hostPhoto) && (
        <Instructor w={w} />
      )}
      {!w.pass && (
        <a
          className="block underline"
          href={directions(w.venue)}
          target="_blank"
          rel="noopener noreferrer"
        >
          View venue on map
        </a>
      )}
      {w.guide?.bring && (
        <p>
          <strong>What to bring</strong>
          <br />
          {w.guide.bring}
        </p>
      )}
      {w.guide?.prerequisites && (
        <p>
          <strong>Experience needed</strong>
          <br />
          {w.guide.prerequisites}
        </p>
      )}
      {w.guide?.faq && (
        <details>
          <summary className="cursor-pointer font-bold">
            Common questions
          </summary>
          <p className="whitespace-pre-wrap">{w.guide.faq}</p>
        </details>
      )}
      {!w.fee && !w.cancelled && !w.checkedIn && (
        <p className="text-sm text-text-secondary">
          Can’t make it? Withdraw before the workshop starts or you check in,
          whichever comes first.
        </p>
      )}
    </section>
  );
}
export function PassTools({ w }: { w: Workshop }) {
  const { user } = useAuth();
  const p = usePassTools(w, apiRequest);
  return (
    <section className="space-y-3 surface-card p-4">
      {w.pass?.qr.startsWith("data:image/png;base64,") && (
        <a
          className="button-secondary block text-center"
          download={"OpenBee-" + w.pass.code + ".png"}
          href={w.pass.qr}
        >
          Save QR offline
        </a>
      )}
      {user?.email && w.resendAllowed && (
        <div>
          <p className="text-sm text-text-secondary">
            Confirmation email · {user.email}
          </p>
          <button
            className="underline py-2"
            disabled={p.busy}
            onClick={() => p.send("resend")}
          >
            Resend pass
          </button>
        </div>
      )}
      {w.preferences && (
        <details>
          <summary className="cursor-pointer font-bold">
            Contact preferences
          </summary>
          {w.preferences.editable && (
            <>
              <label className="block mt-3">
                Mobile number (+91)
                <input
                  disabled={p.busy}
                  className="block w-full bg-bg-input p-3 rounded-xl"
                  type="tel"
                  maxLength={10}
                  value={p.mobile}
                  onChange={(e) => p.setMobile(e.target.value)}
                />
              </label>
              <label className="block py-4">
                <input
                  disabled={p.busy}
                  type="checkbox"
                  checked={p.opt}
                  onChange={(e) => p.setOpt(e.target.checked)}
                />{" "}
                Allow this host to WhatsApp me about future workshops
              </label>
              <button
                className="button-secondary"
                disabled={p.busy}
                onClick={() => p.send("save")}
              >
                Save preferences
              </button>
            </>
          )}
          <button
            disabled={p.busy}
            className="underline p-3"
            onClick={() => p.send("remove")}
          >
            Remove number and consent
          </button>
        </details>
      )}
      <p role="status">{p.message}</p>
    </section>
  );
}
export function ReturnCard({ path }: { path: string }) {
  const { data: w } = useRead<Workshop>(apiRequest, path);
  const embedded = useSyncExternalStore(
    () => () => {},
    () => /Instagram|FBAV|FBAN/i.test(navigator.userAgent),
    () => false,
  );
  const [notice, say] = useState("");

  return (
    <div className="space-y-3">
      {w?.title && (
        <div className="flex items-center gap-3 rounded-xl bg-brand/10 p-3">
          {w.poster && (
            <Image
              unoptimized
              width={60}
              height={75}
              alt=""
              src={"data:image/jpeg;base64," + w.poster}
            />
          )}
          <div>
            <strong>{w.title}</strong>
            <p className="text-sm">{when(w.startsAt)}</p>
          </div>
        </div>
      )}
      {embedded && (
        <div>
          Google sign-in may be blocked here. Open this workshop in Safari or
          Chrome.{" "}
          <button
            className="underline"
            onClick={async () => {
              const url = location.origin + path;
              try {
                await navigator.clipboard.writeText(url);
                say("Link copied");
              } catch {
                say(url);
              }
            }}
          >
            Copy workshop link
          </button>
          <p role="status">{notice}</p>
        </div>
      )}
    </div>
  );
}
export function Spotlight({ w, more }: { w: Workshop; more: Workshop[] }) {
  return (
    <section className="space-y-5 mb-7 break-words">
      <Link
        href={"/workshops/" + w.id}
        className="grid sm:grid-cols-2 items-center overflow-hidden rounded-3xl bg-[#341912] text-[#fff6e8]"
      >
        {w.poster ? (
          <Image
            unoptimized
            alt=""
            src={"data:image/jpeg;base64," + w.poster}
            width={640}
            height={640}
            className="w-full max-h-96 object-contain"
          />
        ) : (
          <div
            className={
              "workshop-cover self-stretch !rounded-none" +
              (!/dance/i.test(w.category) ? " workshop-space" : "")
            }
          >
            <div className="relative w-[58%] text-4xl sm:text-5xl font-extrabold tracking-tighter">
              {/dance/i.test(w.category) ? "Move" : "Create"}
              <br />
              together.
            </div>
          </div>
        )}
        <div className="p-6 md:p-10 space-y-3">
          <p className="uppercase tracking-widest text-xs font-bold text-[#ffae79]">
            Next workshop · {price(w.fee)}
          </p>
          <h2 className="text-3xl md:text-5xl font-extrabold tracking-tight">
            {w.title}
          </h2>
          <p>
            {when(w.startsAt)}
            <br />
            {w.venue}
          </p>
          <span className="inline-block rounded-full bg-[#ff803f] text-[#25150c] py-3 px-5 font-bold">
            {w.joined
              ? "View registration"
              : w.going + (w.held ?? 0) >= w.capacity
                ? status(w)
                : "View workshop"}
          </span>
        </div>
      </Link>
      <Instructor w={w} />
      {!!more.length && (
        <div>
          <h2 className="text-xl font-bold">Coming up</h2>
          {more.map((item) => (
            <Link
              className="flex flex-wrap justify-between py-3 border-b border-border"
              key={item.id}
              href={"/workshops/" + item.id}
            >
              <strong className="underline underline-offset-4">
                {item.title}
              </strong>{" "}
              {when(item.startsAt)}
            </Link>
          ))}
        </div>
      )}
      <p className="text-text-secondary">
        OpenBee brings people together through creative workshops. Come solo,
        try a new style and meet people who love to move.
      </p>
    </section>
  );
}
