import { parse } from 'csv-parse/sync';
import { AppError } from '../../http/errors.js';
import { createCompany } from '../companies/schemas.js';
import { checkCustomValues } from '../custom-columns/values.js';

export const MAX_ROWS = 5000;

// Import targets and the headers that are matched to them automatically (case-insensitive).
export const baseTargets = {
  name: ['назва', 'назва компанії', 'компанія'],
  status: ['статус'],
  industry: ['галузь'],
  website: ['сайт'],
  legalName: ['повна назва'],
  registrationCode: ['єдрпоу', 'код єдрпоу'],
  size: ['розмір', 'розмір компанії'],
  address: ['адреса'],
  phone: ['телефон'],
  email: ['пошта', 'ел. пошта'],
  source: ['джерело'],
  note: ['нотатка'],
  responsibleEmail: ['відповідальний'],
};
const statusLabels = { 'лід': 'lead', 'клієнт': 'client', 'партнер': 'partner', 'пауза': 'paused', 'втрачено': 'lost' };

const fail = (message, path = 'file', code = 'INVALID_CSV') =>
  new AppError(422, code, message, [{ in: 'body', path, message }]);

export function parseCsv(buffer) {
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    throw fail('The file must be UTF-8 encoded');
  }
  // Spreadsheets in Ukrainian locales export with ";", others with "," or tabs.
  const header = text.split(/\r?\n/, 1)[0].replace(/"[^"]*"/g, '');
  const delimiter = [';', ',', '\t'].reduce((best, next) =>
    header.split(next).length > header.split(best).length ? next : best);
  let records;
  try {
    records = parse(text, { delimiter, relax_column_count: true, skip_empty_lines: false });
  } catch (error) {
    throw fail(`The file is not valid CSV (line ${error.lines ?? 'unknown'}); check the quotes`);
  }
  const [headers = [], ...rows] = records;
  const names = headers.map(name => name.trim());
  if (!names.some(Boolean) || !rows.some(row => row.some(cell => cell.trim()))) {
    throw fail('The file needs a header row and at least one data row');
  }
  if (rows.length > MAX_ROWS) throw fail(`At most ${MAX_ROWS} rows can be imported at once`);
  return { headers: names, rows };
}

// Returns one target per header: { field } or { column } or null (ignored).
export function resolveMapping(headers, definitions, mapping = {}) {
  const lower = value => value.trim().toLowerCase();
  const unknownHeader = Object.keys(mapping).find(key => !headers.includes(key));
  if (unknownHeader !== undefined) throw fail(`The file has no column "${unknownHeader}"`, 'mapping', 'INVALID_MAPPING');

  const findField = value => Object.keys(baseTargets).find(field =>
    field.toLowerCase() === lower(value) || baseTargets[field].includes(lower(value)));
  const findColumn = value => definitions.find(column => column.id === value || lower(column.name) === lower(value));
  const toTarget = value => {
    const field = findField(value);
    if (field) return { field };
    const column = findColumn(value);
    return column ? { column } : null;
  };

  const targets = headers.map(header => {
    if (!Object.hasOwn(mapping, header)) return header ? toTarget(header) : null;
    if (mapping[header] === null) return null;
    // An explicit column id or name wins over a base field with the same label.
    const column = findColumn(mapping[header]);
    const target = Object.hasOwn(baseTargets, mapping[header]) || !column ? toTarget(mapping[header]) : { column };
    if (!target) throw fail(`Unknown import target "${mapping[header]}"`, 'mapping', 'INVALID_MAPPING');
    return target;
  });

  const used = new Set();
  for (const target of targets.filter(Boolean)) {
    const key = target.field ?? target.column.id;
    if (used.has(key)) {
      throw fail(`Several file columns point to "${target.field ?? target.column.name}"; set a mapping`, 'mapping', 'INVALID_MAPPING');
    }
    used.add(key);
  }
  if (!used.has('name')) throw fail('No file column is mapped to the company name', 'mapping', 'INVALID_MAPPING');
  return targets;
}

