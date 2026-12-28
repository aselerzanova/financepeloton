// Сервер доступа к финансовому кабинету (Google Apps Script).
// Запускается от имени владельца: пускает сотрудника по коду из письма и отдаёт только разрешённые ему данные.
// Таблицы только читает. Паролей, почт сотрудников и цифр в этом файле нет: список доступов хранится в свойствах скрипта.
const OWNER = 'aselerzanova769@gmail.com';
const CLIENT_ID = '884196121285-8olm2f335hpss7j76epcaruih8bokfdd.apps.googleusercontent.com';
const SITE = 'https://aselerzanova.github.io/financepeloton/';

// Список таблиц должен совпадать со списком в runtime.js.
const SOURCES = {
  cash: {type: 'values', id: '1x-BqhWSvrlOHxNljWxfIr2U24TyHPa9KY7wFotwLjQY', range: "'Кабинет'!A5:D16"},
  loans: {type: 'values', id: '10obLuMf9BhdOrTH_Wd3n3scUGDSN-Tps53qXMrZI12A', range: "'Pharmix график погашения'!A1:E80", gid: 1324452597},
  loansAmanat: {type: 'values', id: '10obLuMf9BhdOrTH_Wd3n3scUGDSN-Tps53qXMrZI12A', range: "'Amanat График погашения'!A1:F80", gid: 1328959895},
  suppliers: {type: 'values', id: '1QudFnVt1vIDmutNxOFUgs0OQVWcKNyQzTrCv1jMdGC8', range: "'Свод по поставщикам'"},
  buyers: {type: 'values', id: '14xBK-j_TgsTcEYOv0T6_u_W8Nvx97sDm5U35oVkTGPo', range: "'Свод по покупателям'"},
  rto: {type: 'values', id: '1S6kccJ2VaPAULzq0h8EWWnehi0qHXViRDYQcGfqAmxM', range: "'РТ КО'!A1:AD1013"},
  registry: {type: 'values', id: '14UJ36Oql1CUnDGBMc81zJhT8T6USwXC7heyGzTeHJL4', range: "'Реестр'!A1:O2000", gid: 2069149113},
  uo: {type: 'grid', id: '1RWntnKm8NC4jcQEKDZAeXajosJLRZimwf69eDNcXngo', ranges: ["'УО 2026'!B1:B1300", "'УО 2026'!O1:O1300"],
    fields: 'sheets.data.rowData.values.formattedValue'},
  gk: {type: 'grid', id: '1E9YLVhXZuT4rBF1PGmRC_QabHb_oAJZLGTw-NJB4qUs',
    ranges: ["'Сводная (кто кому должен)'!B12:B200", "'Сводная (кто кому должен)'!AI12:AI200", "'Сводная (кто кому должен)'!AJ12:AJ200"],
    fields: 'sheets.data.rowData.values.formattedValue,sheets.data.rowData.values.effectiveFormat.backgroundColor'},
  // Кадры и HR. Личные оклады, даты рождения и телефоны не запрашиваем.
  hrBook: {type: 'batch', id: '134m-l0FwhX1Chmu_3lIstjArJ8uWZuAjh5RLemjp_5s',
    ranges: ["'Компании'!A1:I60", "'По месяцам'!A1:O60", "'Сотрудники'!A1:G1000"]},
  hrLeave: {type: 'values', id: '1B7VUiyE3mChzvEWVjJtuSGDqE779cU14dSNkO950MNw', range: "'Отпуск'!A1:I1000"},
  hrTrips: {type: 'batch', id: '1ymRMaBWSOTuaI22VoPdy6QdlU8OoJ8E4M8P6nPtm5qo',
    ranges: ["'PG'!A1:H1000", "'PMX'!A1:H1000", "'MAT'!A1:H1000", "'HM'!A1:H1000", "'АЕ'!A1:H1000", "'QMEQ'!A1:H1000", "'LS'!A1:H1000", "'JV'!A1:H1000"]},
  // Бухгалтерия
  accPay: {type: 'values', id: '1IgXDLv5BeMLGiLRgOJh6YlPXvo1G8tKBAlvcY7YhCl8', range: "'Рабочий'!A1:M1000"},
  accKpn: {type: 'values', id: '19Qzbo8kqicuERvyXYP3je-lGCYo3r2KNIhGwVagn6Nk', range: "'Факт'!A1:V200"},
  accEsf: {type: 'values', id: '174AaQnp-BV07K283LZxVdbtR27airKerC9JXoPGT060', range: "'Навигатор'!A1:H40"},
  accNotes: {type: 'values', id: '1yIoh_fpufLGKDZ18UaemsCbwvX869j61wG2i1UZhKN8', range: "'2026'!A1:H1000"},
  accDocs: {type: 'values', id: '1LDgmoL5fPl4ADszHwgS0WcXgysO0f0XOJ1Ji1Ekd8qk', range: "'Свод'!A1:F40"},
  accTasks: {type: 'values', id: '1b9giqORgLgFSvWueXHHU4H_3_jk63j2d0wAwln8-U38', range: "'Задачи Нади'!A1:E1000"},
  accErrors: {type: 'values', id: '1GGVRpEgTVfevcO9V9dBj7wWzWwmZO6IKmiuOXId4Z5g', range: "'Лист1'!B1:E999"},
  // АХО
  ahoRent: {type: 'batch', id: '19DFKK0OqsYlC6gneaNt-1HonXm9G3O3GtuRGNH3lNUk',
    ranges: ["'сведения о аренде'!A1:K200", "'Прочая аренда'!A1:F100", "'Арендаторы'!A1:L100"]},
  ahoAssets: {type: 'values', id: '1Q0Bi2lIIf3n43mdZSMnH5yE8sjLPi9Feaw_XfvhZxP4', range: "'свод ОС'!A1:G2000"},
  ahoCar: {type: 'values', id: '1vezqxsIn8zrkCyZRiAvV-vcrhz5C11yFsrkKmB9qU50', range: "'Заявки на авто'!A1:M1000"},
  // Компании
  coInfo: {type: 'values', id: '1tAHSceUh4vvkIW2nJ6tS0Ud-g0qR6mFjpEClS3iWAE8', range: "'Сведения'!B1:AZ80"},
  // Файлы, прикреплённые ссылками в том же листе.
  coDocs: {type: 'grid', id: '1tAHSceUh4vvkIW2nJ6tS0Ud-g0qR6mFjpEClS3iWAE8', ranges: ["'Сведения'!B1:AZ80"],
    fields: 'sheets.data.rowData.values(formattedValue,hyperlink,textFormatRuns.format.link.uri,chipRuns.chip.richLinkProperties.uri)'},
  // GravIX и режимы контрагентов. Колонку «БИН / ИИН» не запрашиваем.
  gravix: {type: 'batch', id: '1Eftp6mCopwpq5tQCWKKgaY9yns9_AypDRmQ-BNT4H8o', ranges: ["'Итог'!A1:J100", "'Долг по договорам'!A1:H300"]},
  regimes: {type: 'batch', id: '1pwPgSYi3w1M8eb9ELbz8SUhAym_LgMnKd74uk6BocU4',
    ranges: ["'Контрагенты, сменившие режим'!A1:A1000", "'Контрагенты, сменившие режим'!C1:H1000", "'Без справок'!A1:A1000", "'Без справок'!C1:C1000"]}
};

