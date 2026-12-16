"use client";

import {
  HotelInstant,
  useHotelInputInstant,
} from "../../_components/HotelTimeZone";
import type {
  AdminItemResponse,
  AdminMaintenanceOccurrenceDetail,
  AdminMaintenanceReferenceData,
  AdminMaintenanceSupplier,
} from "@hotel/shared";
import {
  maintenanceActions,
  maintenanceActionLabels,
  maintenanceEventLabel,
} from "@hotel/shared";
import {
  MaintenanceDecisionDialog,
  type MaintenanceDecision,
} from "./MaintenanceDecisionDialog";
import { useState } from "react";
import { ContextHelp } from "../../_components/ContextHelp";

const LIFECYCLE_STATUS_LABELS: Record<string, string> = {
  draft: "rascunho",
  submitted: "aguardando aprovação",
  approved: "aprovada",
  rejected: "rejeitada",
  executed: "executada",
  canceled: "cancelada",
};

const LIFECYCLE_OPTION_LABELS: Record<string, string> = {
  repair: "Reparar",
  replace: "Substituir",
  warranty: "Acionar garantia",
};

const SUPPLIER_WORK_LABELS: Record<string, string> = {
  not_sent: "não enviada",
  sent: "enviada",
  accepted: "aceita",
  in_service: "em execução",
  completed: "concluída",
  canceled: "cancelada",
};
const PRIORITY_LABELS: Record<string, string> = {
  low: "Baixa",
  normal: "Normal",
  high: "Alta",
  critical: "Crítica",
};

const LIABILITY_LABELS: Record<string, string> = {
  not_applicable: "Não se aplica",
  not_assessed: "Não avaliada",
  suspected: "Suspeita",
  confirmed: "Confirmada",
  dismissed: "Descartada",
};

const IMPACT_LABELS: Record<string, string> = {
  technical_priority: "Prioridade técnica",
  guest_present: "Hóspede no quarto",
  next_arrival: "Próxima chegada",
  affected_rooms: "Quartos afetados",
  active_block: "Bloqueio ativo",
  impact_duration: "Duração do impacto",
  recurrence: "Recorrência",
};

type Access = {
  canCreate: boolean;
  canTriage: boolean;
  canExecute: boolean;
  canManageBlocks: boolean;
  canInspect: boolean;
  canConfirmLiability: boolean;
  canManageSuppliers: boolean;
  canManageSchedule?: boolean;
  canProposeLifecycle?: boolean;
  canApproveLifecycle?: boolean;
  canConfirmService?: boolean;
};
type Props = {
  initial: AdminMaintenanceOccurrenceDetail;
  referenceData: AdminMaintenanceReferenceData;
  access: Access;
  viewerId?: string;
  suppliers?: AdminMaintenanceSupplier[];
};

const statusLabels: Record<string, string> = {
  reported: "Relatada",
  triaged: "Triada",
  in_progress: "Em andamento",
  awaiting_inspection: "Aguardando inspeção",
  awaiting_liability: "Aguardando apuração",
  resolved: "Resolvida",
  canceled: "Cancelada",
  pending: "Pendente",
  assigned: "Atribuída",
  paused: "Pausada",
  waiting: "Em espera",
  completed: "Concluída",
};

