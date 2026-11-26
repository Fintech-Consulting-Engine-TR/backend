export function createCustomColumnController(service) {
  return {
    async list(req, res) { res.json({ data: await service.list() }); },
    async create(req, res) { res.status(201).json({ data: await service.create(req.body, req.user.id) }); },
    async update(req, res) { res.json({ data: await service.update(req.params.id, req.body) }); },
    async remove(req, res) { await service.remove(req.params.id); res.status(204).end(); },
  };
}
