"use client";

import { ChevronDown } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import { useId } from "react";
import { cn } from "@/lib/utils";

export function DocsPopover({
  children,
  label,
  start = false,
}: {
  children: ReactNode;
  label: string;
  start?: boolean;
}) {
  const id = useId();
  return (
    <>
      <button
        className="text-muted-foreground hover:text-foreground inline-flex min-h-9 items-center gap-1.5 rounded-sm text-[13px] font-medium pointer-coarse:min-h-11"
        popoverTarget={id}
        type="button"
      >
        {label}
        <ChevronDown aria-hidden="true" className="size-3.5" />
      </button>
      <div
        className={cn(
          "docs-popover bg-card text-foreground ring-line-strong max-h-[60dvh] w-60 max-w-[calc(100vw-3rem)] overflow-y-auto rounded-xl p-1.5 shadow-(--shadow-panel) ring-1",
          start && "docs-popover-start"
        )}
        id={id}
        onClickCapture={closeOnLink}
        popover="auto"
      >
        {children}
      </div>
    </>
  );
}

function closeOnLink(event: MouseEvent<HTMLDivElement>) {
  if (event.target instanceof Element && event.target.closest("a")) {
    event.currentTarget.hidePopover();
  }
}
