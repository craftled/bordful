"use client";

import type { FocusEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { MARKETING_BUTTON } from "./button-styles";
import { GITHUB_URL } from "./site";

const setup = `Help me set up and customize a self-hosted job board with Bordful (${GITHUB_URL}). Read https://bordful.com/docs/deploy.md and use https://bordful.com/llms.txt to find the configuration and theming guides. Check my existing setup first. Ask about any missing hosting and branding details, then help me run the board locally and verify it works. Ask before deploying publicly.`;

const customize = `Help me customize my Bordful job board (${GITHUB_URL}). Ask what I want to change, who it helps and how we will know it works. Inspect my project and read https://bordful.com/docs/customization.md first. Prefer Site settings, bordful.config.ts or src/custom when possible. Explain any changes needed outside them. Implement the smallest working change, test it locally on desktop and mobile, and show me how to verify it. Ask before deploying or changing production data.`;

function selectInstructions(event: FocusEvent<HTMLTextAreaElement>) {
  event.currentTarget.select();
}

export function CopyAgentInstructions({
  purpose = "setup",
  tertiary = false,
}: {
  purpose?: "setup" | "customize";
  tertiary?: boolean;
}) {
  const instructions = purpose === "customize" ? customize : setup;
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = useCallback(async () => {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(instructions);
      setStatus("copied");
      timer.current = setTimeout(() => setStatus("idle"), 2000);
    } catch {
      setStatus("failed");
    }
  }, [instructions]);

  return (
    <div data-markdown-ignore>
      <div className="relative">
        <Button
          className={
            tertiary
              ? `${MARKETING_BUTTON} marketing-deploy text-muted-foreground hover:text-foreground bg-transparent underline decoration-current underline-offset-4 shadow-none hover:bg-transparent hover:underline`
              : `${MARKETING_BUTTON} marketing-deploy w-full`
          }
          onClick={copy}
          type="button"
        >
          <svg
            aria-hidden="true"
            className="size-4"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path
              d="M9 5V3.73a2 2 0 1 1 2 0V5h3a4 4 0 0 1 4 4v1a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1 4 4 0 0 1-4 4H6a4 4 0 0 1-4-4 1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1V9a4 4 0 0 1 4-4zm-3 5a1 1 0 0 1 2 0v3a1 1 0 0 1-2 0zm6 0a1 1 0 0 1 2 0v3a1 1 0 0 1-2 0z"
              fillRule="evenodd"
            />
          </svg>
          {purpose === "customize"
            ? "Copy customization prompt"
            : "Copy AI setup prompt"}
        </Button>
        <span
          className={`text-muted-foreground absolute left-1/2 -translate-x-1/2 text-xs whitespace-nowrap ${status === "copied" ? "bottom-full mb-1" : "top-full mt-1"}`}
          role="status"
        >
          {status === "copied" && "Copied"}
          {status === "failed" && "Copy manually below"}
        </span>
      </div>
      {status === "failed" && (
        <textarea
          aria-label="Agent instructions"
          className="border-line mt-7 block w-full rounded-lg border p-2 text-sm sm:w-64"
          onFocus={selectInstructions}
          readOnly
          rows={6}
          value={instructions}
        />
      )}
    </div>
  );
}
