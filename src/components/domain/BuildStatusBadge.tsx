import type { BuildStatus } from "@/domain/types";
import { Badge } from "@/components/ui/Badge";

export interface BuildStatusBadgeProps {
  status: BuildStatus;
  className?: string;
}

export function BuildStatusBadge({ status, className }: BuildStatusBadgeProps) {
  switch (status) {
    case "Optimized":
      return (
        <Badge variant="gold" className={className}>
          ✦ Optimized
        </Badge>
      );
    case "Recommended":
      return (
        <Badge variant="accent" className={className}>
          ★ Recommended
        </Badge>
      );
    case "In Progress":
    default:
      return (
        <Badge variant="warning" className={className}>
          ◷ In Progress
        </Badge>
      );
  }
}
