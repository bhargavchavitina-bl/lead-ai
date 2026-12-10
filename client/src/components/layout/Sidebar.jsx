import {
  BarChart3,
  Bot,
  ChevronLeft,
  ChevronRight,
  Cpu,
  LayoutDashboard,
  Send,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAppState } from '../../context/AppStateContext.jsx';

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  const { inboxConversations, outreachEmails, followUps, settings } = useAppState();

  const unreadInbox = inboxConversations.filter((c) => c.unread && !c.archived).length;
  const pendingApproval = outreachEmails.filter((e) => e.status === 'Pending Approval').length;
  const dueFollowUps = followUps.filter((f) => f.status === 'Due Today').length;
  const outreachAttentionCount = pendingApproval + unreadInbox + dueFollowUps;

  const navItems = [
    { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/agent', label: 'AI Agent', icon: Cpu },
    { to: '/leads', label: 'Leads', icon: Users },
    {
      to: '/outreach',
      label: 'Outreach',
      icon: Send,
      badge: outreachAttentionCount || null,
    },
    { to: '/analytics', label: 'Analytics', icon: BarChart3 },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const navContent = (
    <div className="flex h-full flex-col border-r border-slate-800/90 bg-[#0b1120]">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-4">
        <NavLink
          to="/"
          onClick={onCloseMobile}
          className="flex min-w-0 items-center gap-2.5"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-500/35 bg-cyan-500/15 text-cyan-300">
            <Bot className="h-4 w-4" />
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <span className="block truncate text-sm font-semibold tracking-tight text-slate-100">
                Autonomous Lead
              </span>
              <span className="block truncate text-[11px] text-cyan-400/90">
                AI Growth Agent
              </span>
            </div>
          )}
        </NavLink>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 lg:inline-flex"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Six primary sections */}
      <nav className="flex-1 overflow-y-auto px-3 py-5" aria-label="Primary navigation">
        {!collapsed && (
          <p className="mb-2.5 px-2.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            Workspace
          </p>
        )}
        <ul className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  onClick={onCloseMobile}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `group flex items-center justify-between rounded-lg px-3 py-2.5 text-xs font-medium transition-colors ${
                      isActive
                        ? 'border border-cyan-500/25 bg-blue-600/15 text-cyan-300 shadow-xs'
                        : 'border border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                    }`
                  }
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!collapsed && item.badge ? (
                    <span className="rounded-full bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                      {item.badge}
                    </span>
                  ) : null}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Bottom user profile & quick settings */}
      <div className="border-t border-slate-800/80 p-3">
        <div className={`flex items-center gap-2.5 rounded-lg border border-slate-800/80 bg-[#0f1629] p-2.5 ${collapsed ? 'justify-center' : ''}`}>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-blue-500/30 bg-blue-600/25 text-xs font-semibold text-blue-300">
            {settings.general.userName
              .split(' ')
              .map((part) => part[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-slate-200">
                {settings.general.userName}
              </p>
              <p className="truncate text-[11px] text-slate-400">
                {settings.general.workspaceName}
              </p>
            </div>
          )}
          {!collapsed && (
            <NavLink
              to="/settings?section=business-profile"
              onClick={onCloseMobile}
              aria-label="Open Business Profile settings"
              className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <Settings className="h-3.5 w-3.5" />
            </NavLink>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`hidden shrink-0 transition-all duration-200 lg:block ${
          collapsed ? 'w-[72px]' : 'w-60'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile slide-over sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-xs" onClick={onCloseMobile} />
          <aside className="relative z-10 h-full w-64">{navContent}</aside>
        </div>
      )}
    </>
  );
}
