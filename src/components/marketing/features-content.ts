// Copy for the /features marketing page. Pure data, shared with the
// agent-readable markdown version of the page (src/lib/docs/agent-pages.ts),
// so the React page and the generated markdown cannot drift.

export const FEATURES_PAGE_HERO = {
  eyebrow: "Features",
  heading: ["Everything you need", "to run a job board."],
  lede: "Publish jobs, manage submissions and send email alerts from a board you host yourself.",
  links: {
    deploy: "Self-hosting guide",
    demo: "Live demo",
  },
} as const;

// The stats strip uses durable project facts, without promising setup time.
export const FEATURES_PAGE_STATS = [
  { label: "Open source license", value: "MIT" },
  { label: "Content management", value: "Payload" },
  { label: "Self-hosting", value: "Docker" },
] as const;

// The grid section heading, rendered above FEATURES_PAGE_ITEMS.
export const FEATURES_GRID_HEADER = {
  heading: ["Built for", "job boards."],
  lede: "Explore the tools for job seekers, employers and editors.",
} as const;

// The closing CTA band on /features.
export const FEATURES_PAGE_CTA = {
  description:
    "Build the Docker image, connect Postgres, and follow the deployment guide.",
  heading: ["Ready to launch your", "job board?"],
} as const;
