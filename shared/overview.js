// На главную попадают только служебные поля. Текст и вложения требуют входа.
export function overview(rows) {
  const recent = (items) =>
    items.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).slice(0, 3);
  const items = rows.map(({ id, status, category, created }) => ({
    id,
    status,
    category,
    date: created,
  }));
  const done = rows
    .filter((r) => r.status === 'done')
    .map((r) => ({
      id: r.id,
      status: r.status,
      category: r.category,
      date: r.completed || r.events?.findLast((e) => e.kind === 'done')?.created || r.created,
    }));
  return {
    total: rows.length,
    working: rows.filter((r) => r.status === 'working').length,
    completed: done.length,
    latest: recent(items),
    resolved: recent(done),
  };
}
