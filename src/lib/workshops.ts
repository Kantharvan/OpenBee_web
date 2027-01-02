import { workshopLink } from "./workshop-links";
import { useEffect, useRef, useState } from "react";
import { useRead, type Transport } from "./api/use-read";

export type Workshop = {
  feedbackWindow?: "open" | "scheduled";
  insights?: boolean;
  feedbackStatus?: "sent" | "ready";
  trackVisit?: boolean;
  guide?: Guide;
  hostPhoto?: string;
  passEmail?: "sent" | "unconfirmed";
  preferences?: {
    mobile: string | null;
    futureWhatsapp: boolean;
    editable: boolean;
  };
  external?: boolean;
  attendance?: boolean;
  editRevision?: number;
  contactAllowed?: boolean;
  mobileContactAllowed?: boolean;
  pass?: { name: string; code: string; qr: string };
  publicLink?: boolean;
  livePayment?: boolean;
  testPayment?: boolean;
  held?: number;
  draft?: boolean;
  awaitingApproval?: boolean;
  id: string;
  title: string;
  description: string;
  category: string;
  level: string;
  venue: string;
  startsAt: string;
  minutes: number;
  fee: number;
  capacity: number;
  going: number;
  host: string;
  joined: boolean;
  checkedIn?: boolean;
  hosting: boolean;
  open: boolean;
  cancelled: boolean;
  poster?: string;
};
export type Slot = {
  id: string;
  studioName: string;
  dateTime: string;
  durationHours: number;
};
export type Seat = {
  attendanceId?: string;
  checkedInAt?: string | null;
  whatsapp?: string | null;
  mobile?: string;
  futureWhatsapp?: boolean;
  joinedAt: string;
  student: { name: string; email: string | null };
};
export const blank = {
  title: "",
  category: "",
  level: "Open level",
  description: "",
  fee: "0",
  capacity: "",
  venue: "",
  date: "",
  time: "",
  minutes: "90",
  bookingId: "",
  poster: "",
};
export type Draft = typeof blank;
export const labels = {
  title: "Workshop title",
  category: "Category",
  level: "Skill level",
  description: "About this workshop",
  fee: "Fee per person (₹, 0 for free)",
  capacity: "Seats (1–500)",
  venue: "Venue name and full address",
  date: "Date (YYYY-MM-DD)",
  time: "Start in IST (HH:mm)",
  minutes: "Duration in minutes",
};
export const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }) + " IST";
export function personalOrder(rows: Workshop[], now = Date.now()) {
  const past = (w: Workshop) =>
    w.cancelled || Date.parse(w.startsAt) + w.minutes * 60000 <= now;
  return [...rows].sort((a, b) => {
    const archived = past(a);
    if (archived !== past(b)) return archived ? 1 : -1;
    return (
      (Date.parse(a.startsAt) - Date.parse(b.startsAt)) * (archived ? -1 : 1)
    );
  });
}
export function status(w: Workshop) {
  if (w.draft && !w.cancelled && Date.parse(w.startsAt) > Date.now())
    return w.awaitingApproval ? "Awaiting studio approval" : "Ready to publish";

  if (w.cancelled) return w.hosting ? "Cancelled" : "Workshop unavailable";
  const start = Date.parse(w.startsAt);
  if (Date.now() >= start + w.minutes * 60000) return "Past";
  if (w.joined && w.checkedIn) return "Checked in";
  if (Date.now() >= start) return "In progress";
  if (w.joined) return "Registered";
  if (!w.open) return "Registration closed";
  if (w.going >= w.capacity) return "Full";
  const remaining = w.capacity - w.going - (w.held ?? 0);
  if (remaining <= 0) return "No spots available right now";
  return remaining === 1 ? "1 spot left" : remaining + " spots left";
}

// Mirror the API window for guidance. The server authorizes each arrival.
export function useCheckInWindow(w: Workshop) {
  const start = Date.parse(w.startsAt);
  const opens = start - 3600000;
  const ends = start + w.minutes * 60000;
  const [now, setNow] = useState(() => Date.now());
  const next = now < opens ? opens : ends;
  useEffect(() => {
    if (!w.attendance || w.cancelled || now >= ends) return;
    // Long delays can overflow native timer limits.
    const delay = Math.min(86400000, Math.max(1, next - Date.now()));
    const timer = setTimeout(() => setNow(Date.now()), delay);
    return () => clearTimeout(timer);
  }, [ends, next, now, w.attendance, w.cancelled]);
  if (!w.attendance || w.cancelled) return { available: false };
  if (now < opens)
    return {
      available: false,
      note: "Check-in opens " + when(new Date(opens).toISOString()),
    };
  if (now >= ends) return { available: false, note: "Check-in has ended." };
  return {
    available: true,
    note: "Check-in is open. Scan a pass or find a participant by name.",
  };
}
export const price = (fee: number) =>
  fee ? "₹" + fee + " per person" : "Free";
