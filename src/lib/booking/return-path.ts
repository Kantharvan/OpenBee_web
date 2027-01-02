import { workshopOnly } from "@/lib/catalog";
/** Explicit schedule, session, workshop and studio routes may be used as an authentication return destination. */
export function studioReturnPath(value: string | null): string | null {
  if (workshopOnly && value !== "/dashboard/bookings" && !value?.startsWith("/workshops/")) return null;
  if (
    value &&
    /^\/workshops\/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\?feedback=1$/.test(
      value,
    )
  )
    return value;
  if (value === "/dashboard/bookings") return value;
  if (
    value &&
    /^\/(?:workshops|sessions)\/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(
      value,
    )
  )
    return value;
  if (!value || !value.startsWith("/studios/") || /[\\\r\n]/.test(value))
    return null;
  try {
    const url = new URL(value, "https://oqupy.invalid");
    return url.origin === "https://oqupy.invalid" &&
      url.pathname.startsWith("/studios/")
      ? `${url.pathname}${url.search}`
      : null;
  } catch {
    return null;
  }
}
