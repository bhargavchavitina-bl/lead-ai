import { useMemo, useState } from 'react';
import { Activity, Search } from 'lucide-react';
import { Badge } from '../components/ui/Badge.jsx';
import { Drawer } from '../components/ui/Drawer.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Select } from '../components/ui/Select.jsx';
import { useAppState } from '../context/AppStateContext.jsx';
import { ACTIVITY_TYPES } from '../utils/constants.js';

const STATUS_BADGE = {
  Success: 'success',
  Info: 'cyan',
  Warning: 'warning',
  Error: 'danger',
};

export function ActivityPage({ embedded = false }) {
  const { activityLogs } = useAppState();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activityLogs.filter((log) => {
      if (typeFilter !== 'all' && log.type !== typeFilter) return false;
      if (statusFilter !== 'all' && log.status !== statusFilter) return false;
      if (q) {
        const hay = `${log.action} ${log.lead} ${log.campaign} ${log.agent} ${log.details}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activityLogs, search, typeFilter, statusFilter]);

  const selectedLog = activityLogs.find((l) => l.id === selectedId) || null;

  return (
    <div className="space-y-5">
      {!embedded && (
        <PageHeader
          title="Activity Logs"
          description="Audit autonomous agent runs, task retries, discovery, research, qualification, outreach, and reply events."
          demoLabel={`${filtered.length} Events`}
        />
      )}

      {/* Filter toolbar */}
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-800/90 bg-[#0f1629] p-4 sm:grid-cols-3">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">Search Logs</label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Action, lead, campaign, details..."
              className="w-full rounded-lg border border-slate-800 bg-[#0b1120] py-2 pr-3 pl-8 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500/40 focus:outline-none"
            />
          </div>
        </div>

        <Select
          label="Activity Type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          options={[{ value: 'all', label: 'All Types' }, ...ACTIVITY_TYPES.map((t) => ({ value: t, label: t }))]}
        />

        <Select
          label="Status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'Success', label: 'Success' },
            { value: 'Info', label: 'Info' },
            { value: 'Warning', label: 'Warning' },
            { value: 'Error', label: 'Error' },
          ]}
        />
      </div>

      {/* Activity Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No matching activity events"
          description="Clear search or change activity filters to inspect logs."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-800/90 bg-[#0f1629]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-xs">
              <thead className="border-b border-slate-800 bg-[#0b1120] text-[11px] font-medium text-slate-400">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-3 py-3">Action</th>
                  <th className="px-3 py-3">Agent</th>
                  <th className="px-3 py-3">Lead</th>
                  <th className="px-3 py-3">Campaign</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filtered.map((log) => (
                  <tr
                    key={log.id}
                    onClick={() => setSelectedId(log.id)}
                    className="cursor-pointer transition-colors hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-3 text-slate-400 whitespace-nowrap">{log.timestamp}</td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-slate-100">{log.action}</p>
                      <p className="text-[11px] text-slate-500">{log.type}</p>
                    </td>
                    <td className="px-3 py-3 text-slate-300">{log.agent}</td>
                    <td className="px-3 py-3 text-slate-300">{log.lead}</td>
                    <td className="px-3 py-3 text-slate-300">{log.campaign}</td>
                    <td className="px-3 py-3">
                      <Badge tone={STATUS_BADGE[log.status] || 'neutral'}>{log.status}</Badge>
                    </td>
                    <td className="max-w-[260px] truncate px-4 py-3 text-slate-400">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Details Drawer */}
      <Drawer
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedId(null)}
        title={selectedLog?.action || 'Activity Details'}
        subtitle={selectedLog ? `${selectedLog.type} · ${selectedLog.timestamp}` : ''}
      >
        {selectedLog && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0b1120] p-4">
              <span className="text-slate-400">Execution Status</span>
              <Badge tone={STATUS_BADGE[selectedLog.status] || 'neutral'}>{selectedLog.status}</Badge>
            </div>
            <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-4">
              <p className="text-slate-400">
                Agent: <span className="text-slate-100">{selectedLog.agent}</span>
              </p>
              <p className="text-slate-400">
                Lead: <span className="text-slate-100">{selectedLog.lead}</span>
              </p>
              <p className="text-slate-400">
                Campaign: <span className="text-slate-100">{selectedLog.campaign}</span>
              </p>
            </div>
            <div className="space-y-1.5 rounded-lg border border-slate-800 bg-[#0b1120] p-4">
              <p className="font-semibold text-slate-200">Details</p>
              <p className="leading-relaxed text-slate-300">{selectedLog.details}</p>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
