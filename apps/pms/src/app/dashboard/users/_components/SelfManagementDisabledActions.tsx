"use client";

import { useState } from "react";

type SelfManagementDisabledActionsProps = {
  showEdit: boolean;
  showDelete: boolean;
};

const tooltipMessage =
  "Você não pode gerenciar sua conta por aqui. Vá na página";

export function SelfManagementDisabledActions({
  showEdit,
  showDelete,
}: SelfManagementDisabledActionsProps) {
  const [isHovering, setIsHovering] = useState(false);

  if (!showEdit && !showDelete) {
    return null;
  }

  return (
    <div
      className="relative flex flex-wrap items-center gap-2"
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      aria-label="Ações indisponíveis para a própria conta"
    >
      {showEdit ? (
        <button
          type="button"
          disabled
          className="cursor-not-allowed rounded-control border border-line-strong bg-surface-sunken px-[0.65rem] py-[0.45rem] text-ink-muted opacity-95"
        >
          Editar dados
        </button>
      ) : null}

      {showDelete ? (
        <button
          type="button"
          disabled
          className="cursor-not-allowed rounded-control border border-danger/30 bg-danger-soft px-[0.65rem] py-[0.45rem] text-danger opacity-95"
        >
          Apagar dados
        </button>
      ) : null}

      {isHovering ? (
        <div
          className="absolute right-0 top-[calc(100%+0.5rem)] z-20 max-w-[360px] rounded-[10px] border border-line bg-surface px-[0.7rem] py-[0.55rem] text-[0.9rem] leading-[1.35] text-ink shadow-[0_8px_20px_rgba(15,23,42,0.12)]"
          role="tooltip"
        >
          {tooltipMessage} <strong>Início</strong> para mais opções de
          gerenciamento de conta.
        </div>
      ) : null}
    </div>
  );
}
