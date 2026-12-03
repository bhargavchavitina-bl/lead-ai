import { useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Outlet } from 'react-router-dom';
import { useAppState } from '../../context/AppStateContext.jsx';
import { useHealthCheck } from '../../hooks/useHealthCheck.js';
import { Button } from '../ui/Button.jsx';
import { LoadingState } from '../ui/LoadingState.jsx';
import { ToastContainer } from '../ui/ToastContainer.jsx';
import { Header } from './Header.jsx';
import { PageContainer } from './PageContainer.jsx';
import { Sidebar } from './Sidebar.jsx';

export function AppLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isLoading, loadError, refreshAll, toasts, dismissToast } = useAppState();
  const health = useHealthCheck();

  return (
    <div className="flex min-h-screen bg-[#080d1a] text-slate-100">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          healthStatus={health.status}
        />

        <main className="flex-1 overflow-x-hidden">
          <PageContainer>
            {loadError ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-500/35 bg-rose-950/30 p-4 text-xs text-rose-200"
              >
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                  <span>Failed to load workspace data: {loadError}</span>
                </div>
                <Button variant="secondary" size="xs" onClick={() => refreshAll()}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry
                </Button>
              </div>
            ) : isLoading ? (
              <LoadingState label="Loading workspace data from PostgreSQL..." />
            ) : (
              <Outlet context={{ health }} />
            )}
          </PageContainer>
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
