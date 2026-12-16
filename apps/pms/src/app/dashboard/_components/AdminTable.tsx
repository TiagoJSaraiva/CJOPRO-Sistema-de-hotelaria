type AdminTableProps = {
  title: string;
  description: string;
  columns: string[];
  rows: string[][];
};

export function AdminTable({
  title,
  description,
  columns,
  rows,
}: AdminTableProps) {
  return (
    <section className="pms-surface-card">
      <h2 className="pms-panel-title">{title}</h2>
      <p className="pms-panel-description">{description}</p>

      <div className="-mx-4 mt-3 overflow-x-auto sm:-mx-5">
        <table className="pms-table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((row, index) => (
                <tr key={`row-${index}`}>
                  {row.map((cell, cellIndex) => (
                    <td key={`cell-${index}-${cellIndex}`}>{cell}</td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length} className="text-ink-muted">
                  Nenhum registro encontrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
