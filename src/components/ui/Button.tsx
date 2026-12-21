import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#DDBF61] disabled:pointer-events-none disabled:opacity-50 select-none cursor-pointer",
  {
    variants: {
      variant: {
        primary:
          "bg-[#DDBF61] text-[#0f0f0e] font-semibold hover:bg-[#C7A94F] shadow-sm active:translate-y-[0.5px]",
        secondary:
          "bg-[#242421] text-[#FCEEE3] border border-[#383832] hover:bg-[#30302B] hover:text-[#DDBF61] active:translate-y-[0.5px]",
        outline:
          "border border-[#383832] bg-transparent text-[#FCEEE3] hover:bg-[#242421] hover:border-[#DDBF61]",
        ghost:
          "bg-transparent text-[#C1B9AE] hover:bg-[#242421] hover:text-[#FCEEE3]",
        accent:
          "bg-[#E5B76D] text-[#0f0f0e] font-semibold hover:bg-[#ECC88A]",
        danger:
          "bg-[#E47777]/10 text-[#E47777] border border-[#E47777]/30 hover:bg-[#E47777]/20",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-9 px-4 py-2 text-sm",
        lg: "h-11 px-6 text-base",
        icon: "h-8 w-8",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
