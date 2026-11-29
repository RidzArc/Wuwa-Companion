import { Link } from "react-router-dom";
import { PageContainer } from "@/layout/PageContainer";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ArrowLeft, Clock, CheckCircle2, ShieldAlert } from "lucide-react";

export interface PlannedModuleProps {
  moduleName: string;
  milestone: string;
  blueprintSection: string;
  summary: string;
  plannedCapabilities: string[];
}

export function PlannedModulePage({
  moduleName,
  milestone,
  blueprintSection,
  summary,
  plannedCapabilities,
}: PlannedModuleProps) {
  return (
    <PageContainer>
      <div className="flex items-center gap-2 mb-4">
        <Link to="/">
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-[#A1AFBC]">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Return to Dashboard</span>
          </Button>
        </Link>
      </div>

      <Card className="border-[#2B3946] bg-[#151C25]">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge variant="accent">{milestone}</Badge>
                <Badge variant="default">{blueprintSection}</Badge>
              </div>
              <CardTitle className="text-xl font-bold text-[#F0F3F6]">
                {moduleName}
              </CardTitle>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[#E5B76D] font-medium bg-[#E5B76D]/10 px-2.5 py-1 rounded-[4px] border border-[#E5B76D]/30 w-fit">
              <Clock className="h-3.5 w-3.5" />
              <span>Scheduled in Roadmap</span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-sm text-[#A1AFBC] leading-relaxed max-w-2xl">
            {summary}
          </p>

          <div className="rounded-[6px] border border-[#2B3946] bg-[#0D1117] p-4 space-y-3">
            <h4 className="text-xs font-bold text-[#54D6CF] uppercase tracking-wider">
              Planned Architecture & Capabilities:
            </h4>
            <ul className="space-y-2">
              {plannedCapabilities.map((cap, i) => (
                <li key={i} className="flex items-start gap-2.5 text-xs text-[#F0F3F6]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#54D6CF] shrink-0 mt-0.5" />
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[4px] border border-[#2B3946]/50 bg-[#1C2632]/50 p-3 text-xs text-[#687887] flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#D6B66D] shrink-0" />
            <span>
              Per Blueprint §21 & §20.15, this module will be implemented in its scheduled milestone after Dashboard prototype sign-off.
            </span>
          </div>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
