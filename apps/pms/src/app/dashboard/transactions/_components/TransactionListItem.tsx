"use client";

import Link from "next/link";
import type { AdminFinancialTransaction } from "@hotel/shared";
import {
  instantToHotelLocalInput,
  isFinancialTransactionOverdue,
  translateTransactionStatus,
  translateTransactionType,
} from "@hotel/shared";
import { deleteTransactionAction, updateTransactionAction } from "../actions";

type TransactionListItemProps = {
  transaction: AdminFinancialTransaction;
  timeZone: string;
  referenceDate: Date;
  canRead: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  isViewing: boolean;
  isEditing: boolean;
};

const statusClassNames: Record<AdminFinancialTransaction["status"], string> = {
  PENDING: "border-warn/30 bg-warn-soft text-warn",
  COMPLETED: "border-ok/30 bg-ok-soft text-ok",
  FAILED: "border-danger/30 bg-danger-soft text-danger",
  CANCELLED: "border-line bg-surface-sunken text-ink-muted",
  REFUNDED: "border-info/30 bg-info-soft text-info",
};

const typeClassNames: Record<AdminFinancialTransaction["type"], string> = {
  INCOME: "border-ok/30 bg-ok-soft text-ok",
  EXPENSE: "border-danger/30 bg-danger-soft text-danger",
  REFUND: "border-info/30 bg-info-soft text-info",
};

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

// O vencimento é uma data, sem hora: formatar em UTC mantém o mesmo dia em qualquer fuso.
function formatDate(value: string | null | undefined): string {
  if (!value) return "-";

  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
}

