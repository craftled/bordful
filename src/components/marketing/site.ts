export const HERO_DESCRIPTION = [
  "Bordful",
  "is free and open source",
  "MIT licensed",
  "job board software. Launch a fully customizable job board with your own branding, data and infrastructure.",
] as const;

export const MARKETING_DESCRIPTION = HERO_DESCRIPTION.join(" ");

export const GITHUB_URL = "https://github.com/craftled/bordful";

export const BORDFEED_ABOUT_URL =
  "https://bordfeed.com/?ref=bordful&utm_source=bordful&utm_medium=marketing&utm_campaign=about";

export const SHOWCASE_ISSUE_URL =
  "https://github.com/craftled/bordful/issues/new?title=Showcase%3A%20";

export const SOCIAL_LINKS = [
  {
    href: GITHUB_URL,
    icon: "/marketing/logos/github.svg",
    label: "GitHub",
    name: "GitHub, craftled/bordful",
  },
  {
    href: "https://twitter.com/bordful",
    icon: "/marketing/logos/twitter.svg",
    label: "X",
    name: "X, @bordful",
  },
  {
    href: "https://linkedin.com/company/bordful",
    icon: "/marketing/logos/linkedin.svg",
    label: "LinkedIn",
    name: "LinkedIn, Bordful",
  },
  {
    href: "https://bsky.app/profile/bordful.com",
    icon: "/marketing/logos/bluesky.svg",
    label: "Bluesky",
    name: "Bluesky, bordful.com",
  },
  // r/bordful still had posts on 2026-10-23, so the source link stays.
  {
    href: "https://www.reddit.com/r/bordful/",
    icon: "/marketing/logos/reddit.svg",
    label: "Reddit",
    name: "Reddit, r/bordful",
  },
] as const;
