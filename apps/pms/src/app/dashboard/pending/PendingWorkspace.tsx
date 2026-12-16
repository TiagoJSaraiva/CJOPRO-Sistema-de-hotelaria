"use client";
import { HotelInstant } from "../_components/HotelTimeZone";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  OperationalPendingList,
  OperationalPending,
  OperationalPendingAction,
} from "@hotel/shared";
const statusLabels = {
  open: "Aberta",
  claimed: "Assumida",
  resolved: "Resolvida",
};
const severityLabels = {
  info: "Informação",
  warning: "Atenção",
  critical: "Crítica",
};
const severityBorder = {
  info: "border-l-info",
  warning: "border-l-warn",
  critical: "border-l-danger",
};
const kinds = {
  guest_balance: "Saldo de hóspede",
  critical_stock: "Estoque crítico",
  agreement_expiry: "Acordo vencendo",
  pending_settlement: "Apuração pendente",
  sla_response: "SLA de resposta",
  sla_resolution: "SLA de resolução",
  preventive_deferred: "Preventiva adiada",
  contract_expiry: "Contrato vencendo",
  warranty_expiry: "Garantia vencendo",
  governance_departure_review: "Conferência de saída",
  governance_cleaning: "Limpeza pendente",
  governance_inspection: "Inspeção pendente",
  governance_maintenance: "Retido pela manutenção",
  governance_replenishment: "Reposição pendente",
  governance_minibar: "Divergência de frigobar",
  governance_relocation: "Reserva afetada",
  expired_lot: "Lote vencido",
  expiring_lot: "Lote próximo do vencimento",
  replenishment: "Reposição pendente",
  procurement_invoice: "Nota ou conta de fornecedor",
  cash_session: "Sessão de caixa",
  daily_close: "Fechamento diário",
  partner_dispute: "Contestação de parceiro",
  organization_conflict: "Divergência cadastral",
};
export function PendingCards({
  data,
  query = "",
  disabled = false,
}: {
  data: OperationalPendingList;
  query?: string;
  disabled?: boolean;
}) {
  const params = new URLSearchParams(query);
  return (
    <section
      aria-label="Resumo de pendências do hotel ativo"
      data-usage-guide="pending-summary"
    >
      <p className="pms-panel-description mb-3">
        Totais do hotel ativo para sua conta. Os filtros da lista não alteram
        estes números.
      </p>
      <div className="pms-auto-grid gap-3 [--pms-grid-min:10rem]">
        {(["open", "claimed", "resolved", "unread"] as const).map((key) => {
          const active =
            key === "unread"
              ? params.get("read") === "unread"
              : params.get("status") === key;
          return (
            <Link
              key={key}
              className={`pms-kpi text-inherit no-underline transition-colors hover:border-lobby ${active ? "border-lobby bg-lobby-soft" : ""}`}
              href={`/dashboard/pending?${key === "unread" ? "read=unread" : "status=" + key}`}
              aria-current={active ? "page" : undefined}
              aria-disabled={disabled || undefined}
              onClick={(event) => {
                if (disabled) event.preventDefault();
              }}
            >
              <span className="pms-kpi-label">
                {key === "unread" ? "Não lidas" : statusLabels[key]}
              </span>
              <strong className="pms-kpi-value">{data.summary[key]}</strong>
              {active && (
                <span className="pms-kpi-detail font-medium text-lobby">
                  Filtro aplicado
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
export function PendingWorkspace({
  initial,
  userId,
  initialQuery = "",
}: {
  initial: OperationalPendingList;
  userId: string;
  initialQuery?: string;
}) {
  const router = useRouter();
  const [navigating, startTransition] = useTransition();
  const actionInFlight = useRef(false);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const data = initial;
  const [acting, setActing] = useState(false),
    [message, setMessage] = useState("");
  const [destination, setDestination] = useState<string | null>(null);
  const busy = acting || navigating;
  useEffect(() => {
    if (message && !busy) statusRef.current?.focus({ preventScroll: true });
  }, [message, busy, initial]);
  function navigate(nextQuery: string) {
    setMessage("");
    setDestination(null);
    startTransition(() =>
      router.push(`/dashboard/pending${nextQuery ? "?" + nextQuery : ""}`),
    );
  }
  async function act(
    body: OperationalPendingAction | { action: "reconcile" },
    href?: string,
  ) {
    if (actionInFlight.current || navigating) return;
    actionInFlight.current = true;
    setActing(true);
    setMessage("");
    setDestination(null);
    try {
      const response = await fetch("/api/operational-pending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await response.json();
      if (!response.ok) {
        startTransition(() => router.refresh());
        throw new Error(payload.message || "Falha ao atualizar.");
      }
      if (href) {
        window.location.assign(href);
        return;
      }
      startTransition(() => router.refresh());
      const target =
        body.action === "claim"
          ? "claimed"
          : body.action === "release"
            ? "open"
            : null;
      const excluded =
        target &&
        ((params.has("status") && params.get("status") !== target) ||
          (body.action === "claim" &&
            params.get("assignee") === "unassigned") ||
          (body.action === "release" && params.get("assignee") === "me"));
      if (excluded) {
        setMessage(
          body.action === "claim"
            ? "Pendência assumida. Ela saiu da lista porque não corresponde aos filtros aplicados."
            : "Pendência devolvida à fila. Ela saiu da lista porque não corresponde aos filtros aplicados.",
        );
        setDestination(`status=${target}`);
      } else if (
        (body.action === "read" && params.get("read") === "unread") ||
        (body.action === "unread" && params.get("read") === "read")
      ) {
        setMessage(
          "Leitura atualizada. Os itens alterados saíram da lista porque não correspondem ao filtro de leitura.",
        );
        setDestination(body.action === "read" ? "read=read" : "read=unread");
      } else setMessage("Pendências atualizadas.");
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Falha na operação.");
    } finally {
      actionInFlight.current = false;
      setActing(false);
    }
  }
  const params = new URLSearchParams(initialQuery),
    page = Number(params.get("page") || 1);
  function read(item: OperationalPending, href?: string) {
    void act({ ids: [item.id], action: "read" }, href);
  }
  return (
    <div className="pms-stack" aria-busy={busy}>
      <PendingCards data={data} query={initialQuery} disabled={busy} />
      <form
        key={initialQuery}
        data-usage-guide="pending-filters"
        className="pms-surface-card pms-auto-grid items-end gap-3 [--pms-grid-min:12rem]"
        onSubmit={(event) => {
          event.preventDefault();
          const filters = new URLSearchParams();
          new FormData(event.currentTarget).forEach((value, key) => {
            if (value) filters.set(key, String(value));
          });
          navigate(filters.toString());
        }}
      >
        <label className="pms-field">
          Origem
          <select
            name="source"
            defaultValue={params.get("source") || ""}
            className="pms-field-input"
          >
            <option value="">Todas</option>
            <option value="maintenance">Manutenção</option>
            <option value="consumption">Consumo</option>
            <option value="governance">Governança</option>
            <option value="inventory">Estoque</option>
            <option value="procurement">Compras</option>
            <option value="cash">Caixa</option>
            <option value="partner">Parceiros</option>
          </select>
        </label>
        <label className="pms-field">
          Tipo
          <select
            name="kind"
            defaultValue={params.get("kind") || ""}
            className="pms-field-input"
          >
            <option value="">Todos</option>
            {Object.entries(kinds).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="pms-field">
          Prioridade
          <select
            name="severity"
            defaultValue={params.get("severity") || ""}
            className="pms-field-input"
          >
            <option value="">Todas</option>
            {Object.entries(severityLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="pms-field">
          Situação
          <select
            name="status"
            defaultValue={params.get("status") || ""}
            className="pms-field-input"
          >
            <option value="">Todas</option>
            {Object.entries(statusLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="pms-field">
          Responsável
          <select
            name="assignee"
            defaultValue={params.get("assignee") || ""}
            className="pms-field-input"
          >
            <option value="">Todos</option>
            <option value="me">Minhas pendências</option>
            <option value="unassigned">Sem responsável</option>
          </select>
        </label>
        <label className="pms-field">
          Minha leitura
          <select
            name="read"
            defaultValue={params.get("read") || ""}
            className="pms-field-input"
          >
            <option value="">Todas</option>
            <option value="read">Lidas</option>
            <option value="unread">Não lidas</option>
          </select>
        </label>
        <button disabled={busy} className="pms-button-secondary pms-button-sm">
          Aplicar filtros
        </button>
      </form>
      <section
        className="pms-surface-card flex flex-wrap items-center justify-between gap-3"
        data-usage-guide="pending-sync"
      >
        <p className="pms-status-muted">
          Última atualização:{" "}
          {data.sync.last_success_at ? (
            <HotelInstant value={data.sync.last_success_at} />
          ) : (
            "Ainda não executada"
          )}
        </p>
        {data.sync.error_message && (
          <p role="alert" className="pms-alert-error basis-full">
            {data.sync.error_message}
          </p>
        )}
        <button
          disabled={busy}
          onClick={() => void act({ action: "reconcile" })}
          className="pms-button-primary pms-button-sm"
        >
          Atualizar pendências
        </button>
      </section>
      <p
        ref={statusRef}
        tabIndex={-1}
        role="status"
        aria-live="polite"
        className={message ? "pms-status-info" : "m-0"}
      >
        {message}
        {destination && (
          <>
            {" "}
            <Link
              className="pms-link"
              href={`/dashboard/pending?${destination}`}
            >
              Abrir fila de destino
            </Link>
          </>
        )}
      </p>
      <button
        type="button"
        disabled={busy || !data.items.length}
        onClick={() =>
          void act({ ids: data.items.map((item) => item.id), action: "read" })
        }
        className="pms-button-secondary pms-button-sm justify-self-start"
      >
        Marcar esta página como lida
      </button>
      <div className="grid gap-3" data-usage-guide="pending-items">
        {data.items.map((item) => (
          <article
            key={item.id}
            className={`pms-surface-card grid gap-2 border-l-4 ${severityBorder[item.severity]}`}
          >
            <h2 className="pms-panel-title">{item.title}</h2>
            <p className="m-0 text-sm text-ink-muted">
              <span className="font-semibold text-ink">
                {severityLabels[item.severity]}
              </span>{" "}
              · {statusLabels[item.status]} ·{" "}
              {item.read ? "Lida por você" : "Não lida"}
            </p>
            <p className="m-0 text-sm">
              Responsável: {item.assignee_name || "Sem responsável"}
            </p>
            {item.resolution_reason && (
              <p className="m-0 text-sm">{item.resolution_reason}</p>
            )}
            <div className="mt-1 flex flex-wrap gap-2">
              <button
                disabled={busy}
                onClick={() => read(item, item.href)}
                className="pms-button-primary pms-button-sm"
              >
                Abrir contexto
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  void act({
                    ids: [item.id],
                    action: item.read ? "unread" : "read",
                  })
                }
                className="pms-button-secondary pms-button-sm"
              >
                {item.read ? "Marcar não lida" : "Marcar lida"}
              </button>
              {item.status === "open" && (
                <button
                  disabled={busy}
                  onClick={() =>
                    void act({
                      ids: [item.id],
                      action: "claim",
                      expected_version: item.version,
                    })
                  }
                  className="pms-button-secondary pms-button-sm"
                >
                  Assumir
                </button>
              )}
              {item.assigned_to === userId && item.status === "claimed" && (
                <button
                  disabled={busy}
                  onClick={() =>
                    void act({
                      ids: [item.id],
                      action: "release",
                      expected_version: item.version,
                    })
                  }
                  className="pms-button-secondary pms-button-sm"
                >
                  Devolver à fila
                </button>
              )}
            </div>
          </article>
        ))}
        {!data.items.length && (
          <p className="pms-empty-state">Nenhuma pendência neste filtro.</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="pms-button-secondary pms-button-sm"
          disabled={busy || page <= 1}
          onClick={() => {
            params.set("page", String(page - 1));
            navigate(params.toString());
          }}
        >
          Anterior
        </button>
        <span className="text-sm text-ink-muted">
          Página {page} · {data.total} resultado(s)
        </span>
        <button
          type="button"
          className="pms-button-secondary pms-button-sm"
          disabled={busy || page * 30 >= data.total}
          onClick={() => {
            params.set("page", String(page + 1));
            navigate(params.toString());
          }}
        >
          Próxima
        </button>
      </div>
    </div>
  );
}
