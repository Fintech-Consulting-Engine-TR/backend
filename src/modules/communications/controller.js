export function createCommunicationController(service) {
  return {
    async listForCompany(req, res) { res.json({ data: await service.listForCompany(req.params.id, req.validatedQuery) }); },
    async listForContact(req, res) { res.json({ data: await service.listForContact(req.params.id, req.validatedQuery) }); },
    async get(req, res) { res.json({ data: await service.get(req.params.id) }); },
    async create(req, res) { res.status(201).json({ data: await service.create(req.body, req.user.id) }); },
    async update(req, res) { res.json({ data: await service.update(req.params.id, req.body, req.user) }); },
    async remove(req, res) { await service.remove(req.params.id, req.user); res.status(204).end(); },
  };
}
