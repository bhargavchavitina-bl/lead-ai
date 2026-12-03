import { Search } from 'lucide-react';
import { REPLY_CLASSIFICATIONS } from '../../utils/constants.js';
import { Select } from '../ui/Select.jsx';
import { ReplyClassificationBadge } from './ReplyClassificationBadge.jsx';

export function ConversationList({
  conversations = [],
  selectedId,
  onSelect,
  search,
  onSearchChange,
  classificationFilter,
  onClassificationChange,
  viewFilter,
  onViewFilterChange,
}) {
  return (
    <div className="flex h-full flex-col rounded-lg border border-slate-800/90 bg-[#0f1629]">
      <div className="space-y-3 border-b border-slate-800 p-3.5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search conversations..."
            className="w-full rounded-lg border border-slate-800 bg-[#0b1120] py-1.5 pr-3 pl-8 text-xs text-slate-200 placeholder:text-slate-500 focus:border-cyan-500/40 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Select
            value={viewFilter}
            onChange={(e) => onViewFilterChange(e.target.value)}
            options={[
              { value: 'active', label: 'Inbox' },
              { value: 'unread', label: 'Unread Only' },
              { value: 'archived', label: 'Archived' },
            ]}
          />
          <Select
            value={classificationFilter}
            onChange={(e) => onClassificationChange(e.target.value)}
            options={[
              { value: 'all', label: 'All Intent' },
              ...REPLY_CLASSIFICATIONS.map((c) => ({ value: c, label: c })),
            ]}
          />
        </div>
      </div>

      <div className="max-h-[580px] flex-1 divide-y divide-slate-800/70 overflow-y-auto">
        {conversations.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">No matching conversations.</p>
        ) : (
          conversations.map((conv) => {
            const active = conv.id === selectedId;
            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => onSelect(conv)}
                className={`flex w-full flex-col gap-1.5 px-4 py-3 text-left transition-colors hover:bg-slate-800/40 ${
                  active ? 'bg-blue-600/15' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 truncate text-xs font-semibold text-slate-100">
                    {conv.unread && (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-cyan-400" />
                    )}
                    {conv.contactName}
                  </span>
                  <span className="shrink-0 text-[10px] text-slate-500">
                    {conv.updatedAt.slice(5, 16)}
                  </span>
                </div>
                <p className="truncate text-[11px] text-slate-400">{conv.company}</p>
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <ReplyClassificationBadge classification={conv.classification} />
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
