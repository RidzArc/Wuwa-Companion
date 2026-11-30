import { createBrowserRouter, Navigate } from "react-router-dom";
import { AppLayout } from "@/layout/AppLayout";
import { DashboardPage } from "@/pages/dashboard/DashboardPage";
import { ResonatorsPage } from "@/pages/resonators/ResonatorsPage";
import { ResonatorDetailPage } from "@/pages/resonators/ResonatorDetailPage";
import { EchoesPage } from "@/pages/echoes/EchoesPage";
import { WeaponsPage } from "@/pages/weapons/WeaponsPage";
import { BuildsPage } from "@/pages/builds/BuildsPage";
import { AssistantPage } from "@/pages/assistant/AssistantPage";
import { BannersPage } from "@/pages/banners/BannersPage";
import { TierListPage } from "@/pages/tier-list/TierListPage";
import { TeamTierListPage } from "@/pages/tier-list/TeamTierListPage";
import { ValueTierListPage } from "@/pages/tier-list/ValueTierListPage";
import { GuidesPage } from "@/pages/guides/GuidesPage";
import { RootErrorBoundary } from "@/pages/common/RootErrorBoundary";

export const router = createBrowserRouter([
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
        path: "resonators",
        element: <ResonatorsPage />,
      },
      {
        path: "resonators/:id",
        element: <ResonatorDetailPage />,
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
        path: "guides",
        element: <GuidesPage />,
      },

      {
        path: "*",
        element: <Navigate to="/" replace />,
      },
    ],
  },
]);
