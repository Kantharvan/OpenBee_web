// Existing deployments may still have the original Railway URL set explicitly.
export function apiEndpoint(value = process.env.NEXT_PUBLIC_API_URL, deployment = process.env.NEXT_PUBLIC_VERCEL_ENV) {
  const url = value?.replace(/\/+$/, "");
  return deployment === "production" || !url || url === "https://oqupy-prod.up.railway.app/api/v1"
    ? "https://api.openbee.in/api/v1"
    : url;
}
