"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { apiRequest } from "@/lib/api/client";
import { useRead } from "@/lib/api/use-read";
import { useFeedbackBoard, type Workshop } from "@/lib/workshops";
import { t } from "@/styles/tokens";
import { Feedback } from "./workshop-insights";

export function FeedbackEntry({
  id,
  signedIn,
}: {
  id: string;
  signedIn: boolean;
}) {
  const path = "/workshops/" + id;
  const router = useRouter();
  const [revision, retry] = useState(0);
  const { data: w, failed } = useRead<Workshop>(
    apiRequest,
    signedIn ? path : "",
    revision,
  );
  useEffect(() => {
    if (!signedIn)
      router.replace("/login?next=" + encodeURIComponent(path + "?feedback=1"));
  }, [path, router, signedIn]);
  if (!w && !failed) return <p role="status">Opening feedback…</p>;
  return (
    <>
      <h1 className="text-3xl tracking-tight font-extrabold">
        {w?.title ?? "Workshop feedback"}
      </h1>
      {w?.feedbackStatus ? (
        <Feedback w={w} />
      ) : (
        <section className="surface-card p-5 space-y-4">
          <p>
            {w?.cancelled
              ? "This workshop was cancelled."
              : w?.checkedIn
                ? "Feedback hasn’t opened yet. Check again when the host opens it or after the workshop ends."
                : "Only checked-in participants can leave feedback. Use the account you registered with or ask the host to check you in."}
          </p>
          <button
            className="button-secondary"
            onClick={() => retry((n) => n + 1)}
          >
            Check again
          </button>
        </section>
      )}
      <Link className={t.link} href={path}>
        View workshop
      </Link>
    </>
  );
}

export function FeedbackBoard({
  w,
  reload,
}: {
  w: Workshop;
  reload: () => void;
}) {
  const [visible, setVisible] = useState(true);
  const h = useFeedbackBoard(w.id, apiRequest, visible);
  const dialog = useRef<HTMLDialogElement>(null);
  const shown = !!h.board;
  useEffect(() => {
    if (!shown) return;
    const el = dialog.current!;
    const changed = () => setVisible(!document.hidden);
    changed();
    document.addEventListener("visibilitychange", changed);
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.showModal();
    return () => {
      document.removeEventListener("visibilitychange", changed);
      document.body.style.overflow = old;
      el.close();
    };
  }, [shown]);
  function close() {
    h.close();
    reload();
  }
  return (
    <>
      <div className="space-y-2">
        <button
          className={t.btnPrimary + " w-full"}
          disabled={h.busy}
          onClick={h.open}
        >
          {h.busy ? "Opening…" : "Request feedback"}
        </button>
        <p className="text-sm text-text-secondary">
          {w.feedbackWindow === "scheduled"
            ? "Opens feedback now for checked-in participants and shows a shared QR."
            : "Show a shared QR and follow responses live."}
        </p>
        {h.failed && (
          <p role="alert">
            Couldn’t load the QR. Refresh the roster or try again.
          </p>
        )}
      </div>
      {h.board && (
        <dialog
          ref={dialog}
          aria-labelledby="feedback-heading"
          onCancel={(e) => {
            e.preventDefault();
            close();
          }}
          className="feedback-display"
        >
          <div className="feedback-layout">
            <header className="flex items-center justify-between gap-3">
              <span className="text-2xl font-black tracking-tighter">
                open<span className="text-brand">bee</span>
              </span>
              <button className="button-secondary" onClick={close}>
                Done
              </button>
            </header>
            <section className="text-center space-y-3">
              <p className="eyebrow break-words">{w.title}</p>
              <h2
                className="font-extrabold tracking-tight"
                id="feedback-heading"
              >
                How was today’s workshop?
              </h2>
              <p className="text-text-secondary">
                Scan to share private feedback.
              </p>
            </section>
            <div className="feedback-qr">
              <Image
                unoptimized
                width={490}
                height={490}
                alt="Shared workshop feedback QR code"
                src={h.board.qr}
              />
            </div>
            <div className="text-center space-y-2" role="status">
              <p className="text-xl font-bold">
                {h.board.responses} of {h.board.checkedIn} responses
              </p>
              <p className="text-sm text-text-secondary">
                {h.stale
                  ? "Last known count · Reconnecting…"
                  : "Live · Checked-in participants only"}
              </p>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
