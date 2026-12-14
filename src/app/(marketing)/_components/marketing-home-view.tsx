import { AdminPreview } from "@/components/marketing/admin-preview";
import { AgentReadiness } from "@/components/marketing/agent-readiness";
import { Bento } from "@/components/marketing/bento";
import { Customization } from "@/components/marketing/customization";
import { Faq } from "@/components/marketing/faq";
import { FinalCta } from "@/components/marketing/final-cta";
import { Hero } from "@/components/marketing/hero";
import { MarketingShell } from "@/components/marketing/marketing-shell";
import { Statement } from "@/components/marketing/statement";
import { TechStack } from "@/components/marketing/tech-stack";
import { Timeline } from "@/components/marketing/timeline";
import { Walkthrough } from "@/components/marketing/walkthrough";

export function MarketingHomeView() {
  return (
    <MarketingShell testId="marketing-home">
      <Hero />
      <TechStack />
      <Statement />
      <Walkthrough />
      <Timeline />
      <AdminPreview />
      <Bento />
      <Customization />
      <AgentReadiness />
      <Faq />
      <FinalCta />
    </MarketingShell>
  );
}
