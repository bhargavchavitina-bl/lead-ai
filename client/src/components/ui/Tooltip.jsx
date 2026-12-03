export function Tooltip({ content, children, position = 'top' }) {
  const posClass =
    position === 'bottom'
      ? 'top-full mt-2 left-1/2 -translate-x-1/2'
      : 'bottom-full mb-2 left-1/2 -translate-x-1/2';

  return (
    <span className="group relative inline-flex items-center">
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute z-40 hidden w-max max-w-xs rounded-md border border-slate-700 bg-[#141d35] px-2.5 py-1 text-xs text-slate-200 shadow-lg group-hover:block group-focus-within:block ${posClass}`}
      >
        {content}
      </span>
    </span>
  );
}
