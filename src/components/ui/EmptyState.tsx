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
        "flex flex-col items-center justify-center p-8 text-center border border-dashed border-[#383832] bg-[#1B1B19]/50",
        className
      )}
    >
      {icon && (
        <div className="flex h-12 w-12 items-center justify-center bg-[#242421] text-[#DDBF61] border border-[#383832] mb-4">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-[#FCEEE3] mb-1">{title}</h3>
      <p className="text-sm text-[#C1B9AE] max-w-sm mb-5">{description}</p>
      {action && (
        <Button variant="primary" size="sm" onClick={action.onClick}>
          {action.icon}
          {action.label}
        </Button>
      )}
    </div>
  );
}
