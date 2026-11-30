import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#54D6CF] disabled:pointer-events-none disabled:opacity-50 select-none cursor-pointer",
  {
    variants: {
      variant: {
        primary:
          "bg-[#54D6CF] text-[#0D1117] font-semibold hover:bg-[#6be0d9] shadow-sm active:translate-y-[0.5px]",
        secondary:
          "bg-[#1C2632] text-[#F0F3F6] border border-[#2B3946] hover:bg-[#263543] hover:text-[#54D6CF] active:translate-y-[0.5px]",
        outline:
          "border border-[#2B3946] bg-transparent text-[#F0F3F6] hover:bg-[#1C2632] hover:border-[#54D6CF]",
        ghost:
          "bg-transparent text-[#A1AFBC] hover:bg-[#1C2632] hover:text-[#F0F3F6]",
        accent:
          "bg-[#D6B66D] text-[#0D1117] font-semibold hover:bg-[#e2c685]",
        danger:
          "bg-[#E47777]/10 text-[#E47777] border border-[#E47777]/30 hover:bg-[#E47777]/20",
      },
      size: {
        sm: "h-8 px-3 text-xs rounded-[4px]",
        md: "h-9 px-4 py-2 text-sm rounded-[4px]",
        lg: "h-11 px-6 text-base rounded-[6px]",
        icon: "h-8 w-8 rounded-[4px]",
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
