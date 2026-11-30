import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "./Dialog";
import { Button } from "./Button";
import { AlertTriangle, HelpCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/cn";

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  intent?: "danger" | "primary" | "accent";
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  children?: React.ReactNode;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  intent = "primary",
  loading = false,
  onConfirm,
  children,
}: ConfirmDialogProps) {
  const icon = {
    danger: <AlertTriangle className="h-5 w-5 text-[#E47777]" />,
    accent: <HelpCircle className="h-5 w-5 text-[#D6B66D]" />,
    primary: <CheckCircle2 className="h-5 w-5 text-[#54D6CF]" />,
  }[intent];

  const buttonVariant = {
    danger: "danger" as const,
    accent: "accent" as const,
    primary: "primary" as const,
  }[intent];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn("max-w-md", intent === "danger" && "border-[#E47777]/30")}>
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border",
                intent === "danger"
                  ? "border-[#E47777]/30 bg-[#E47777]/10"
                  : intent === "accent"
                  ? "border-[#D6B66D]/30 bg-[#D6B66D]/10"
                  : "border-[#54D6CF]/30 bg-[#54D6CF]/10"
              )}
            >
              {icon}
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-[#F0F3F6]">
                {title}
              </DialogTitle>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#687887]">
                Confirmation Required
              </span>
            </div>
          </div>
        </DialogHeader>

        <div className="py-2 space-y-3">
          <DialogDescription className="text-xs text-[#A1AFBC] leading-relaxed">
            {description}
          </DialogDescription>
          {children}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={buttonVariant}
            size="sm"
            onClick={onConfirm}
            disabled={loading}
            className="min-w-20"
          >
            {loading ? "Processing..." : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
