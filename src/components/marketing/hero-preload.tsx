import { SHOTS } from "./shots";

// The HTML preload scanner knows the OS theme, but only ThemeScript knows
// the saved preference. Start one high-priority request before body parsing.
const SCRIPT = `(()=>{
  const path = location.pathname;
  if (path !== "/" && path !== "/features" && path !== "/showcase") return;
  const theme = document.documentElement.dataset.theme;
  const dark = theme ? theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  const link = document.createElement("link");
  link.rel = "preload";
  link.as = "image";
  link.fetchPriority = "high";
  if (path === "/features") {
    link.href = dark ? "${SHOTS.jobDark.src}" : "${SHOTS.jobLight.src}";
  } else if (path === "/" && matchMedia("(width < 48rem)").matches) {
    link.href = dark ? "${SHOTS.mobileListDark.src}" : "${SHOTS.mobileListLight.src}";
  } else {
    link.href = dark ? "${SHOTS.boardDark.src}" : "${SHOTS.boardLight.src}";
  }
  document.head.append(link);
})();`;

export function HeroPreload({ nonce }: { nonce?: string }) {
  return (
    <script
      // biome-ignore lint/security/noDangerouslySetInnerHtml: fixed script with static local asset paths only
      dangerouslySetInnerHTML={{ __html: SCRIPT }}
      nonce={nonce}
    />
  );
}
