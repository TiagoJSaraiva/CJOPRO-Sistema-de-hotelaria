import type { ReactNode } from "react";
import type { ReservationStatus } from "@hotel/shared";

export type StatusMeta = {
  label: string;
  color: string;
  toneClassName: string;
};

// `color` pinta a barra do calendário com texto branco: todas passam de 4,5:1 de contraste.
// Estados encerrados ficam neutros para o olho ir primeiro ao que ainda exige ação.
export const DEFAULT_STATUS_META: StatusMeta = {
  label: "Pendente",
  color: "#8a5a00",
  toneClassName: "border-warn/30 bg-warn-soft text-warn",
};

export const STATUS_META: Record<string, StatusMeta> = {
  pending: DEFAULT_STATUS_META,
  confirmed: {
    label: "Confirmada",
    color: "#1c6234",
    toneClassName: "border-ok/30 bg-ok-soft text-ok",
  },
  checked_in: {
    label: "Checked-in",
    color: "#1d4c75",
    toneClassName: "border-info/30 bg-info-soft text-info",
  },
  checked_out: {
    label: "Checked-out",
    color: "#5e6e6a",
    toneClassName: "border-line bg-surface-sunken text-ink-muted",
  },
  canceled: {
    label: "Cancelada",
    color: "#7a6f66",
    toneClassName: "border-dashed border-line-strong bg-surface text-ink-muted",
  },
  no_show: {
    label: "No-show",
    color: "#a1261e",
    toneClassName: "border-danger/30 bg-danger-soft text-danger",
  },
  blocked: {
    label: "Bloqueada",
    color: "#3b4a47",
    toneClassName: "border-ink/20 bg-ink/10 text-ink",
  },
  maintenance: {
    label: "Manutenção",
    color: "#3b4a47",
    toneClassName: "border-ink/20 bg-ink/10 text-ink",
  },
};

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: "Pendente",
  partial: "Parcial",
  paid: "Pago",
  refunded: "Estornado",
};

export function statusLabel(status: ReservationStatus | null): string {
  if (!status) return "N/A";
  return STATUS_META[status]?.label || status.replaceAll("_", " ");
}

export function paymentStatusLabel(status: string): string {
  return PAYMENT_STATUS_LABELS[status] || status;
}

export function paymentMethodLabel(method: string): string {
  if (method === "cash") return "Dinheiro";
  if (method === "card") return "Cartão";
  if (method === "credit_card") return "Cartão de crédito";
  if (method === "debit_card") return "Cartão de débito";
  if (method === "pix") return "Pix";
  if (method === "bank_transfer") return "Transferência bancária";
  return method;
}

export function formatMoney(amount: number, currency = "BRL"): string {
  try {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function formatDateDisplay(value: string | null | undefined): string {
  if (!value) return "-";
  const [year, month, day] = value.slice(0, 10).split("-");
  if (year && month && day) {
    return `${day}/${month}/${year}`;
  }
  return value;
}

export function formatTimeDisplay(value: string | null | undefined): string {
  return value ? value.slice(0, 5) : "-";
}

export function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}

export function StatusPill({
  status,
}: {
  status: ReservationStatus | string | null;
}) {
  const meta = STATUS_META[status || "pending"] ?? DEFAULT_STATUS_META;

  return (
    <span
      className={`inline-flex w-fit items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${meta.toneClassName}`}
    >
      {meta.label}
    </span>
  );
}

export function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <span className="block text-xs text-ink-muted">{label}</span>
      <strong className="mt-0.5 block truncate text-[0.9375rem] font-semibold text-ink">
        {value}
      </strong>
    </div>
  );
}

export function PanelSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-3 border-t border-line-soft pt-4">
      <div>
        <h4 className="m-0 text-[0.9375rem] font-semibold text-ink">{title}</h4>
        {description ? (
          <p className="mb-0 mt-0.5 text-sm text-ink-muted">{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function PaymentSummaryCard({
  label,
  value,
  detail,
  tone = "neutral",
}: {
  label: string;
  value: string;
  detail: string;
  tone?: "neutral" | "good" | "danger";
}) {
  const toneClassName = {
    neutral: "text-ink",
    good: "text-ok",
    danger: "text-danger",
  }[tone];

  return (
    <article className="rounded-control bg-surface-sunken px-3 py-2.5">
      <span className="block text-xs text-ink-muted">{label}</span>
      <strong
        className={`mt-1 block truncate text-base leading-tight tabular-nums ${toneClassName}`}
      >
        {value}
      </strong>
      <span className="mt-0.5 block truncate text-xs text-ink-muted">
        {detail}
      </span>
    </article>
  );
}
