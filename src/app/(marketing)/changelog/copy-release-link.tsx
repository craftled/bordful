"use client";

import { Check, Copy } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

export function CopyReleaseLink({ id }: { id: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = useCallback(async () => {
    const url = new URL(window.location.pathname, window.location.origin);
    url.hash = id;
    try {
      await navigator.clipboard.writeText(url.href);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus("idle"), 3000);
  }, [id]);
  return (
    <div aria-live="polite" data-markdown-ignore>
      {status === "failed" ? (
        <a className="underline" href={`#${id}`}>
          Open release link
        </a>
      ) : (
        <button
          aria-label={
            status === "copied" ? "Link copied" : `Copy link to ${id}`
          }
          className="hover:text-foreground flex min-h-10 cursor-pointer items-center gap-2 font-medium"
          onClick={copy}
          type="button"
        >
          {status === "copied" ? (
            <Check aria-hidden="true" size={14} />
          ) : (
            <Copy aria-hidden="true" size={14} />
          )}
          {status === "copied" ? "Copied" : "Copy link"}
        </button>
      )}
    </div>
  );
}
