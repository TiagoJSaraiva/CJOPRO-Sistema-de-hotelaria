import {
  PERMISSIONS,
  type CashRegisterListView,
  type CashSessionView,
  type DailyCloseView,
} from "@hotel/shared";
import { DashboardAccessDeniedCard } from "../_components/DashboardAccessDeniedCard";
import { DashboardEntityPageShell } from "../_components/DashboardEntityPageShell";
import type { UsageGuideDefinition } from "../_components/UsageGuide";
import { getUserFromSession } from "../../../lib/auth";
import { whenForbidden } from "../../../lib/whenForbidden";
import { requestOperationsFinanceEndpoint } from "../../../lib/adminApi";
import { paymentMethodLabel } from "../reservations/_components/OperationalPanelPrimitives";
import {
  approveDailyCloseAction,
  countCashSessionAction,
  decideCashDifferenceAction,
  openCashSessionAction,
  postCashMovementAction,
  adoptCashTransactionAction,
  prepareDailyCloseAction,
} from "./actions";
import { CashRegisterCreateForm } from "./CashRegisterCreateForm";
import {
  cashMovementLabel,
  cashOutcome,
  cashSessionStatusLabel,
  dailyCloseStatusLabel,
} from "./cashLabels";
import { findOwnOpenCashSession } from "../../../lib/ownCashSession";
const guide: UsageGuideDefinition = {
  id: "cash",
  title: "Caixa e fechamento",
  steps: [
    {
      id: "register",
      target: "cash-registers",
      title: "Abra uma sessão própria",
      description:
        "Cada caixa aceita um único operador até a contagem. Quem recebe em dinheiro precisa da própria sessão aberta, e a nova sessão parte da última contagem.",
    },
    {
      id: "blind",
      target: "cash-count",
      title: "Faça a contagem cega",
      description:
        "O valor esperado só aparece depois do envio; diferenças acima da tolerância aguardam outra pessoa.",
    },
    {
      id: "daily",
      target: "daily-close",
      title: "Feche o dia",
      description:
        "Revise esperado, contado e diferença por sessão, prepare a conferência e peça a aprovação de outra pessoa. Lançamentos tardios aparecem com a data e o fechamento originais: entraram nesta data porque o dia de origem já estava fechado.",
    },
  ],
};
const formatIsoDate = (value: string) => value.split("-").reverse().join("/");
const LATE_POSTING_TYPE = {
  INCOME: "Entrada",
  EXPENSE: "Saída",
  REFUND: "Reembolso",
} as const;
const formatMoney = (value: number | null | undefined, currency: string) =>
  value == null
    ? "protegido"
    : Number(value).toLocaleString("pt-BR", { style: "currency", currency });