export function payload(d: Draft, newStudio = false, live = false) {
  const {
    title,
    category,
    level,
    description,
    bookingId,
    venue,
    date,
    time,
    poster,
  } = d;
  const fee = Number(d.fee),
    capacity = Number(d.capacity),
    minutes = Number(d.minutes);
  if (
    [
      title,
      category,
      level,
      description,
      ...(bookingId || newStudio ? [] : [venue]),
    ].some((v) => v.trim().length < 2)
  )
    throw Error("Complete the workshop and venue details.");
  if (
    !/^\d+$/.test(d.fee) ||
    fee > 100000 ||
    !Number.isInteger(capacity) ||
    capacity < 1 ||
    capacity > 500
  )
    throw Error("Enter a whole rupee fee up to ₹100,000 and 1–500 seats.");
  const base = {
    ...(fee > 0 ? (live ? { livePayment: true } : { testPayment: true }) : {}),
    title,
    category,
    level,
    description,
    fee,
    capacity,
    poster: poster || undefined,
  };
  if (newStudio) return base;
  if (bookingId) return { ...base, bookingId };
  const start = new Date(date + "T" + time + ":00+05:30");
  if (
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
    !(start.getTime() > Date.now()) ||
    new Date(start.getTime() + 19800000).toISOString().slice(0, 10) !== date ||
    !Number.isInteger(minutes) ||
    minutes < 15 ||
    minutes > 1440
  )
    throw Error(
      "Choose a valid future date and time in IST and a duration of 15–1440 minutes.",
    );
  return { ...base, venue, startsAt: start.toISOString(), minutes };
}
// Summarize only a complete publishable draft. Studio requests get their time in booking.
export function previewDetails(
  d: Draft,
  mode: string,
  slots?: Slot[],
  live = false,
) {
  if (mode === "new" || (mode === "existing" && !d.bookingId)) return;
  try {
    const draft = payload(d);
    const slot = slots?.find((item) => item.id === d.bookingId);
    const location = "venue" in draft ? draft.venue : slot?.studioName;
    const start = "startsAt" in draft ? draft.startsAt : slot?.dateTime;
    const duration =
      "minutes" in draft ? draft.minutes : slot && slot.durationHours * 60;
    if (!start || !location || !duration) return;
    return [
      draft.title,
      when(start) + " · " + duration + " min",
      location,
      draft.capacity +
        (draft.capacity === 1 ? " spot" : " spots") +
        " · " +
        (draft.fee && !live ? "Test · " : "") +
        price(draft.fee),
    ];
  } catch {
    // The publish action reports validation errors when the host is ready.
    return;
  }
}

export const actions = {
  publish: "Publish workshop",
  join: "Register",
  leave: "Withdraw",
  close: "Close registration",
  open: "Open registration",
  cancel: "Cancel workshop",
};
export type ActionName = keyof typeof actions;
export function directions(venue: string, guide?: Guide) {
  const map = workshopLink("mapUrl", guide?.mapUrl);
  if (map) return map;
  return (
    "https://www.google.com/maps/dir/?api=1&destination=" +
    encodeURIComponent(venue.trim())
  );
}