// Text to the JSON value the API expects; anything unreadable stays text and fails validation.
function parseCell(column, text) {
  if (column.type === 'number' && /^-?\d+([.,]\d+)?$/.test(text)) return Number(text.replace(',', '.'));
  return text;
}

// Turns one CSV row into company data, or a list of reasons to skip it.
function readRow(cells, headers, targets, definitions, users) {
  if (cells.length !== headers.length) {
    return { reasons: [`Expected ${headers.length} values, found ${cells.length}`] };
  }
  const base = {};
  const custom = {};
  const reasons = [];
  targets.forEach((target, index) => {
    const text = cells[index].trim();
    if (!target || !text) return;
    if (target.column) custom[target.column.id] = parseCell(target.column, text);
    else if (target.field === 'status') base.status = statusLabels[text.toLowerCase()] ?? text.toLowerCase();
    else if (target.field === 'responsibleEmail') {
      const id = users.get(text.toLowerCase());
      if (id) base.responsibleUserId = id;
      else reasons.push(`No user with email "${text}"`);
    } else base[target.field] = text;
  });

  // The same rules as for companies created through the API.
  if (!base.name) reasons.push('The company name is empty');
  const result = createCompany.safeParse({ ...base, name: base.name ?? 'missing' });
  if (!result.success) reasons.push(...result.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`));
  reasons.push(...checkCustomValues(definitions, custom).map(issue => issue.message));
  return reasons.length ? { name: base.name, reasons } : { name: base.name, data: { ...result.data, custom } };
}

export function createImportService(db) {
  return {
    importCompanies(buffer, mapping, createdById) {
      const { headers, rows } = parseCsv(buffer);
      return db.$transaction(async tx => {
        // Two imports at once must not both decide that a name is new.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('companies-import'))`;
        await tx.$queryRaw`SELECT "id" FROM "custom_column_definitions" FOR SHARE`;
        const definitions = await tx.customColumnDefinition.findMany({ where: { entity: 'company' } });
        const targets = resolveMapping(headers, definitions, mapping);
        const users = new Map((await tx.user.findMany({ select: { id: true, email: true } }))
          .map(user => [user.email, user.id]));

        const parsed = rows
          // Row numbers match a spreadsheet: the header is row 1. Blank lines are not rows to report.
          .map((cells, index) => ({ cells, row: index + 2 }))
          .filter(({ cells }) => cells.some(cell => cell.trim()))
          .map(({ cells, row }) => ({ row, ...readRow(cells, headers, targets, definitions, users) }));

        const names = parsed.filter(item => item.data).map(item => item.data.name);
        const existing = new Set((await tx.$queryRaw`
          SELECT "candidate" FROM unnest(${names}::text[]) AS "candidate"
          WHERE lower("candidate") IN (SELECT lower(btrim("name")) FROM "companies")
        `).map(item => item.candidate.toLowerCase()));

        const seen = new Map();
        const fresh = [];
        const skippedRows = [];
        for (const item of parsed) {
          const key = item.data?.name.toLowerCase();
          let reason = item.reasons?.join('; ');
          if (!reason && existing.has(key)) reason = 'A company with this name already exists';
          if (!reason && seen.has(key)) reason = `Duplicate of row ${seen.get(key)} in this file`;
          if (reason) {
            skippedRows.push({ row: item.row, name: item.name ?? null, reason });
          } else {
            seen.set(key, item.row);
            fresh.push({ ...item.data, createdById });
          }
        }
        if (fresh.length) await tx.company.createMany({ data: fresh });
        return {
          added: fresh.length,
          skipped: skippedRows.length,
          ignoredColumns: headers.filter((header, index) => header && !targets[index]),
          skippedRows,
        };
      }, { timeout: 30000 });
    },
  };
}
