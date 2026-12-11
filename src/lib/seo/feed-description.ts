import type { SiteSettingsView } from "@/lib/read/types";

// The RSS channel description and the Atom subtitle: the board's own blurb,
// then the tagline, then the site name.
export function feedDescription(settings: SiteSettingsView): string {
  return settings.board.description || settings.tagline || settings.name;
}
