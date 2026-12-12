const PRIORITY_RANK = "CASE priority WHEN 'high' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END";

const toNote = (row) =>
  row && {
    id: Number(row.id),
    title: row.title,
    content: row.content,
    category: row.category,
    priority: row.priority,
    pinned: Boolean(row.pinned),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

const toRow = (data) => {
  const row = {};
  for (const key of ['title', 'content', 'category', 'priority', 'pinned']) {
    if (data[key] !== undefined) row[key] = data[key];
  }
  return row;
};

// '!' as the LIKE escape character behaves the same on SQLite and MySQL
// (a backslash is itself an escape character inside MySQL string literals).
const escapeLike = (s) => s.replace(/[!%_]/g, (c) => `!${c}`);

export function createNotesRepository(knex, { now = () => new Date().toISOString() } = {}) {
  const table = () => knex('notes');

  function applyFilters(query, { q, category, priority, pinned }) {
    if (category) query.where('category', category);
    if (priority) query.where('priority', priority);
    if (pinned !== undefined) query.where('pinned', pinned);
    if (q) {
      const pattern = `%${escapeLike(q.toLowerCase())}%`;
      query.where((w) =>
        w
          .whereRaw("LOWER(title) LIKE ? ESCAPE '!'", [pattern])
          .orWhereRaw("LOWER(content) LIKE ? ESCAPE '!'", [pattern]),
      );
    }
    return query;
  }

  return {
    async list(filters) {
      const { sort, limit, offset } = filters;
      const query = applyFilters(table().select('*'), filters).orderBy('pinned', 'desc');
      if (sort === 'title') query.orderByRaw('LOWER(title) asc');
      else if (sort === 'priority') query.orderByRaw(`${PRIORITY_RANK} asc`).orderBy('updated_at', 'desc');
      else if (sort === 'created') query.orderBy('created_at', 'desc');
      else query.orderBy('updated_at', 'desc');
      query.orderBy('id', 'desc').limit(limit).offset(offset);

      const [rows, [{ total }]] = await Promise.all([
        query,
        applyFilters(table().count({ total: '*' }), filters),
      ]);
      return { data: rows.map(toNote), total: Number(total) };
    },

    async get(id) {
      return toNote(await table().where({ id }).first());
    },

    async create(data) {
      const ts = now();
      const [id] = await table().insert({ ...toRow(data), created_at: ts, updated_at: ts });
      return this.get(id);
    },

    async update(id, data) {
      const count = await table().where({ id }).update({ ...toRow(data), updated_at: now() });
      return count ? this.get(id) : null;
    },

    async remove(id) {
      return (await table().where({ id }).del()) > 0;
    },

    async stats() {
      const rows = await table().select('category').count({ count: '*' }).groupBy('category');
      const byCategory = Object.fromEntries(rows.map((r) => [r.category, Number(r.count)]));
      const [{ high }] = await table().where('priority', 'high').count({ high: '*' });
      const total = Object.values(byCategory).reduce((a, b) => a + b, 0);
      return { total, byCategory, highPriority: Number(high) };
    },
  };
}