function formatDateTime(
  value: string | null | undefined,
  timeZone: string,
): string {
  if (!value) return "-";

  return new Intl.DateTimeFormat("pt-BR", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function getSignedAmountLabel(transaction: AdminFinancialTransaction): string {
  const prefix = transaction.type === "INCOME" ? "+" : "-";
  return `${prefix}${formatMoney(transaction.amount, transaction.currency)}`;
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <span className="block text-xs font-medium text-ink-muted">{label}</span>
      <strong className="mt-[0.2rem] block truncate text-[0.92rem] font-semibold text-ink">
        {value}
      </strong>
    </div>
  );
}

function TransactionDataPreview({
  transaction,
  timeZone,
}: {
  transaction: AdminFinancialTransaction;
  timeZone: string;
}) {
  return (
    <div className="mt-4 grid gap-3 border-t border-line-soft pt-4">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
        <DetailItem
          label="Fornecedor/favorecido"
          value={transaction.counterparty || "-"}
        />
        <DetailItem
          label="Centro de custo"
          value={transaction.cost_center || "-"}
        />
        <DetailItem label="Método" value={transaction.payment_method || "-"} />
        <DetailItem
          label="Referência"
          value={transaction.reference_code || "-"}
        />
        <DetailItem label="Reserva" value={transaction.reservation_id || "-"} />
        {transaction.stay_id ? (
          <div className="min-w-0">
            <span className="block text-xs font-medium text-ink-muted">
              Estadia
            </span>
            <Link
              className="pms-link mt-[0.2rem] block text-[0.92rem]"
              href={`/dashboard/reservations/account?stay_id=${encodeURIComponent(transaction.stay_id)}`}
            >
              Ver conta da estadia
            </Link>
          </div>
        ) : (
          <DetailItem label="Estadia" value="-" />
        )}
        <DetailItem
          label="Origem"
          value={
            transaction.maintenance_cost_item_id
              ? "Custo de manutenção"
              : transaction.maintenance_recovery_id
                ? "Recuperação de dano"
                : "Lançamento geral"
          }
        />
        <DetailItem
          label="Criado em"
          value={formatDateTime(transaction.created_at, timeZone)}
        />
        <DetailItem
          label="Atualizado em"
          value={formatDateTime(transaction.updated_at, timeZone)}
        />
      </div>

      <div className="rounded-control bg-surface-sunken p-3 text-[0.93rem] text-ink">
        {transaction.description || "Sem descrição operacional cadastrada."}
      </div>
    </div>
  );
}

function TransactionEditForm({
  transaction,
  timeZone,
}: {
  transaction: AdminFinancialTransaction;
  timeZone: string;
}) {
  return (
    <form
      action={updateTransactionAction}
      className="mt-4 grid gap-3 border-t border-line-soft pt-4"
    >
      <input type="hidden" name="id" value={transaction.id} />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-4">
        <label className="pms-field">
          <span>Tipo</span>
          <select
            name="type"
            defaultValue={transaction.type}
            className="pms-field-input"
          >
            <option value="INCOME">{translateTransactionType("INCOME")}</option>
            <option value="EXPENSE">
              {translateTransactionType("EXPENSE")}
            </option>
            <option value="REFUND">{translateTransactionType("REFUND")}</option>
          </select>
        </label>

        <label className="pms-field lg:col-span-2">
          <span>Categoria</span>
          <input
            name="category"
            defaultValue={transaction.category}
            required
            className="pms-field-input"
          />
        </label>

        <label className="pms-field">
          <span>Status</span>
          <select
            name="status"
            defaultValue={transaction.status}
            className="pms-field-input"
          >
            <option value="PENDING">
              {translateTransactionStatus("PENDING")}
            </option>
            <option value="COMPLETED">
              {translateTransactionStatus("COMPLETED")}
            </option>
            <option value="FAILED">
              {translateTransactionStatus("FAILED")}
            </option>
            <option value="CANCELLED">
              {translateTransactionStatus("CANCELLED")}
            </option>
            <option value="REFUNDED">
              {translateTransactionStatus("REFUNDED")}
            </option>
          </select>
        </label>

        <label className="pms-field">
          <span>Valor</span>
          <input
            name="amount"
            type="number"
            min={0}
            step="0.01"
            defaultValue={transaction.amount}
            required
            className="pms-field-input"
          />
        </label>

        <label className="pms-field">
          <span>Moeda</span>
          <input
            name="currency"
            defaultValue={transaction.currency}
            required
            className="pms-field-input"
          />
        </label>

        <label className="pms-field">
          <span>Vencimento</span>
          <input
            name="due_date"
            type="date"
            defaultValue={transaction.due_date || ""}
            className="pms-field-input"
          />
        </label>

        <label className="pms-field">
          <span>Pago em</span>
          <input
            name="paid_at"
            type="datetime-local"
            defaultValue={instantToHotelLocalInput(
              transaction.paid_at,
              timeZone,
            )}
            className="pms-field-input"
          />
        </label>

        <label className="pms-field">
          <span>Fornecedor/favorecido</span>
          <input
            name="counterparty"
            defaultValue={transaction.counterparty || ""}
            className="pms-field-input"
          />
        </label>

        <label className="pms-field">
          <span>Centro de custo</span>
          <input
            name="cost_center"
            defaultValue={transaction.cost_center || ""}
            className="pms-field-input"
          />
        </label>

        <label className="pms-field">
          <span>Método</span>
          <input
            name="payment_method"
            defaultValue={transaction.payment_method || ""}
            className="pms-field-input"
          />
        </label>

        <label className="pms-field">
          <span>Referência</span>
          <input
            name="reference_code"
            defaultValue={transaction.reference_code || ""}
            className="pms-field-input"
          />
        </label>

        <label className="pms-field lg:col-span-2">
          <span>Reserva vinculada</span>
          <input
            name="reservation_id"
            defaultValue={transaction.reservation_id || ""}
            className="pms-field-input"
          />
        </label>

        <label className="pms-field lg:col-span-2">
          <span>Estadia vinculada</span>
          <input
            name="stay_id"
            defaultValue={transaction.stay_id || ""}
            className="pms-field-input"
          />
        </label>

        <label className="pms-field lg:col-span-4">
          <span>Descrição</span>
          <textarea
            name="description"
            defaultValue={transaction.description || ""}
            rows={3}
            className="pms-field-input resize-y"
          />
        </label>
      </div>

      <button
        type="submit"
        className="pms-button-primary pms-button-sm justify-self-start"
      >
        Salvar lançamento
      </button>
    </form>
  );
}

export function TransactionListItem({
  transaction,
  timeZone,
  referenceDate,
  canRead,
  canUpdate,
  canDelete,
  isViewing,
  isEditing,
}: TransactionListItemProps) {
  const viewHref = `/dashboard/transactions/view?transactionId=${transaction.id}&mode=view`;
  const editHref = `/dashboard/transactions/view?transactionId=${transaction.id}&mode=edit`;
  const overdue = isFinancialTransactionOverdue(transaction, referenceDate);
  const generatedByMaintenance = Boolean(
    transaction.maintenance_cost_item_id || transaction.maintenance_recovery_id,
  );

  return (
    <article className="pms-surface-card">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_150px_150px_auto] xl:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`pms-status-pill ${typeClassNames[transaction.type]}`}
            >
              {translateTransactionType(transaction.type)}
            </span>
            <span
              className={`pms-status-pill ${statusClassNames[transaction.status]}`}
            >
              {translateTransactionStatus(transaction.status)}
            </span>
            {overdue ? (
              <span className="pms-status-pill border-warn/30 bg-warn-soft text-warn">
                Vencido
              </span>
            ) : null}
            {generatedByMaintenance ? (
              <span className="pms-status-pill border-info/30 bg-info-soft text-info">
                Manutenção · caixa realizado
              </span>
            ) : null}
          </div>

          <h3 className="mb-[0.2rem] mt-3 truncate text-base font-semibold text-ink">
            {transaction.category}
          </h3>
          <p className="m-0 truncate text-[0.9rem] text-ink-muted">
            {transaction.counterparty || "Sem fornecedor"}{" "}
            {transaction.reference_code
              ? `- ${transaction.reference_code}`
              : ""}
          </p>
        </div>

        <div>
          <span className="block text-xs font-medium text-ink-muted">
            Valor
          </span>
          <strong
            className={`mt-[0.2rem] block text-[1.0625rem] tabular-nums ${transaction.type === "INCOME" ? "text-ok" : "text-danger"}`}
          >
            {getSignedAmountLabel(transaction)}
          </strong>
        </div>

        <div>
          <span className="block text-xs font-medium text-ink-muted">
            Vencimento
          </span>
          <strong className="mt-[0.2rem] block text-[0.95rem] text-ink">
            {formatDate(transaction.due_date)}
          </strong>
        </div>

        <div className="flex flex-wrap items-center gap-2 xl:justify-end">
          {canRead ? (
            <Link
              href={viewHref}
              scroll={false}
              className={`pms-button-secondary pms-button-sm ${isViewing ? "border-lobby bg-lobby-soft text-lobby" : ""}`}
            >
              Ver
            </Link>
          ) : null}

          {canUpdate && !generatedByMaintenance ? (
            <Link
              href={editHref}
              scroll={false}
              className={`pms-button-secondary pms-button-sm ${isEditing ? "border-lobby bg-lobby-soft text-lobby" : ""}`}
            >
              Editar
            </Link>
          ) : null}

          {canDelete && !generatedByMaintenance ? (
            <form action={deleteTransactionAction}>
              <input type="hidden" name="id" value={transaction.id} />
              <button type="submit" className="pms-button-danger pms-button-sm">
                Excluir
              </button>
            </form>
          ) : null}
        </div>
      </div>

      {isViewing ? (
        <TransactionDataPreview transaction={transaction} timeZone={timeZone} />
      ) : null}
      {isEditing ? (
        <TransactionEditForm transaction={transaction} timeZone={timeZone} />
      ) : null}
    </article>
  );
}
