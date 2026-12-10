import { useMemo, useState } from 'react';
import {
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  Server,
  Settings,
  User,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAppState } from '../../context/AppStateContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { StatusIndicator } from '../ui/StatusIndicator.jsx';

const ROUTE_META = {
  '/': { title: 'Overview', group: 'Workspace' },
  '/agent': { title: 'AI Agent', group: 'Workspace' },
  '/discovery': { title: 'AI Agent · Lead Discovery', group: 'Workspace' },
  '/research': { title: 'AI Agent · Company Research', group: 'Workspace' },
  '/leads': { title: 'Leads', group: 'Workspace' },
  '/outreach': { title: 'Outreach', group: 'Workspace' },
  '/campaigns': { title: 'Outreach · Campaigns', group: 'Workspace' },
  '/inbox': { title: 'Outreach · Inbox & Replies', group: 'Workspace' },
  '/follow-ups': { title: 'Outreach · Follow-ups', group: 'Workspace' },
  '/analytics': { title: 'Analytics', group: 'Workspace' },
  '/settings': { title: 'Settings', group: 'Workspace' },
  '/icp': { title: 'Settings · Business Profile & ICP', group: 'Workspace' },
  '/activity': { title: 'Settings · Activity Logs', group: 'Workspace' },
  '/system': { title: 'Settings · System Health', group: 'Workspace' },
  '/foundation': { title: 'Settings · System Health', group: 'Workspace' },
};

export function Header({ onOpenMobileMenu, healthStatus }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const {
    leads,
    campaigns,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    refreshAll,
  } = useAppState();

  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const meta = ROUTE_META[location.pathname] || { title: 'Page Not Found', group: 'Workspace' };
  const unreadNotifications = notifications.filter((n) => !n.read).length;

  const searchResults = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return [];
    const matchedLeads = leads
      .filter(
        (l) =>
          l.company.toLowerCase().includes(trimmed) ||
          l.contactName.toLowerCase().includes(trimmed)
      )
      .slice(0, 4)
      .map((l) => ({
        id: l.id,
        label: l.company,
        sub: `${l.contactName} · Lead (${l.status})`,
        to: '/leads',
      }));
    const matchedCampaigns = campaigns
      .filter((c) => c.name.toLowerCase().includes(trimmed))
      .slice(0, 3)
      .map((c) => ({
        id: c.id,
        label: c.name,
        sub: `Campaign · ${c.status}`,
        to: '/outreach?tab=campaigns',
      }));
    return [...matchedLeads, ...matchedCampaigns];
  }, [query, leads, campaigns]);

  const apiBadge =
    healthStatus === 'connected'
      ? { label: 'API: Connected', tone: 'success', pulse: false }
      : healthStatus === 'checking'
        ? { label: 'API: Checking', tone: 'warning', pulse: true }
        : { label: 'API: Unreachable', tone: 'danger', pulse: false };

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0b1120]/95 backdrop-blur">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="rounded-lg border border-slate-800 bg-[#0f1629] p-2 text-slate-300 hover:bg-slate-800 lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="min-w-0">
            <div className="hidden items-center gap-1 text-[11px] text-slate-500 sm:flex">
              <span>{meta.group}</span>
              <ChevronRight className="h-3 w-3" />
              <span className="text-slate-400">{meta.title}</span>
            </div>
            <p className="truncate text-sm font-semibold text-slate-100">{meta.title}</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative hidden md:block">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              placeholder="Search leads or campaigns..."
              aria-label="Global search"
              className="w-60 rounded-lg border border-slate-800 bg-[#080d1a] py-1.5 pr-3 pl-8 text-xs text-slate-200 placeholder:text-slate-500 focus:w-72 focus:border-cyan-500/40 focus:outline-none transition-all"
            />
            {searchFocused && searchResults.length > 0 && (
              <div className="absolute right-0 left-0 mt-1.5 overflow-hidden rounded-lg border border-slate-800 bg-[#0f1629] shadow-xl">
                {searchResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseDown={() => {
                      navigate(item.to);
                      setQuery('');
                    }}
                    className="flex w-full flex-col px-3 py-2 text-left transition-colors hover:bg-slate-800/70"
                  >
                    <span className="text-xs font-medium text-slate-100">{item.label}</span>
                    <span className="text-[11px] text-slate-400">{item.sub}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <Link
            to="/settings?section=system"
            title="View live Backend Health Check"
            className="hidden items-center gap-2 rounded-lg border border-slate-800 bg-[#0f1629] px-2.5 py-1.5 transition-colors hover:border-slate-700 sm:inline-flex"
          >
            <StatusIndicator label={apiBadge.label} tone={apiBadge.tone} pulse={apiBadge.pulse} />
          </Link>

          <span className="hidden rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-300 xl:inline-flex">
            Supabase DB
          </span>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              aria-label="Open notifications"
              className="relative rounded-lg border border-slate-800 bg-[#0f1629] p-2 text-slate-300 transition-colors hover:border-slate-700 hover:text-slate-100"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-cyan-500 text-[10px] font-bold text-slate-950">
                  {unreadNotifications}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-lg border border-slate-800 bg-[#0f1629] shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-slate-200">Notifications</span>
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-[11px] text-cyan-400 hover:text-cyan-300"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="max-h-72 divide-y divide-slate-800/70 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-slate-500">All caught up.</p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id);
                          setNotifOpen(false);
                          if (n.link) navigate(n.link);
                        }}
                        className={`flex w-full flex-col gap-0.5 px-3.5 py-2.5 text-left transition-colors hover:bg-slate-800/50 ${
                          n.read ? 'opacity-65' : 'bg-blue-950/15'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-100">{n.title}</span>
                          <span className="text-[10px] text-slate-500">{n.time}</span>
                        </div>
                        <p className="text-[11px] text-slate-400">{n.description}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              aria-label="Open user menu"
              className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0f1629] px-2.5 py-1.5 text-xs text-slate-200 transition-colors hover:border-slate-700"
            >
              <User className="h-3.5 w-3.5 text-cyan-400" />
              <span className="hidden sm:inline">{user?.name || 'Operator'}</span>
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-60 overflow-hidden rounded-lg border border-slate-800 bg-[#0f1629] shadow-2xl">
                <div className="border-b border-slate-800 px-3.5 py-2.5">
                  <p className="text-xs font-medium text-slate-100">{user?.name}</p>
                  <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
                </div>
                <div className="space-y-0.5 p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      refreshAll();
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-slate-300 hover:bg-slate-800"
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-cyan-400" />
                    Sync from Database
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/system');
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-slate-300 hover:bg-slate-800"
                  >
                    <Server className="h-3.5 w-3.5 text-cyan-400" />
                    Backend Health Check
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/settings');
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-slate-300 hover:bg-slate-800"
                  >
                    <Settings className="h-3.5 w-3.5 text-slate-400" />
                    Workspace Settings
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-rose-300 hover:bg-slate-800"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
