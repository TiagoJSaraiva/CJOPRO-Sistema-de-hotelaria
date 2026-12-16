import { redirect } from "next/navigation";
import { getUserFromSession } from "../../../lib/auth";
import {
  getReservationsCalendarAccess,
  getReservationsCalendarDefaultRoute,
} from "./access";

export default async function ReservationsCalendarPage() {
  const user = await getUserFromSession();
  const access = getReservationsCalendarAccess(user);
  const targetRoute = getReservationsCalendarDefaultRoute(access);

  if (!targetRoute) {
    return (
      <section className="pms-page-stack">
        <h1 className="pms-page-title">Calendário de Reservas</h1>
        <p className="pms-empty-state m-0 max-w-[40rem]">
          Sem permissão para visualizar este módulo.
        </p>
      </section>
    );
  }

  redirect(targetRoute);
}