const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);
export default async function CashPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; date?: string }>;
}) {
  const user = await getUserFromSession();
  if (!user?.permissions.includes(PERMISSIONS.CASH_MANAGEMENT_READ))
    return (
      <DashboardAccessDeniedCard
        title="Caixa e fechamento"
        message="Sem permissão para consultar o caixa."
      />
    );
  const params = await searchParams;
  const data = await requestOperationsFinanceEndpoint<CashRegisterListView>(
    "cash-registers",
    "GET",
  );
  const date = params.date || data.operational_date;
  const [daily, consumptionPoints] = await Promise.all([
    requestOperationsFinanceEndpoint<DailyCloseView>(
      `daily-close/${date}`,
      "GET",
    ),
    requestOperationsFinanceEndpoint<{
      items: Array<{ id: string; name: string }>;
    }>("consumption-points", "GET").catch(whenForbidden({ items: [] })),
  ]);
  const operate = user.permissions.includes(PERMISSIONS.CASH_REGISTER_OPERATE),
    approve = user.permissions.includes(PERMISSIONS.CASH_DIFFERENCES_APPROVE),
    prepare = user.permissions.includes(PERMISSIONS.DAILY_CLOSE_PREPARE),
    approveDaily = user.permissions.includes(PERMISSIONS.DAILY_CLOSE_APPROVE);
  const outcome = params.status ? cashOutcome(params.status) : null;
  const ownSession = findOwnOpenCashSession(data.registers, user.id);
  return (
    <DashboardEntityPageShell
      title="Caixa e fechamento"
      activeTabKey="cash"
      tabs={[
        {
          key: "cash",
          label: "Operação",
          href: "/dashboard/cash",
          isVisible: true,
        },
      ]}
      usageGuide={guide}
      statusContent={
        outcome ? (
          <p
            className={
              outcome.tone === "error" ? "pms-alert-error" : "pms-alert-success"
            }
            role={outcome.tone === "error" ? "alert" : "status"}
          >
            {outcome.message}
          </p>
        ) : null
      }
    >
      <div className="pms-stack">
        <section className="pms-surface-card" data-usage-guide="cash-registers">
          <h2 className="pms-panel-title">Caixas físicos</h2>
          <p className="text-sm text-ink-muted">
            O cadastro identifica o caixa. O dinheiro entra na abertura da
            sessão como fundo inicial e nos movimentos feitos durante o turno.
          </p>
          <p className="rounded-control bg-surface-sunken p-3 font-medium">
            Cadastrar caixa → abrir sessão → registrar movimentos → contar
            dinheiro → fechar sessão → fechar o dia
          </p>
          {approve ? (
            <CashRegisterCreateForm
              consumptionPoints={consumptionPoints.items}
            />
          ) : null}
          <div className="mt-4 grid gap-3">
            {data.registers.map((r) => (
              <article
                key={r.id}
                className="rounded-control border border-line p-3"
              >
                <strong>{r.name}</strong> · {r.code} · tolerância{" "}
                {Number(r.difference_tolerance).toLocaleString("pt-BR", {
                  style: "currency",
                  currency: r.currency,
                })}
                <p className="text-sm text-ink-muted">
                  {r.kind === "reception"
                    ? "Recepção"
                    : `Ponto de consumo: ${r.consumption_point_name || "não identificado"}`}
                </p>
                {!r.active_session && operate ? (
                  <>
                    {r.last_counted_cash != null ? (
                      <p className="m-0 text-sm text-ink-muted">
                        Última contagem:{" "}
                        {Number(r.last_counted_cash).toLocaleString("pt-BR", {
                          style: "currency",
                          currency: r.currency,
                        })}
                        . A nova sessão parte deste valor.
                      </p>
                    ) : null}
                    <form
                      action={openCashSessionAction}
                      className="mt-2 flex flex-wrap gap-2"
                    >
                      <input type="hidden" name="id" value={r.id} />
                      <label className="pms-field">
                        Fundo inicial
                        <input
                          className="pms-field-input"
                          name="opening_float"
                          type="number"
                          min="0"
                          step="0.01"
                          defaultValue={r.last_counted_cash ?? undefined}
                          required
                        />
                      </label>
                      {r.last_counted_cash != null ? (
                        <label className="pms-field">
                          Justificativa, se o valor mudar
                          <input
                            className="pms-field-input"
                            name="opening_reason"
                            minLength={3}
                          />
                        </label>
                      ) : null}
                      <button className="pms-button-primary self-end">
                        Abrir sessão
                      </button>
                    </form>
                  </>
                ) : null}
                {r.active_session ? (
                  <SessionCard
                    session={r.active_session}
                    operate={operate}
                    approve={approve}
                    currency={r.currency}
                  />
                ) : null}
              </article>
            ))}
          </div>
        </section>
        <section
          id="daily-close"
          className="pms-surface-card grid gap-3"
          data-usage-guide="daily-close"
        >
          <h2 className="pms-panel-title m-0">Fechamento diário</h2>
          <form className="flex flex-wrap items-end gap-2">
            <label className="pms-field">
              Data operacional
              <input
                className="pms-field-input"
                type="date"
                name="date"
                defaultValue={date}
              />
            </label>
            <button className="pms-button-secondary">Consultar</button>
          </form>
          {daily.projection.is_zero_activity ? (
            <p className="pms-status-info font-medium">
              Dia sem movimentação. Confirme as sessões e faça o fechamento
              normalmente para registrar que a operação foi conferida.
            </p>
          ) : null}
          <div className="pms-auto-grid gap-3 [--pms-grid-min:10rem]">
            {[
              ["Receitas", daily.projection.totals.income],
              ["Despesas", daily.projection.totals.expense],
              ["Reembolsos", daily.projection.totals.refund],
            ].map(([label, amount]) => (
              <div
                key={String(label)}
                className="rounded-control bg-surface-sunken px-3 py-2.5"
              >
                <span className="text-sm text-ink-muted">{label}</span>
                <strong className="block text-lg tabular-nums">
                  {Number(amount).toLocaleString("pt-BR", {
                    style: "currency",
                    currency: data.currency,
                  })}
                </strong>
              </div>
            ))}
          </div>
          <h3>Totais por meio de pagamento</h3>
          {daily.projection.transactions.length ? (
            <ul>
              {daily.projection.transactions.map((transaction) => (
                <li key={`${transaction.type}-${transaction.payment_method}`}>
                  {transaction.type === "EXPENSE" ? "Saída" : "Entrada"} ·{" "}
                  {paymentMethodLabel(String(transaction.payment_method))}:{" "}
                  {Number(transaction.amount).toLocaleString("pt-BR", {
                    style: "currency",
                    currency: data.currency,
                  })}{" "}
                  ({transaction.count})
                </li>
              ))}
            </ul>
          ) : (
            <p>Nenhuma transação concluída nesta data.</p>
          )}
          {daily.late_postings?.length ? (
            <>
              <h3>Lançamentos tardios</h3>
              <p>
                Entraram nesta data porque o dia de origem já estava fechado. O
                fechamento original não muda.
              </p>
              <ul aria-label="Lançamentos tardios">
                {daily.late_postings.map((posting) => (
                  <li key={posting.id}>
                    {posting.description || "Lançamento sem descrição"} ·{" "}
                    {LATE_POSTING_TYPE[posting.type] || posting.type} ·{" "}
                    {paymentMethodLabel(String(posting.payment_method))}:{" "}
                    {Number(posting.amount).toLocaleString("pt-BR", {
                      style: "currency",
                      currency: data.currency,
                    })}{" "}
                    · data original{" "}
                    {formatIsoDate(posting.original_business_date)} · fechamento
                    de {formatIsoDate(posting.origin_close_business_date)}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <p>
            {daily.projection.cash_sessions.length} sessão(ões) ·{" "}
            {daily.projection.blockers.length} impedimento(s).
          </p>
          {daily.projection.cash_sessions.length ? (
            <div className="grid gap-2" data-testid="daily-cash-sessions">
              {daily.projection.cash_sessions.map((session) => (
                <article
                  key={session.id}
                  className="rounded-control border border-line p-3"
                >
                  <strong>{session.register_name || "Caixa"}</strong>
                  <p className="m-0 text-sm text-ink-muted">
                    {session.operator_name || "Operador não identificado"} ·{" "}
                    {capitalize(cashSessionStatusLabel(session.status))}
                    {session.closed_by_name
                      ? ` · encerrado por ${session.closed_by_name}`
                      : ""}
                  </p>
                  <p className="mb-0">
                    Esperado:{" "}
                    {formatMoney(
                      session.expected_cash,
                      session.currency || data.currency,
                    )}{" "}
                    · Contado:{" "}
                    {formatMoney(
                      session.counted_cash,
                      session.currency || data.currency,
                    )}{" "}
                    · Diferença:{" "}
                    {formatMoney(
                      session.difference_amount,
                      session.currency || data.currency,
                    )}
                  </p>
                </article>
              ))}
            </div>
          ) : null}
          {daily.projection.blockers.length ? (
            <ul>
              {daily.projection.blockers.map((b, i) => (
                <li key={i}>
                  {b.title}
                  {b.amount != null
                    ? ` Valor: ${Number(b.amount).toLocaleString("pt-BR", {
                        style: "currency",
                        currency: data.currency,
                      })}.`
                    : null}
                  {b.kind === "cash_without_session" && operate ? (
                    ownSession ? (
                      <form
                        action={adoptCashTransactionAction}
                        className="mt-2 flex flex-wrap items-end gap-2"
                      >
                        <input
                          type="hidden"
                          name="record_id"
                          value={b.entity_id}
                        />
                        <label className="pms-field">
                          Justificativa
                          <input
                            className="pms-field-input"
                            name="reason"
                            minLength={3}
                            required
                          />
                        </label>
                        <button type="submit" className="pms-button-secondary">
                          Assumir na minha sessão
                        </button>
                      </form>
                    ) : (
                      <p className="m-0 text-sm text-ink-muted">
                        Quem está com o dinheiro abre a própria sessão para
                        assumi-lo.
                      </p>
                    )
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          {daily.close ? (
            <p className="text-sm text-ink-muted">
              Estado: {dailyCloseStatusLabel(daily.close.status)}
              {daily.close.prepared_by_name
                ? ` · preparado por ${daily.close.prepared_by_name}`
                : ""}
              {daily.close.approved_by_name
                ? ` · aprovado por ${daily.close.approved_by_name}`
                : ""}
            </p>
          ) : null}
          {prepare &&
          (!daily.close ||
            ["open", "rejected"].includes(daily.close.status)) ? (
            <form action={prepareDailyCloseAction}>
              <input type="hidden" name="date" value={date} />
              <input
                type="hidden"
                name="version"
                value={daily.close?.version || 0}
              />
              <button className="pms-button-primary">
                Preparar fechamento
              </button>
            </form>
          ) : null}
          {approveDaily && daily.close?.status === "prepared" ? (
            <form
              action={approveDailyCloseAction}
              className="grid gap-2 md:grid-cols-2"
            >
              <input type="hidden" name="date" value={date} />
              <input type="hidden" name="version" value={daily.close.version} />
              <input
                type="hidden"
                name="fingerprint"
                value={daily.close.fingerprint || ""}
              />
              <label className="pms-field">
                Observação (obrigatória ao devolver)
                <input className="pms-field-input" name="reason" />
              </label>
              <div className="flex items-end gap-2">
                <button
                  className="pms-button-primary"
                  name="action"
                  value="approve"
                >
                  Aprovar e fechar
                </button>
                <button
                  className="pms-button-secondary"
                  name="action"
                  value="reject"
                >
                  Devolver
                </button>
              </div>
            </form>
          ) : null}
        </section>
      </div>
    </DashboardEntityPageShell>
  );
}
function SessionCard({
  session,
  operate,
  approve,
  currency,
}: {
  session: CashSessionView;
  operate: boolean;
  approve: boolean;
  currency: string;
}) {
  return (
    <div
      className="mt-3 rounded-control bg-surface-sunken p-3"
      data-usage-guide="cash-count"
    >
      <p>
        <strong>Sessão {cashSessionStatusLabel(session.status)}</strong>
        {session.operator_name ? ` · operador ${session.operator_name}` : ""}
      </p>
      <p>
        Fundo inicial:{" "}
        {Number(session.opening_float).toLocaleString("pt-BR", {
          style: "currency",
          currency,
        })}
        {session.expected_cash === null
          ? " · valor esperado protegido até a contagem"
          : ` · esperado ${Number(session.expected_cash).toLocaleString(
              "pt-BR",
              {
                style: "currency",
                currency,
              },
            )}`}
      </p>
      {session.movement_totals &&
      Object.keys(session.movement_totals).length ? (
        <ul className="text-sm">
          {Object.entries(session.movement_totals).map(([kind, amount]) => (
            <li key={kind}>
              {cashMovementLabel(kind)}:{" "}
              {Number(amount).toLocaleString("pt-BR", {
                style: "currency",
                currency,
              })}
            </li>
          ))}
        </ul>
      ) : null}
      {session.status === "open" && operate ? (
        <>
          <form
            action={postCashMovementAction}
            className="grid gap-2 md:grid-cols-4"
          >
            <input type="hidden" name="id" value={session.id} />
            <select
              className="pms-field-input"
              name="kind"
              aria-label="Tipo de movimento"
            >
              <option value="cash_in">Suprimento</option>
              <option value="cash_out">Retirada</option>
              <option value="deposit">Depósito</option>
            </select>
            <input
              className="pms-field-input"
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              placeholder="Valor"
              aria-label="Valor do movimento"
              required
            />
            <input
              className="pms-field-input"
              name="reason"
              minLength={3}
              placeholder="Motivo"
              aria-label="Motivo do movimento"
              required
            />
            <button className="pms-button-secondary">Registrar</button>
          </form>
          <form
            action={countCashSessionAction}
            className="mt-3 flex flex-wrap gap-2"
          >
            <input type="hidden" name="id" value={session.id} />
            <input type="hidden" name="version" value={session.version} />
            <label className="pms-field">
              Valor contado
              <input
                className="pms-field-input"
                name="counted_amount"
                type="number"
                min="0"
                step="0.01"
                required
              />
            </label>
            <button className="pms-button-primary self-end">
              Enviar contagem cega
            </button>
          </form>
        </>
      ) : null}
      {session.status === "difference_pending" ? (
        <>
          <p role="alert">
            Contado: {formatMoney(session.counted_cash, currency)} · diferença:{" "}
            {formatMoney(session.difference_amount, currency)}
          </p>
          {approve ? (
            <form
              action={decideCashDifferenceAction}
              className="flex flex-wrap gap-2"
            >
              <input type="hidden" name="record_id" value={session.id} />
              <input type="hidden" name="version" value={session.version} />
              <input
                className="pms-field-input"
                name="reason"
                minLength={3}
                placeholder="Justificativa"
                aria-label="Justificativa da decisão"
                required
              />
              <button
                className="pms-button-primary"
                name="action"
                value="approve_difference"
              >
                Aprovar
              </button>
              <button
                className="pms-button-secondary"
                name="action"
                value="request_recount"
              >
                Pedir recontagem
              </button>
            </form>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
