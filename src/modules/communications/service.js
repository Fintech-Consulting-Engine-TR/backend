import { AppError } from '../../http/errors.js';
import { findPage, requireCompany } from '../shared.js';

const include = {
  author: { select: { id: true, name: true, email: true } },
  contact: { select: { id: true, full_name: true } },
};
const newestFirst = [{ occurredAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }];

async function requireContactOfCompany(db, contactId, companyId) {
  if (!contactId) return;
  const contact = await db.contact.findUnique({ where: { id: contactId }, select: { companyId: true } });
  if (contact?.companyId !== companyId) {
    const message = 'The contact does not exist or does not belong to this company';
    throw new AppError(422, 'INVALID_CONTACT', message, [{ in: 'body', path: 'contactId', message }]);
  }
}

function assertCanChange(entry, actor) {
  if (actor.role !== 'admin' && entry.authorId !== actor.id) {
    throw new AppError(403, 'FORBIDDEN', 'Only the author or an admin can change this entry');
  }
}

export function createCommunicationService(db) {
  const history = (where, { page, limit }) =>
    findPage(db, 'communication', { where, orderBy: newestFirst, include, page, limit });
  const find = id => db.communication.findUniqueOrThrow({ where: { id }, include });

  return {
    async listForCompany(companyId, query) {
      await requireCompany(db, companyId);
      return history({ companyId }, query);
    },
    async listForContact(contactId, query) {
      await db.contact.findUniqueOrThrow({ where: { id: contactId }, select: { id: true } });
      return history({ contactId }, query);
    },
    get: find,
    async create({ occurredAt = new Date(), ...data }, authorId) {
      await requireCompany(db, data.companyId);
      await requireContactOfCompany(db, data.contactId, data.companyId);
      return db.communication.create({ data: { ...data, occurredAt, authorId }, include });
    },
    async update(id, data, actor) {
      const entry = await find(id);
      assertCanChange(entry, actor);
      await requireContactOfCompany(db, data.contactId, entry.companyId);
      return db.communication.update({ where: { id }, data, include });
    },
    async remove(id, actor) {
      assertCanChange(await find(id), actor);
      await db.communication.delete({ where: { id } });
    },
  };
}
