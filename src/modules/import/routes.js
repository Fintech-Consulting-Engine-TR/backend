import { Router } from 'express';
import multer from 'multer';
import { AppError } from '../../http/errors.js';
import { requireRole } from '../auth/middleware.js';
import { createImportService } from './service.js';

export const MAX_FILE_BYTES = 2 * 1024 * 1024;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 1, fieldSize: 20000 } })
  .single('file');

function receiveFile(req, res, next) {
  upload(req, res, error => {
    if (!error) return next();
    if (error.code === 'LIMIT_FILE_SIZE') return next(new AppError(413, 'PAYLOAD_TOO_LARGE', 'The file exceeds 2 MB'));
    next(new AppError(422, 'INVALID_UPLOAD', 'Send multipart/form-data with one "file" field and an optional "mapping" field'));
  });
}

function readMapping(raw) {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw);
    const valid = value && typeof value === 'object' && !Array.isArray(value)
      && Object.values(value).every(target => target === null || typeof target === 'string');
    if (valid) return value;
  } catch { /* reported below */ }
  const message = 'mapping must be a JSON object: {"file column": "field, column id or column name" | null}';
  throw new AppError(422, 'INVALID_MAPPING', message, [{ in: 'body', path: 'mapping', message }]);
}

export function createImportRouter(db) {
  const router = Router();
  const service = createImportService(db);
  // The role is checked before the file is read.
  router.post('/', requireRole('admin'), receiveFile, async (req, res) => {
    if (!req.file) throw new AppError(422, 'INVALID_UPLOAD', 'The "file" field is required');
    res.json({ data: await service.importCompanies(req.file.buffer, readMapping(req.body?.mapping), req.user.id) });
  });
  return router;
}
