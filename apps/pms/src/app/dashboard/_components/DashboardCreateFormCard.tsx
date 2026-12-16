import type { ReactNode } from "react";
import { getDashboardCreateFormClassName } from "./formLayout";

type DashboardCreateFormCardProps = {
  title: string;
  submitLabel: string;
  action: (formData: FormData) => Promise<void>;
  resetKey?: string;
  formClassName?: string;
  children: ReactNode;
};

export function DashboardCreateFormCard({
  title,
  submitLabel,
  action,
  resetKey,
  formClassName,
  children,
}: DashboardCreateFormCardProps) {
  return (
    <article className="pms-surface-card">
      <h2 className="pms-panel-title mb-4">{title}</h2>
      <form
        key={resetKey}
        action={action}
        className={getDashboardCreateFormClassName(formClassName)}
      >
        {children}
        <button
          type="submit"
          className="pms-button-primary mt-1 justify-self-start"
        >
          {submitLabel}
        </button>
      </form>
    </article>
  );
}
