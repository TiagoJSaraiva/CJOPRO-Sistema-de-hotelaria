"use client";

import Link from "next/link";

/**
 * Sem este limite, uma falha ao carregar qualquer tela do painel termina em uma página técnica
 * do Next, sem saída. Não mostra `error.message`, que em produção vem oculta e não ajuda a equipe.
 */
export default function DashboardError({ reset }: { reset: () => void }) {
  return (
    <section className="pms-surface-card grid max-w-[40rem] gap-3" role="alert">
      <h1 className="m-0 text-xl">Não foi possível carregar esta tela</h1>
      <p className="m-0 text-ink-muted">
        Tente de novo. Se o erro continuar, volte ao início e avise o
        responsável pelo sistema.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="pms-button-primary" onClick={reset}>
          Tentar novamente
        </button>
        <Link className="pms-button-secondary" href="/dashboard">
          Voltar ao início
        </Link>
      </div>
    </section>
  );
}
