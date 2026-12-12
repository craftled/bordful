export interface ShowcaseEntry {
  description: string;
  image: string;
  name: string;
  url: string;
}

export const SHOWCASE_DEMO: ShowcaseEntry = {
  description: "The live job board on bordful.com.",
  image: "/marketing/bordful-demo.webp",
  name: "Bordful demo",
  url: "https://bordful.com/jobs",
};

export const SHOWCASE_COMMUNITY: ShowcaseEntry[] = [];

export const SHOWCASE_TEAM: ShowcaseEntry[] = [];
