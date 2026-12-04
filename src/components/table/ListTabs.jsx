const COUNT = 'ml-1.5 px-1.5 rounded bg-surface-hi text-[10px] text-subtle'

// The two views of a list, as NetBox has them: the rows (with how many there are) and the filters (with how many are
// set). `tab` is 'results' or 'filters'.
export default function ListTabs({ tab, onTab, total, activeFilters }) {
  const tabs = [
    { key: 'results', label: 'Results', count: total },
    { key: 'filters', label: 'Filters', count: activeFilters },
  ]
  return (
    <div role="tablist" className="flex px-6 border-b border-edge shrink-0">
      {tabs.map(({ key, label, count }) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={tab === key}
          onClick={() => onTab(key)}
          className={[
            'px-3 py-2 text-xs border-b-2 -mb-px transition-colors',
            tab === key ? 'border-brand text-content' : 'border-transparent text-subtle hover:text-content',
          ].join(' ')}
        >
          {label}
          {count > 0 && <span className={COUNT}>{count}</span>}
        </button>
      ))}
    </div>
  )
}