// Какое право открывает какую таблицу.
const NEED = {
  cash: ['money', 'debt'], loans: ['loans', 'debt'], loansAmanat: ['loans', 'debt'], gk: ['loans'], suppliers: ['debt'], buyers: ['debt'], rto: ['debt'],
  registry: ['pay', 'aho-pay'], uo: ['uo'],
  hrBook: ['hr-people', 'hr-pay', 'hr-left'], hrLeave: ['hr-leave'], hrTrips: ['hr-trips'],
  accPay: ['acc-pay'], accKpn: ['acc-kpn'], accEsf: ['acc-esf'], accDocs: ['acc-docs'], accNotes: ['acc-notes'], accTasks: ['acc-tasks'], accErrors: ['acc-errors'],
  ahoRent: ['aho-rent'], ahoAssets: ['aho-assets'], ahoCar: ['aho-car'],
  coInfo: ['companies'], coDocs: ['companies'], gravix: ['gravix'], regimes: ['regimes']
};
const RIGHTS = [...new Set(Object.values(NEED).flat().concat('tables'))];
// Права отделов, пока владелец их не поменял. Отделам, которых здесь нет, ничего не открыто. Названия отделов — в access.js.
const DEPTS = {
  ceo: RIGHTS,
  fin: ['pay', 'debt'],
  hr: ['hr-people', 'hr-pay', 'hr-leave', 'hr-left', 'hr-trips'],
  acc: ['acc-pay', 'acc-esf', 'acc-docs', 'acc-notes', 'acc-tasks', 'acc-errors'],
  aho: ['aho-rent', 'aho-pay', 'aho-assets', 'aho-car']
};

