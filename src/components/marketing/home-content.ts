// Copy for the marketing home page sections. Pure data, shared with the
// agent-readable markdown version of the page (src/lib/docs/agent-pages.ts),
// so the React page and the generated markdown cannot drift.

import { GITHUB_URL, HERO_DESCRIPTION } from "./site";

export const HOME_HERO = {
  heading: ["The job board you own.", "No monthly platform fees."],
  lede: HERO_DESCRIPTION,
  licenseUrl: `${GITHUB_URL}/blob/main/LICENSE`,
  links: {
    deploy: "Self-host Bordful",
    demo: "Live demo",
    docs: "Read documentation",
    getStarted: "Get started",
  },
  release: "1.0",
} as const;

export const HOME_REASSURANCE = {
  items: [
    {
      title: "No Bordful account to start",
      body: "Run Bordful on your own server with Docker. No platform subscription required.",
    },
    {
      title: "Where jobs come from",
      body: "Publish jobs yourself, accept employer submissions or import listings from Bordfeed.",
    },
    {
      title: "Hosting is the main cost",
      body: "You pay your host for the app and database. Stripe and Resend are optional for paid listings and email alerts.",
    },
    {
      title: "Make it your own",
      body: "Ask your AI coding agent to add a feature, or ask the community for help on GitHub.",
    },
  ],
} as const;

export const HOME_CUSTOMIZATION = {
  eyebrow: "Customization",
  title: "Built to be built on",
  description:
    "Start with a working job board. Tell your AI coding agent what your audience needs, then try the changes on your own board.",
  items: [
    {
      id: "design",
      title: "Customize the design",
      body: "Set your logo, colors and fonts in the admin. Ask your agent to change the layout of a job listing.",
    },
    {
      id: "features",
      title: "Add a feature",
      body: "Building a board for nurses? Ask your agent to add a shift filter so people can find night jobs.",
    },
    {
      id: "community",
      title: "Shape the roadmap",
      body: "Share a feature request on GitHub, discuss it with the community or contribute your own changes.",
    },
  ],
  request: "Request a feature",
  href: `${GITHUB_URL}/issues/new?title=Feature%20request%3A%20&body=${encodeURIComponent("Who would use this feature?\n\nWhat are they trying to do?\n\nHow would you like it to work?\n")}`,
} as const;

export const HOME_ADMIN_PREVIEW = {
  eyebrow: "Admin",
  heading: "Your first steps in the dashboard",
  description:
    "Name your board, customize its appearance and publish your first job without editing code.",
  alt: "Screenshot of the Bordful admin",
  caption:
    "Load sample jobs without an account or start with your own listing.",
} as const;

export const HOME_TECH_STACK = {
  heading:
    "Built on proven open-source software, with Stripe for payments and Resend for email.",
  builtOnLabel: "Built on",
  items: [
    { name: "Next.js", src: "/marketing/logos/nextjs.svg" },
    { name: "Payload", src: "/marketing/logos/payloadcms.svg" },
    { name: "Postgres", src: "/marketing/logos/postgresql.svg" },
    { name: "Docker", src: "/marketing/logos/docker.svg" },
    { name: "Tailwind CSS", src: "/marketing/logos/tailwindcss.svg" },
    { name: "shadcn/ui", src: "/marketing/logos/shadcn.svg" },
    { name: "Stripe", src: "/marketing/logos/stripe.svg" },
    { name: "Resend", src: "/marketing/logos/resend.svg" },
  ],
} as const;

// One sentence for what the board does, built from the feature list:
// Bordfeed jobs, Resend alerts and Stripe paid posts.
export const HOME_STATEMENT = [
  { highlight: false, text: "Bordful" },
  { highlight: true, text: "lists" },
  { highlight: false, text: "jobs from your feed," },
  { highlight: true, text: "alerts" },
  { highlight: false, text: "people when new ones land, and" },
  { highlight: true, text: "charges" },
  { highlight: false, text: "employers to post." },
] as const;

// Every line here is something the app does today: URL-driven filters, a page
// per job with a pinned mobile Apply bar, Resend alerts and browser-local saved
// jobs, the Stripe payment link with a listing duration, and Site settings.
export const HOME_WALKTHROUGH = {
  eyebrow: "Product",
  heading: "Built for the people reading it",
  steps: [
    {
      description:
        "Search, then filter by type, level, salary, language, remote and visa sponsorship. Every view has its own URL.",
      id: "browse",
      label: "Browse and filter",
    },
    {
      description:
        "Each job opens on its own page. On a phone, Apply stays pinned.",
      id: "read",
      label: "Read a role",
    },
    {
      description:
        "Visitors sign up for a daily or weekly email of new jobs, sent through Resend. Saved jobs stay in their browser.",
      id: "alerts",
      label: "Come back with alerts",
    },
    {
      description:
        "Employers pay through your Stripe payment link. You publish the job and it expires after the days you set.",
      id: "paid",
      label: "Take paid posts",
    },
    {
      description:
        "Name, logo, colors, fonts and radius come from Site settings, in light and dark.",
      id: "brand",
      label: "Make it yours",
    },
  ],
} as const;

