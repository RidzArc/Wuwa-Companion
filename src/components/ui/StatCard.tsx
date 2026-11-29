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
        "relative overflow-hidden p-4 transition-all duration-200 border-[#2B3946] bg-[#151C25] hover:bg-[#1C2632] hover:border-[#54D6CF]/40",
        onClick && "cursor-pointer active:translate-y-[1px]",
        className
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-[#A1AFBC]">
          {label}
        </span>
        <div className="flex h-8 w-8 items-center justify-center rounded-[4px] bg-[#1C2632] text-[#54D6CF] border border-[#2B3946]">
          {icon}
        </div>
      </div>

      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-2xl font-bold tracking-tight text-[#F0F3F6]">
          {value}
        </span>
        {subValue && (
          <span className="text-xs text-[#687887] font-medium">{subValue}</span>
        )}
      </div>

      {trend && (
        <div className="mt-2 flex items-center text-xs">
          <span
            className={cn(
              "font-medium",
              trend.positive ? "text-[#70C99B]" : "text-[#A1AFBC]"
            )}
          >
            {trend.text}
          </span>
        </div>
      )}
    </Card>
  );
}