const props = () => PropertiesService.getScriptProperties();
const cache = () => CacheService.getScriptCache();
const read = (k) => { const s = props().getProperty(k); return s ? JSON.parse(s) : null; };
const write = (k, v) => props().setProperty(k, JSON.stringify(v));
const fail = (text, code) => { const e = new Error(text); e.code = code || 'bad'; throw e; };
const clean = (list) => RIGHTS.filter((r) => Array.isArray(list) && list.includes(r));
const isDept = (d) => /^[a-z]{2,12}$/.test(d);
const deptRights = (d) => isDept(d) ? read('d:' + d) || (Object.prototype.hasOwnProperty.call(DEPTS, d) ? DEPTS[d] : []) : [];
const rightsOf = (u) => u.rights ? clean(u.rights) : deptRights(u.dept);
const random = () => Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
const b64 = (bytes) => Utilities.base64Encode(bytes);

function pepper() {
  let p = props().getProperty('pepper');
  if (!p) { p = random(); props().setProperty('pepper', p); }
  return p;
}
const hash = (code, mail) => b64(Utilities.computeHmacSha256Signature(mail + ':' + code, pepper(), Utilities.Charset.UTF_8));
const mailOf = (x) => String(x || '').trim().toLowerCase().slice(0, 100);
// Счётчик попыток. Возвращает, сколько их было до этой.
const count = (key, seconds) => { const n = Number(cache().get(key) || 0); cache().put(key, String(n + 1), seconds); return n; };
const send = (to, subject, body) => {
  try { MailApp.sendEmail({to, subject, body, name: 'Финансовый кабинет'}); return true; } catch (e) { console.error(e); return false; }
};
const sessionKey = (s) => 's:' + b64(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s)));

const VERSION = 5;
function doGet() { return reply({ok: true, name: 'Сервер доступа кабинета работает', version: VERSION}); }
function doPost(e) {
  try {
    const q = JSON.parse(e.postData.contents);
    const fn = Object.prototype.hasOwnProperty.call(ACTIONS, q.action) ? ACTIONS[q.action] : null;
    if (!fn) fail('Неизвестная команда');
    return reply({ok: true, data: fn(q)});
  } catch (err) { return reply({ok: false, error: err.code ? err.message : 'Ошибка сервера: ' + err.message, code: err.code || 'server'}); }
}
const reply = (o) => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

// Владелец подтверждает себя входом Google: проверяем, что вход выдан именно кабинету и именно этой почте.
function owner(q) {
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(String(q.gtoken || '')), {muteHttpExceptions: true});
  const t = r.getResponseCode() === 200 ? JSON.parse(r.getContentText()) : {};
  if (t.aud !== CLIENT_ID || String(t.email_verified) !== 'true' || String(t.email || '').toLowerCase() !== OWNER) fail('Настраивать доступ может только владелец', 'owner');
}
function session(q) {
  const key = sessionKey(q.session), s = JSON.parse(cache().get(key) || 'null');
  // Просмотр владельца «глазами отдела»: только чтение, права отдела на сейчас.
  if (s && s.dept) return {user: {name: ''}, rights: deptRights(s.dept)};
  const u = s && read('u:' + s.login);
  // Права читаем заново при каждом запросе: закрытый доступ перестаёт работать сразу.
  if (!u || u.off || u.ver !== s.ver) fail('Вход закончился, войдите ещё раз', 'session');
  return {login: s.login, user: u, rights: rightsOf(u)};
}
const alone = (fn) => {
  const l = LockService.getScriptLock();
  l.waitLock(10000);
  try { return fn(); } finally { l.releaseLock(); }
};
const locked = (fn) => (q) => { owner(q); const extra = alone(() => fn(q)); return {...list(), ...extra}; };
function list() {
  const all = props().getProperties(), users = [], depts = {};
  for (const k of Object.keys(all)) if (k.startsWith('u:')) {
    const u = JSON.parse(all[k]);
    users.push({login: k.slice(2), name: u.name, dept: u.dept, rights: u.rights, off: !!u.off, last: all['last:' + k.slice(2)] || ''});
  }
  const names = Object.keys(DEPTS).concat(Object.keys(all).filter((k) => k.startsWith('d:')).map((k) => k.slice(2)), users.map((u) => u.dept));
  for (const d of names) depts[d] = deptRights(d);
  return {users: users.sort((a, b) => a.name < b.name ? -1 : 1), depts, sheets: typeof Sheets !== 'undefined', version: VERSION};
}
const user = (q) => read('u:' + mailOf(q.login)) || fail('Такой почты нет в списке');

