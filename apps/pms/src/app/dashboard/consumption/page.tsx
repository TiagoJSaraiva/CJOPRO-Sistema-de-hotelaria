import { redirect } from "next/navigation";
import { getUserFromSession } from "../../../lib/auth";
import { getConsumptionAccess, getConsumptionDefaultRoute } from "./access";

export default async function ConsumptionPage() {
  const access = getConsumptionAccess(await getUserFromSession());
  const route = getConsumptionDefaultRoute(access);
  if (route) redirect(route);
  return (
    <section className="pms-page-stack">
      <h1 className="pms-page-title">Vendas e consumo</h1>
      <p className="pms-empty-state m-0 max-w-[40rem]">
        Sem permissão para visualizar este módulo.
      </p>
    </section>
  );
}
