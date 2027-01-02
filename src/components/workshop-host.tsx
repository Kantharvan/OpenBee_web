"use client";
import { useEffect, useRef } from "react";
import { GuideForm } from "./workshop-extras";
import { Metrics } from "./workshop-insights";
import { t } from "@/styles/tokens";
import { apiRequest } from "@/lib/api/client";
import {
  useAttendanceStats,
  labels,
  useHostTools,
  useCheckInWindow,
  when,
  type Workshop,
  type Seat,
} from "@/lib/workshops";

function Scanner({
  read,
  stop,
}: {
  read: (value: string) => void;
  stop: (error?: string) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const callbacks = useRef({ read, stop });
  useEffect(() => {
    callbacks.current = { read, stop };
  }, [read, stop]);
  useEffect(() => {
    let closed = false,
      stream: MediaStream | undefined,
      timer: number;
    function release() {
      closed = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    }
    async function start() {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      const element = video.current;
      if (closed || !element) {
        release();
        return;
      }
      element.srcObject = stream;
      await element.play();
      const { default: decode } = await import("jsqr");
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw Error();
      function frame() {
        if (!element || !context || closed) return;
        if (element.videoWidth && element.videoHeight) {
          const scale = Math.min(
            1,
            720 / Math.max(element.videoWidth, element.videoHeight),
          );
          const w = (canvas.width = Math.round(element.videoWidth * scale));
          const h = (canvas.height = Math.round(element.videoHeight * scale));
          context.drawImage(element, 0, 0, w, h);
          const code = decode(context.getImageData(0, 0, w, h).data, w, h);
          if (code) {
            release();
            callbacks.current.read(code.data);
            return;
          }
        }
        timer = window.setTimeout(frame, 180);
      }
      frame();
    }
    void start().catch(() => {
      if (!closed)
        callbacks.current.stop(
          "Camera unavailable. Allow camera access or check in by name.",
        );
      release();
    });
    function hide() {
      if (document.hidden) {
        release();
        callbacks.current.stop();
      }
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      release();
    };
  }, []);
  return (
    <div className="space-y-2">
      <video
        className="w-full rounded-2xl max-h-80"
        muted
        playsInline
        ref={video}
      />
      <button className="button-secondary" onClick={() => stop()}>
        Stop scanning
      </button>
    </div>
  );
}

export function HostTools({
  w,
  rows,
  reload,
  say,
}: {
  w: Workshop;
  rows: Seat[];
  reload: () => void;
  say: (msg: string) => void;
}) {
  const h = useHostTools(w, rows, apiRequest, reload, say);
  const stats = useAttendanceStats(w, rows.length, h.count);
  const { available: attendance, note } = useCheckInWindow(w);
  return (
    <div className="space-y-4">
      <Metrics
        items={[
          ["Registered", String(rows.length)],
          ["Seats left", String(stats.available)],
          ["Checked in", w.attendance ? String(h.count) : "—"],
        ]}
      />
      {stats.ended && w.attendance && (
        <p>
          Attendance {stats.rate} · No-shows {rows.length - h.count} (
          {stats.absent})
        </p>
      )}
      {w.editRevision !== undefined && !h.count && (
        <section className="surface-card p-4 space-y-3">
          {!h.editing ? (
            <button className={t.link} onClick={() => h.edit(true)}>
              Edit workshop
            </button>
          ) : (
            <>
              <h3 className="text-xl font-bold">
                {h.reviewing ? "Review changes" : "Edit workshop"}
              </h3>
              {!w.external && (
                <p>The studio booking sets the venue, date and duration.</p>
              )}
              {h.fields.map((k) => (
                <label className="block" key={k}>
                  {labels[k]}
                  {h.reviewing ? (
                    <strong className="block whitespace-pre-wrap">
                      {h.draft[k]}
                    </strong>
                  ) : k === "description" ? (
                    <textarea
                      className={t.inputField + " w-full"}
                      value={h.draft[k]}
                      onChange={(e) =>
                        h.set({ ...h.draft, [k]: e.target.value })
                      }
                    />
                  ) : (
                    <input
                      className={t.inputField + " w-full"}
                      type={
                        k === "date" || k === "time"
                          ? k
                          : ["minutes", "capacity"].includes(k)
                            ? "number"
                            : "text"
                      }
                      value={h.draft[k]}
                      onChange={(e) =>
                        h.set({ ...h.draft, [k]: e.target.value })
                      }
                    />
                  )}
                </label>
              ))}
              {!h.reviewing && <GuideForm guide={h.guide} set={h.setGuide}/>}
              {h.reviewing && (
                <p>
                  These changes will be public. Email updates depend on delivery
                  settings. Contact attendees directly if needed.
                </p>
              )}
              <div className="flex gap-3 flex-wrap">
                <button
                  className={t.btnPrimary}
                  disabled={h.waiting}
                  onClick={h.save}
                >
                  {h.reviewing ? "Save changes" : "Review changes"}
                </button>
                <button
                  className="button-secondary"
                  disabled={h.waiting}
                  onClick={() => {
                    h.fail("");
                    if (h.reviewing) h.review(false);
                    else h.edit(false);
                  }}
                >
                  {h.reviewing ? "Back to edit" : "Close editor"}
                </button>
              </div>
            </>
          )}
        </section>
      )}
      {w.attendance && (
        <section className="surface-card p-4 space-y-3">
          <h3 className="font-bold text-lg">
            {h.count} checked in · {rows.length - h.count}{" "}
            {stats.ended ? "absent" : "remaining"}
          </h3>
          {note && <p className="text-sm">{note}</p>}
          {attendance && (
            <>
              {h.scanning ? (
                <Scanner
                  read={(passId) => void h.check({ passId })}
                  stop={(msg) => {
                    h.scan(false);
                    h.fail(msg ?? "");
                  }}
                />
              ) : (
                <button
                  disabled={h.waiting}
                  className={t.btnPrimary + " w-full"}
                  onClick={() => {
                    h.prompt(undefined);
                    h.selectRelease(undefined);
                    h.fail("");
                    h.scan(true);
                  }}
                >
                  Scan QR pass
                </button>
              )}
            </>
          )}
          <button
            className={t.link + " block"}
            aria-pressed={h.remaining}
            onClick={() => {
              h.prompt(undefined);
              h.selectRelease(undefined);
              h.filterRemaining(!h.remaining);
            }}
          >
            {h.remaining
              ? "Show everyone"
              : stats.ended
                ? "Show no-shows"
                : "Only those not checked in"}
          </button>
          <input
            className={t.inputField + " w-full"}
            type="search"
            aria-label="Find a participant"
            placeholder="Find a participant"
            value={h.query}
            onChange={(e) => {
              h.prompt(undefined);
              h.selectRelease(undefined);
              h.search(e.target.value);
            }}
          />
        </section>
      )}
      {h.error && <p role="alert">{h.error}</p>}
      {(h.query || h.remaining) && !h.filtered.length && (
        <p>No matching participants.</p>
      )}
      {h.filtered.map((s, i) => (
        <div
          key={s.attendanceId ?? i}
          className="surface-card p-4 space-y-2 break-words"
        >
          <strong>{s.student.name}</strong>
          <p>{s.student.email || "No email"}</p>
          {s.mobile && (
            <p>
              Phone · {s.mobile} ·{" "}
              {s.futureWhatsapp
                ? "Opted in to future workshop updates on WhatsApp"
                : "Calls for this workshop only"}
            </p>
          )}
          {s.whatsapp && <p>WhatsApp · {s.whatsapp} · Workshop updates only</p>}
          <p className="text-sm">
            {s.checkedInAt
              ? "Checked in " + when(s.checkedInAt)
              : "Registered " + when(s.joinedAt)}
          </p>
          {w.insights &&
            w.attendance &&
            !w.fee &&
            !w.cancelled &&
            stats.upcoming &&
            s.attendanceId &&
            !s.checkedInAt &&
            (h.release === s ? (
              <div className="space-y-3">
                <p>
                  Remove {s.student.name}? This releases the seat and
                  invalidates their pass. They can register again.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    disabled={h.waiting}
                    className="button-secondary text-red-600 dark:text-red-400"
                    onClick={h.remove}
                  >
                    Confirm removal
                  </button>
                  <button
                    className="button-secondary"
                    disabled={h.waiting}
                    onClick={() => h.selectRelease(undefined)}
                  >
                    Keep registration
                  </button>
                </div>
              </div>
            ) : (
              <button
                className="block py-2 text-sm font-semibold underline text-red-700 dark:text-red-400"
                disabled={h.waiting}
                onClick={() => {
                  h.scan(false);
                  h.prompt(undefined);
                  h.selectRelease(s);
                }}
              >
                Remove participant
              </button>
            ))}
          {attendance &&
            h.release !== s &&
            s.attendanceId &&
            !s.checkedInAt &&
            (h.pending === s ? (
              <div className="flex gap-2 flex-wrap">
                <button
                  className={t.btnPrimary}
                  disabled={h.waiting}
                  onClick={() =>
                    void h.check({ attendanceId: s.attendanceId! })
                  }
                >
                  Confirm check-in
                </button>
                <button
                  className="button-secondary"
                  onClick={() => h.prompt(undefined)}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                disabled={h.waiting}
                className="button-secondary"
                onClick={() => {
                  h.scan(false);
                  h.selectRelease(undefined);
                  h.prompt(s);
                }}
              >
                Check in {s.student.name}
              </button>
            ))}
        </div>
      ))}
    </div>
  );
}
