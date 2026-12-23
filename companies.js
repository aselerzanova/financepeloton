// Раздел «Компании»: карточки ТОО, сроки, реквизиты, печать и выгрузка в Excel.
// Данные приходят из таблицы «Данные всех ТОО» после входа, в коде их нет.
{
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const button = (text, cls, fn) => { const b = make('button', 'kb-btn' + (cls ? ' ' + cls : ''), text); b.type = 'button'; b.addEventListener('click', () => fn(b)); return b; };
  const txt = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const pad = (x) => String(x).padStart(2, '0');

  // >>> общий код с server/Code.gs: что остаётся от личных данных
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

  // Поля ищем по подписи в таблице, а не по номеру строки.
  const FIELDS = [
    ['name', 'наименование', 'Наименование'], ['bin', 'бин', 'БИН'], ['created', 'дата создания', 'Дата создания'], ['addr', 'юридический адрес', 'Юридический адрес'],
    ['stock', 'адрес склада', 'Адрес склада'], ['phone', 'рабочий тел', 'Рабочий телефон'], ['mail', 'эл почта', 'Эл. почта'], ['job', 'должность', 'Должность руководителя'],
    ['boss', 'руководитель', 'Руководитель'], ['bossPhone', 'телефоны руководителей', 'Телефон руководителя'], ['owners', 'учредитель', 'Учредители'],
    ['capital', 'уставный капитал', 'Уставный капитал'], ['size', 'субъектность', 'Субъектность'], ['oked', 'окэд первичный', 'ОКЭД первичный'], ['oked2', 'окэд вторичный', 'ОКЭД вторичный'],
    ['kbe', 'кбе', 'КБЕ'], ['tOpt', 'талон оптовая', 'Талон (оптовая)'], ['tRoz', 'талон розничная', 'Талон (розничная)'], ['tSes', 'талон сэс', 'Талон (СЭС)'],
    ['lPharm', 'лицензия фарм', 'Лицензия (фарм. деятельность)'], ['lAtom', 'лицензии атомы', 'Лицензия (атомы)'], ['lBuild', 'лицензии строительная', 'Лицензия (строительная)'], ['lTill', 'срок лицензии', 'Срок лицензии'],
    ['iso', 'сертификат iso', 'Сертификат ISO 9001'], ['otp', 'отп', 'ОТП'], ['ecp', 'эцп ключ', 'ЭЦП действует до'], ['realty', 'недвижимое', 'Недвижимость'], ['cars', 'движимое', 'Авто'],
    ['bank', 'расчетные счета', 'Расчётные счета'], ['ogd', 'код огд', 'Код ОГД'], ['regime', 'налоговый режим', 'Налоговый режим'], ['vat', 'ндс', 'НДС'], ['staff', 'численность', 'Сотрудники']
  ];
  const TITLE = Object.fromEntries(FIELDS.map(([k, , t]) => [k, t]));
  const PERSONAL = ['boss', 'bossPhone', 'owners'];
  const absent = (s) => /^(нет|нету|0|-|–|—)$/i.test(txt(s));
  // Дата «дд.мм.гггг», в том числе без точек (ддммгггг).
  const date = (s) => {
    const m = String(s || '').match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/) || String(s || '').match(/(?:^|\D)(\d{2})(\d{2})(\d{4})(?!\d)/);
    if (!m || +m[2] < 1 || +m[2] > 12 || +m[1] < 1 || +m[1] > 31) return null;
    const now = new Date(), d = Date.UTC(+m[3], m[2] - 1, +m[1]);
    return {text: pad(m[1]) + '.' + pad(m[2]) + '.' + m[3], days: Math.round((d - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5)};
  };
  const daysText = (n) => n < 0 ? 'истекла ' + -n + ' дн. назад' : n === 0 ? 'последний день' : 'осталось ' + n + ' дн.';

  // Счета: банк, затем строки «ИИК (валюта) номер», затем БИК.
  const accounts = (s) => {
    const out = []; let bank = '', group = [];
    for (const line of String(s || '').split(/[\r\n]+/).map(txt).filter(Boolean)) {
      const a = line.match(/ИИК\s*\(?\s*([A-Z]{3})?\s*\)?\s*(KZ[0-9A-Z ]+)/i), b = line.match(/(?:БИК\s*)?\b([A-Z]{6}[A-Z0-9]{2})$/);
      if (a) { const x = {bank, cur: (a[1] || '').toUpperCase(), iik: a[2].replace(/\s/g, '').toUpperCase(), bik: ''}; group.push(x); out.push(x); }
      else if (b) { group.forEach((x) => { x.bik = b[1]; }); group = []; }
      else { bank = line; group = []; }
    }
    return out;
  };
  const staff = (s) => String(s || '').split(/[\r\n]+/).map(txt).map((l) => l.match(/^\d+\s*[.)]\s*(.+?)(?:\s+[—–-]\s+(.+))?$/)).filter(Boolean).map((m) => ({name: m[1], job: m[2] || ''}));

  // Лист читаем с колонки B, поэтому колонка c в ответе — это c + 1 в таблице.
  const cellCol = (c) => col(c + 1);
  dash.loader('coInfo', {fn: ({answer}) => {
    const v = (answer && answer.values) || [], at = {}, more = [];
    let last = '';
    v.forEach((r, i) => {
      const l = coLabel(r[0]);
      if (l) { const f = FIELDS.find(([k, p]) => at[k] === undefined && l.startsWith(p)); if (f) at[f[0]] = i; last = f ? f[0] : ''; }
      else if (last === 'realty') more.push(i);
    });
    if (at.name === undefined || at.bin === undefined) throw new Error('не нашлись строки «Наименование» и «БИН»');
    const list = [];
    v[at.name].forEach((n, c) => {
      if (!c || !txt(n)) return;
      const o = {};
      for (const [k] of FIELDS) o[k] = at[k] === undefined ? '' : String(v[at[k]][c] ?? '').trim();
      o.name = txt(n);
      const land = [o.realty, ...more.map((i) => String(v[i][c] ?? '').trim())].filter(Boolean), real = land.filter((x) => !absent(x));
      o.realty = real.length ? real.join('\n') : land[0] || '';
      o.raw = Object.fromEntries(PERSONAL.map((k) => [k, o[k]]));
      o.boss = coName(o.boss); o.owners = coOwners(o.owners);
      o.accounts = accounts(o.bank); o.people = staff(o.staff);
      const all = o.staff.match(/Всего:\s*(\d+)/i);
      o.count = o.people.length || (all ? +all[1] : null);
      // Сроки: ЭЦП и всё, где в таблице прямо написано «до».
      o.terms = [];
      o.url = kbLink.cell('coInfo', cellCol(c) + '2');
      const term = (what, s, key) => { const d = date(s); if (d && !o.terms.some((t) => t.what !== 'ЭЦП' && what !== 'ЭЦП' && t.text === d.text)) o.terms.push({co: o.name, what, url: kbLink.cell('coInfo', cellCol(c) + (at[key] + 1)), ...d}); };
      term('ЭЦП', o.ecp, 'ecp');
      for (const k of ['tOpt', 'tRoz', 'tSes', 'lPharm', 'lAtom', 'lBuild', 'iso']) if (/^\s*до\s/i.test(o[k])) term(TITLE[k], o[k], k);
      term('Лицензия', o.lTill, 'lTill');
      o.c = c; o.id = list.length; list.push(o);
    });
    if (!list.length) throw new Error('в листе «Сведения» нет компаний');
    list.missing = FIELDS.filter(([k]) => at[k] === undefined && k !== 'bossPhone').map((f) => f[2]);
    return {rows: list};
  }});

  dash.loader('coDocs', {fn: ({answer}) => ({rows: (answer && answer.docs) || coDocs(answer)})});
  // Файлы компании и то, что в таблице записано, но не прикреплено.
  const filesOf = (o) => {
    const g = dash.data('coDocs'), have = [], miss = [];
    if (g.status !== 'ok') return {wait: g.status === 'loading', bad: g.status === 'error', have, miss};
    for (const r of g.data) {
      const c = r.cells[o.c - 1]; if (!c) continue;
      const x = {name: r.name, text: c.text.replace(/\.pdf$/i, ''), cell: kbLink.cell('coInfo', cellCol(o.c) + r.at)};
      if (c.urls.length) c.urls.forEach((url, i) => have.push({...x, name: x.name + (c.urls.length > 1 ? ', файл ' + (i + 1) : ''), url}));
      else if (x.text && !/^(нет|нету|0|-|–|—)$/i.test(x.text)) miss.push(x);
    }
    return {have, miss};
  };
  const files = (o) => {
    const {wait, bad, have, miss} = filesOf(o), s = make('section', 'kb-co-b kb-co-docs'), box = make('div', 'kb-docs');
    s.append(make('h3', '', 'Документы' + (have.length ? ': ' + have.length : '')));
    if (wait || bad) { s.append(make('p', 'kb-note', wait ? 'Загружаю…' : 'Документы не загрузились. Нажмите «Обновить».')); return s; }
    const item = (x, url, cls, sub) => { const a = make('a', cls); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.append(make('b', '', x.name), make('small', '', sub)); box.append(a); };
    have.forEach((x) => item(x, x.url, '', (x.text ? x.text + ' · ' : '') + 'открыть файл ↗'));
    miss.forEach((x) => item(x, x.cell, 'none', x.text + ' · файл не прикреплён ↗'));
    if (box.children.length) s.append(box); else s.append(make('p', 'kb-note', 'В таблице у этой компании нет прикреплённых файлов.'));
    if (isOwner()) s.append(make('p', 'kb-note', 'Чтобы добавить документ, например устав, вставьте ссылку на файл в ячейку компании в таблице и нажмите «Обновить».'));
    return s;
  };

  // Значение для показа: пустое поле и «нет» — разные вещи.
  const show = (o, k) => {
    if (k === 'ecp') { const d = date(o.ecp); return d ? d.text : txt(o.ecp) || ''; }
    if (k === 'bank') return o.accounts.length ? o.accounts.map((a) => [a.cur, a.iik, a.bank, a.bik].filter(Boolean).join(' · ')).join('\n') : o.bank;
    if (k === 'staff') return o.count === null ? '' : String(o.count);
    if (k === 'boss' && !o.boss && o.raw.boss) return 'имя не распознано, проверьте запись в таблице';
    if (k === 'owners' && !o.owners && o.raw.owners) return 'имена не распознаны, проверьте запись в таблице';
    const s = k === 'realty' || k === 'owners' ? o[k] : txt(o[k]);
    return absent(s) ? 'нет' : s;
  };
  const tone = (n) => n <= 30 ? 'red' : n <= 60 ? 'amber' : 'ok';
  const isOwner = () => window.kbAccess.can('access');

  // ---- реквизиты ----
  const requisites = (o, a) => [o.name, 'БИН: ' + (o.bin || 'не заполнено'), 'Юридический адрес: ' + (txt(o.addr) || 'не заполнено'),
    ...(a ? ['ИИК' + (a.cur ? ' (' + a.cur + ')' : '') + ': ' + a.iik, 'Банк: ' + (a.bank || 'не заполнено'), 'БИК: ' + (a.bik || 'не заполнено')] : ['Счёт: не заполнено']),
    ...(txt(o.kbe) ? ['КБЕ: ' + txt(o.kbe)] : []), (txt(o.job) || 'Руководитель') + ': ' + (o.boss || 'не заполнено')].join('\n');
  const copy = (b, text) => navigator.clipboard.writeText(text).then(() => 'Скопировано', () => 'Не скопировалось').then((t) => {
    if (b.dataset.was === undefined) b.dataset.was = b.textContent;
    b.textContent = t; clearTimeout(b.timer); b.timer = setTimeout(() => { b.textContent = b.dataset.was; }, 1800);
  });

  // ---- полная карточка ----
  const BLOCKS = [
    ['Реквизиты и счета', ['bin', 'created', 'capital', 'kbe', 'bank']],
    ['Адреса и контакты', ['addr', 'stock', 'phone', 'mail']],
    ['Руководитель и учредители', ['job', 'boss', 'bossPhone', 'owners']],
    ['Налоги и ОКЭД', ['regime', 'vat', 'ogd', 'size', 'oked', 'oked2']],
    ['Лицензии, талоны, ЭЦП', ['ecp', 'lTill', 'lAtom', 'lPharm', 'lBuild', 'tOpt', 'tRoz', 'tSes', 'iso', 'otp']],
    ['Имущество', ['realty', 'cars']],
    ['Сотрудники', ['staff']]
  ];
  // Для печати (paper) личные данные не выводятся никогда.
  const details = (o, paper, open) => BLOCKS.map(([title, keys]) => {
    const s = make('section', 'kb-co-b'), dl = make('dl');
    s.append(make('h3', '', title));
    for (const k of keys) {
      if (k === 'bossPhone' && !open) continue;
      const raw = open && PERSONAL.includes(k), v = raw ? o.raw[k] : show(o, k), dd = make('dd', v ? '' : 'none', v || 'не заполнено');
      const d = k === 'ecp' || k === 'lTill' ? date(o[k]) : null;
      if (d) dd.append(make('span', 'kb-pill ' + tone(d.days), daysText(d.days).replace('истекла', k === 'ecp' ? 'истекла' : 'истёк')));
      if (k === 'bank') {
        const bad = o.accounts.filter((a) => a.iik.length !== 20);
        if (bad.length) dd.append(make('span', 'kb-pill red', 'проверьте номер, должно быть 20 знаков: ' + bad.map((a) => a.iik).join(', ')));
      }
      dl.append(make('dt', '', TITLE[k]), dd);
    }
    s.append(dl);
    if (title === 'Сотрудники' && o.people.length) {
      const ul = make('ul'); for (const p of o.people) { const li = make('li', '', p.name); if (p.job) li.append(make('small', '', p.job)); ul.append(li); }
      s.append(ul);
    }
    return s;
  });
  const box = document.getElementById('kb-co-dialog');
  const openCard = (o) => {
    let open = false;
    const body = make('div', 'kb-co-grid'), head = make('div', 'kb-co-head'), acts = make('div', 'kb-acts'), h = make('h2', '', o.name);
    h.tabIndex = -1;
    const sel = make('select'); sel.setAttribute('aria-label', 'Счёт для реквизитов');
    o.accounts.forEach((a, i) => sel.append(new Option([a.cur, a.bank, '…' + a.iik.slice(-4)].filter(Boolean).join(' · '), i)));
    const first = o.accounts.findIndex((a) => a.cur === 'KZT'); if (first >= 0) sel.value = first;
    acts.append(button('Скопировать реквизиты', 'main', (b) => copy(b, requisites(o, o.accounts[sel.value]))));
    if (o.accounts.length > 1) acts.append(sel);
    acts.append(button('Печать или PDF', '', () => print(o)));
    const go = make('a', 'kb-btn', 'Открыть в таблице ↗'); go.href = o.url; go.target = '_blank'; go.rel = 'noopener'; acts.append(go);
    if (isOwner()) {
      const b = button('Показать личные данные', '', () => { open = !open; b.textContent = open ? 'Скрыть личные данные' : 'Показать личные данные'; fill(); });
      acts.append(b);
    }
    const fill = () => body.replaceChildren(files(o), ...details(o, false, open));
    fill();
    head.append(h, button('Закрыть', '', () => box.close()));
    box.replaceChildren(head, acts, body);
    if (!box.open) box.showModal();
    h.focus(); box.scrollTop = 0;
  };
  box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
  box.addEventListener('close', () => box.replaceChildren());

  const paper = document.getElementById('kb-print');
  const print = (o) => {
    const g = make('div', 'kb-co-grid'); g.append(...details(o, true, false));
    paper.replaceChildren(make('h1', '', o.name), g);
    document.body.classList.add('kb-printing');
    const was = document.title; document.title = o.name.replace(/["«»“”]/g, '');
    window.addEventListener('afterprint', () => { document.body.classList.remove('kb-printing'); paper.replaceChildren(); document.title = was; }, {once: true});
    window.print();
  };

  // ---- Excel: файл собирается в браузере, без сторонних библиотек ----
  const crcTable = Array.from({length: 256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = (b) => { let c = ~0; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const zip = (files) => {
    const enc = new TextEncoder(), parts = [], dir = []; let pos = 0, dirLen = 0;
    const le = (...xs) => new Uint8Array(xs.flatMap(([v, n]) => Array.from({length: n}, (_, i) => v >>> 8 * i & 255)));
    for (const [name, text] of files) {
      const n = enc.encode(name), d = enc.encode(text), meta = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x21, 2], [crc(d), 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]];
      const h = le([0x04034b50, 4], ...meta), c = le([0x02014b50, 4], [20, 2], ...meta, [0, 2], [0, 2], [0, 2], [0, 4], [pos, 4]);
      parts.push(h, n, d); dir.push(c, n); pos += h.length + n.length + d.length; dirLen += c.length + n.length;
    }
    return new Blob([...parts, ...dir, le([0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [dirLen, 4], [pos, 4], [0, 2])], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  };
  const col = (i) => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);
  const xml = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const excel = (rows) => {
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006/';
    const wide = rows[0].map((_, i) => Math.min(60, Math.max(12, ...rows.map((r) => Math.max(...String(r[i]).split('\n').map((x) => x.length)) + 2))));
    return zip([
      ['[Content_Types].xml', H + '<Types xmlns="' + P + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
      ['_rels/.rels', H + '<Relationships xmlns="' + P + 'relationships"><Relationship Id="rId1" Type="' + R + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', H + '<workbook xmlns="' + M + '" xmlns:r="' + R + '"><sheets><sheet name="Компании" sheetId="1" r:id="rId1"/></sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', H + '<Relationships xmlns="' + P + 'relationships"><Relationship Id="rId1" Type="' + R + '/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="' + R + '/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml', H + '<styleSheet xmlns="' + M + '"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF3F7355"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf xfId="0" numFmtId="49" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'],
      ['xl/worksheets/sheet1.xml', H + '<worksheet xmlns="' + M + '"><sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols>' + wide.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols><sheetData>' +
        rows.map((r, y) => '<row r="' + (y + 1) + '">' + r.map((c, x) => '<c r="' + col(x) + (y + 1) + '" s="' + (y ? 2 : 1) + '" t="inlineStr"><is><t xml:space="preserve">' + xml(c) + '</t></is></c>').join('') + '</row>').join('') +
        '</sheetData><autoFilter ref="A1:' + col(rows[0].length - 1) + rows.length + '"/></worksheet>']
    ]);
  };
  const save = (list, keys) => {
    const cols = ['name', ...keys], rows = [cols.map((k) => k === 'staff' ? 'Сотрудников' : TITLE[k]), ...list.map((o) => cols.map((k) => show(o, k) || 'не заполнено'))];
    const a = make('a'), d = new Date(); a.href = URL.createObjectURL(excel(rows)); a.download = 'Компании ' + pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear() + '.xlsx';
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  // ---- экран раздела ----
  const OUT = FIELDS.map((f) => f[0]).filter((k) => k !== 'name' && k !== 'bossPhone');
  const START = ['bin', 'addr', 'job', 'boss', 'regime', 'vat', 'ecp', 'bank'];
  const picked = new Set(), fields = new Set(START);
  let query = '', only = 'all', shown = [];
  const $ = (id) => document.getElementById(id);
  const near = (o) => o.terms.some((t) => t.days <= 60);
  const FILTERS = [['all', 'Все', () => true], ['soon', 'Сроки до 60 дней', near], ['nofile', 'Нет файла', (o) => filesOf(o).miss.length > 0], ['vat', 'С НДС', (o) => !!date(o.vat)], ['novat', 'Без НДС', (o) => /^не\s+плательщик/i.test(txt(o.vat))]];
  const plain = (s) => s.toLowerCase().replace(/["«»“”]/g, '').replace(/ё/g, 'е');
  const found = (o) => plain(o.name + ' ' + o.bin + ' ' + o.boss).includes(plain(query.trim())) && FILTERS.find((f) => f[0] === only)[2](o);

  const card = (o) => {
    const c = make('article', 'kb-co'), b = make('button', 'kb-co-open'), l = make('label', 'kb-co-pick'), i = make('input'); b.type = 'button'; i.type = 'checkbox'; i.checked = picked.has(o.name);
    i.setAttribute('aria-label', 'Выбрать для выгрузки: ' + o.name);
    i.addEventListener('change', () => { if (i.checked) picked.add(o.name); else picked.delete(o.name); count(); }); l.append(i);
    b.append(make('b', '', o.name)); b.addEventListener('click', () => openCard(o));
    const dl = make('dl'), line = (t, v) => dl.append(make('dt', '', t), make('dd', v ? '' : 'none', v || 'не заполнено'));
    line('БИН', txt(o.bin)); line(txt(o.job) || 'Руководитель', show(o, 'boss')); line('НДС', show(o, 'vat')); line('Режим', show(o, 'regime'));
    const e = make('div', 'kb-co-ecp'), d = date(o.ecp);
    if (d) {
      const t = make('div', 'kb-co-track'), f = make('i', tone(d.days)); f.style.width = Math.max(3, Math.min(100, d.days / 365 * 100)) + '%'; t.append(f);
      e.append(make('span', '', 'ЭЦП до ' + d.text), make('b', tone(d.days), daysText(d.days)), t);
    } else e.append(make('span', 'none', 'Срок ЭЦП не заполнен'));
    const f = filesOf(o); if (f.have.length || f.miss.length) line('Файлы', f.have.length + (f.miss.length ? ', не прикреплено ' + f.miss.length : ''));
    c.append(l, b, dl, e);
    return c;
  };
  const count = () => {
    const n = picked.size;
    $('kb-co-save').textContent = 'Скачать Excel: ' + (n || shown.length) + (n ? ' выбрано' : ' на экране');
    $('kb-co-save').disabled = !(n || shown.length) || !fields.size;
    $('kb-co-clear').hidden = !n;
  };
  const cards = () => {
    const g = dash.data('coInfo'); if (g.status !== 'ok') return;
    shown = g.data.filter(found);
    $('kb-co-list').replaceChildren(...(shown.length ? shown.map(card) : [make('p', 'kb-note', 'Ничего не найдено.')]));
    $('kb-co-filters').replaceChildren(...FILTERS.map(([k, t, fn]) => { const b = button(t + ' · ' + g.data.filter(fn).length, k === only ? 'main' : '', () => { only = k; cards(); $('kb-co-filters').querySelector('.main').focus(); }); b.setAttribute('aria-pressed', k === only); return b; }));
    count();
  };
  const terms = (list) => {
    const all = list.flatMap((o) => o.terms.map((t) => ({...t, o}))).sort((a, b) => a.days - b.days), soon = all.filter((t) => t.days <= 60), out = [];
    const pic = window.kbStrip('Сроки ЭЦП и лицензий на год вперёд', all.filter((t) => t.days <= 365).map((t) => ({url: t.url, days: t.days, red: 30, amber: 60, tip: t.co + '\n' + t.what + ' до ' + t.text + '\n' + (t.days < 0 ? 'срок вышел ' + -t.days + ' дн. назад' : 'осталось ' + t.days + ' дн.')})), 365, [0, 90, 180, 365]);
    if (pic) out.push(pic);
    const groups = [['Срок вышел', (t) => t.days < 0], ['Истекает за 30 дней', (t) => t.days >= 0 && t.days <= 30], ['Истекает за 31–60 дней', (t) => t.days > 30]];
    const w = make('div', 'kb-co-terms');
    for (const [title, fn] of groups) {
      const rows = soon.filter(fn), s = make('div'); s.append(make('h3', '', title + ': ' + rows.length));
      for (const t of rows) { const b = make('button', 'kb-co-term ' + tone(t.days)); b.type = 'button'; b.append(make('b', '', t.o.name), make('span', '', t.what + ' до ' + t.text + (t.days < 0 ? ', ' + -t.days + ' дн. назад' : ', ' + t.days + ' дн.'))); b.addEventListener('click', () => openCard(t.o)); s.append(b); }
      if (!rows.length) s.append(make('p', 'kb-note', 'нет'));
      w.append(s);
    }
    out.push(w);
    const none = list.filter((o) => !date(o.ecp)).map((o) => o.name);
    if (none.length) out.push(make('p', 'kb-note', 'Срок ЭЦП не заполнен: ' + none.join(', ') + '.'));
    if (list.missing.length) out.push(make('p', 'kb-cover bad', 'В таблице не нашлись строки: ' + list.missing.join(', ') + '.'));
    return out;
  };
  dash.draw('coBadge', (el) => {
    const g = dash.data('coInfo'), n = g.status === 'ok' ? g.data.flatMap((o) => o.terms).filter((t) => t.days <= 30).length : 0;
    el.textContent = n; el.hidden = !n; el.title = 'Срок вышел или истекает за 30 дней';
  });
  let last = null, lastDocs = null;
  dash.draw('companies', (el) => {
    const g = dash.data('coInfo');
    if (g.status === 'ok') { const d = dash.data('coDocs'); if (last === g.data && lastDocs === d.data) return; last = g.data; lastDocs = d.data; }
    else {
      // После выхода или без права на экране ничего не остаётся.
      last = null; shown = []; picked.clear(); query = ''; only = 'all'; $('kb-co-q').value = ''; if (box.open) box.close(); paper.replaceChildren();
      for (const id of ['kb-co-list', 'kb-co-terms', 'kb-co-filters']) $(id).replaceChildren();
      $('kb-co-terms').textContent = g.status === 'error' ? 'нет данных' : 'Загружаю…'; count(); el.classList.add('wait'); return;
    }
    el.classList.remove('wait');
    for (const n of picked) if (!g.data.some((o) => o.name === n)) picked.delete(n);
    $('kb-co-terms').replaceChildren(...terms(g.data)); cards();
  });
  $('kb-co-q').addEventListener('input', (e) => { query = e.target.value; cards(); });
  $('kb-co-clear').addEventListener('click', () => { picked.clear(); cards(); });
  $('kb-co-save').addEventListener('click', () => { const g = dash.data('coInfo'); if (g.status === 'ok') save(picked.size ? g.data.filter((o) => picked.has(o.name)) : shown, OUT.filter((k) => fields.has(k))); });
  $('kb-co-fields').append(...OUT.map((k) => {
    const l = make('label'), i = make('input'); i.type = 'checkbox'; i.checked = fields.has(k);
    i.addEventListener('change', () => { if (i.checked) fields.add(k); else fields.delete(k); count(); });
    l.append(i, make('span', '', k === 'staff' ? 'Число сотрудников' : TITLE[k])); return l;
  }));
}
