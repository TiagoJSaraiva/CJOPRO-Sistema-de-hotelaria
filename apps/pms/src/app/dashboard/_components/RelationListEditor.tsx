"use client";

type RelationListItem = {
  id: string;
  primary: string;
  secondary?: string;
};

type RelationListEditorProps = {
  title: string;
  addLabel: string;
  emptyMessage: string;
  items: RelationListItem[];
  onAdd: () => void;
  onRemove: (id: string) => void;
};

export function RelationListEditor({
  title,
  addLabel,
  emptyMessage,
  items,
  onAdd,
  onRemove,
}: RelationListEditorProps) {
  return (
    <section className="grid gap-2 rounded-panel border border-line bg-surface-sunken p-3">
      <strong>{title}</strong>

      {items.length ? (
        <div className="grid gap-1.5">
          {items.map((item) => (
            <article
              key={item.id}
              className="flex items-center justify-between gap-2 rounded-control border border-line-soft bg-surface px-3 py-2"
            >
              <div className="min-w-0">
                <p className="m-0 font-semibold">{item.primary}</p>
                {item.secondary ? (
                  <p className="m-0 text-sm text-ink-muted">{item.secondary}</p>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => onRemove(item.id)}
                className="pms-button-danger pms-button-sm min-h-[2rem] px-2.5"
                aria-label={`Remover ${item.primary}`}
              >
                X
              </button>
            </article>
          ))}
        </div>
      ) : (
        <p className="pms-status-muted">{emptyMessage}</p>
      )}

      <button
        type="button"
        onClick={onAdd}
        className="pms-button-secondary pms-button-sm justify-self-start"
      >
        {addLabel}
      </button>
    </section>
  );
}
