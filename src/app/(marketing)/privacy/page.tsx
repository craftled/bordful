import type { Metadata } from "next";

import { PRIVACY_CONTENT } from "@/components/marketing/legal-content";
import { marketingPageMetadata } from "@/components/marketing/metadata";
import { assertMarketingEnabled } from "@/config/marketing-guard";
import { markdownPathFor } from "@/lib/docs/agent-docs-paths";
import { agentPageDescription } from "@/lib/docs/agent-pages";

import { LegalPage } from "../_components/legal-page";

export const metadata: Metadata = marketingPageMetadata({
  description: agentPageDescription("/privacy"),
  markdownPath: markdownPathFor("/privacy"),
  path: "/privacy",
  title: PRIVACY_CONTENT.heading,
});

export default function PrivacyPage() {
  assertMarketingEnabled();

  return <LegalPage content={PRIVACY_CONTENT} current="privacy" />;
}
