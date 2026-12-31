import { useState } from "react";
import { useInsights, useFeedback, type Workshop } from "@/lib/workshops";
import { apiRequest } from "@/lib/api/client";
import { t } from "@/styles/tokens";

export function Feedback({ w }: { w: Workshop }) {
  const f = useFeedback(w, apiRequest);
  if (f.sent)
    return (
      <p role="status" className="surface-card p-5">
        Thanks for sharing your feedback with {w.host}.
      </p>
    );
  return (
    <section className="surface-card space-y-4 p-5">
      <p className="eyebrow">Private feedback</p>
      <h2 className="text-2xl font-bold">How was the workshop?</h2>
      <p className={t.textSecondary}>
        Only the host sees your response. Your name isn’t shown.
      </p>
      <fieldset disabled={f.state === "busy"} className="space-y-3">
        <legend className="sr-only">Rate the workshop</legend>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              aria-label={n + " out of 5"}
              aria-pressed={f.rating === n}
              onClick={() => f.rate(n)}
              className={
                "min-h-12 flex-1 text-2xl rounded-2xl border border-border " +
                (n <= f.rating ? t.brandBtn : t.input)
              }
            >
              ★
            </button>
          ))}
        </div>
        <div className="flex justify-between text-sm text-text-secondary">
          <span>Needs work</span>
          <span>Loved it</span>
        </div>
        <label className="block font-semibold">
          What would you keep or change?
          <textarea
            className={t.inputField + " mt-2 w-full font-normal"}
            placeholder="Optional · up to 500 characters"
            rows={3}
            maxLength={500}
            value={f.feedback}
            onChange={(e) => f.write(e.target.value)}
          />
        </label>
        {f.state === "error" && (
          <p role="alert">
            Couldn’t confirm feedback. Retry or reopen the workshop to check.
          </p>
        )}
        <button
          disabled={!f.rating}
          className={t.btnPrimary + " w-full"}
          onClick={f.send}
        >
          {f.state === "busy" ? "Sending…" : "Send feedback"}
        </button>
      </fieldset>
    </section>
  );
}

export function Metrics({ items }: { items: string[][] }) {
  return (
    <dl className="grid grid-cols-3 gap-1">
      {items.map(([label, value]) => (
        <div
          key={label}
          className="flex flex-col-reverse rounded-2xl bg-bg-input p-2 sm:p-4"
        >
          <dt className="text-xs sm:text-sm text-text-secondary">{label}</dt>
          <dd className="font-extrabold text-xl sm:text-3xl tracking-tight">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Insights({ w }: { w: Workshop }) {
  const h = useInsights(w, apiRequest);
  const [notice, set] = useState("");
  async function copy(channel: string) {
    const url =
      location.origin +
      "/workshops/" +
      w.id +
      "?utm_source=" +
      channel.toLowerCase();
    try {
      await navigator.clipboard.writeText(url);
      set(channel + " link copied");
    } catch {
      set(url);
    }
  }
  return (
    <details className="surface-card p-4 group">
      <summary className="font-bold cursor-pointer text-lg">
        Insights &amp; feedback
      </summary>
      {h.failed ? (
        <button className={t.link} onClick={h.retry}>
          Couldn’t load insights. Retry
        </button>
      ) : !h.data ? (
        <p>Loading insights…</p>
      ) : (
        <div className="space-y-4 pt-4">
          <Metrics
            items={[
              ["Page views", String(h.views)],
              ["Visitors", String(h.visitors)],
              ["Conversion", h.conversion],
            ]}
          />
          <p className="text-sm text-text-secondary">
            {h.data.converted} of {h.visitors} tracked browsers or app installs
            registered for free. Visitors are counted once per workshop.
          </p>
          <h3 className="font-bold">Where visitors came from</h3>
          {!h.visitors && <p>No visits recorded yet.</p>}
          {h.data.sources.map((s) => (
            <div className="space-y-1" key={s.source}>
              <p className="flex justify-between text-sm">
                <span>{s.source}</span>
                <strong>{s.visitors}</strong>
              </p>
              <div className="h-2 rounded-full bg-bg-input">
                <div
                  className="rounded-full h-full bg-brand"
                  style={{ width: (100 * s.visitors) / h.visitors + "%" }}
                />
              </div>
            </div>
          ))}
          {w.publicLink && (
            <>
              <p className="text-sm text-text-secondary">
                Copy a tagged link to identify visits when apps hide the source.
              </p>
              <div className="flex flex-wrap gap-3">
                {["Instagram", "WhatsApp"].map((s) => (
                  <button key={s} className={t.link} onClick={() => copy(s)}>
                    Copy {s} link
                  </button>
                ))}
              </div>
              {notice && (
                <p role="status" className="select-all">
                  {notice}
                </p>
              )}
            </>
          )}
          <div className="pt-4 border-t border-border">
            <h3 className="text-lg font-bold">Private feedback</h3>
            {h.reviews.length ? (
              <p>
                <strong className="text-2xl">{h.average} / 5</strong> ·{" "}
                {h.reviews.length}{" "}
                {h.reviews.length === 1 ? "rating" : "ratings"}
              </p>
            ) : (
              <p className={t.textSecondary}>
                Checked-in participants can rate the workshop when you request feedback or after it ends.
              </p>
            )}
            {h.reviews.map((r, i) => (
              <div key={i} className="mt-3 rounded-2xl p-4 bg-bg-input">
                <span
                  aria-label={r.rating + " out of 5"}
                  className={t.brandText}
                >
                  {"★".repeat(r.rating)}
                </span>
                {r.feedback && (
                  <p className="whitespace-pre-wrap">{r.feedback}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </details>
  );
}
