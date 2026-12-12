import { BORDFEED_ABOUT_URL, GITHUB_URL, SOCIAL_LINKS } from "./site";

export interface MarketingLink {
  href: string;
  label: string;
}

export interface MarketingLinkColumn {
  items: MarketingLink[];
  title: string;
}

// Only targets that exist on bordful.com. nav-links.test.ts checks the
// in-app ones against the route files.
export const MARKETING_HEADER_LINKS: MarketingLink[] = [
  { href: "/features", label: "Product" },
  { href: "/showcase", label: "Showcase" },
  { href: "/docs", label: "Docs" },
  { href: "/changelog", label: "Changelog" },
];

export const MARKETING_FOOTER_COLUMNS: MarketingLinkColumn[] = [
  {
    title: "Product",
    items: [
      { href: "/features", label: "Features" },
      { href: "/jobs", label: "Live demo" },
      { href: "/showcase", label: "Showcase" },
      { href: "/changelog", label: "Changelog" },
      { href: "/docs/deploy", label: "Self-host" },
    ],
  },
  {
    title: "Features",
    items: [
      { href: "/docs/alerts", label: "Job alerts" },
      { href: "/docs/post-a-job", label: "Paid listings" },
      { href: "/docs/bordfeed", label: "Job imports" },
      { href: "/docs/theming", label: "Theming" },
      { href: "/docs/customization", label: "Customization" },
    ],
  },
  {
    title: "Company",
    items: [
      { href: "/about", label: "About" },
      { href: "/alternatives", label: "Alternatives" },
      { href: BORDFEED_ABOUT_URL, label: "Bordfeed" },
    ],
  },
  {
    title: "Resources",
    items: [
      { href: "/docs", label: "Documentation" },
      { href: "/docs/configuration", label: "Configuration" },
      { href: "/faq", label: "FAQ" },
      { href: "/#agent-readiness", label: "Agent readiness" },
      { href: "/llms.txt", label: "llms.txt" },
    ],
  },
  {
    title: "Connect",
    items: [
      ...SOCIAL_LINKS.map(({ href, label }) => ({ href, label })),
      { href: "https://www.youtube.com/@bordful", label: "YouTube" },
    ],
  },
  {
    title: "Legal",
    items: [
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
      { href: `${GITHUB_URL}/blob/main/LICENSE`, label: "MIT License" },
    ],
  },
];
