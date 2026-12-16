import Link from "next/link";
import { OPERATIONAL_PENDING_PERMISSIONS } from "@hotel/shared";
import { getOperationalPending } from "../../lib/adminApi";
import { getUserFromSession } from "../../lib/auth";
import { PendingCards } from "./pending/PendingWorkspace";
export default async function DashboardPage() {
  const user = await getUserFromSession();
  const allowed =
    !!user &&
    OPERATIONAL_PENDING_PERMISSIONS.some((permission) =>
      user.permissions.includes(permission),
    );
  const pending = allowed
    ? await getOperationalPending().catch(() => null)
    : null;
  return (
    <section className="pms-page-stack">
      <header className="grid gap-1.5">
        <h1 className="pms-page-title">Painel administrativo</h1>
        <p className="pms-page-lead">
          Prioridades operacionais e financeiras do hotel ativo.
        </p>
      </header>
      {pending ? (
        <>
          <PendingCards data={pending} />
          <Link className="pms-link w-fit" href="/dashboard/pending">
            Abrir central de pendências
          </Link>
        </>
      ) : (
        <p className="pms-empty-state max-w-[40rem]">
          {allowed
            ? "Não foi possível consultar as pendências. Tente novamente na central."
            : "Os módulos disponíveis aparecem na navegação conforme suas permissões."}
        </p>
      )}
    </section>
  );
}
