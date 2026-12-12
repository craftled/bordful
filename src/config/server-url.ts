export function resolveServerUrl(
  env: Partial<NodeJS.ProcessEnv> = process.env
): string {
  const url = env.NEXT_PUBLIC_SERVER_URL || "http://localhost:3000";
  return url.endsWith("/") ? url.slice(0, -1) : url;
}
