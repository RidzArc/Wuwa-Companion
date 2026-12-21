import * as React from "react";
import { cn } from "@/lib/cn";
import { Card } from "./Card";

export interface StatCardProps {
  label: string;
  value: number | string;
  subValue?: string;
  icon: React.ReactNode;
  trend?: {
    text: string;
    positive?: boolean;
  };
  onClick?: () => void;
  className?: string;
}

export function StatCard({
  label,
  value,
  subValue,
  icon,
  trend,
  onClick,
  className,
}: StatCardProps) {
  return (
    <Card
      onClick={onClick}
      className={cn(
        "relative overflow-hidden p-4 transition-all duration-200 border-[#383832] bg-[#1B1B19] hover:bg-[#242421] hover:border-[#DDBF61]/40",
        onClick && "cursor-pointer active:translate-y-[1px]",
        className
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-[#C1B9AE]">
          {label}
        </span>
        <div className="flex h-8 w-8 items-center justify-center bg-[#242421] text-[#DDBF61] border border-[#383832]">
          {icon}
        </div>
      </div>

      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-2xl font-bold tracking-tight text-[#FCEEE3]">
          {value}
        </span>
        {subValue && (
          <span className="text-xs text-[#929290] font-medium">{subValue}</span>
        )}
      </div>

      {trend && (
        <div className="mt-2 flex items-center text-xs">
          <span
            className={cn(
              "font-medium",
              trend.positive ? "text-[#70C99B]" : "text-[#C1B9AE]"
            )}
          >
            {trend.text}
          </span>
        </div>
      )}
    </Card>
  );
}
