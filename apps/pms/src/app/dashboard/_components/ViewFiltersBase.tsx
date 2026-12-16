"use client";

import { useId, type ReactNode } from "react";
import { useModalFocus } from "./useModalFocus";

type ViewFiltersActionsBarProps = {
  appliedFilterCount: number;
  onOpen: () => void;
  onClear: () => void;
  children?: ReactNode;
};

type ViewFiltersModalProps = {
  title: string;
  open: boolean;
  onClose: () => void;
  onApply: () => void;
  onClear: () => void;
  children: ReactNode;
};

export const viewFiltersFieldClassName = "pms-field-input";

export function ViewFiltersActionsBar({
  appliedFilterCount,
  onOpen,
  onClear,
  children,
}: ViewFiltersActionsBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1 basis-[16rem]">{children}</div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onOpen}
          className="pms-button-secondary pms-button-sm"
        >
          Filtrar dados{appliedFilterCount ? ` (${appliedFilterCount})` : ""}
        </button>

        {appliedFilterCount ? (
          <button
            type="button"
            onClick={onClear}
            className="pms-button-quiet pms-button-sm"
          >
            Limpar filtros
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function ViewFiltersModal({
  title,
  open,
  onClose,
  onApply,
  onClear,
  children,
}: ViewFiltersModalProps) {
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
      <section className="pms-dialog">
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

        {children}

        <footer className="pms-dialog-footer">
          <button
            type="button"
            onClick={onClear}
            className="pms-button-secondary"
          >
            Limpar
          </button>

          <button
            type="button"
            onClick={onApply}
            className="pms-button-primary"
          >
            Aplicar filtros
          </button>
        </footer>
      </section>
    </div>
  );
}