export function options(w: Workshop, enabled: boolean): ActionName[] {
  if (w.cancelled || Date.parse(w.startsAt) <= Date.now()) return [];
  if (w.draft)
    return w.hosting && enabled && !w.awaitingApproval ? ["publish"] : [];
  if (w.hosting)
    return [
      ...(w.open ? ["close" as const] : enabled ? ["open" as const] : []),
      "cancel",
    ];
  if (w.joined) return w.checkedIn ? [] : ["leave"];
  if (w.fee > 0) return [];
  return enabled && w.open && w.going + (w.held ?? 0) < w.capacity
    ? ["join"]
    : [];
}
export function useWorkshop(request: Transport, id: string) {
  const [revision, refresh] = useState(0);
  const [review, setReview] = useState<ActionName>();
  const [busy, setBusy] = useState(false);
  const [message, say] = useState("");
  const lock = useRef(false);
  const path = "/workshops/" + id;
  const {
    data: w,
    previous,
    failed,
  } = useRead<Workshop>(request, path, revision);
  const roster = useRead<Seat[]>(
    request,
    (w ?? previous)?.hosting && !(w ?? previous)?.draft ? path + "/roster" : "",
    revision,
  );
  const visitor = useRef<string | undefined>(undefined);
  const counted = useRef("");
  useEffect(() => {
    if (!w?.trackVisit || counted.current === path) return;
    counted.current = path;
    void visitIdentity(w.id)
      .then(({ visitor: key, source }) => {
        if (counted.current !== path) return;
        visitor.current = key;
        return request(path + "/visit", {
          method: "POST",
          body: { visitor: key, source },
        });
      })
      .catch(() => {
        /* A blocked analytics request must never prevent registration. */
      });
  }, [w, path, request]);
  function reload() {
    clearContact();
    setReview(undefined);
    refresh((n) => n + 1);
  }
  const [phone, setPhone] = useState("");
  function clearContact() {
    setPhone("");
  }
  async function confirm() {
    if (!review || lock.current) return;
    const enabled = review === "join" && w?.contactAllowed;
    const current = enabled && w?.mobileContactAllowed;
    const number = phone.trim().replace(/[ -]/g, "").replace(/^\+91/, "");
    if (review === "join" && !current) {
      say("Mobile registration is unavailable. Refresh and try again.");
      return;
    }
    if (current && !/^[6-9]\d{9}$/.test(number)) {
      say("Enter a 10-digit Indian mobile number.");
      return;
    }
    const contact = current ? { mobile: "+91" + number, futureWhatsapp: false } : undefined;
    lock.current = true;
    setBusy(true);
    try {
      await request(path, {
        method: "PATCH",
        body: {
          action: review,
          visitor:
            review === "join" && w?.trackVisit && counted.current === path
              ? visitor.current
              : undefined,
          ...(contact ? { contact } : {}),
        },
      });
      say(
        {
          join: "Registration confirmed. No payment collected.",
          publish: "Workshop published. Registration is open.",
          leave: "Registration withdrawn.",
          cancel: "Workshop cancelled.",
          close: "Registration closed.",
          open: "Registration opened.",
        }[review],
      );
    } catch {
      say(
        "Could not confirm the change. Check the refreshed status before trying again.",
      );
    } finally {
      reload();
      lock.current = false;
      setBusy(false);
    }
  }
  return {
    w,
    refreshingTitle: previous?.title,
    failed,
    say,
    roster,
    phone,
    setPhone,
    clearContact,
    review,
    setReview,
    busy,
    message,
    confirm,
    reload,
  };
}

export type WorkshopRequest = {
  title: string;
  description: string;
  category: string;
  level: string;
  capacity: number;
  fee: number;
  poster?: string;
};
export function useStudioSearch<T>(request: Transport, enabled: boolean) {
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const [revision, retry] = useState(0);
  const { data, failed } = useRead<{ data: T[]; total: number }>(
    request,
    enabled
      ? "/studios?page=" +
          page +
          "&limit=10&search=" +
          encodeURIComponent(term.trim())
      : "",
    revision,
  );
  return {
    term,
    search: (value: string) => {
      setTerm(value);
      setPage(1);
    },
    rows: data?.data,
    failed,
    retry: () => retry((n) => n + 1),
    previous: page > 1 ? () => setPage(page - 1) : undefined,
    next: data && page * 10 < data.total ? () => setPage(page + 1) : undefined,
  };
}