const ACTIONS = {
  // Письмо с кодом. Ответ одинаковый для любой почты, чтобы по нему нельзя было узнать, кто есть в списке.
  code: (q) => alone(() => {
    const mail = mailOf(q.login), u = read('u:' + mail);
    if (count('m:' + mail, 900) >= 3) fail('Код уже запрашивали несколько раз. Подождите 15 минут.', 'wait');
    if (!u || u.off) return true;
    const code = String(parseInt(Utilities.getUuid().slice(0, 8), 16) % 1000000).padStart(6, '0');
    cache().put('c:' + mail, JSON.stringify({h: hash(code, mail), n: 0}), 600);
    if (!send(mail, 'Код для входа: ' + code, 'Код для входа в финансовый кабинет: ' + code + '\n\nДействует 10 минут. Никому его не сообщайте. Если вы не входили, ничего делать не нужно.')) fail('Письмо не отправилось. Сообщите руководителю.', 'mail');
    return true;
  }),
  login: (q) => alone(() => {
    const mail = mailOf(q.login), u = read('u:' + mail), c = JSON.parse(cache().get('c:' + mail) || 'null');
    if (Number(cache().get('f:' + mail) || 0) >= 20) fail('Слишком много неверных кодов. Попробуйте через 6 часов.', 'wait');
    if (!c || !u || u.off) fail('Код неверный или устарел. Запросите новый.', 'login');
    if (hash(String(q.code || '').replace(/\D/g, '').slice(0, 6), mail) !== c.h) {
      count('f:' + mail, 21600);
      // После пяти ошибок код сгорает.
      if (++c.n >= 5) cache().remove('c:' + mail); else cache().put('c:' + mail, JSON.stringify(c), 600);
      fail('Код неверный или устарел. Запросите новый.', 'login');
    }
    for (const k of ['c:', 'f:', 'm:']) cache().remove(k + mail);
    const s = random();
    cache().put(sessionKey(s), JSON.stringify({login: mail, ver: u.ver}), 21600);
    props().setProperty('last:' + mail, new Date().toISOString());
    return {session: s, name: u.name, rights: rightsOf(u)};
  }),
  me: (q) => { const s = session(q); return {name: s.user.name, rights: s.rights}; },
  logout: (q) => { cache().remove(sessionKey(q.session)); return true; },
  data: (q) => {
    const s = session(q);
    if (!Object.prototype.hasOwnProperty.call(NEED, q.source) || !NEED[q.source].some((r) => s.rights.includes(r))) fail('Нет доступа к этим данным', 'rights');
    return trim(q.source, load(SOURCES[q.source]), s.rights);
  },
  list: (q) => { owner(q); return list(); },
  // «Посмотреть глазами»: владелец получает такой же вход, как у сотрудника или отдела. Данные идут тем же путём и так же урезаются.
  peek: (q) => {
    owner(q);
    let as;
    if (q.login) { const u = user(q); if (u.off) fail('Доступ закрыт: этот человек в кабинет не войдёт'); as = {login: mailOf(q.login), ver: u.ver}; }
    else { if (!isDept(q.dept)) fail('Нет такого отдела'); as = {dept: q.dept}; }
    const s = random();
    cache().put(sessionKey(s), JSON.stringify(as), 3600);
    return {session: s, rights: session({session: s}).rights};
  },
  create: locked((q) => {
    const mail = mailOf(q.login);
    if (!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[a-z]{2,}$/.test(mail)) fail('Проверьте почту: ' + mail);
    if (read('u:' + mail)) fail('У почты ' + mail + ' уже есть доступ');
    if (!String(q.name || '').trim()) fail('Укажите ФИО');
    if (!isDept(q.dept)) fail('Выберите отдел');
    write('u:' + mail, {name: String(q.name).trim().slice(0, 120), dept: q.dept, rights: null, off: false, ver: random()});
    return {mailed: send(mail, 'Вам открыт финансовый кабинет', 'Вам открыт доступ в финансовый кабинет: ' + SITE + '\n\nВведите там эту почту, нажмите «Получить код» и впишите код из письма. Пароль не нужен.')};
  }),
  update: locked((q) => {
    const u = user(q);
    if (q.name !== undefined && String(q.name).trim()) u.name = String(q.name).trim().slice(0, 120);
    if (q.dept !== undefined && isDept(q.dept)) u.dept = q.dept;
    if (q.rights !== undefined) u.rights = q.rights === null ? null : clean(q.rights);
    if (q.off !== undefined) { u.off = !!q.off; u.ver = random(); }
    write('u:' + mailOf(q.login), u);
  }),
  remove: locked((q) => { user(q); const l = mailOf(q.login); props().deleteProperty('u:' + l); props().deleteProperty('last:' + l); }),
  dept: locked((q) => { if (!isDept(q.dept)) fail('Нет такого отдела'); write('d:' + q.dept, clean(q.rights)); })
};

