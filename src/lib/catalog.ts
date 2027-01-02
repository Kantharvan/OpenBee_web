// The full catalog remains available to isolated studio regression builds.
export const workshopOnly = process.env.NEXT_PUBLIC_FULL_CATALOG !== "true";
export const homePath = workshopOnly ? "/workshops" : "/studios";
