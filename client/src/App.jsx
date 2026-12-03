import { Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute.jsx';
import { AppLayout } from './components/layout/AppLayout.jsx';
import { ActivityPage } from './pages/ActivityPage.jsx';
import { AgentPage } from './pages/AgentPage.jsx';
import { AnalyticsPage } from './pages/AnalyticsPage.jsx';
import { CampaignsPage } from './pages/CampaignsPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { DiscoveryPage } from './pages/DiscoveryPage.jsx';
import { FollowUpsPage } from './pages/FollowUpsPage.jsx';
import { IcpConfigPage } from './pages/IcpConfigPage.jsx';
import { InboxPage } from './pages/InboxPage.jsx';
import { LeadsPage } from './pages/LeadsPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { OutreachPage } from './pages/OutreachPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';
import { ResearchPage } from './pages/ResearchPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import { SystemHealthPage } from './pages/SystemHealthPage.jsx';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/agent" element={<AgentPage />} />
          <Route path="/discovery" element={<DiscoveryPage />} />
          <Route path="/icp" element={<IcpConfigPage />} />
          <Route path="/leads" element={<LeadsPage />} />
          <Route path="/research" element={<ResearchPage />} />
          <Route path="/campaigns" element={<CampaignsPage />} />
          <Route path="/outreach" element={<OutreachPage />} />
          <Route path="/inbox" element={<InboxPage />} />
          <Route path="/follow-ups" element={<FollowUpsPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/activity" element={<ActivityPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/system" element={<SystemHealthPage />} />
          <Route path="/foundation" element={<SystemHealthPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}

export default App;
