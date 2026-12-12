import config from "@payload-config";
import { getPayload } from "payload";

import { unsubscribeByToken } from "@/lib/alerts/subscribe";

export const runtime = "nodejs";

// A GET must never unsubscribe because mail scanners prefetch links. Send
// the visitor to the confirmation page instead, which unsubscribes only on
// an explicit submit.
export function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token")?.trim() ?? "";
  const location =
    token.length > 0
      ? `/alerts/unsubscribe?token=${encodeURIComponent(token)}`
      : "/alerts/unsubscribe";
  return new Response(null, { headers: { location }, status: 303 });
}

export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("token")?.trim() ?? "";
  if (token.length === 0) {
    return new Response("missing token", {
      headers: { "content-type": "text/plain; charset=utf-8" },
      status: 400,
    });
  }

  const payload = await getPayload({ config });
  const found = await unsubscribeByToken(payload, token);
  if (!found) {
    return new Response("unknown token", {
      headers: { "content-type": "text/plain; charset=utf-8" },
      status: 404,
    });
  }

  return new Response(null, { status: 200 });
}
