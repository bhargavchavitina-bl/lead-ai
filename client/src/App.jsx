import { Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute.jsx';
import { AppLayout } from './components/layout/AppLayout.jsx';
import { AgentPage } from './pages/AgentPage.jsx';
import { AnalyticsPage } from './pages/AnalyticsPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { LeadsPage } from './pages/LeadsPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { OutreachPage } from './pages/OutreachPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/agent" element={<AgentPage />} />
          <Route path="/discovery" element={<AgentPage initialTab="discovery" />} />
          <Route path="/research" element={<AgentPage initialTab="research" />} />
          <Route path="/leads" element={<LeadsPage />} />
          <Route path="/outreach" element={<OutreachPage />} />
          <Route path="/campaigns" element={<OutreachPage initialTab="campaigns" />} />
          <Route path="/inbox" element={<OutreachPage initialTab="inbox" />} />
          <Route path="/follow-ups" element={<OutreachPage initialTab="followups" />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/icp" element={<SettingsPage initialSection="business-profile" />} />
          <Route path="/activity" element={<SettingsPage initialSection="activity" />} />
          <Route path="/system" element={<SettingsPage initialSection="system" />} />
          <Route path="/foundation" element={<SettingsPage initialSection="system" />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}

export default App;
