import { ArrowUpRight, ChevronRight } from "lucide-react";

import { LLMS_TXT_PATH } from "@/lib/docs/agent-docs-paths";

import { Container } from "./container";
import { HOME_AGENT_READINESS as readiness } from "./home-content";
import { SectionHeader } from "./section-header";

function Score({ score }: { score: number }) {
  return (
    <div className="relative mx-auto my-7 w-48 max-w-full md:my-9 md:w-56">
      <svg
        aria-hidden="true"
        className="w-full"
        fill="none"
        strokeLinecap="round"
        strokeWidth="16"
        viewBox="0 0 200 110"
      >
        <path className="stroke-foreground/10" d="M10 100a90 90 0 0 1 180 0" />
        <path
          className="stroke-[#096aff] dark:stroke-blue-400"
          d="M10 100a90 90 0 0 1 180 0"
          pathLength="100"
          strokeDasharray={`${score} 100`}
        />
      </svg>
      <p className="absolute inset-x-0 bottom-0 text-center text-5xl leading-none font-[560] tracking-[-0.05em] tabular-nums">
        {score}
        <span className="text-muted-foreground text-sm font-medium tracking-normal">
          /100
        </span>
      </p>
    </div>
  );
}

export function AgentReadiness() {
  return (
    <section
      aria-labelledby="agent-readiness-title"
      className="pt-10 md:pt-16"
      id="agent-readiness"
    >
      <Container>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 md:mb-8">
          <SectionHeader
            description={readiness.description}
            id="agent-readiness-title"
            title={readiness.title}
          />
          <a
            className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 underline-offset-4 hover:underline dark:text-blue-400"
            href={LLMS_TXT_PATH}
          >
            {readiness.indexLabel}
            <ChevronRight aria-hidden="true" className="size-3.5" />
          </a>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {readiness.reports.map(({ name, href, score, group, checks }) => (
            <article
              className="bg-muted ring-line-strong rounded-xl p-5 ring-1 ring-inset lg:p-7"
              key={name}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold tracking-tight">{name}</h3>
                <a
                  aria-label={`View report from ${name}`}
                  className="inline-flex items-center gap-1 text-[0.8125rem] font-medium text-blue-700 underline-offset-4 hover:underline dark:text-blue-400"
                  href={href}
                >
                  View report
                  <ArrowUpRight aria-hidden="true" className="size-3.5" />
                </a>
              </div>
              <Score score={score} />
              <p className="text-subtle mb-3 text-[0.6875rem] font-semibold tracking-[0.06em] uppercase">
                {group}
              </p>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-[0.8125rem]">
                {checks.map(([label, passed, total]) => (
                  <div
                    className="col-span-2 grid grid-cols-subgrid items-center"
                    key={label}
                  >
                    <dt>{label}</dt>
                    <dd className="flex items-center gap-3 tabular-nums">
                      <span
                        aria-hidden="true"
                        className="bg-foreground/10 h-1.5 flex-1 overflow-hidden rounded-full"
                      >
                        <span
                          className="block h-full rounded-full bg-[#096aff] dark:bg-blue-400"
                          style={{ width: `${(passed / total) * 100}%` }}
                        />
                      </span>
                      <span>
                        {passed}
                        <span className="text-muted-foreground">/{total}</span>
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
            </article>
          ))}
        </div>
        <p className="text-subtle mt-4 text-xs leading-5">{readiness.note}</p>
      </Container>
    </section>
  );
}
