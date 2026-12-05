interface Props<T extends string> {
  items: { id: T; label: string }[];
  value: T;
  onChange(id: T): void;
  ariaLabel: string;
}

export function Tabs<T extends string>({ items, value, onChange, ariaLabel }: Props<T>) {
  return (
    <div role="tablist" aria-label={ariaLabel} className="tabs">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          role="tab"
          aria-selected={it.id === value}
          className={it.id === value ? 'tab tab-active' : 'tab'}
          onClick={() => onChange(it.id)}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}