// A high-level self-hosting path; setup time depends on the host and database.
export const HOME_TIMELINE = {
  eyebrow: "How it works",
  heading: ["From source to a live board.", "On infrastructure you control."],
  steps: [
    {
      body: "Generate your secrets and start the app and Postgres with Docker Compose.",
      title: "Set up the app",
      when: "Prerequisites",
    },
    {
      body: "Create your admin account and publish a job, or try sample jobs from Bordfeed.",
      title: "Board is live",
      when: "After setup",
    },
    {
      body: "Logo, colors and fonts in Site settings. Turn on alerts with Resend.",
      title: "Make it yours",
      when: "When ready",
    },
    {
      body: "Connect your Bordfeed feed, or add a Stripe link and take paid posts.",
      title: "Open for business",
      when: "As you grow",
    },
  ],
} as const;

// A trimmed JobPosting in the shape lib/seo/job-posting.ts emits for a remote
// job with a salary, cut to the keys (and salary bounds) that fit the card. The
// values are an example listing.
export const HOME_JOB_POSTING_CODE = [
  "{",
  '  "@type": "JobPosting",',
  '  "title": "Senior Product Designer",',
  '  "hiringOrganization": { "name": "Example Co" },',
  '  "jobLocationType": "TELECOMMUTE",',
  '  "baseSalary": { "minValue": 150000, "maxValue": 190000 }',
  "}",
].join("\n");

// Post a Job values: the price label is display text the owner types (the
// docs use $99), and durationDays defaults to 30 in Site settings. The fake
// checkout strip in the paid card is decorative mock UI, marked
// data-markdown-ignore, so these strings ride along with it.
export const HOME_BENTO_EXAMPLE = {
  continue: "Continue to Stripe",
  durationDays: 30,
  paidThrough: "Paid through Stripe",
  priceLabel: "$99",
  priceName: "Price",
  listedFor: "Listed for",
  note: "Example price. You set your own.",
  thenExpires: "Then it expires",
} as const;

// The four cards' copy, shared by the phone list and the desktop bento.
export const HOME_BENTO = {
  eyebrow: "Features",
  heading: ["Job alerts, custom branding,", "SEO and paid listings."],
  cards: {
    alerts: {
      description: "Visitors sign up for a daily or weekly email of new jobs.",
      title: "Visitors come back on their own",
    },
    brand: {
      description: "Neutral by default, so every board looks like its owner.",
      title: "Your colors, not ours",
    },
    paid: {
      description: "Your Stripe payment link. Listings expire on their own.",
      title: "Employers pay to post",
    },
    seo: {
      description: "JobPosting data, sitemaps and a clean URL per job.",
      title: "Found on Google from day one",
    },
  },
  phoneOrder: ["alerts", "brand", "seo", "paid"],
} as const;

export const HOME_FINAL_CTA = {
  heading: ["Launch your board.", "Make it yours later."],
  links: {
    ...HOME_HERO.links,
    github: "Star on GitHub",
  },
  phoneLede: "Run the app and database on infrastructure you control.",
} as const;

export const HOME_AGENT_READINESS = {
  title: "How agents see Bordful",
  description: "Agents can read the docs and browse job listings in Markdown.",
  indexLabel: "Open llms.txt",
  note: "Scans of bordful.com on December 12, 2026. Each scanner scores differently. Bars show selected checks passed. Live reports may change.",
  reports: [
    {
      name: "Is Agentic",
      href: "https://is-agentic.com/scan/bordful.com",
      score: 72,
      group: "Critical access",
      checks: [
        ["Crawler access", 1, 1],
        ["Core content", 2, 2],
        ["Navigation and errors", 1, 2],
        ["Usable controls", 3, 3],
      ],
    },
    {
      name: "Cloudflare",
      href: "https://isitagentready.com/bordful.com",
      score: 33,
      group: "Agent readiness",
      checks: [
        ["Discoverability", 2, 4],
        ["Content", 1, 1],
        ["Bot access control", 1, 2],
        ["API, auth, MCP and skills", 0, 5],
      ],
    },
  ],
} as const;
