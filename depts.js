// Разделы отделов: Кадры и HR, Бухгалтерия, АХО. Цифры и имена приходят из таблиц после входа, в коде их нет.
{
  const {money, hbars, sumKzt, sumFx, GREY} = window.kb;

  // ---- общие помощники ----
  const num = (s) => { const n = Number(String(s ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
  const txt = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const iso = (s) => { const m = txt(s).match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/); return m ? m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0') : ''; };
  const ru = (d) => d ? d.slice(8, 10) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4) : '';
  const today = () => { const d = new Date(), p = (x) => String(x).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const sum = (a, f) => a.reduce((s, r) => s + f(r), 0);
  const int = (n) => Math.round(n).toLocaleString('ru-RU');
  const short = (c) => txt(c).replace(/(^|\s)(ТОО|TOO)(?=\s|$)/gi, ' ').replace(/["«»“”]/g, '').trim();
  const unpaid = (r) => r.status.trim().toUpperCase() === 'НЕТ';
  // Запоминаем номер строки в таблице, чтобы открыть её по ссылке.
  const mark = (v) => v.forEach((r, i) => { r.at = i + 1; });
  const need = (v, what) => { if (!Array.isArray(v) || !v.length) throw new Error('пустой лист' + (what ? ' «' + what + '»' : '')); mark(v); return v; };
  // Ищет строку заголовков, где есть все названия, и возвращает номера колонок.
  const heads = (v, names) => {
    for (let i = 0; i < Math.min(v.length, 12); i++) {
      const h = v[i].map((x) => txt(x).toLowerCase());
      const at = names.map((n) => h.findIndex((x) => x.startsWith(n.toLowerCase())));
      if (at.every((x) => x >= 0)) return {row: i, at, head: v[i]};
    }
    throw new Error('не нашлись колонки: ' + names.join(', '));
  };
  const group = (rows, key, val) => {
    const by = new Map();
    for (const r of rows) { const k = key(r); const g = by.get(k) || {label: k, amount: 0, count: 0, rows: []}; g.amount += val(r); g.count += 1; g.rows.push(r); by.set(k, g); }
    return [...by.values()].sort((a, b) => b.amount - a.amount);
  };
  const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c;
  const values = (a) => need(a && a.values);

  // Раскрывающийся список: заголовок с числом строк, внутри строки «название · пояснение — значение».
  const list = (name, src, fn) => dash.draw(name, (el) => {
    const g = dash.data(src);
    if (g.status !== 'ok') { el.textContent = g.status === 'error' ? 'нет данных' : ''; return; }
    const {title, items, empty, open} = fn(g.data);
    const was = el.querySelector('details');
    el.replaceChildren();
    if (!items.length) { el.textContent = empty || ''; return; }
    const d = document.createElement('details'); d.className = 'kb-list'; d.open = was ? was.open : !!open;
    const su = document.createElement('summary'); su.textContent = title + ' (' + items.length + ')'; d.appendChild(su);
    const ul = document.createElement('ul');
    for (const it of items) {
      const li = document.createElement('li'), n = document.createElement(it.url ? 'a' : 'span'), b = document.createElement('b');
      n.textContent = it.label;
      if (it.url) { n.href = it.url; n.target = '_blank'; n.rel = 'noopener'; n.title = 'Открыть строку в таблице'; }
      if (it.note) { const sm = document.createElement('small'); sm.textContent = it.note; n.appendChild(sm); }
      b.textContent = it.value || ''; if (it.warn) b.className = 'kb-warn';
      li.append(n, b); ul.appendChild(li);
    }
    d.appendChild(ul); el.appendChild(d);
  });

  // ================= Кадры и HR =================
  dash.loader('hrBook', {fn: ({answer}) => {
    const [co, mon, ppl] = answer;
    const c = heads(need(co, 'Компании'), ['Компания', 'Сотрудников', 'Работают', 'Уволены', 'Начислено']);
    const companies = co.slice(c.row + 1).filter((r) => txt(r[0])).map((r) => ({name: txt(r[c.at[0]]), working: num(r[c.at[2]]), accrued: num(r[c.at[4]])}));
    const m = heads(need(mon, 'По месяцам'), ['Компания', 'Янв', 'Итого']);
    const total = mon.find((r) => txt(r[m.at[0]]) === 'Итого') || [];
    const months = m.head.slice(m.at[1], m.at[2]).map((h, i) => ({label: txt(h), amount: num(total[m.at[1] + i])}));
    const p = heads(need(ppl, 'Сотрудники'), ['Сотрудник', 'Где числится', 'Должность', 'Статус', 'Дата увольнения']);
    // Строка «Сотрудник» без имени — остаток шапки из ведомости, не человек.
    const people = ppl.slice(p.row + 1).filter((r) => txt(r[0]) && txt(r[p.at[0]]) && txt(r[p.at[0]]) !== 'Сотрудник')
      .map((r) => ({at: r.at, name: txt(r[p.at[0]]), where: txt(r[p.at[1]]), job: txt(r[p.at[2]]), status: txt(r[p.at[3]]), left: iso(r[p.at[4]])}));
    return [{companies, months, people, basis: txt(c.head[c.at[2]])}];
  }});
  dash.calc('hrSum', {inputs: ['hrBook'], fn: ([b]) => {
    const year = today().slice(0, 4), left = b.people.filter((p) => /^уволен/i.test(p.status));
    return [{working: b.people.filter((p) => /^работает/i.test(p.status)).length,
      left: left.filter((p) => p.left.startsWith(year)).length,
      check: b.people.filter((p) => /^проверить/i.test(p.status)).length,
      accrued: sum(b.companies, (r) => r.accrued), basis: b.basis}];
  }});
  hbars('hrByCo', 'hrBook', ([b]) => b.companies.filter((r) => r.working).sort((x, y) => y.working - x.working)
    .map((r) => ({label: r.name, amount: r.working, text: int(r.working), pct: false})));
  hbars('hrMonths', 'hrBook', ([b]) => b.months.map((r) => ({label: r.label, amount: r.amount, pct: false})));
  list('hrCheck', 'hrBook', ([b]) => ({title: 'Проверить статус', items: b.people.filter((p) => /^проверить/i.test(p.status))
    .map((p) => ({url: kbLink.row('hrBook', p.at), label: p.name, note: p.where + ' · ' + p.status.replace(/^проверить:?\s*/i, '')}))}));
  list('hrLeft', 'hrBook', ([b]) => ({title: 'Уволены в этом году', open: true, empty: 'В этом году увольнений нет.',
    items: b.people.filter((p) => /^уволен/i.test(p.status) && p.left.startsWith(today().slice(0, 4))).sort((x, y) => x.left < y.left ? 1 : -1)
      .map((p) => ({url: kbLink.row('hrBook', p.at), label: p.name, note: p.where + ' · ' + p.job, value: ru(p.left)}))}));

  const LONG = 28; // дней неиспользованного отпуска, с которых показываем в списке
  dash.loader('hrLeave', {fn: ({answer}) => {
    const v = values(answer), h = heads(v, ['Структурное', 'ФИО', 'Дата принятия', 'Использованные', 'Остаток']);
    let company = '';
    const rows = [];
    for (const r of v.slice(h.row + 1)) {
      if (txt(r[h.at[0]])) company = short(r[h.at[0]]);
      const name = txt(r[h.at[1]]), rest = txt(r[h.at[4]]);
      if (name && iso(r[h.at[2]]) && rest) rows.push({at: r.at, name, company, used: num(r[h.at[3]]), rest: num(rest)});
    }
    return rows;
  }});
  dash.calc('leaveSum', {inputs: ['hrLeave'], fn: (r) => [{days: sum(r, (x) => x.rest), long: r.filter((x) => x.rest >= LONG).length, count: r.length}]});
  hbars('leaveByCo', 'hrLeave', (r) => group(r, (x) => x.company, (x) => x.rest).map((g) => ({label: g.label, note: g.count + ' чел.', amount: g.amount, text: int(g.amount) + ' дн.', pct: false})));
  list('leaveLong', 'hrLeave', (r) => ({title: 'Остаток ' + LONG + ' дней и больше', open: true, empty: 'Таких сотрудников нет.',
    items: r.filter((x) => x.rest >= LONG).sort((a, b) => b.rest - a.rest).map((x) => ({url: kbLink.row('hrLeave', x.at), label: x.name, note: x.company, value: int(x.rest) + ' дн.'}))}));

  dash.loader('hrTrips', {fn: ({answer}) => {
    const codes = ['PG', 'PMX', 'MAT', 'HM', 'AE', 'QMEQ', 'LS', 'JV'];
    return answer.flatMap((v, i) => {
      if (!v.length) return [];
      mark(v);
      const h = heads(v, ['Дата приказа', 'Номер', 'Сотрудник', 'Статус']);
      // Статус проставлен заранее и в пустых строках, поэтому берём только строки с датой или номером приказа.
      return v.slice(h.row + 1).filter((r) => txt(r[h.at[2]]) && (txt(r[h.at[0]]) || txt(r[h.at[1]])))
        .map((r) => ({at: r.at, code: codes[i], date: iso(r[h.at[0]]), no: txt(r[h.at[1]]), name: txt(r[h.at[2]]), status: txt(r[h.at[3]])}));
    });
  }});
  const tripOpen = (r) => /^не\s/i.test(r.status) || !r.status;
  dash.calc('tripSum', {inputs: ['hrTrips'], fn: (r) => [{all: r.length, open: r.filter(tripOpen).length}]});
  list('tripList', 'hrTrips', (r) => ({title: 'Не закрытые командировки', open: true, empty: 'Незакрытых командировок в таблице нет.',
    items: r.filter(tripOpen).sort((a, b) => a.date < b.date ? 1 : -1).map((x) => ({url: kbLink.trip(x), label: x.name, note: x.code + (x.no ? ' · приказ № ' + x.no : ''), value: ru(x.date)}))}));

  // ================= Бухгалтерия =================
  dash.loader('accPay', {fn: ({answer}) => {
    const v = values(answer), h = heads(v, ['ТОО Плательщик', 'Дата оплаты', 'Получатель', 'Сумма', 'Валюта', 'Статья', 'Примечание', 'Статус']);
    const norm = (s) => short(s).toLowerCase().replace(/[^a-zа-яёәіңғүұқөһ0-9]/gi, '');
    const own = new Set(v.slice(h.row + 1).map((r) => norm(r[h.at[0]])).filter(Boolean));
    return v.slice(h.row + 1).filter((r) => iso(r[h.at[1]])).map((r) => ({at: r.at, company: short(r[h.at[0]]), date: iso(r[h.at[1]]), to: txt(r[h.at[2]]), amount: num(r[h.at[3]]),
      currency: txt(r[h.at[4]]), article: txt(r[h.at[5]]).replace(/\s*\(\d{4}[^)]*\)$/, '').replace(/ за Месяц \d{4}г\.?$/i, '') || 'Без статьи', note: txt(r[h.at[6]]), status: txt(r[h.at[7]]), internal: own.has(norm(r[h.at[2]]))}))
      .filter((r) => !r.internal);
  }});
  const paySum = (rows) => {
    const u = rows.filter(unpaid), t = today(), late = u.filter((r) => r.date < t);
    return [{sum: sumKzt(u), fx: sumFx(u), count: u.length, today: sumKzt(u.filter((r) => r.date === t)), lateCount: late.length, late: sumKzt(late)}];
  };
  const kzt = (r) => !r.currency || r.currency.toUpperCase() === 'KZT' ? r.amount : 0;
  const byArticle = (rows) => group(rows.filter(unpaid), (r) => r.article || 'Без статьи', kzt).map((g) => ({label: g.label, note: g.count + ' ' + plural(g.count, 'платёж', 'платежа', 'платежей'), amount: g.amount}));
  const payList = (src) => (rows) => ({title: 'Все неоплаченные', empty: 'Неоплаченных нет.', items: rows.filter(unpaid).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : b.amount - a.amount)
    .map((r) => ({url: kbLink.row(src, r.at), label: r.to || r.recipient || r.note || 'Получатель не указан', note: ru(r.date) + ' · ' + short(r.company) + ' · ' + (r.article || 'Без статьи'), value: kzt(r) || !r.currency ? money(r.amount) : int(r.amount) + ' ' + r.currency, warn: r.date < today()}))});
  dash.calc('accPaySum', {inputs: ['accPay'], fn: paySum});
  hbars('accPayArt', 'accPay', byArticle);
  list('accPayList', 'accPay', payList('accPay'));

  dash.loader('accKpn', {fn: ({answer}) => {
    const v = values(answer), codes = v[0].map(txt);
    const from = v.findIndex((r) => /^КПН за 2026/i.test(txt(r[0])));
    const row = from < 0 ? null : v.slice(from).find((r) => txt(r[0]).toLowerCase() === 'кпн к оплате');
    if (!row) throw new Error('не нашлась строка «КПН к оплате» за 2026 год');
    return codes.map((c, i) => ({at: row.at, label: c, amount: num(row[i])})).filter((r, i) => i > 0 && r.label && !/^итого/i.test(r.label));
  }});
  dash.calc('kpnSum', {inputs: ['accKpn'], fn: (r) => [{total: sum(r, (x) => x.amount)}]});
  hbars('kpnBar', 'accKpn', (r) => r.slice().sort((a, b) => b.amount - a.amount));

  dash.loader('accEsf', {fn: ({answer}) => {
    const v = values(answer), h = heads(v, ['Компания', 'Не выписано', 'Ближайший срок']);
    // Служебная колонка: с какой строки начинается компания на листе «Общие сведения ЭСФ».
    const full = h.head.findIndex((x) => /^строка/i.test(txt(x)));
    return v.slice(h.row + 1).filter((r) => txt(r[0]) && txt(r[h.at[0]])).map((r) => ({at: r.at, full: full < 0 ? 0 : num(r[full]), name: txt(r[h.at[0]]).split('/')[0].trim(), left: num(r[h.at[1]]), days: txt(r[h.at[2]]) === '' ? null : num(r[h.at[2]])}));
  }});
  dash.calc('esfSum', {inputs: ['accEsf'], fn: (r) => { const d = r.filter((x) => x.left && x.days !== null).map((x) => x.days);
    return [{left: sum(r, (x) => x.left), near: d.length ? Math.min(...d) + ' дн.' : 'нет срочных'}]; }});
  list('esfList', 'accEsf', (r) => ({title: 'Компании, где не всё выписано', open: true, empty: 'Все ЭСФ выписаны.',
    items: r.filter((x) => x.left).sort((a, b) => (a.days ?? 1e9) - (b.days ?? 1e9)).map((x) => ({url: kbLink.esf(x), label: x.name, note: x.left + ' ' + plural(x.left, 'строка', 'строки', 'строк'), value: x.days === null ? '' : 'осталось ' + x.days + ' дн.', warn: x.days !== null && x.days <= 3}))}));

  dash.loader('accNotes', {fn: ({answer}) => {
    const v = values(answer), h = heads(v, ['сокращенное', 'По какому вопросу', 'Статус', 'Дата и время']);
    let company = ''; const rows = [];
    for (const r of v.slice(h.row + 1)) {
      if (txt(r[h.at[0]])) company = txt(r[h.at[0]]);
      if (txt(r[h.at[1]])) rows.push({at: r.at, company, about: txt(r[h.at[1]]), status: txt(r[h.at[2]]) || 'Без статуса', date: iso(r[h.at[3]])});
    }
    return rows;
  }});
  const noteOpen = (r) => !/^(исполнен|ознакомлен|отозван)/i.test(r.status);
  dash.calc('notesSum', {inputs: ['accNotes'], fn: (r) => [{all: r.length, open: r.filter(noteOpen).length}]});
  list('notesList', 'accNotes', (r) => ({title: 'Все уведомления 2026', empty: 'Уведомлений нет.', items: r.slice().sort((a, b) => a.date < b.date ? 1 : -1)
    .map((x) => ({url: kbLink.row('accNotes', x.at), label: x.company + ': ' + x.about, note: x.date ? 'получено ' + ru(x.date) : '', value: x.status, warn: noteOpen(x)}))}));

  dash.loader('accDocs', {fn: ({answer}) => {
    const v = values(answer), h = heads(v, ['Компания', 'Всего документов', 'Не донесли, шт', 'Сумма не донесённых', 'Собрано']);
    const rows = [];
    for (const r of v.slice(h.row + 1)) {
      const name = txt(r[h.at[0]]);
      if (!name || /^итого/i.test(name)) break;
      rows.push({at: r.at, code: txt(r[0]), name, all: num(r[h.at[1]]), left: num(r[h.at[2]]), amount: num(r[h.at[3]]), done: txt(r[h.at[4]])});
    }
    return rows;
  }});
  dash.calc('docsSum', {inputs: ['accDocs'], fn: (r) => { const all = sum(r, (x) => x.all), left = sum(r, (x) => x.left);
    return [{left, amount: sum(r, (x) => x.amount), done: all ? Math.round((all - left) / all * 100) + '%' : '—'}]; }});
  hbars('docsBar', 'accDocs', (r) => r.slice().sort((a, b) => b.amount - a.amount).map((x) => ({label: x.name, note: x.left + ' шт., собрано ' + x.done, amount: x.amount, pct: false})));

  dash.loader('accTasks', {fn: ({answer}) => {
    const v = values(answer), h = heads(v, ['Дата', 'Задача', 'Кому']);
    return v.slice(h.row + 1).filter((r) => txt(r[h.at[1]])).map((r) => ({at: r.at, done: /^(true|истина)$/i.test(txt(r[0])), date: txt(r[h.at[0]]), task: txt(r[h.at[1]]), who: txt(r[h.at[2]]), late: num(r[h.at[2] + 1])}));
  }});
  dash.calc('tasksSum', {inputs: ['accTasks'], fn: (r) => [{open: r.filter((x) => !x.done).length, all: r.length}]});
  list('tasksList', 'accTasks', (r) => ({title: 'Не сделано', open: true, empty: 'Все задачи закрыты.', items: r.filter((x) => !x.done)
    .map((x) => ({url: kbLink.row('accTasks', x.at), label: x.task, note: [x.who, x.date && 'срок ' + x.date].filter(Boolean).join(' · '), value: x.late < 0 ? 'просрочено ' + -x.late + ' дн.' : '', warn: x.late < 0}))}));

  dash.loader('accErrors', {fn: ({answer}) => {
    const v = values(answer), h = heads(v, ['Компания', 'Документ', 'Суть']);
    return v.slice(h.row + 1).filter((r) => txt(r[h.at[2]])).map((r) => ({at: r.at, company: txt(r[h.at[0]]), doc: txt(r[h.at[1]]), what: txt(r[h.at[2]])}));
  }});
  dash.calc('errSum', {inputs: ['accErrors'], fn: (r) => [{all: r.length}]});
  list('errList', 'accErrors', (r) => ({title: 'Замечания', empty: 'Замечаний нет.', items: r.map((x) => ({url: kbLink.row('accErrors', x.at), label: x.what, note: x.company + ' · ' + x.doc}))}));

  // ================= АХО =================
  dash.loader('ahoRent', {fn: ({answer}) => {
    const [a, b, c] = answer;
    const h = heads(need(a, 'сведения о аренде'), ['№', 'Объект', 'Сумма', 'Адрес', 'Арендодатель', 'Срок', 'ост дней']);
    const rows = []; let company = '';
    for (const r of a.slice(h.row + 1)) {
      if (txt(r[0]) === '*') break; // строка итога
      if (txt(r[1])) company = short(r[1]);
      if (!txt(r[h.at[1]]) && !num(r[h.at[2]])) continue;
      const landlord = txt(r[h.at[4]]);
      rows.push({at: r.at, kind: 'out', company, what: txt(r[h.at[1]]) || 'Помещение', amount: num(r[h.at[2]]), landlord, own: /amanat business/i.test(landlord), till: iso(r[h.at[5]]), days: txt(r[h.at[6]]) === '' ? null : num(r[h.at[6]])});
    }
    const o = heads(need(b, 'Прочая аренда'), ['Группа', 'Объект', 'Сумма, тенге']);
    for (const r of b.slice(o.row + 1)) if (num(r[o.at[2]])) rows.push({at: r.at, kind: 'other', company: txt(r[o.at[0]]), what: txt(r[o.at[1]]), amount: num(r[o.at[2]])});
    const t = heads(need(c, 'Арендаторы'), ['Группа', 'Сумма', 'Срок', 'Остаток']);
    for (const r of c.slice(t.row + 1)) if (txt(r[0]) && short(r[t.at[0]])) rows.push({at: r.at, kind: 'in', company: short(r[t.at[0]]), what: 'Арендатор', amount: num(r[t.at[1]]), till: iso(r[t.at[2]]), days: txt(r[t.at[3]]) === '' ? null : num(r[t.at[3]])});
    return rows;
  }});
  const SOON = 30;
  const soon = (r) => r.till && r.days !== null && r.days <= SOON;
  dash.calc('rentSum', {inputs: ['ahoRent'], fn: (r) => { const s = (f) => sum(r.filter(f), (x) => x.amount);
    return [{out: s((x) => x.kind === 'out'), own: s((x) => x.kind === 'out' && x.own), other: s((x) => x.kind === 'other'), inc: s((x) => x.kind === 'in'), soon: r.filter(soon).length}]; }});
  hbars('rentBar', 'ahoRent', (r) => group(r.filter((x) => x.kind === 'out'), (x) => x.company, (x) => x.amount).map((g) => ({label: g.label, note: g.rows.filter((x) => x.amount).map((x) => x.what.toLowerCase()).join(', '), amount: g.amount})));
  list('rentSoon', 'ahoRent', (r) => ({title: 'Заканчиваются за ' + SOON + ' дней', open: true, empty: 'Таких договоров нет.', items: r.filter(soon).sort((a, b) => a.days - b.days)
    .map((x) => ({url: kbLink.rent(x), label: x.company + ': ' + x.what.toLowerCase(), note: 'до ' + ru(x.till) + (x.landlord ? ' · ' + x.landlord : '') + (x.amount ? ' · ' + money(x.amount) + ' в месяц' : ''), value: x.days < 0 ? 'истёк' : 'осталось ' + x.days + ' дн.', warn: x.days <= 14}))}));
  list('rentIn', 'ahoRent', (r) => ({title: 'Кто арендует у нас', items: r.filter((x) => x.kind === 'in').map((x) => ({url: kbLink.rent(x), label: x.company, note: x.till ? 'до ' + ru(x.till) : '', value: money(x.amount)}))}));

  dash.calc('ahoPay', {inputs: ['registry'], fn: (all) => all.filter((r) => !r.internal && /^ахо$/i.test(r.dept))});
  dash.calc('ahoPaySum', {inputs: ['ahoPay'], fn: paySum});
  hbars('ahoPayArt', 'ahoPay', byArticle);
  list('ahoPayList', 'ahoPay', payList('registry'));

  dash.loader('ahoAssets', {fn: ({answer}) => {
    const v = values(answer), h = heads(v, ['ФИО', 'Подгруппа', 'Компании', 'Наименование', 'Сумма']);
    // Строки без наименования — заголовки групп, «Итого» — общий итог.
    return v.slice(h.row + 1).filter((r) => txt(r[h.at[3]]) && !/^итого/i.test(txt(r[h.at[3]])))
      .map((r) => ({at: r.at, name: txt(r[h.at[3]]), company: txt(r[h.at[2]]), who: txt(r[h.at[0]]), type: txt(r[h.at[1]]) || 'Без типа', amount: num(r[h.at[4]])}));
  }});
  const estate = (r) => /недвижим/i.test(r.type);
  dash.calc('assetSum', {inputs: ['ahoAssets'], fn: (r) => [{count: int(r.length), total: sum(r, (x) => x.amount), noEstate: sum(r.filter((x) => !estate(x)), (x) => x.amount), given: int(r.filter((x) => x.who).length)}]});
  hbars('assetBar', 'ahoAssets', (r) => { const g = group(r.filter((x) => !estate(x)), (x) => x.type, (x) => x.amount), rest = g.slice(8);
    const out = g.slice(0, 8).map((x) => ({label: x.label, note: int(x.count) + ' шт.', amount: x.amount}));
    if (rest.length) out.push({label: 'остальное', note: int(sum(rest, (x) => x.count)) + ' шт.', amount: sum(rest, (x) => x.amount), tone: GREY});
    return out; });

  dash.loader('ahoCar', {fn: ({answer}) => {
    const v = values(answer), h = heads(v, ['Дата выезда', 'Время выезда', 'Длительность', 'Статус', 'ФИО заявителя', 'Отдел', 'Куда', 'Цель', 'Время возврата']);
    // Строки, где заполнены только дата и время, — черновики, их не считаем.
    return v.slice(h.row + 1).filter((r) => iso(r[h.at[0]]) && (txt(r[h.at[4]]) || txt(r[h.at[5]]) || txt(r[h.at[6]])) && !/^отмен/i.test(txt(r[h.at[3]])))
      .map((r) => ({at: r.at, date: iso(r[h.at[0]]), time: txt(r[h.at[1]]), back: txt(r[h.at[8]]), status: txt(r[h.at[3]]), who: txt(r[h.at[4]]), dept: txt(r[h.at[5]]), to: txt(r[h.at[6]]), why: txt(r[h.at[7]])}));
  }});
  dash.calc('carSum', {inputs: ['ahoCar'], fn: (r) => { const t = today(); return [{today: r.filter((x) => x.date === t).length, next: r.filter((x) => x.date > t).length}]; }});
  list('carList', 'ahoCar', (r) => ({title: 'Поездки с сегодняшнего дня', open: true, empty: 'Броней с сегодняшнего дня нет.', items: r.filter((x) => x.date >= today())
    .sort((a, b) => (a.date + a.time.padStart(5, '0')) < (b.date + b.time.padStart(5, '0')) ? -1 : 1)
    .map((x) => ({url: kbLink.row('ahoCar', x.at), label: x.to || 'Куда не указано', note: [x.who, x.dept, x.why].filter(Boolean).join(' · '), value: ru(x.date).slice(0, 5) + ' ' + x.time + (x.back ? '–' + x.back : '')}))}));
}
