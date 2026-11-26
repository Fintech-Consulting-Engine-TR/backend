export function createTaskController(service) {
  return {
    async listMine(req, res) { res.json({ data: await service.listMine(req.user.id, req.validatedQuery) }); },
    async listForCompany(req, res) { res.json({ data: await service.listForCompany(req.params.id, req.validatedQuery) }); },
    async get(req, res) { res.json({ data: await service.get(req.params.id) }); },
    async create(req, res) { res.status(201).json({ data: await service.create(req.body, req.user.id) }); },
    async update(req, res) { res.json({ data: await service.update(req.params.id, req.body) }); },
    async setStatus(req, res) { res.json({ data: await service.setStatus(req.params.id, req.body.status) }); },
    async remove(req, res) { await service.remove(req.params.id); res.status(204).end(); },
  };
}
