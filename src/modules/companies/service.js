import { ownership, requireCompany, requireResponsibleUser } from '../shared.js';
import { assertCustomValues, mergeCustomValues } from '../custom-columns/values.js';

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
    list({ search, limit, offset }) {
      return db.company.findMany({
        where: search ? { name: { contains: search.replace(/[\\%_]/g, value => `\\${value}`), mode: 'insensitive' } } : {},
        take: limit, skip: offset, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], include: ownership,
      });
    },
    get(id) { return db.company.findUniqueOrThrow({ where: { id }, include: ownership }); },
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
