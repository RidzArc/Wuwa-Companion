import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

export interface ResonatorProficiencyProps {
 score: number;
 grade: string;
 tier: string;
 color: string;
 notes: string[];
}

const GRADE_LEVELS = [
 { grade: "D", label: "D", min: 0 },
 { grade: "C", label: "C", min: 30 },
 { grade: "B", label: "B", min: 50 },
 { grade: "A", label: "A", min: 65 },
 { grade: "S", label: "S", min: 80 },
 { grade: "SS", label: "SS", min: 95 },
];

export function ResonatorProficiencyCard({
 score,
 grade,
 tier,
 color,
 notes,
}: ResonatorProficiencyProps) {
 return (
 <div className="-[8px] border border-[#383832] bg-gradient-to-r from-[#1B1B19] to-[#242421] p-5 space-y-4">
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
 {/* Left: Grade Emblem */}
 <div className="flex items-center gap-3.5">
 <div
 className="flex h-14 w-14 items-center justify-center border-2 font-black text-2xl shrink-0 shadow-lg"
 style={{
 borderColor: color,
 color: color,
 backgroundColor: `${color}15`,
 boxShadow: `0 0 16px ${color}30`,
 }}
 >
 {grade}
 </div>
 <div>
 <div className="flex items-center gap-2">
 <span className="text-base font-bold text-[#FCEEE3]">
 Resonator Proficiency
 </span>
 <span
 className="text-xs px-2 py-0.5 font-mono font-bold border"
 style={{
 color: color,
 borderColor: `${color}60`,
 backgroundColor: `${color}15`,
 }}
 >
 {tier === "Not Owned" ? "Not Owned" : `Grade ${grade} · ${score}/100`}
 </span>
 </div>
 <p className="text-xs text-[#C1B9AE] mt-0.5">
 Official Kuro Games evaluation grounded in in-game equipment, targets, and Forte progression.
 </p>
 </div>
 </div>

 {/* Right: 6-Tier Progress Bar (Kuro style: D -> C -> B -> A -> S -> SS) */}
 <div className="w-full sm:w-64 space-y-1.5">
 <div className="flex justify-between items-center text-[10px] font-mono uppercase text-[#C1B9AE]">
 <span>Rating Track</span>
 <span className="font-bold" style={{ color: color }}>
 {tier}
 </span>
 </div>

 <div className="grid grid-cols-6 gap-1">
 {GRADE_LEVELS.map((g) => {
 const isActive = score >= g.min;
 const isCurrent = grade === g.grade;

 return (
 <div key={g.grade} className="space-y-1 text-center">
 <div
 className={cn(
 "h-2 transition-all duration-300",
 isCurrent
 ? "bg-[#DDBF61] shadow-[0_0_8px_#DDBF61]"
 : isActive
 ? "bg-[#DDBF61]"
 : "bg-[#0f0f0e] border border-[#383832]"
 )}
 />
 <span
 className={cn(
 "text-[9px] font-mono block",
 isCurrent
 ? "font-bold text-[#DDBF61]"
 : isActive
 ? "text-[#FCEEE3]"
 : "text-[#929290]"
 )}
 >
 {g.label}
 </span>
 </div>
 );
 })}
 </div>
 </div>
 </div>

 {notes.length > 0 && (
 <div className="pt-3 border-t border-[#383832]/50 flex flex-wrap gap-2">
 {notes.map((note, idx) => (
 <span
 key={idx}
 className="text-[11px] px-2.5 py-0.5 bg-[#0f0f0e] text-[#DDBF61] border border-[#DDBF61]/30 flex items-center gap-1.5"
 >
 <Check className="h-3 w-3" />
 <span>{note}</span>
 </span>
 ))}
 </div>
 )}
 </div>
 );
}