function load(s) {
  if (typeof Sheets === 'undefined') fail('В проекте Apps Script не добавлен сервис Google Sheets API', 'setup');
  if (s.type === 'values') {
    try { return Sheets.Spreadsheets.Values.get(s.id, s.range); }
    catch (e) {
      // Лист переименовали: находим его по постоянному номеру.
      if (s.gid === undefined || !/Unable to parse range/i.test(String(e && e.message))) throw e;
      const now = (Sheets.Spreadsheets.get(s.id, {fields: 'sheets.properties(sheetId,title)'}).sheets || []).find((x) => x.properties.sheetId === s.gid);
      if (!now) throw e;
      return Sheets.Spreadsheets.Values.get(s.id, "'" + now.properties.title.replace(/'/g, "''") + "'" + s.range.slice(s.range.lastIndexOf('!')));
    }
  }
  if (s.type === 'batch') return (Sheets.Spreadsheets.Values.batchGet(s.id, {ranges: s.ranges}).valueRanges || []).map((x) => x.values || []);
  return Sheets.Spreadsheets.get(s.id, {ranges: s.ranges, includeGridData: true, fields: s.fields});
}

// >>> общий код с companies.js: что остаётся от личных данных
const coLabel = (s) => String(s || '').toLowerCase().replace(/^\s*c/, 'с').replace(/[\s(),.]+/g, ' ').trim();
// Из записи о человеке берём только имя: до первой запятой, цифры, скобки или слова «ИИН».
const coName = (s) => {
  const m = String(s || '').replace(/^\s*\d+\s*[).]\s*/, '').split(/[,\n\r\d(]|ИИН|БИН/)[0].replace(/\s+с\s*$/, '').replace(/\s+/g, ' ').trim();
  return /^[\p{L}\s"'«»“”.\-–]{2,80}$/u.test(m) ? m : '';
};
// Учредители: имя и доля.
const coOwners = (s) => {
  const list = String(s || '').split(/(?:^|[\r\n])\s*(?=\d+\s*[).]\s*\p{L})/u).map((p) => {
    const n = coName(p), d = p.match(/доля\D{0,6}(\d+(?:[.,]\d+)?)\s*%/i) || p.match(/(\d+(?:[.,]\d+)?)\s*%/);
    return n && n + (d ? ', ' + d[1] + '%' : '');
  }).filter(Boolean);
  return list.length > 1 ? list.map((x, i) => (i + 1) + ') ' + x).join('\n') : list.join('');
};
// Прикреплённые файлы: строка таблицы и ссылки по компаниям. Почта и прочие адреса не считаются.
const coDocs = (a) => {
  const sheet = ((a && a.sheets) || [])[0] || {}, rows = ((sheet.data || [])[0] || {}).rowData || [];
  let last = '';
  return rows.map((r, i) => {
    const [head, ...cells] = r.values || [], name = String((head && head.formattedValue) || '').replace(/\s+/g, ' ').replace(/\s+\)/g, ')').trim();
    if (name) last = name;
    return {at: i + 1, name: last, cells: cells.map((c) => ({text: String(c.formattedValue || '').replace(/\s+/g, ' ').trim(),
      urls: [...new Set([c.hyperlink, ...(c.textFormatRuns || []).map((x) => x.format && x.format.link && x.format.link.uri), ...(c.chipRuns || []).map((x) => x.chip && x.chip.richLinkProperties && x.chip.richLinkProperties.uri)].filter((u) => /^https:\/\//.test(u || '')))]}))};
  }).filter((r) => r.name && r.cells.some((c) => c.urls.length));
};
// <<< общий код
// Строки листа «Сведения», которые можно отдать сотруднику. Всё, чего здесь нет, не отправляем: телефоны руководителей, доверенные лица и прочее.
const CO_ROWS = ['наименование', 'бин', 'дата создания', 'юридический адрес', 'адрес склада', 'рабочий тел', 'эл почта', 'должность', 'руководитель', 'учредитель', 'уставный капитал', 'субъектность', 'окэд', 'кбе', 'талон', 'лицензи', 'срок лицензии', 'сертификат iso', 'отп', 'эцп ключ', 'недвижимое', 'движимое', 'расчетные счета', 'код огд', 'налоговый режим', 'ндс', 'численность'];
function trimCompanies(v, names) {
  let last = '';
  const out = [];
  for (const r of v) {
    const l = coLabel(r[0]);
    if (l) last = l;
    if (l ? !CO_ROWS.some((x) => l.startsWith(x)) : !last.startsWith('недвижимое')) continue;
    out.push(r.map((c, i) => {
      if (!i) return c;
      if (l.startsWith('руководитель')) return coName(c);
      if (l.startsWith('учредитель')) return coOwners(c);
      if (l.startsWith('численность') && !names) return (String(c).match(/^\s*Всего:\s*\d+[^\n\r\d]{0,8}/i) || [''])[0].trim();
      return String(c == null ? '' : c).replace(/ИИН\D{0,5}\d{12,13}/gi, '');
    }));
  }
  return out;
}

// Одна таблица нужна нескольким разделам: лишнее для сотрудника вырезаем до отправки.
function trim(name, a, rights) {
  const can = (r) => rights.includes(r);
  const low = (x) => String(x || '').trim().toLowerCase();
  if (name === 'cash') {
    const keep = [].concat(can('money') ? ['cash_mt', 'accounts', 'kl'] : [], can('debt') ? ['adv', 'post', 'unreal', 'lpu25', 'pdk25', 'mrt25'] : []);
    return {values: (a.values || []).filter((r) => keep.includes(String(r[3] || '')))};
  }
  if (name === 'registry' && !can('pay')) {
    const v = a.values || [], c = (v[0] || []).findIndex((h) => low(h).startsWith('отдел'));
    // Остаются шапка, строки с названиями компаний и платежи АХО.
    return {values: v.filter((r, i) => !i || (c >= 0 && low(r[c]) === 'ахо') || (low(r[0]) && r.slice(1).every((x) => !low(x))))};
  }
  if (name === 'coInfo') return {values: trimCompanies(a.values || [], can('hr-people'))};
  if (name === 'coDocs') {
    // Документы о людях (руководитель, учредители, доверенности) и строки с незнакомым названием сотруднику не отдаём.
    const open = CO_ROWS.filter((x) => !/^(руководитель|учредитель|численность)/.test(x)).concat('устав', 'правоустан', 'справка о', 'свидетельство о', 'регистрац');
    return {docs: coDocs(a).filter((r) => open.some((x) => coLabel(r.name).startsWith(x)))};
  }
  if (name === 'hrBook') {
    let [co, mon, ppl] = a;
    if (!can('hr-pay')) {
      const i = co.findIndex((r) => r.some((x) => low(x) === 'начислено')), c = i < 0 ? 0 : co[i].findIndex((x) => low(x) === 'начислено');
      co = i < 0 ? [] : co.map((r, k) => k === i ? r : r.slice(0, c));
      mon = mon.filter((r) => r.some((x) => low(x).startsWith('янв'))).slice(0, 1);
    }
    if (!can('hr-people') && !can('hr-left')) ppl = ppl.slice(0, 1);
    return [co, mon, ppl];
  }
  return a;
}
