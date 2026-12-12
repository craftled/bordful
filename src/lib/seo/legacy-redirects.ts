import { isMarketingEnabled } from "../../config/flags";

// Old bordful.com URLs: the pre-rebuild marketing site, plus /pricing
// since the pricing page was dropped. The host rules (demo, www) live in hostRedirects.
export const legacyRedirects = [
  { destination: "/", source: "/blog", statusCode: 301 },
  { destination: "/", source: "/blog/:path*", statusCode: 301 },
  { destination: "/", source: "/use-cases", statusCode: 301 },
  { destination: "/", source: "/use-cases/:path*", statusCode: 301 },
  { destination: "/docs/deploy", source: "/docs/quick-start", statusCode: 301 },
  { destination: "/faq", source: "/help", statusCode: 301 },
  { destination: "/", source: "/pricing", statusCode: 301 },
  { destination: "/index.md", source: "/pricing.md", statusCode: 301 },
  {
    destination: "/marketing/icon.svg",
    source: "/icon.png",
    statusCode: 301,
  },
  {
    destination: "/marketing/apple-icon.png",
    source: "/apple-icon.png",
    statusCode: 301,
  },
  {
    destination: "/manifest.webmanifest",
    source: "/manifest.json",
    statusCode: 301,
  },
] as const;

// Build-time gate: forks must not inherit bordful.com URL rewrites.
export function legacyRedirectsFor(
  env: Partial<NodeJS.ProcessEnv> = process.env
): (typeof legacyRedirects)[number][] {
  if (!isMarketingEnabled(env)) {
    return [];
  }

  return [...legacyRedirects];
}

// Host redirects for the self-hosted image. demo.bordful.com is an old host
// that now lands on the board (vercel.json carries the same rule for Vercel).
// www.bordful.com goes to the bare domain, which Vercel does with a domain
// redirect and a self-hosted server has to do itself. `has.value` is a regular
// expression, so the dots are escaped.
export function hostRedirects(env: Partial<NodeJS.ProcessEnv> = process.env): {
  destination: string;
  has: { type: "host"; value: string }[];
  permanent: true;
  source: string;
}[] {
  if (!isMarketingEnabled(env)) {
    return [];
  }

  return [
    {
      destination: "https://bordful.com/jobs",
      has: [{ type: "host", value: "demo\\.bordful\\.com" }],
      permanent: true,
      source: "/:path*",
    },
    {
      destination: "https://bordful.com/:path*",
      has: [{ type: "host", value: "www\\.bordful\\.com" }],
      permanent: true,
      source: "/:path*",
    },
  ];
}
