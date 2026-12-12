import type { ButtonVariant } from "@/components/ui/button-styles";
import { buttonClass } from "@/components/ui/button-styles";

export const MARKETING_BUTTON =
  "h-10 rounded-full shadow-(--shadow-button) px-3 text-[13px] leading-5 sm:h-8 pointer-coarse:min-h-10";

export function marketingButton(
  variant: ButtonVariant = "default",
  extra = ""
) {
  const outline =
    variant === "outline" ? "border-0 shadow-(--shadow-control)" : "";
  return buttonClass(`${MARKETING_BUTTON} ${outline} ${extra}`, variant);
}