export function useHostTools(
  w: Workshop,
  rows: Seat[],
  request: Transport,
  reload: () => void,
  say: (message: string) => void,
) {
  const [query, search] = useState("");
  const [scanning, scan] = useState(false);
  const [editing, edit] = useState(false);
  const [pending, prompt] = useState<Seat>();
  const [waiting, wait] = useState(false);
  const [error, fail] = useState("");
  const lock = useRef(false);
  const ist = new Date(Date.parse(w.startsAt) + 19800000).toISOString();
  const [draft, set] = useState({
    ...blank,
    title: w.title,
    category: w.category,
    level: w.level,
    description: w.description,
    capacity: String(w.capacity),
    venue: w.venue,
    date: ist.slice(0, 10),
    time: ist.slice(11, 16),
    minutes: String(w.minutes),
  });
  const [guide, setGuide] = useState<Guide>(w.guide ?? {});
  const [reviewing, review] = useState(false);
  const path = "/workshops/" + w.id;
  const fields = [
    "title",
    "description",
    "category",
    "level",
    "capacity",
    ...(w.external ? (["venue", "date", "time", "minutes"] as const) : []),
  ] as const;
  const count = rows.filter((s) => s.checkedInAt).length;
  const needle = query.trim().toLowerCase();
  const [remaining, filterRemaining] = useState(false);
  const [release, selectRelease] = useState<Seat>();
  async function remove() {
    if (!release?.attendanceId || lock.current) return;
    lock.current = true;
    wait(true);
    try {
      await request(path + "/remove", {
        method: "POST",
        body: { attendanceId: release.attendanceId },
      });
      say(release.student.name + " removed. The old pass is no longer valid.");
    } catch {
      say("Removal not confirmed. Check the refreshed roster.");
    } finally {
      wait(false);
      lock.current = false;
      reload();
    }
  }
  const filtered = rows.filter(
    (s) =>
      (!remaining || !s.checkedInAt) &&
      [s.student.name, s.student.email, s.mobile, s.whatsapp].some((v) =>
        v?.toLowerCase().includes(needle),
      ),
  );
  async function check(input: { attendanceId: string } | { passId: string }) {
    if (lock.current) return;
    scan(false);
    prompt(undefined);
    if (
      "passId" in input &&
      !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(
        input.passId,
      )
    ) {
      fail("Not an OpenBee pass. Scan again or find the participant by name.");
      return;
    }
    lock.current = true;
    wait(true);
    fail("");
    try {
      const result = await request<{ name: string; alreadyCheckedIn: boolean }>(
        path + "/check-in",
        { method: "POST", body: input },
      );
      say(
        result.name +
          (result.alreadyCheckedIn
            ? " was already checked in."
            : " checked in."),
      );
    } catch {
      say(
        "Check-in not confirmed. Check the roster, pass and workshop time before retrying.",
      );
    } finally {
      lock.current = false;
      wait(false);
      reload();
    }
  }
  async function save() {
    if (lock.current) return;
    let body;
    try {
      const input = payload(draft, !w.external);
      if (w.external && draft.venue !== w.venue &&
          ((guide.mapUrl && guide.mapUrl === w.guide?.mapUrl) ||
           (guide.mapEmbedUrl && guide.mapEmbedUrl === w.guide?.mapEmbedUrl))) {
        throw Error("The venue has changed. Replace or clear the previous map links.");
      }
      if (input.capacity < w.going)
        throw Error("Keep enough seats for everyone already registered.");
      body = {
        title: input.title,
        description: input.description,
        category: input.category,
        level: input.level,
        capacity: input.capacity,
        revision: w.editRevision,
        ...(guide !== w.guide && (w.guide || Object.keys(guide).length)
          ? {guide: guidePayload(guide).guide ?? {}} : {}),
        ...("startsAt" in input
          ? {
              startsAt: input.startsAt,
              minutes: input.minutes,
              venue: input.venue,
            }
          : {}),
      };
    } catch (e) {
      fail(e instanceof Error ? e.message : "Check your workshop details.");
      return;
    }
    fail("");
    if (!reviewing) {
      review(true);
      return;
    }
    lock.current = true;
    wait(true);
    try {
      await request(path + "/details", { method: "PATCH", body });
      say(
        "Workshop updated. Check the details and remind attendees of any changes.",
      );
      reload();
    } catch {
      fail(
        "Update not confirmed. Refresh the roster to check the latest details before retrying.",
      );
      review(false);
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  return {
    query,
    search,
    scanning,
    scan,
    editing,
    edit,
    pending,
    prompt,
    waiting,
    error,
    fail,
    draft,
    guide, setGuide,
    set,
    reviewing,
    review,
    fields,
    count,
    filtered,
    remaining,
    filterRemaining,
    release,
    selectRelease,
    remove,
    check,
    save,
  };
}

export const guideFields = [
  ["bio", "About the instructor", 400],
  ["instagram", "Instagram handle", 30],
  ["songTitle", "Song title and film", 100],
  ["songUrl", "YouTube song link", 2048],
  ["mapUrl", "Google Maps venue link", 2048],
  ["mapEmbedUrl", "Google Maps embed URL", 2048],
  ["bring", "What to bring", 300],
  ["prerequisites", "Experience needed", 300],
  ["faq", "Common questions and answers", 600],
] as const;
export type Guide = Partial<Record<(typeof guideFields)[number][0], string>> & {
  showPhoto?: boolean;
};
export function guidePayload(input: Guide) {
  const guide: Guide = {};
  for (const [key, label, max] of guideFields) {
    const value = input[key]?.trim();
    if (!value) continue;
    if (key === "songUrl" || key === "mapUrl" || key === "mapEmbedUrl") {
      const url = workshopLink(key, value);
      if (!url) throw Error("Check the " + label + ".");
      guide[key] = url;
    } else if (key === "instagram") {
      const handle = value.replace(/^@/, "");
      if (!/^[a-zA-Z0-9_.]{1,30}$/.test(handle))
        throw Error("Enter an Instagram handle, not a URL.");
      guide.instagram = handle;
    } else {
      if (value.length < 2 || value.length > max)
        throw Error(label + " needs 2–" + max + " characters.");
      guide[key] = value;
    }
  }
  if (guide.songTitle && !guide.songUrl) throw Error("Add the YouTube link for this song.");
  if (input.showPhoto) guide.showPhoto = true;
  return Object.keys(guide).length ? { guide } : {};
}
export function usePassTools(w: Workshop, request: Transport) {
  const [mobile, setMobile] = useState(
    w.preferences?.mobile?.replace(/^\+91/, "") ?? "",
  );

  const [sent, setSent] = useState(false);
  const passCode = w.pass?.code;
  useEffect(() => {
    if (!passCode || w.passEmail !== "unconfirmed") return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    async function check() {
      try {
        const latest = await request<Workshop>("/workshops/" + w.id, {
          signal: controller.signal,
        });
        if (controller.signal.aborted || latest.pass?.code !== passCode) return;
        if (latest.passEmail === "sent") {
          setSent(true);
          return;
        }
        if (++attempts < 2) timer = setTimeout(check, 10000);
      } catch {
        /* Leave the neutral status until the next visit. */
      }
    }
    timer = setTimeout(check, 4000);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [passCode, request, w.id, w.passEmail]);
  const [message, say] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function send(action: "save" | "remove") {
    if (lock.current) return;
    if (action === "save" && !/^[6-9]\d{9}$/.test(mobile))
      return say("Enter a 10-digit Indian mobile number.");
    lock.current = true;
    setBusy(true);
    say("");
    try {
      await request("/workshops/" + w.id + "/contact", {
        method: "PATCH",
        body:
          action === "remove"
            ? { remove: true }
            : { mobile: "+91" + mobile, futureWhatsapp: false },
      });
      if (action === "remove") {
        setMobile("");
      }
      say(
        action === "remove"
          ? "Contact removed. Your spot is still saved."
          : "Contact preferences saved.",
      );
    } catch (e) {
      say(e instanceof Error ? e.message : "Please try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return {
    mobile,
    setMobile,

    message,
    busy,
    send,
    sent: sent || w.passEmail === "sent",
  };
}
export function useFeatured(
  request: Transport,
  enabled: boolean,
  revision = 0,
) {
  const [now] = useState(() => Date.now());
  const list = useRead<Workshop[]>(
    request,
    enabled ? "/workshops" : "",
    revision,
  );
  const rows = Array.isArray(list.data)
    ? list.data.filter(
        (w) =>
          w.open &&
          !w.cancelled &&
          !w.draft &&
          !w.testPayment &&
          Date.parse(w.startsAt) > now,
      )
    : [];
  const first =
    rows.find((w) => w.going + (w.held ?? 0) < w.capacity) ?? rows[0];
  const { data } = useRead<Workshop>(
    request,
    first ? "/workshops/" + first.id : "",
    revision,
  );
  return {
    first:
      data?.id === first?.id && data
        ? data.open && !data.cancelled && !data.draft && !data.testPayment
          ? data
          : undefined
        : first,
    more: rows.filter((w) => w !== first).slice(0, 2),
    empty: Array.isArray(list.data) && !list.data.length,
  };
}

type InsightData = {
  sources: { source: string; views: number; visitors: number }[];
  converted: number;
  reviews: { rating: number; feedback: string | null }[];
};

export function copyWorkshop(w: Workshop) {
  return {
    ...blank,
    title: w.title,
    category: w.category,
    level: w.level,
    description: w.description,
    capacity: String(w.capacity),
    minutes: String(w.minutes),
    poster: w.poster ?? "",
    venue: w.external ? w.venue : "",
  };
}

export function useInsights(w: Workshop, request: Transport) {
  const [version, retry] = useState(0);
  const { data, failed } = useRead<InsightData>(
    request,
    w.insights ? "/workshops/" + w.id + "/insights" : "",
    version,
  );
  const visitors = data?.sources.reduce((sum, s) => sum + s.visitors, 0) ?? 0;
  const views = data?.sources.reduce((sum, s) => sum + s.views, 0) ?? 0;
  const reviews = data?.reviews ?? [];
  return {
    data,
    failed,
    retry: () => retry((n) => n + 1),
    visitors,
    views,
    reviews,
    conversion:
      visitors && data
        ? Math.round((100 * data.converted) / visitors) + "%"
        : "—",
    average: reviews.length
      ? (
          reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        ).toFixed(1)
      : "—",
  };
}

export function useFeedback(w: Workshop, request: Transport) {
  const [rating, rate] = useState(0);
  const [feedback, write] = useState("");
  const [state, setState] = useState<"ready" | "busy" | "sent" | "error">(
    "ready",
  );
  const lock = useRef(false);
  async function send() {
    if (!rating || lock.current) return;
    lock.current = true;
    setState("busy");
    try {
      await request("/workshops/" + w.id + "/feedback", {
        method: "POST",
        body: { rating, feedback: feedback.trim() || undefined },
      });
      setState("sent");
    } catch {
      lock.current = false;
      setState("error");
    }
  }
  return {
    rating,
    rate,
    feedback,
    write,
    state,
    send,
    sent: w.feedbackStatus === "sent" || state === "sent",
  };
}

export function useAttendanceStats(
  w: Workshop,
  total: number,
  checked: number,
) {
  const [now, setNow] = useState(() => Date.now());
  const start = Date.parse(w.startsAt);
  const next = now < start ? start : start + w.minutes * 60000;
  useEffect(() => {
    if (now >= next) return;
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.min(86400000, Math.max(1, next - Date.now())),
    );
    return () => clearTimeout(timer);
  }, [next, now]);
  const ended =
    !w.cancelled && now >= Date.parse(w.startsAt) + w.minutes * 60000;
  const pct = (value: number) =>
    total ? Math.round((100 * value) / total) + "%" : "—";
  return {
    ended,
    upcoming: Date.parse(w.startsAt) > now,
    rate: pct(checked),
    absent: pct(total - checked),
    available: Math.max(0, w.capacity - total - (w.held ?? 0)),
  };
}

export async function visitIdentity(id: string) {
  const key = "ob.visit." + id;
  let visitor = localStorage.getItem(key);
  if (!visitor || !/^[a-f0-9]{32}$/.test(visitor)) {
    visitor = crypto.randomUUID().replace(/-/g, "");
    localStorage.setItem(key, visitor);
  }
  const tag = new URLSearchParams(location.search)
    .get("utm_source")
    ?.toLowerCase();
  const host = document.referrer ? new URL(document.referrer).hostname : "";
  const source =
    tag === "instagram" || (!tag && /(^|\.)instagram\.com$/.test(host))
      ? "Instagram"
      : tag === "whatsapp" ||
          (!tag && /(^|\.)(whatsapp\.com|wa\.me)$/.test(host))
        ? "WhatsApp"
        : tag || (host && host !== location.hostname)
          ? "Other"
          : "Direct";
  return { visitor, source };
}

type Progress = { responses: number; checkedIn: number };
type Board = Progress & { qr: string; url: string };

export function useFeedbackBoard(
  id: string,
  request: Transport,
  active: boolean,
) {
  const [board, setBoard] = useState<Board>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [stale, setStale] = useState(false);
  const lock = useRef(false);
  const path = "/workshops/" + id;
  const showing = !!board;
  async function open() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const data = await request<Board>(path + "/request-feedback", {
        method: "POST",
        body: {},
      });
      if (!data.qr?.startsWith("data:image/png;base64,"))
        throw Error("Missing QR");
      setBoard(data);
      setStale(false);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  useEffect(() => {
    if (!showing || !active) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const result = await request<Progress>(path + "/feedback-progress", {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setBoard((prev) =>
          prev
            ? {
                ...prev,
                responses: result.responses,
                checkedIn: result.checkedIn,
              }
            : prev,
        );
        setStale(false);
      } catch {
        if (!controller.signal.aborted) setStale(true);
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 5000);
      }
    }
    void refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [showing, active, path, request]);
  return { board, open, busy, failed, stale, close: () => setBoard(undefined) };
}
