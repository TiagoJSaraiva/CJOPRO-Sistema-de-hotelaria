import type { ReactNode } from "react";

type DashboardEntityListItemFrameProps = {
  title: string;
  subtitle?: string;
  actions: ReactNode;
  children?: ReactNode;
};

export function DashboardEntityListItemFrame({
  title,
  subtitle,
  actions,
  children,
}: DashboardEntityListItemFrameProps) {
  return (
    <article className="rounded-panel border border-line bg-surface px-4 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="m-0">{title}</h3>
          {subtitle ? (
            <p className="m-0 mt-0.5 text-sm text-ink-muted">{subtitle}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      </div>

      {children}
    </article>
  );
}
