import type { ButtonProps as BaseButtonProps } from "@base-ui/react/button";
import { Button as BaseButton } from "@base-ui/react/button";

import type { ButtonVariant } from "@/components/ui/button-styles";
import { buttonClass } from "@/components/ui/button-styles";

export type ButtonProps = Omit<BaseButtonProps, "className"> & {
  className?: string;
  variant?: ButtonVariant;
};

export function Button({
  className,
  variant = "default",
  ...props
}: ButtonProps) {
  return (
    <BaseButton
      className={buttonClass(className ?? "", variant)}
      data-slot="button"
      {...props}
    />
  );
}
