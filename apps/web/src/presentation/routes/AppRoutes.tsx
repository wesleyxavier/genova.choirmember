import { useEffect } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import { RouteGuard } from "@/presentation/components/organisms/RouteGuard";
import HomePage from "@/presentation/pages/HomePage";
import ImportHistoryPage from "@/presentation/pages/ImportHistoryPage";
import ImportJobPage from "@/presentation/pages/ImportJobPage";
import ImportPage from "@/presentation/pages/ImportPage";
import ImportProgressPage from "@/presentation/pages/ImportProgressPage";
import LibraryPage from "@/presentation/pages/LibraryPage";
import LoginPage from "@/presentation/pages/LoginPage";
import ManagePage from "@/presentation/pages/ManagePage";
import MembersPage from "@/presentation/pages/MembersPage";
import NewSongPage from "@/presentation/pages/NewSongPage";
import NoticesPage from "@/presentation/pages/NoticesPage";
import PresentationDetailPage from "@/presentation/pages/PresentationDetailPage";
import PresentationsPage from "@/presentation/pages/PresentationsPage";
import RepertoirePage from "@/presentation/pages/RepertoirePage";
import SettingsPage from "@/presentation/pages/SettingsPage";
import SocialCallbackPage from "@/presentation/pages/SocialCallbackPage";
import SongDetailPage from "@/presentation/pages/SongDetailPage";
import TrashPage from "@/presentation/pages/TrashPage";
import WelcomePage from "@/presentation/pages/WelcomePage";

function GuardedLayout() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <RouteGuard>
      <Outlet />
    </RouteGuard>
  );
}

/** The 17 routes of the app. Paths keep the names used before the migration. */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<GuardedLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/entrar" element={<LoginPage />} />
        <Route path="/entrar/callback" element={<SocialCallbackPage />} />
        <Route path="/bem-vindo" element={<WelcomePage />} />
        <Route path="/repertorio" element={<RepertoirePage />} />
        <Route path="/biblioteca" element={<LibraryPage />} />
        <Route path="/biblioteca/nova" element={<NewSongPage />} />
        <Route path="/biblioteca/:id" element={<SongDetailPage />} />
        <Route path="/apresentacoes" element={<PresentationsPage />} />
        <Route path="/apresentacoes/:id" element={<PresentationDetailPage />} />
        <Route path="/gerenciar" element={<ManagePage />} />
        <Route path="/gerenciar/membros" element={<MembersPage />} />
        <Route path="/importar" element={<ImportPage />} />
        <Route path="/importar/historico" element={<ImportHistoryPage />} />
        <Route path="/importar/:jobId" element={<ImportJobPage />} />
        <Route path="/importar/:jobId/progresso" element={<ImportProgressPage />} />
        <Route path="/configuracoes" element={<SettingsPage />} />
        <Route path="/lixeira" element={<TrashPage />} />
        <Route path="/recados" element={<NoticesPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
