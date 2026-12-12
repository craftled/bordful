import { cn } from "@/lib/utils";

export type ButtonVariant = "default" | "outline";

export function buttonClass(
  className: string,
  variant: ButtonVariant = "default"
) {
  return cn(
    "aria-invalid:border-destructive aria-invalid:ring-destructive/20 inline-flex shrink-0 items-center justify-center gap-[7px] rounded-lg text-[13px] leading-4 font-medium whitespace-nowrap transition-colors outline-none focus-visible:shadow-[0_0_0_2px_var(--background),0_0_0_3.5px_var(--primary)] disabled:pointer-events-none disabled:opacity-[0.45] [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    "h-9 px-3.5 has-[>svg]:px-3",
    variant === "outline"
      ? "border-line-strong bg-card text-foreground hover:bg-surface-sub border"
      : "bg-primary text-primary-foreground hover:bg-primary/90",
    className
  );
}
