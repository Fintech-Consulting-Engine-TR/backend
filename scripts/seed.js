import 'dotenv/config';
import { createDatabase } from '../src/database/client.js';
import { hashPassword } from '../src/modules/auth/password.js';
import { checkCustomValues } from '../src/modules/custom-columns/values.js';

// Development and test data. Safe to run again: existing records are found and left untouched.
// All companies, people, domains and phone numbers are fictional.
const account = (prefix, fallbackName) => ({
  email: process.env[`${prefix}_EMAIL`]?.trim().toLowerCase(),
  password: process.env[`${prefix}_PASSWORD`],
  name: process.env[`${prefix}_NAME`]?.trim() || fallbackName,
});
const accounts = [
  { ...account('ADMIN', 'Олена Коваль'), role: 'admin' },
  { ...account('SEED_USER', 'Андрій Мельник'), role: 'user' },
];
if (!process.env.DATABASE_URL
  || accounts.some(a => !a.email || !a.password || a.password.length < 8 || a.password === 'CHANGE_ME')
  || accounts[0].email === accounts[1].email) {
  console.error('Set DATABASE_URL and different ADMIN_EMAIL/ADMIN_PASSWORD and SEED_USER_EMAIL/SEED_USER_PASSWORD (passwords: 8+ characters, not CHANGE_ME).');
  process.exit(1);
}

const columns = [
  { name: 'Сегмент', type: 'status', options: ['SMB', 'Mid-market', 'Enterprise'] },
  { name: 'Кількість філій', type: 'number' },
  { name: 'Дата договору', type: 'date' },
  { name: 'Коментар менеджера', type: 'text' },
];

// name, status, industry, city, responsible (0 admin, 1 user, null nobody), custom values by column order
const companies = [
  ['Альфа Логістик', 'client', 'Логістика та перевезення', 'Київ', 0, ['Enterprise', 12, '2025-03-14', 'Обговорюється оновлення договору']],
  ['Бета Сервіс', 'lead', 'Послуги', 'Львів', 1, ['SMB', 2]],
  ['Гамма Трейд', 'client', 'Оптова торгівля', 'Дніпро', 0, ['Mid-market', 5, '2025-09-01']],
  ['Дельта Груп', 'partner', 'Консалтинг', 'Одеса', 1, ['Mid-market', 3]],
  ['Еталон Буд', 'paused', 'Будівництво', 'Харків', 1, ['Enterprise', 8]],
  ['Зоря Фуд', 'lead', 'Роздрібна торгівля', 'Вінниця', 0, ['SMB', 1]],
  ['Ірис Медіа', 'lost', 'Реклама', 'Київ', 1, [null, 1, null, 'Повернутися навесні']],
  ['Квант Софт', 'client', 'ІТ', 'Київ', 0, ['SMB', 2, '2026-02-10']],
  ['Лотос Фарма', 'lead', 'Фармацевтика', 'Полтава', null, []],
  ['Меридіан Агро', 'client', 'Агросектор', 'Черкаси', 1, ['Enterprise', 15, '2024-11-20']],
  ['Нова Енергія', 'partner', 'Енергетика', 'Запоріжжя', 0, ['Mid-market', 4]],
  ['Орбіта Тревел', 'paused', 'Туризм', 'Івано-Франківськ', null, ['SMB']],
  ['Промінь Освіта', 'lead', 'Освіта', 'Тернопіль', 1, []],
  ['Родина Маркет', 'client', 'Роздрібна торгівля', 'Чернівці', 0, ['Mid-market', 7, '2026-06-05']],
];
const domains = ['alfa-logistic', 'beta-service', 'gamma-trade', 'delta-group', 'etalon-bud', 'zorya-food', 'iris-media',
  'kvant-soft', 'lotos-pharma', 'meridian-agro', 'nova-energy', 'orbita-travel', 'promin-edu', 'rodyna-market'];

// company index, first name, last name, position
const contacts = [
  [0, 'Ірина', 'Петренко', 'Директор з логістики'], [0, 'Олег', 'Мартиненко', 'Менеджер із закупівель'],
  [0, 'Світлана', 'Коваленко', 'Головний бухгалтер'], [0, 'Павло', 'Гнатюк', 'Диспетчер'],
  [1, 'Марія', 'Савченко', 'Керівниця відділу'], [2, 'Дмитро', 'Бондаренко', 'Комерційний директор'],
  [2, 'Юлія', 'Ткаченко', 'Менеджерка з продажу'], [3, 'Сергій', 'Лисенко', 'Партнер'],
  [4, 'Наталія', 'Романюк', 'Фінансова директорка'], [5, 'Віктор', 'Данилюк', 'Власник'],
  [6, 'Оксана', 'Мороз', 'Маркетологиня'], [7, 'Тарас', 'Кравчук', 'Технічний директор'],
  [8, 'Алла', 'Зінченко', 'Керівниця закупівель'], [9, 'Богдан', 'Шевчук', 'Агроном'],
  [10, 'Ганна', 'Поліщук', 'Директорка'], [11, 'Роман', 'Олійник', 'Менеджер'],
  [12, 'Лариса', 'Білик', 'Методистка'], [13, 'Максим', 'Гаврилюк', 'Керуючий мережею'],
];

