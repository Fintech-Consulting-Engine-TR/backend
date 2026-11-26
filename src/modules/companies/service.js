import { findPage, ownership, requireCompany, requireResponsibleUser } from '../shared.js';
import { assertCustomValues, mergeCustomValues } from '../custom-columns/values.js';

const include = { ...ownership, _count: { select: { contacts: true } } };
const present = ({ _count, ...company }) => ({ ...company, contactsCount: _count.contacts });

export function companyFilter({ search, status, responsible_id, created_from, created_to }) {
  const createdAt = {
    ...(created_from && { gte: new Date(`${created_from}T00:00:00.000Z`) }),
    // The end date is inclusive: everything before the next UTC midnight.
    ...(created_to && { lt: new Date(Date.parse(`${created_to}T00:00:00.000Z`) + 86400000) }),
  };
  return {
    ...(search && { name: { contains: search.replace(/[\\%_]/g, value => `\\${value}`), mode: 'insensitive' } }),
    ...(status?.length && { status: { in: status } }),
    ...(responsible_id && { responsibleUserId: responsible_id === 'none' ? null : responsible_id }),
    ...((created_from || created_to) && { createdAt }),
  };
}

function companyOrder({ sort_by, order }) {
  const tail = [{ id: 'asc' }];
  if (sort_by === 'name') return [{ name: order }, ...tail];
  if (sort_by === 'responsible') {
    // Companies without a responsible user (or users without a name) come last by name.
    return [
      { responsibleUser: { name: { sort: order, nulls: 'last' } } },
      { responsibleUser: { email: order } },
      { name: 'asc' }, ...tail,
    ];
  }
  return [{ createdAt: order }, ...tail];
}

export function createCompanyService(db) {
  return {
    async create(data, createdById) {
      await requireResponsibleUser(db, data.responsibleUserId);
      if (!data.custom) return db.company.create({ data: { ...data, createdById }, include: ownership });
      return db.$transaction(async tx => {
        await assertCustomValues(tx, data.custom);
        return tx.company.create({
          data: { ...data, custom: mergeCustomValues({}, data.custom), createdById }, include: ownership,
        });
      });
    },
    async list(query) {
      const { items, total } = await findPage(db, 'company', {
        where: companyFilter(query), orderBy: companyOrder(query), include, page: query.page, limit: query.limit,
      });
      return { items: items.map(present), total };
    },
    async get(id) { return present(await db.company.findUniqueOrThrow({ where: { id }, include })); },
    async update(id, data) {
      await requireCompany(db, id);
      await requireResponsibleUser(db, data.responsibleUserId);
      if (!data.custom) return db.company.update({ where: { id }, data, include: ownership });
      return db.$transaction(async tx => {
        // Lock order everywhere: column definitions first, then companies.
        await assertCustomValues(tx, data.custom);
        await tx.$queryRaw`SELECT "id" FROM "companies" WHERE "id" = ${id}::uuid FOR UPDATE`;
        const { custom } = await tx.company.findUniqueOrThrow({ where: { id }, select: { custom: true } });
        return tx.company.update({
          where: { id }, data: { ...data, custom: mergeCustomValues(custom, data.custom) }, include: ownership,
        });
      });
    },
    // PostgreSQL RESTRICT is authoritative, including concurrent contact creation.
    remove(id) { return db.company.delete({ where: { id } }); },
  };
}
