import { useRouteError, isRouteErrorResponse, Link } from "react-router-dom";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function RootErrorBoundary() {
  const error = useRouteError();
  let errorMessage = "An unexpected error occurred.";
  let errorDetails = "";

  if (isRouteErrorResponse(error)) {
    errorMessage = `${error.status} ${error.statusText}`;
    errorDetails = error.data?.message || "";
  } else if (error instanceof Error) {
    errorMessage = error.message;
    errorDetails = error.stack || "";
  }

  return (
    <div className="min-h-screen bg-[#0D1117] text-[#F0F3F6] flex items-center justify-center p-6">
      <div className="max-w-lg w-full rounded-[8px] border border-[#E47777]/40 bg-[#151C25] p-6 shadow-lg space-y-5">
        <div className="flex items-center gap-3 text-[#E47777]">
          <div className="p-2 rounded-[4px] bg-[#E47777]/10 border border-[#E47777]/20">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[#F0F3F6]">
              Application Runtime Notice
            </h2>
            <span className="text-xs font-mono text-[#E47777]">
              TACTICAL EXCEPTION CAUGHT
            </span>
          </div>
        </div>

        <div className="rounded-[4px] border border-[#2B3946] bg-[#0D1117] p-3.5 space-y-2">
          <p className="text-xs font-medium text-[#F0F3F6] font-mono break-words">
            {errorMessage}
          </p>
          {errorDetails && (
            <pre className="text-[10px] text-[#A1AFBC] overflow-x-auto max-h-36 font-mono p-1">
              {errorDetails}
            </pre>
          )}
        </div>

        <div className="flex items-center justify-between pt-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => window.location.reload()}
            className="gap-2"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Reload Application</span>
          </Button>

          <Link to="/">
            <Button variant="primary" size="sm" className="gap-2">
              <Home className="h-3.5 w-3.5" />
              <span>Back to Dashboard</span>
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