// company index, type, date, text, index of its contact in `contacts` or null, author
const communications = [
  [0, 'call', '2026-11-10T09:30:00Z', 'Узгодили графік перевезень на грудень.', 0, 0],
  [0, 'email', '2026-11-03T14:00:00Z', 'Надіслали оновлену комерційну пропозицію.', 1, 0],
  [0, 'meeting', '2026-10-20T11:00:00Z', 'Зустріч щодо умов договору на 2027 рік.', 2, 1],
  [2, 'note', '2026-11-18T08:00:00Z', 'Клієнт просить рахунки до 5 числа.', null, 0],
  [7, 'call', '2026-10-12T15:45:00Z', 'Обговорили інтеграцію з обліковою системою.', 11, 1],
];

// company index, title, status, deadline, responsible
const tasks = [
  [0, 'Підготувати проєкт договору', 'in_progress', '2026-12-04', 0],
  [0, 'Зателефонувати щодо оплати', 'todo', '2026-11-30', 0],
  [0, 'Надіслати звіт за жовтень', 'done', '2026-11-05', 1],
  [1, 'Провести презентацію', 'todo', '2026-12-10', 1],
  [3, 'Узгодити партнерські умови', 'todo', null, 1],
];

const database = createDatabase(process.env.DATABASE_URL);
const created = { users: 0, columns: 0, companies: 0, contacts: 0, communications: 0, tasks: 0 };
async function ensure(counter, find, create) {
  const found = await find();
  if (found) return found;
  created[counter] += 1;
  return create();
}

try {
  await database.connect();
  const db = database.client;

  const users = [];
  for (const { email, password, name, role } of accounts) {
    users.push(await ensure('users', () => db.user.findUnique({ where: { email } }),
      () => db.user.create({ data: { email, name, role, password_hash: hashPassword(password) } })));
  }

  const definitions = [];
  for (const [position, column] of columns.entries()) {
    definitions.push(await ensure('columns',
      () => db.customColumnDefinition.findFirst({ where: { name: { equals: column.name, mode: 'insensitive' } } }),
      () => db.customColumnDefinition.create({ data: { ...column, position, createdById: users[0].id } })));
  }

  const companyRows = [];
  for (const [index, [name, status, industry, city, owner, values]] of companies.entries()) {
    // Skip values that no longer fit, e.g. when a column with the same name has another type.
    const custom = Object.fromEntries(definitions
      .map((definition, i) => [definition, values[i]])
      .filter(([definition, value]) => value != null && !checkCustomValues([definition], { [definition.id]: value }).length)
      .map(([definition, value]) => [definition.id, value]));
    companyRows.push(await ensure('companies',
      () => db.company.findFirst({ where: { name: { equals: name, mode: 'insensitive' } } }),
      () => db.company.create({ data: {
        name, status, industry, custom,
        legalName: `ТОВ «${name}»`, website: `https://${domains[index]}.example`, email: `office@${domains[index]}.example`,
        phone: `+380 00 000 00 ${String(index + 1).padStart(2, '0')}`, address: city, source: 'Рекомендація',
        size: '50–200 співробітників',
        createdById: users[0].id, responsibleUserId: owner === null ? null : users[owner].id,
        // Spread creation dates so that sorting and date filters have something to show.
        createdAt: new Date(Date.UTC(2026, index % 11, 3 + index)),
      } })));
  }

  const contactRows = [];
  for (const [index, [company, firstName, lastName, position]] of contacts.entries()) {
    const email = `contact${index + 1}@${domains[company]}.example`;
    contactRows.push(await ensure('contacts', () => db.contact.findUnique({ where: { email } }),
      () => db.contact.create({ data: {
        companyId: companyRows[company].id, firstName, lastName, full_name: `${firstName} ${lastName}`, position, email,
        createdById: users[0].id, responsibleUserId: companyRows[company].responsibleUserId,
      } })));
  }

  for (const [company, type, date, text, contact, author] of communications) {
    const companyId = companyRows[company].id;
    const row = contact === null ? null : contactRows[contact];
    await ensure('communications', () => db.communication.findFirst({ where: { companyId, text } }),
      () => db.communication.create({ data: {
        companyId, type, text, occurredAt: new Date(date), authorId: users[author].id,
        contactId: row?.companyId === companyId ? row.id : null,
      } }));
  }

  for (const [company, title, status, due, owner] of tasks) {
    const companyId = companyRows[company].id;
    await ensure('tasks', () => db.task.findFirst({ where: { companyId, title } }),
      () => db.task.create({ data: {
        companyId, title, status, dueDate: due && new Date(due),
        responsibleUserId: users[owner].id, createdById: users[0].id,
      } }));
  }

  console.log(`Seed complete. Created: ${Object.entries(created).map(([key, value]) => `${key} ${value}`).join(', ')}.`);
  console.log(`Log in as ${accounts[0].email} (admin) or ${accounts[1].email} (user) with the passwords from the environment.`);
} catch (error) {
  console.error(`Seed failed (${error.code ?? error.name}). Check the database connection and that migrations are applied.`);
  process.exitCode = 1;
} finally {
  await database.disconnect();
}
