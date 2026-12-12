"use client";

import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";

// A fenced code block with a label bar and a Copy button.
export function DocsCodeBlock({
  children,
  code,
  lang,
}: {
  children: ReactNode;
  code: string;
  lang: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    },
    []
  );

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      if (timer.current) {
        clearTimeout(timer.current);
      }
      timer.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }, [code]);

  return (
    <div className="bg-surface-sub ring-line-strong overflow-hidden rounded-lg ring-1 ring-inset">
      <div className="border-line flex h-[30px] items-center justify-between border-b px-3.5">
        <span className="text-subtle text-[0.6875rem] leading-[1.4] font-semibold tracking-[0.06em] uppercase">
          {lang || "text"}
        </span>
        <button
          className="text-subtle hover:text-foreground text-[12px] leading-[17px] font-medium"
          onClick={copy}
          type="button"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="docs-code text-foreground m-0 overflow-x-auto rounded-none bg-transparent px-3.5 py-3 text-[0.8125rem] leading-[1.6] tracking-normal tabular-nums">
        <code className="bg-transparent p-0">{children}</code>
      </pre>
    </div>
  );
}
