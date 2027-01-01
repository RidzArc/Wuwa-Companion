import { useState, useEffect, type ReactNode } from "react";
import { Navigate } from "react-router-dom";

/**
 * Checks synchronously whether the current environment is running inside the Tauri desktop app.
 */
export function isDesktopApp(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(
    (window as any).isTauri ||
    (window as any).__TAURI__ ||
    (window as any).__TAURI_INTERNALS__
  );
}

/**
 * React hook to reactively check if running inside the desktop app.
 */
export function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() => isDesktopApp());

  useEffect(() => {
    if (!isDesktop && isDesktopApp()) {
      setIsDesktop(true);
    }
  }, [isDesktop]);

  return isDesktop;
}

/**
 * Route guard component that restricts a route strictly to the Desktop app.
 * If accessed from a regular web browser (e.g. Vercel deployment), redirects to Home.
 */
export function DesktopOnlyRoute({ children }: { children: ReactNode }) {
  const isDesktop = useIsDesktop();
  if (!isDesktop) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}
