import * as React from "react";
import { cn } from "@/lib/cn";
import { Button } from "./Button";

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
    icon?: React.ReactNode;
  };
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center p-8 text-center rounded-[6px] border border-dashed border-[#2B3946] bg-[#151C25]/50",
        className
      )}
    >
      {icon && (
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#1C2632] text-[#54D6CF] border border-[#2B3946] mb-4">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-[#F0F3F6] mb-1">{title}</h3>
      <p className="text-sm text-[#A1AFBC] max-w-sm mb-5">{description}</p>
      {action && (
        <Button variant="primary" size="sm" onClick={action.onClick}>
          {action.icon}
          {action.label}
        </Button>
      )}
    </div>
  );
}
