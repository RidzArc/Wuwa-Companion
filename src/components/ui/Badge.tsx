import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

export const badgeVariants = cva(
  "inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium tracking-wide uppercase transition-colors",
  {
    variants: {
      variant: {
        default: "bg-[#242421] text-[#C1B9AE] border border-[#383832]",
        accent: "bg-[#DDBF61]/10 text-[#DDBF61] border border-[#DDBF61]/30",
        gold: "bg-[#DDBF61]/15 text-[#DDBF61] border border-[#DDBF61]/40",
        success: "bg-[#70C99B]/15 text-[#70C99B] border border-[#70C99B]/30",
        warning: "bg-[#E5B76D]/15 text-[#E5B76D] border border-[#E5B76D]/30",
        danger: "bg-[#E47777]/15 text-[#E47777] border border-[#E47777]/30",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
