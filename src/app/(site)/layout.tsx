import type { Metadata } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { LlmsTxtPointer } from "@/components/llms-txt-pointer";
import { HeroPreload } from "@/components/marketing/hero-preload";
import { ThemeScript } from "@/components/theme/theme-script";
import { isMarketingEnabled } from "@/config/flags";
import { resolveServerUrl } from "@/config/server-url";
import { getSiteSettings } from "@/lib/read";
import { boardIcons } from "@/lib/seo/icons";
import { FONT_VARIABLE_CLASSES } from "@/theme/fonts";
import { resolveThemeTokens, tokensToCssVariables } from "@/theme/tokens";

import "../globals.css";

export async function generateMetadata(): Promise<Metadata> {
  await headers();
  const settings = await getSiteSettings();

  return {
    metadataBase: new URL(resolveServerUrl()),
    icons: boardIcons(isMarketingEnabled(), settings.logoUrl),
    title: {
      default: settings.name,
      template: `%s | ${settings.name}`,
    },
  };
}

export default async function SiteLayout({
  children,
}: {
  children: ReactNode;
}) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const settings = await getSiteSettings();
  const css = tokensToCssVariables(resolveThemeTokens(settings.theme));

  return (
    <html className={FONT_VARIABLE_CLASSES} lang="en" suppressHydrationWarning>
      <head>
        <ThemeScript nonce={nonce} />
        {isMarketingEnabled() ? <HeroPreload nonce={nonce} /> : null}
        <style nonce={nonce}>{`:root{${css}}`}</style>
      </head>
      <body className="antialiased">
        <LlmsTxtPointer />
        {children}
      </body>
    </html>
  );
}
