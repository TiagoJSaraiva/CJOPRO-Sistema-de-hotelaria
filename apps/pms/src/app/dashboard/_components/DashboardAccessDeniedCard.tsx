type DashboardAccessDeniedCardProps = {
  title: string;
  message: string;
};

export function DashboardAccessDeniedCard({
  title,
  message,
}: DashboardAccessDeniedCardProps) {
  return (
    <section className="pms-empty-state grid max-w-[40rem] gap-1 border-solid">
      <h2 className="m-0 text-base text-ink">{title}</h2>
      <p className="m-0">{message}</p>
    </section>
  );
}
