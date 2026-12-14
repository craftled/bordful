"use client";

import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export function scrollEdges(element: HTMLElement) {
  const max = element.scrollWidth - element.clientWidth;
  return {
    moreEnd: max > 1 && element.scrollLeft < max - 1,
    moreStart: element.scrollLeft > 1,
  };
}

// Phone chip scroller with a fading-edge overflow cue. The scrollbar is
// hidden on phones, so data attributes drive the mask in globals.css only
// while more chips exist in that direction.
export function FilterScrollRow({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ moreEnd: false, moreStart: false });
  const update = useCallback(() => {
    if (ref.current) {
      setEdges(scrollEdges(ref.current));
    }
  }, []);

  useEffect(() => {
    update();
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(update);
    observer.observe(element);
    if (element.firstElementChild) {
      observer.observe(element.firstElementChild);
    }
    return () => observer.disconnect();
  }, [update]);

  return (
    <div
      className={cn("board-filter-scroll", className)}
      data-more-end={edges.moreEnd ? "true" : undefined}
      data-more-start={edges.moreStart ? "true" : undefined}
      data-testid="board-filter-scroll-row"
      onScroll={update}
      ref={ref}
    >
      {children}
    </div>
  );
}
