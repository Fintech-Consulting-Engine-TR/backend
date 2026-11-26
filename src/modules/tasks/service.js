import { findPage, requireCompany, requireResponsibleUser } from '../shared.js';

const person = { select: { id: true, name: true, email: true } };
const include = { responsibleUser: person, createdBy: person, company: { select: { id: true, name: true } } };
// Nearest deadline first; tasks without one go last.
const byDeadline = [{ dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }, { id: 'asc' }];
const present = task => ({ ...task, dueDate: task.dueDate?.toISOString().slice(0, 10) ?? null });

// Like companies and contacts, tasks can be managed by every authenticated user.
export function createTaskService(db) {
  async function list(where, { page, limit, status }) {
    const { items, total } = await findPage(db, 'task', {
      where: { ...where, ...(status && { status }) }, orderBy: byDeadline, include, page, limit,
    });
    return { items: items.map(present), total };
  }
  const update = async (id, data) => present(await db.task.update({ where: { id }, data, include }));

  return {
    listMine(userId, query) { return list({ responsibleUserId: userId }, query); },
    async listForCompany(companyId, query) {
      await requireCompany(db, companyId);
      return list({ companyId }, query);
    },
    async get(id) { return present(await db.task.findUniqueOrThrow({ where: { id }, include })); },
    async create(data, createdById) {
      await requireCompany(db, data.companyId);
      await requireResponsibleUser(db, data.responsibleUserId);
      const responsibleUserId = data.responsibleUserId ?? createdById;
      return present(await db.task.create({ data: { ...data, responsibleUserId, createdById }, include }));
    },
    async update(id, data) {
      await requireResponsibleUser(db, data.responsibleUserId);
      return update(id, data);
    },
    setStatus(id, status) { return update(id, { status }); },
    async remove(id) { await db.task.delete({ where: { id } }); },
  };
}