export function MaintenanceOccurrenceWorkspace({
  initial,
  referenceData,
  access,
  suppliers = [],
  viewerId,
}: Props) {
  const [decision, setDecision] = useState<MaintenanceDecision | null>(null);
  const readInstant = useHotelInputInstant();
  const [item, setItem] = useState(initial);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [messageFailed, setMessageFailed] = useState(false);

  async function mutate(
    path: string,
    body: Record<string, unknown> | (() => Record<string, unknown>),
    method: "POST" | "PUT" = "POST",
    successMessage = "Alteração registrada.",
  ) {
    setPending(true);
    setMessage("");
    setMessageFailed(false);
    try {
      const response = await fetch(`/api/maintenance/${path}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(typeof body === "function" ? body() : body),
      });
      const payload = (await response
        .json()
        .catch(
          () => ({}),
        )) as AdminItemResponse<AdminMaintenanceOccurrenceDetail> & {
        message?: string;
      };
      if (response.status === 409) {
        const latest = await fetch(`/api/maintenance/occurrences/${item.id}`)
          .then((result) => (result.ok ? result.json() : null))
          .catch(() => null);
        if (latest?.item) setItem(latest.item);
      }
      if (!response.ok)
        throw new Error(
          payload.message || "Não foi possível concluir a operação.",
        );
      if (payload.item) setItem(payload.item);
      else {
        const latest = await fetch(`/api/maintenance/occurrences/${item.id}`)
          .then((result) => (result.ok ? result.json() : null))
          .catch(() => null);
        if (latest?.item) setItem(latest.item);
      }
      setMessage(successMessage);
      return true;
    } catch (error) {
      setMessageFailed(true);
      setMessage(error instanceof Error ? error.message : "Falha na operação.");
      return false;
    } finally {
      setPending(false);
    }
  }

  async function openAttachment(id: string) {
    const response = await fetch(`/api/maintenance/attachments/${id}/access`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    const payload = (await response.json()) as {
      signed_url?: string;
      message?: string;
    };
    if (payload.signed_url)
      window.open(payload.signed_url, "_blank", "noopener,noreferrer");
    else {
      setMessageFailed(true);
      setMessage(payload.message || "Foto indisponível.");
    }
  }

  async function uploadPhotos(files: File[]) {
    if (!files.length) return;
    setPending(true);
    setMessage("");
    setMessageFailed(false);
    try {
      const intentResponse = await fetch(
        `/api/maintenance/occurrences/${item.id}/attachments/upload-intents`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            files: files.map((file) => ({
              filename: file.name,
              content_type: file.type,
              size_bytes: file.size,
            })),
          }),
        },
      );
      const intents = (await intentResponse.json()) as {
        items?: Array<{ storage_path: string; signed_url: string }>;
        message?: string;
      };
      if (!intentResponse.ok || !intents.items)
        throw new Error(
          intents.message || "Falha ao preparar envio das fotos.",
        );
      const uploaded = await Promise.all(
        files.map(async (file, index) => {
          const intent = intents.items![index]!;
          const response = await fetch(intent.signed_url, {
            method: "PUT",
            headers: { "Content-Type": file.type, "x-upsert": "false" },
            body: file,
          });
          if (!response.ok) throw new Error(`Falha ao enviar ${file.name}.`);
          return {
            storage_path: intent.storage_path,
            filename: file.name,
            content_type: file.type,
            size_bytes: file.size,
          };
        }),
      );
      const finalizeResponse = await fetch(
        `/api/maintenance/occurrences/${item.id}/attachments/finalize`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ files: uploaded }),
        },
      );
      const finalized =
        (await finalizeResponse.json()) as AdminItemResponse<AdminMaintenanceOccurrenceDetail> & {
          message?: string;
        };
      if (!finalizeResponse.ok || !finalized.item)
        throw new Error(finalized.message || "Falha ao confirmar fotos.");
      setItem(finalized.item);
      setMessage("Fotos adicionadas.");
    } catch (error) {
      setMessageFailed(true);
      setMessage(
        error instanceof Error ? error.message : "Falha ao enviar fotos.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-4">
      {decision && (
        <MaintenanceDecisionDialog
          decision={decision}
          occurrenceId={item.id}
          occurrenceCode={item.code}
          referenceData={referenceData}
          submit={mutate}
          close={() => setDecision(null)}
        />
      )}
      <section
        className="grid gap-3 pms-surface-card lg:grid-cols-[2fr_1fr]"
        data-usage-guide="maintenance-occurrence-summary"
      >
        <div>
          <p className="m-0 text-sm text-ink-muted">
            {item.code} · {item.category_name}
          </p>
          <h2 className="my-2 text-xl">
            {item.room_number
              ? `Quarto ${item.room_number}`
              : item.location_name}
          </h2>
          <p className="whitespace-pre-wrap">{item.description}</p>
        </div>
        <dl className="m-0 grid grid-cols-2 gap-2 text-sm">
          <dt>Situação</dt>
          <dd>{statusLabels[item.status] || item.status}</dd>
          <dt>Prioridade</dt>
          <dd>{PRIORITY_LABELS[item.priority] || item.priority}</dd>
          <dt>Impacto operacional</dt>
          <dd>
            {item.impact_score ?? 0}/100 · recomendação{" "}
            {PRIORITY_LABELS[item.recommended_priority || item.priority] ||
              item.recommended_priority ||
              item.priority}
          </dd>
          <dt>Responsabilidade</dt>
          <dd>
            {LIABILITY_LABELS[item.liability_status] || item.liability_status}
          </dd>
          <dt>Estadia</dt>
          <dd>{item.stay_id ? "Vinculada" : "Não vinculada"}</dd>
          <dt>Bloqueio</dt>
          <dd>{item.active_block ? "Ativo" : "Não"}</dd>
          <dt>Origem</dt>
          <dd>{item.preventive_plan_id ? "Preventiva" : "Corretiva"}</dd>
          <dt>SLA de resposta</dt>
          <dd>
            {item.sla_response_due_at ? (
              <HotelInstant value={item.sla_response_due_at} />
            ) : (
              "Não acompanhado"
            )}
          </dd>
          <dt>SLA de resolução</dt>
          <dd>
            {item.sla_resolution_due_at ? (
              <HotelInstant value={item.sla_resolution_due_at} />
            ) : (
              "Não acompanhado"
            )}
          </dd>
        </dl>
      </section>
      {message ? (
        <p
          role={messageFailed ? "alert" : "status"}
          aria-live="polite"
          className={
            messageFailed
              ? "pms-alert-error"
              : "rounded-control bg-info-soft p-3"
          }
        >
          {message}
        </p>
      ) : null}

      <section
        className="pms-surface-card"
        data-usage-guide="maintenance-occurrence-orders"
      >
        <h2 className="pms-panel-title">
          Ordens de trabalho
          <ContextHelp label="Inspeção de ordem">
            Quando uma ordem exige inspeção, sua conclusão fica pendente até a
            revisão por outro usuário autorizado.
          </ContextHelp>
        </h2>
        <div className="grid gap-3">
          {item.work_orders.map((order) => (
            <article
              key={order.id}
              className="rounded-panel border border-line p-4"
            >
              <div className="flex flex-wrap justify-between gap-2">
                <strong>{order.title}</strong>
                <span>{statusLabels[order.status] || order.status}</span>
              </div>
              <p>{order.instructions}</p>
              <p className="text-sm text-ink-muted">
                Responsável: {order.assignee_name || "Não atribuído"} ·
                Inspeção:{" "}
                {order.requires_inspection ? "obrigatória" : "não obrigatória"}
              </p>
              {order.supplier_id ? (
                <p className="text-sm text-ink-muted">
                  Fornecedor: {order.supplier_name || "Vinculado"} · situação
                  externa:{" "}
                  {SUPPLIER_WORK_LABELS[order.supplier_status || ""] ||
                    "não informada"}
                  {order.contract_number
                    ? ` · contrato ${order.contract_number}`
                    : ""}
                </p>
              ) : null}
              {(access.canExecute || access.canManageSuppliers) &&
              order.supplier_id &&
              !["completed", "canceled"].includes(
                order.supplier_status || "",
              ) ? (
                <div className="mb-3 flex flex-wrap gap-2">
                  {order.supplier_status === "sent" ? (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        void mutate(
                          `work-orders/${order.id}/supplier-transition`,
                          {
                            action: "accept",
                            notes:
                              "Aceite do fornecedor registrado pela equipe interna",
                          },
                        )
                      }
                      className="pms-button-secondary pms-button-sm"
                    >
                      Registrar aceite
                    </button>
                  ) : null}
                  {["sent", "accepted"].includes(
                    order.supplier_status || "",
                  ) ? (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        void mutate(
                          `work-orders/${order.id}/supplier-transition`,
                          {
                            action: "start",
                            notes:
                              "Início externo registrado pela equipe interna",
                          },
                        )
                      }
                      className="pms-button-secondary pms-button-sm"
                    >
                      Registrar início externo
                    </button>
                  ) : null}
                  {order.supplier_status === "in_service" ? (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        void mutate(
                          `work-orders/${order.id}/supplier-transition`,
                          {
                            action: "complete",
                            notes:
                              "Conclusão externa informada; ordem interna permanece independente",
                          },
                        )
                      }
                      className="pms-button-secondary pms-button-sm"
                    >
                      Registrar conclusão externa
                    </button>
                  ) : null}
                </div>
              ) : null}
              {access.canManageSuppliers &&
              !order.supplier_id &&
              suppliers.length ? (
                <form
                  className="mb-3 flex flex-wrap items-end gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const data = new FormData(event.currentTarget);
                    void mutate(`work-orders/${order.id}/supplier-transition`, {
                      action: "send",
                      supplier_id: data.get("supplier_id"),
                      contract_id: data.get("contract_id") || null,
                      external_reference: data.get("external_reference"),
                      notes: "Ordem enviada ao fornecedor pela equipe interna",
                    });
                  }}
                >
                  <label className="grid gap-1 text-sm">
                    Fornecedor
                    <select
                      required
                      name="supplier_id"
                      className="pms-field-input"
                    >
                      <option value="">Selecione</option>
                      {suppliers
                        .filter((supplier) => supplier.status === "active")
                        .map((supplier) => (
                          <option key={supplier.id} value={supplier.id}>
                            {supplier.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm">
                    Contrato
                    <select name="contract_id" className="pms-field-input">
                      <option value="">Sem contrato</option>
                      {suppliers.flatMap((supplier) =>
                        (supplier.contracts || [])
                          .filter((contract) => contract.status === "active")
                          .map((contract) => (
                            <option key={contract.id} value={contract.id}>
                              {contract.contract_number}
                            </option>
                          )),
                      )}
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm">
                    Referência externa
                    <input
                      name="external_reference"
                      className="pms-field-input"
                    />
                  </label>
                  <button className="pms-button-secondary pms-button-sm">
                    Enviar ao fornecedor
                  </button>
                </form>
              ) : null}
              {order.checklist?.length ? (
                <fieldset className="my-3 rounded-control border border-line p-3">
                  <legend className="px-1 text-sm font-semibold">
                    Checklist
                  </legend>
                  <div className="grid gap-2">
                    {order.checklist.map((check) => (
                      <label
                        key={check.id}
                        className="flex items-start gap-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(check.completed_at)}
                          disabled={pending || !access.canExecute}
                          onChange={(event) =>
                            void mutate(
                              `work-orders/${order.id}/checklist/${check.id}/complete`,
                              {
                                completed: event.target.checked,
                                notes: event.target.checked
                                  ? "Item conferido na execução"
                                  : "Item reaberto para conferência",
                              },
                            )
                          }
                        />
                        <span>
                          {check.description}
                          {check.is_required ? " *" : ""}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ) : null}
              <div className="flex flex-wrap gap-2">
                {maintenanceActions(
                  order.status,
                  access.canTriage,
                  access.canExecute && order.assigned_to === viewerId,
                ).map((action) => (
                  <button
                    key={action}
                    disabled={pending}
                    className="pms-button-secondary pms-button-sm"
                    onClick={() => {
                      if (action === "start" || action === "resume") {
                        void mutate(`work-orders/${order.id}/transition`, {
                          action,
                        });
                        return;
                      }
                      setDecision({
                        title:
                          action === "assign" && order.assigned_to
                            ? "Reatribuir responsável"
                            : maintenanceActionLabels[action],
                        path: `work-orders/${order.id}/transition`,
                        body: { action },
                        field: "notes",
                        assign: action === "assign",
                        wait: action === "wait",
                        diagnose: action === "complete",
                      });
                    }}
                  >
                    {action === "assign" && order.assigned_to
                      ? "Reatribuir responsável"
                      : maintenanceActionLabels[action]}
                  </button>
                ))}
                {access.canInspect &&
                  order.status === "awaiting_inspection" &&
                  order.assigned_to !== viewerId &&
                  (["approved", "rejected"] as const).map((result) => (
                    <button
                      key={result}
                      disabled={pending}
                      className="pms-button-secondary pms-button-sm"
                      onClick={() =>
                        setDecision({
                          title:
                            result === "approved"
                              ? "Aprovar inspeção"
                              : "Reprovar inspeção",
                          path: `work-orders/${order.id}/inspect`,
                          body: { result },
                          field: "notes",
                        })
                      }
                    >
                      {result === "approved"
                        ? "Aprovar inspeção"
                        : "Reprovar inspeção"}
                    </button>
                  ))}
              </div>
              {order.waiting_notes && <p>Espera: {order.waiting_notes}</p>}
              {order.schedule ? (
                <p>
                  Agenda: <HotelInstant value={order.schedule.planned_start} />{" "}
                  · {order.schedule.estimated_minutes} min · acesso{" "}
                  {order.schedule.access_kind}
                </p>
              ) : null}
              {order.waiting_episode ? (
                <form
                  className="my-3 grid gap-2 rounded-control bg-warn-soft p-3 sm:grid-cols-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const data = new FormData(event.currentTarget);
                    void mutate(
                      `work-orders/${order.id}/waiting-follow-ups`,
                      () => ({
                        notes: data.get("notes"),
                        next_follow_up_at: readInstant(
                          data.get("next_follow_up_at"),
                        ),
                        expected_version: order.waiting_episode!.version,
                      }),
                    );
                  }}
                >
                  <p className="col-span-full m-0 text-sm">
                    Desbloqueio: {order.waiting_episode.owner_name} · cobrar em{" "}
                    <HotelInstant
                      value={order.waiting_episode.next_follow_up_at}
                    />
                  </p>
                  <input
                    className="pms-field-input"
                    required
                    minLength={3}
                    name="notes"
                    placeholder="Contato e resposta"
                  />
                  <input
                    className="pms-field-input"
                    required
                    name="next_follow_up_at"
                    type="datetime-local"
                  />
                  <button
                    disabled={pending}
                    className="pms-button-secondary pms-button-sm"
                  >
                    Registrar cobrança
                  </button>
                </form>
              ) : null}
              {access.canManageSchedule ? (
                <form
                  className="my-3 grid gap-2 rounded-control bg-surface-sunken p-3 sm:grid-cols-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const data = new FormData(event.currentTarget);
                    void mutate(
                      `work-orders/${order.id}/service-communications`,
                      () => ({
                        audience: data.get("audience"),
                        channel: data.get("channel"),
                        promised_at: readInstant(data.get("promised_at")),
                        notes: data.get("notes"),
                      }),
                    );
                  }}
                >
                  <select className="pms-field-input" name="audience">
                    <option value="front_desk">Recepção</option>
                    <option value="guest">Hóspede</option>
                    <option value="requester">Solicitante</option>
                    <option value="internal">Interno</option>
                  </select>
                  <select className="pms-field-input" name="channel">
                    <option value="in_person">Presencial</option>
                    <option value="phone">Telefone</option>
                    <option value="message">Mensagem</option>
                    <option value="other">Outro</option>
                  </select>
                  <input
                    className="pms-field-input"
                    required
                    name="promised_at"
                    type="datetime-local"
                  />
                  <input
                    className="pms-field-input"
                    required
                    minLength={3}
                    name="notes"
                    placeholder="Previsão comunicada"
                  />
                  <button
                    disabled={pending}
                    className="pms-button-secondary pms-button-sm sm:col-span-4"
                  >
                    Registrar previsão
                  </button>
                </form>
              ) : null}
              {access.canConfirmService ? (
                <form
                  className="my-3 flex flex-wrap gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const data = new FormData(event.currentTarget);
                    void mutate(
                      `work-orders/${order.id}/service-confirmations`,
                      { result: data.get("result"), notes: data.get("notes") },
                    );
                  }}
                >
                  <select className="pms-field-input" name="result">
                    <option value="arrived">Presença confirmada</option>
                    <option value="access_obtained">Acesso obtido</option>
                    <option value="provider_absent">Prestador ausente</option>
                    <option value="access_denied">Acesso negado</option>
                  </select>
                  <input
                    className="pms-field-input"
                    required
                    minLength={3}
                    name="notes"
                    placeholder="Observação da recepção"
                  />
                  <button
                    disabled={pending}
                    className="pms-button-secondary pms-button-sm"
                  >
                    Confirmar atendimento
                  </button>
                </form>
              ) : null}
              {order.diagnosis && <p>Diagnóstico: {order.diagnosis}</p>}
              {order.resolution_notes && (
                <p>Serviço / decisão: {order.resolution_notes}</p>
              )}
            </article>
          ))}
        </div>
        {access.canTriage ? (
          <form
            className="mt-4 grid gap-3 rounded-control bg-surface-sunken p-4 sm:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              void mutate(`occurrences/${item.id}/work-orders`, {
                title: data.get("title"),
                instructions: data.get("instructions"),
                assigned_to: data.get("assigned_to") || null,
                priority: data.get("priority"),
                requires_inspection: data.get("requires_inspection") === "on",
              });
            }}
          >
            <h3 className="col-span-full m-0">Nova ordem</h3>
            <input
              name="title"
              required
              minLength={3}
              placeholder="Título"
              className="pms-field-input"
            />
            <textarea
              name="instructions"
              required
              minLength={3}
              placeholder="Instruções"
              className="pms-field-input"
            />
            <select
              name="assigned_to"
              aria-label="Responsável pela nova ordem"
              className="pms-field-input"
            >
              <option value="">Sem responsável</option>
              {referenceData.assignable_users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </select>
            <select
              name="priority"
              aria-label="Prioridade da nova ordem"
              defaultValue={item.priority}
              className="pms-field-input"
            >
              <option value="low">Baixa</option>
              <option value="normal">Normal</option>
              <option value="high">Alta</option>
              <option value="critical">Crítica</option>
            </select>
            <label>
              <input type="checkbox" name="requires_inspection" /> Exigir
              inspeção
            </label>
            <button
              disabled={pending}
              className="pms-button-primary pms-button-sm"
            >
              Criar ordem
            </button>
          </form>
        ) : null}
      </section>

      <section
        className="pms-surface-card"
        data-usage-guide="maintenance-occurrence-quality"
      >
        <h2 className="pms-panel-title">
          Impacto, reincidência e ciclo de vida
        </h2>
        <p>
          Score operacional: <strong>{item.impact_score ?? 0}/100</strong> ·
          recomendação {item.recommended_priority || item.priority}. A
          prioridade técnica só muda por uma decisão justificada.
        </p>
        {item.impact_components?.length ? (
          <ul>
            {item.impact_components.map((component) => (
              <li key={component.key}>
                {IMPACT_LABELS[component.key] || component.key}: +
                {component.points}
              </li>
            ))}
          </ul>
        ) : null}
        <p>
          {item.recurrent
            ? "Reincidência ativa: revisar reparos, custos e indisponibilidade do grupo."
            : "Nenhuma reincidência ativa identificada."}
        </p>
        {item.recurrence?.active &&
        item.recurrence.group_id &&
        access.canTriage ? (
          <form
            className="mb-3 flex flex-wrap gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              void mutate(
                `recurrence-groups/${item.recurrence!.group_id}/actions`,
                { action: "false_positive", reason: data.get("reason") },
              );
            }}
          >
            <input
              className="pms-field-input"
              required
              minLength={3}
              name="reason"
              placeholder="Motivo da correção da associação"
            />
            <button
              disabled={pending}
              className="pms-button-secondary pms-button-sm"
            >
              Marcar falso positivo
            </button>
          </form>
        ) : null}
        {access.canManageSchedule ? (
          <form
            className="grid gap-2 rounded-control bg-surface-sunken p-3 sm:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              void mutate(
                `occurrences/${item.id}/affected-rooms`,
                {
                  room_ids: data.getAll("room_ids"),
                  reason: data.get("reason"),
                },
                "PUT",
              );
            }}
          >
            <fieldset className="grid max-h-40 gap-1 overflow-auto">
              <legend>Quartos afetados confirmados</legend>
              {referenceData.rooms.map((room) => (
                <label key={room.id}>
                  <input
                    type="checkbox"
                    name="room_ids"
                    value={room.id}
                    defaultChecked={item.affected_rooms?.some(
                      (entry) => entry.room_id === room.id,
                    )}
                  />{" "}
                  Quarto {room.room_number}
                </label>
              ))}
            </fieldset>
            <label className="grid gap-1">
              Motivo da seleção
              <textarea
                className="pms-field-input"
                required
                minLength={3}
                name="reason"
              />
            </label>
            <button
              disabled={pending}
              className="pms-button-secondary pms-button-sm sm:col-span-2"
            >
              Confirmar quartos e impacto
            </button>
          </form>
        ) : null}
        {item.lifecycle_decisions?.length ? (
          <div className="my-3 grid gap-2">
            {item.lifecycle_decisions.map((entry, index) => {
              const options = Array.isArray(entry.options)
                ? (entry.options as Array<Record<string, unknown>>)
                : [];
              return (
                <article
                  key={String(entry.id || index)}
                  className="rounded-control border border-line p-3"
                >
                  <strong>
                    Avaliação:{" "}
                    {LIFECYCLE_STATUS_LABELS[String(entry.status)] ||
                      "situação desconhecida"}
                  </strong>
                  <p>
                    Recomendação:{" "}
                    {LIFECYCLE_OPTION_LABELS[String(entry.recommendation)] ||
                      "não informada"}
                  </p>
                  {options.map((option) => (
                    <p key={String(option.id)}>
                      •{" "}
                      {LIFECYCLE_OPTION_LABELS[String(option.kind)] ||
                        "Alternativa"}{" "}
                      · R$ {Number(option.estimated_cost || 0).toFixed(2)} ·{" "}
                      {String(option.estimated_downtime_hours)} h
                    </p>
                  ))}
                  {access.canProposeLifecycle && entry.status === "draft" ? (
                    <button
                      disabled={pending}
                      className="pms-button-secondary pms-button-sm"
                      onClick={() =>
                        void mutate(
                          `lifecycle-decisions/${String(entry.id)}/actions`,
                          {
                            action: "submit",
                            expected_version: Number(entry.version),
                            reason:
                              "Avaliação revisada e enviada para aprovação",
                          },
                        )
                      }
                    >
                      Enviar para aprovação
                    </button>
                  ) : null}
                  {access.canApproveLifecycle &&
                  entry.status === "submitted" ? (
                    <form
                      className="flex flex-wrap gap-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        const data = new FormData(event.currentTarget);
                        void mutate(
                          `lifecycle-decisions/${String(entry.id)}/actions`,
                          {
                            action: "approve",
                            expected_version: Number(entry.version),
                            selected_option_id: data.get("selected_option_id"),
                            reason: data.get("reason"),
                          },
                        );
                      }}
                    >
                      <select
                        required
                        name="selected_option_id"
                        className="pms-field-input"
                      >
                        <option value="">Alternativa aprovada</option>
                        {options.map((option) => (
                          <option
                            key={String(option.id)}
                            value={String(option.id)}
                          >
                            {LIFECYCLE_OPTION_LABELS[String(option.kind)] ||
                              "Alternativa"}
                          </option>
                        ))}
                      </select>
                      <input
                        required
                        minLength={3}
                        name="reason"
                        className="pms-field-input"
                        placeholder="Motivo da aprovação"
                      />
                      <button
                        disabled={pending}
                        className="pms-button-secondary pms-button-sm"
                      >
                        Aprovar decisão operacional
                      </button>
                    </form>
                  ) : null}
                </article>
              );
            })}
          </div>
        ) : null}
        {access.canProposeLifecycle ? (
          <form
            className="grid gap-2 rounded-control bg-info-soft p-3"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const option = (kind: string) => ({
                kind,
                estimated_cost: Number(data.get(`${kind}_cost`)),
                estimated_downtime_hours: Number(data.get(`${kind}_hours`)),
                risks: data.get(`${kind}_risks`),
                benefits: data.get(`${kind}_benefits`),
                justification: data.get(`${kind}_justification`),
              });
              void mutate(`occurrences/${item.id}/lifecycle-decisions`, {
                recommendation: data.get("recommendation"),
                options: [option("repair"), option("replace")],
              });
            }}
          >
            <h3 className="m-0">Comparar reparar e substituir</h3>
            <label className="pms-field">
              <span>Recomendação operacional</span>
              <select name="recommendation" className="pms-field-input">
                <option value="repair">Reparar</option>
                <option value="replace">Substituir</option>
                <option value="warranty">Acionar garantia</option>
              </select>
            </label>
            {(["repair", "replace"] as const).map((kind) => (
              <fieldset
                key={kind}
                className="grid gap-2 rounded-control border border-line p-3 sm:grid-cols-2"
              >
                <legend>{kind === "repair" ? "Reparo" : "Substituição"}</legend>
                <input
                  required
                  min="0"
                  step="0.01"
                  type="number"
                  name={`${kind}_cost`}
                  className="pms-field-input"
                  placeholder="Custo estimado"
                />
                <input
                  required
                  min="0"
                  type="number"
                  name={`${kind}_hours`}
                  className="pms-field-input"
                  placeholder="Indisponibilidade em horas"
                />
                <input
                  required
                  minLength={3}
                  name={`${kind}_risks`}
                  className="pms-field-input"
                  placeholder="Riscos"
                />
                <input
                  required
                  minLength={3}
                  name={`${kind}_benefits`}
                  className="pms-field-input"
                  placeholder="Benefícios"
                />
                <textarea
                  required
                  minLength={3}
                  name={`${kind}_justification`}
                  className="pms-field-input sm:col-span-2"
                  placeholder="Justificativa"
                />
              </fieldset>
            ))}
            <button
              disabled={pending}
              className="pms-button-secondary pms-button-sm"
            >
              Criar avaliação
            </button>
          </form>
        ) : null}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section
          className="pms-surface-card"
          data-usage-guide="maintenance-occurrence-block"
        >
          <h2 className="pms-panel-title">
            Bloqueio do quarto
            <ContextHelp label="Bloqueio do quarto">
              O bloqueio efetivo impede novas reservas e só termina com uma
              liberação explícita. A data final planejada não libera o quarto
              automaticamente.
            </ContextHelp>
          </h2>
          {item.room_blocks.map((block) => (
            <div
              key={block.id}
              className="mb-3 rounded-control border border-line p-3"
            >
              {block.start_date} a {block.planned_end_date}
              {block.is_overdue ? " · atrasado" : ""}
              {!block.released_at && access.canManageBlocks ? (
                <form
                  className="mt-2 grid gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const data = new FormData(event.currentTarget);
                    void mutate(
                      `room-blocks/${block.id}/release`,
                      { reason: data.get("reason") },
                      "POST",
                      "Bloqueio liberado. A inspeção final da governança foi criada; o quarto ainda não está pronto.",
                    );
                  }}
                >
                  <label className="pms-field">
                    Justificativa da liberação técnica
                    <textarea
                      name="reason"
                      minLength={3}
                      maxLength={1000}
                      required
                      className="pms-field-input"
                    />
                  </label>
                  <p className="text-sm text-ink-muted">
                    A liberação técnica cria a inspeção final da governança; o
                    quarto ainda não fica pronto para hóspedes.
                  </p>
                  <button
                    disabled={pending}
                    className="pms-button-primary justify-self-start"
                  >
                    Liberar para inspeção da governança
                  </button>
                </form>
              ) : null}
            </div>
          ))}
          {access.canManageBlocks && item.room_id && !item.active_block ? (
            <form
              className="grid gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void mutate(`occurrences/${item.id}/room-blocks`, {
                  start_date: data.get("start_date"),
                  end_date: data.get("end_date"),
                  conflict_acknowledgement: data.get(
                    "conflict_acknowledgement",
                  ),
                });
              }}
            >
              <label className="pms-field">
                Início do bloqueio
                <input
                  name="start_date"
                  type="date"
                  required
                  className="pms-field-input"
                />
              </label>
              <label className="pms-field">
                Fim previsto do bloqueio
                <input
                  name="end_date"
                  type="date"
                  required
                  className="pms-field-input"
                />
              </label>
              <textarea
                name="conflict_acknowledgement"
                placeholder="Justificativa se houver conflitos"
                className="pms-field-input"
              />
              <button
                disabled={pending}
                className="pms-button-primary pms-button-sm"
              >
                Bloquear quarto
              </button>
            </form>
          ) : null}
        </section>
        <section
          className="pms-surface-card"
          data-usage-guide="maintenance-occurrence-liability"
        >
          <h2 className="pms-panel-title">
            Responsabilidade
            <ContextHelp label="Apuração de responsabilidade">
              Uma suspeita não é uma cobrança. A responsabilidade deve ser
              confirmada ou descartada por um usuário autorizado após a
              apuração.
            </ContextHelp>
          </h2>
          <p>{item.liability_notes || "Sem observações."}</p>
          {access.canTriage &&
          item.kind === "damage" &&
          item.liability_status === "not_assessed" ? (
            <button
              disabled={pending}
              onClick={() =>
                mutate(`occurrences/${item.id}/liability/suspect`, {
                  party: "guest",
                  notes: "Responsabilidade requer apuração",
                })
              }
              className="pms-button-secondary pms-button-sm"
            >
              Marcar suspeita
            </button>
          ) : null}
          {access.canConfirmLiability &&
          item.liability_status === "suspected" ? (
            <div className="flex gap-2">
              <button
                disabled={pending}
                onClick={() =>
                  mutate(`occurrences/${item.id}/liability/decide`, {
                    decision: "confirmed",
                    party: item.suspected_party || "guest",
                    notes: "Responsabilidade confirmada após apuração",
                  })
                }
                className="pms-button-secondary pms-button-sm"
              >
                Confirmar
              </button>
              <button
                disabled={pending}
                onClick={() =>
                  mutate(`occurrences/${item.id}/liability/decide`, {
                    decision: "dismissed",
                    notes: "Responsabilidade descartada após apuração",
                  })
                }
                className="pms-button-secondary pms-button-sm"
              >
                Descartar
              </button>
            </div>
          ) : null}
        </section>
      </div>

      <section
        className="pms-surface-card"
        data-usage-guide="maintenance-occurrence-evidence"
      >
        <h2 className="pms-panel-title">Fotos</h2>
        <div className="flex flex-wrap gap-2">
          {item.attachments.length ? (
            item.attachments.map((attachment) => (
              <span key={attachment.id} className="inline-flex gap-1">
                <button
                  onClick={() => openAttachment(attachment.id)}
                  className="pms-button-secondary pms-button-sm"
                >
                  Abrir {attachment.original_filename}
                </button>
                {access.canCreate || access.canTriage ? (
                  <button
                    onClick={() => {
                      const reason = window.prompt(
                        "Informe o motivo da remoção da foto:",
                      );
                      if (reason)
                        void mutate(`attachments/${attachment.id}/remove`, {
                          reason,
                        });
                    }}
                    className="pms-button-danger pms-button-sm"
                  >
                    Remover
                  </button>
                ) : null}
              </span>
            ))
          ) : (
            <p>Nenhuma foto.</p>
          )}
        </div>
        {access.canCreate || access.canTriage || access.canExecute ? (
          <label className="mt-3 grid gap-1 text-sm">
            Adicionar fotos
            <input
              disabled={pending}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(event) =>
                void uploadPhotos(
                  Array.from(event.target.files || []).slice(0, 5),
                )
              }
            />
          </label>
        ) : null}
      </section>
      <section
        className="pms-surface-card"
        data-usage-guide="maintenance-occurrence-history"
      >
        <h2 className="pms-panel-title">Comentários e histórico</h2>
        <form
          className="mb-4 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void mutate(`occurrences/${item.id}/comments`, {
              reason: data.get("reason"),
            });
            event.currentTarget.reset();
          }}
        >
          <input
            name="reason"
            required
            minLength={3}
            className="pms-field-input flex-1"
            placeholder="Adicionar comentário"
          />
          <button
            disabled={pending}
            className="pms-button-secondary pms-button-sm"
          >
            Comentar
          </button>
        </form>
        <ol className="grid gap-2">
          {item.events.map((event) => (
            <li key={event.id}>
              <strong>{event.actor_name}</strong> ·{" "}
              {maintenanceEventLabel(event.event_type)}
              {event.message ? ` — ${event.message}` : ""}
            </li>
          ))}
        </ol>
      </section>
      {access.canTriage ? (
        <section className="flex flex-wrap gap-2">
          {["resolved", "canceled"].includes(item.status) ? (
            <button
              disabled={pending}
              onClick={() =>
                setDecision({
                  title: "Reabrir ocorrência",
                  path: `occurrences/${item.id}/reopen`,
                  body: {},
                  field: "reason",
                })
              }
              className="pms-button-secondary pms-button-sm"
            >
              Reabrir
            </button>
          ) : (
            <>
              <button
                disabled={pending}
                onClick={() =>
                  setDecision({
                    title: "Cancelar ocorrência",
                    path: `occurrences/${item.id}/cancel`,
                    body: {},
                    field: "reason",
                  })
                }
                className="pms-button-danger pms-button-sm"
              >
                Cancelar ocorrência
              </button>
              <button
                disabled={pending}
                onClick={() =>
                  setDecision({
                    title: "Vincular ocorrência duplicada",
                    path: `occurrences/${item.id}/duplicate`,
                    body: {},
                    field: "reason",
                    duplicate: true,
                  })
                }
                className="pms-button-secondary pms-button-sm"
              >
                Marcar como duplicada
              </button>
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}
