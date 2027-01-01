import { createBrowserRouter, Navigate } from "react-router-dom";
import { AppLayout } from "@/layout/AppLayout";
import { DashboardPage } from "@/pages/dashboard/DashboardPage";
import { ResonatorsPage } from "@/pages/resonators/ResonatorsPage";
import { EchoesPage } from "@/pages/echoes/EchoesPage";
import { WeaponsPage } from "@/pages/weapons/WeaponsPage";
import { BuildsPage } from "@/pages/builds/BuildsPage";
import { AssistantPage } from "@/pages/assistant/AssistantPage";
import { BannersPage } from "@/pages/banners/BannersPage";
import { TierListPage } from "@/pages/tier-list/TierListPage";
import { TeamTierListPage } from "@/pages/tier-list/TeamTierListPage";
import { ValueTierListPage } from "@/pages/tier-list/ValueTierListPage";
import { AboutPage } from "@/pages/about/AboutPage";
import { HudOverlayPage } from "@/pages/overlay/HudOverlayPage";
import { SubtitleOverlayPage } from "@/pages/subtitles/SubtitleOverlayPage";
import { ScreenshotsPage } from "@/pages/screenshots/ScreenshotsPage";
import { ConveneTrackerPage } from "@/pages/tracker/ConveneTrackerPage";
import { DesktopOnlyRoute } from "@/lib/platform";
import { RootErrorBoundary } from "@/pages/common/RootErrorBoundary";

export const router = createBrowserRouter([
  {
    path: "/overlay",
    element: (
      <DesktopOnlyRoute>
        <HudOverlayPage />
      </DesktopOnlyRoute>
    ),
  },
  {
    path: "/subtitles",
    element: (
      <DesktopOnlyRoute>
        <SubtitleOverlayPage />
      </DesktopOnlyRoute>
    ),
  },
  {
    path: "/",
    element: <AppLayout />,
    errorElement: <RootErrorBoundary />,
    children: [
      {
        index: true,
        element: <DashboardPage />,
      },
      {
        // Optional :id preselects a character in the stage page (links like /resonators/yangyang-xuanling).
        // One route for both, so picking a character never remounts the page.
        path: "resonators/:id?",
        element: <ResonatorsPage />,
      },
      {
        path: "echoes",
        element: <EchoesPage />,
      },
      {
        path: "weapons",
        element: <WeaponsPage />,
      },
      {
        path: "builds",
        element: <BuildsPage />,
      },
      {
        path: "assistant",
        element: <AssistantPage />,
      },
      {
        path: "screenshots",
        element: (
          <DesktopOnlyRoute>
            <ScreenshotsPage />
          </DesktopOnlyRoute>
        ),
      },
      {
        path: "convene-tracker",
        element: (
          <DesktopOnlyRoute>
            <ConveneTrackerPage />
          </DesktopOnlyRoute>
        ),
      },
      {
        path: "banners",
        element: <BannersPage />,
      },
      {
        path: "tier-list",
        element: <TierListPage />,
      },
      {
        path: "team-tier-list",
        element: <TeamTierListPage />,
      },
      {
        path: "value-tier-list",
        element: <ValueTierListPage />,
      },
      {
        path: "about",
        element: <AboutPage />,
      },
      {
        path: "*",
        element: <Navigate to="/" replace />,
      },
    ],
  },
]);
