import { cn } from "@/lib/cn";

export interface PageContainerProps {
  children: React.ReactNode;
  className?: string;
  maxWidth?: "default" | "wide" | "full";
}

export function PageContainer({
  children,
  className,
  maxWidth = "default",
}: PageContainerProps) {
  const maxWidthClass = {
    default: "max-w-7xl",
    wide: "max-w-[1600px]",
    full: "max-w-none",
  }[maxWidth];

  return (
    <div
      className={cn(
        "mx-auto w-full p-4 md:p-6 lg:p-8 space-y-6",
        maxWidthClass,
        className
      )}
    >
      {children}
    </div>
  );
}
