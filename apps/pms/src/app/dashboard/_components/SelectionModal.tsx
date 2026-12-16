"use client";

import { useId } from "react";
import { useModalFocus } from "./useModalFocus";

type SelectionModalItem = {
  id: string;
  label: string;
  description?: string;
};

type SelectionModalProps = {
  open: boolean;
  title: string;
  items: SelectionModalItem[];
  emptyMessage: string;
  onSelect: (id: string) => void;
  onClose: () => void;
};

export function SelectionModal({
  open,
  title,
  items,
  emptyMessage,
  onSelect,
  onClose,
}: SelectionModalProps) {
  const titleId = useId();
  const dialogRef = useModalFocus<HTMLDivElement>(open, onClose);

  if (!open) {
    return null;
  }

  return (
    <div
      ref={dialogRef}
      className="pms-dialog-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
    >
      <section className="pms-dialog max-w-[39rem]">
        <header className="pms-dialog-header">
          <h3 id={titleId} className="m-0">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="pms-button-quiet pms-button-sm -mr-2 -mt-1"
          >
            Fechar
          </button>
        </header>

        {items.length ? (
          <div className="grid gap-2">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className="pms-choice"
              >
                <strong>{item.label}</strong>
                {item.description ? (
                  <p className="m-0 text-sm text-ink-muted">
                    {item.description}
                  </p>
                ) : null}
              </button>
            ))}
          </div>
        ) : (
          <p className="pms-status-muted">{emptyMessage}</p>
        )}
      </section>
    </div>
  );
}
