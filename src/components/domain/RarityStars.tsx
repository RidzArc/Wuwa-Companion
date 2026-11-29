import { cn } from "@/lib/cn";

export interface RarityStarsProps {
  rarity: number; // 4 or 5
  className?: string;
}

export function RarityStars({ rarity, className }: RarityStarsProps) {
  const isFiveStar = rarity >= 5;
  const starColor = isFiveStar ? "text-[#D6B66D]" : "text-[#A87FFB]";

  return (
    <div className={cn("inline-flex items-center gap-0.5", className)}>
      {Array.from({ length: rarity }).map((_, i) => (
        <span key={i} className={cn("text-[11px] leading-none", starColor)}>
          ★
        </span>
      ))}
    </div>
  );
}
