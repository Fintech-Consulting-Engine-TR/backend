import { AppError } from '../../http/errors.js';

export const columnOrder = [{ position: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }];

function invalid(code, path, message) {
  return new AppError(422, code, message, [{ in: 'body', path, message }]);
}

// Company writes hold a shared lock on the definitions they use (see companies/service.js),
// so taking an exclusive row lock here waits for them to finish.
async function lockColumn(tx, id) {
  await tx.$queryRaw`SELECT "id" FROM "custom_column_definitions" WHERE "id" = ${id}::uuid FOR UPDATE`;
  const column = await tx.customColumnDefinition.findUnique({ where: { id } });
  if (!column) throw new AppError(404, 'NOT_FOUND', 'Custom column not found');
  return column;
}

export function createCustomColumnService(db) {
  return {
    list() { return db.customColumnDefinition.findMany({ where: { entity: 'company' }, orderBy: columnOrder }); },

    async create(data, createdById) {
      let { position } = data;
      if (position === undefined) {
        const last = await db.customColumnDefinition.aggregate({ where: { entity: 'company' }, _max: { position: true } });
        position = (last._max.position ?? -1) + 1;
      }
      return db.customColumnDefinition.create({ data: { ...data, position, createdById } });
    },

    update(id, { type, ...data }) {
      return db.$transaction(async tx => {
        const column = await lockColumn(tx, id);
        if (type !== undefined && type !== column.type) {
          throw invalid('COLUMN_TYPE_IMMUTABLE', 'type', 'The type of an existing column cannot be changed');
        }
        if (data.options) {
          if (column.type !== 'status') throw invalid('VALIDATION_ERROR', 'options', 'Only a status column can have options');
          const removed = (column.options ?? []).filter(option => !data.options.includes(option));
          if (removed.length) {
            const used = await tx.$queryRaw`
              SELECT DISTINCT "custom" ->> ${id} AS "value" FROM "companies" WHERE "custom" ->> ${id} = ANY(${removed})`;
            if (used.length) {
              throw invalid('OPTION_IN_USE', 'options',
                `Cannot remove options that companies still use: ${used.map(row => row.value).join(', ')}`);
            }
          }
        }
        return Object.keys(data).length ? tx.customColumnDefinition.update({ where: { id }, data }) : column;
      });
    },

    remove(id) {
      return db.$transaction(async tx => {
        await lockColumn(tx, id);
        await tx.customColumnDefinition.delete({ where: { id } });
        await tx.$executeRaw`UPDATE "companies" SET "custom" = "custom" - ${id}::text WHERE jsonb_exists("custom", ${id})`;
      }, { timeout: 15000 });
    },
  };
}
