import type { Metadata } from "next";

import { TERMS_CONTENT } from "@/components/marketing/legal-content";
import { marketingPageMetadata } from "@/components/marketing/metadata";
import { assertMarketingEnabled } from "@/config/marketing-guard";
import { markdownPathFor } from "@/lib/docs/agent-docs-paths";
import { agentPageDescription } from "@/lib/docs/agent-pages";

import { LegalPage } from "../_components/legal-page";

export const metadata: Metadata = marketingPageMetadata({
  description: agentPageDescription("/terms"),
  markdownPath: markdownPathFor("/terms"),
  path: "/terms",
  title: TERMS_CONTENT.heading,
});

export default function TermsPage() {
  assertMarketingEnabled();

  return <LegalPage content={TERMS_CONTENT} current="terms" />;
}
