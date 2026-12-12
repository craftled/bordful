// Copy for the /features marketing page. Pure data, shared with the
// agent-readable markdown version of the page (src/lib/docs/agent-pages.ts),
// so the React page and the generated markdown cannot drift.

export const FEATURES_PAGE_HERO = {
  eyebrow: "Features",
  heading: ["Everything you need", "to run a job board."],
  lede: "An open-source job board with the pieces already wired together.",
  links: {
    deploy: "Self-hosting guide",
    demo: "Live demo",
  },
} as const;

// The stats strip uses durable project facts, without promising setup time.
export const FEATURES_PAGE_STATS = [
  { label: "Open source license", value: "MIT" },
  { label: "Now on Payload and Postgres", value: "1.0" },
  { label: "Self-hosting", value: "Docker" },
] as const;

// The grid section heading, rendered above FEATURES_PAGE_ITEMS.
export const FEATURES_GRID_HEADER = {
  heading: ["Built for", "job boards."],
  lede: "Every part of the template, as it works in the app today.",
} as const;

// The closing CTA band on /features.
export const FEATURES_PAGE_CTA = {
  description:
    "Build the Docker image, connect Postgres, and follow the deployment guide.",
  heading: ["Ready to launch your", "job board?"],
} as const;
