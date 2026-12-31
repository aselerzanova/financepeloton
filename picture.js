// «Картина группы», прибыль по месяцам и компаниям, движение денег, сотрудники по отделам и полу.
// Цифры приходят из таблиц после входа, в коде их нет. Подключается после companies.js.
{
  const {money, hbars} = window.kb;
  const MON = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const FULL = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
  const num = (s) => { if (typeof s === 'number') return s; const n = Number(String(s ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
  const txt = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const ok = (name) => { const g = dash.data(name); return g.status === 'ok' ? g.data : null; };
  const failed = (...names) => names.some((n) => dash.data(n).status === 'error');
  const signed = (n) => (n > 0 ? '+' : '') + money(n);
  const mln = (n) => Math.abs(n) < 5e4 ? '0' : (n / 1e6).toLocaleString('ru-RU', {maximumFractionDigits: Math.abs(n) >= 1e8 ? 0 : 1});
  const short = (c) => txt(c).replace(/\(.*?\)/g, ' ').replace(/(^|\s)(ТОО|TOO)(?=\s|$)/gi, ' ').replace(/["«»“”]/g, '').replace(/\s+/g, ' ').trim();
  // В долгах Pharmix и FORTIS PAI сведены вместе, поэтому и прибыль по ним показываем вместе.
  const firm = (c) => /pharmix|fortis/i.test(c) ? 'Pharmix и FORTIS PAI' : short(c);

  // ================= загрузка =================
  dash.loader('uoMonths', {fn: ({answer}) => {
    const v = (answer && answer.values) || [];
    const row = (label) => { const r = v.find((x) => txt(x[0]) === label); if (!r) throw new Error('в «УО 2026» нет строки «' + label + '»'); return MON.map((_, i) => num(r[i + 1])); };
    const at = v.findIndex((r) => MON.every((_, i) => txt(r[i + 1]).toLowerCase() === FULL[i]));
    if (at < 0) throw new Error('в «УО 2026» месяцы стоят не в тех колонках');
    const rev = row('Доход'), pbt = row('Прибыль до налогообложения'), net = row('Чистая прибыль после налогообложения'), opex = row('Расходы по реализации и административные');
    return [{rev, pbt, net, opex}];
  }});
  dash.loader('co1c', {fn: ({answer}) => {
    const v = (answer && answer.values) || [], h = (v[0] || []).map(txt), c = h.indexOf('Компания'), p = h.indexOf('Раздел'), m = h.indexOf('Январь');
    if (c < 0 || p < 0 || m < 0) throw new Error('не нашлись колонки «Компания», «Раздел», «Январь»');
    const by = new Map();
    for (const r of v.slice(1)) {
      const name = txt(r[c]), part = txt(r[p]);
      if (!name || !/^(Доходы|Расходы)$/.test(part)) continue;
      const k = firm(name), o = by.get(k) || {name: k, rev: MON.map(() => 0), exp: MON.map(() => 0)};
      const to = part === 'Доходы' ? o.rev : o.exp;
      MON.forEach((_, i) => { to[i] += num(r[m + i]); });
      by.set(k, o);
    }
    return [...by.values()].map((o) => ({...o, pbt: o.rev.map((x, i) => x - o.exp[i])}));
  }});
  // «ПК 2026»: у месяцев с планом две колонки, берём «Факт». Статьи «не учитывается» — переводы между своими.
  dash.loader('dds', {fn: ({answer}) => {
    const v = (answer && answer.values) || [], h = (v[0] || []).map((x) => txt(x).toLowerCase()), k = (v[1] || []).map(txt);
    const cols = FULL.map((name) => { const i = h.indexOf(name); if (i < 0) throw new Error('в «ПК 2026» нет месяца «' + name + '»'); return k[i] === 'План' ? i + 1 : i; });
    const by = new Map();
    for (const r of v.slice(2)) {
      const kind = txt(r[0]), art = txt(r[1]);
      if (!/^(Поступление|Выбытие)$/.test(kind) || !art || art === 'не учитывается') continue;
      const a = by.get(art) || MON.map(() => 0);
      cols.forEach((c, i) => { a[i] += num(r[c]); }); by.set(art, a);
    }
    if (!by.size) throw new Error('в «ПК 2026» не нашлись статьи');
    return [...by].map(([name, months]) => ({name, months, total: sum(months)}));
  }});
  dash.loader('hrStruct', {fn: ({answer}) => {
    const [dep, fio, sex] = answer, cell = (a, i) => txt((a[i] || [])[0]);
    const head = fio.findIndex((r) => txt(r[0]) === 'ФИО');
    if (head < 0) throw new Error('не нашлась колонка «ФИО»');
    const rows = []; let d = '';
    for (let i = head + 1; i < Math.max(dep.length, fio.length); i++) {
      const name = cell(dep, i);
      if (/^итого$/i.test(name)) break;
      if (name) d = name.replace(/\s*\(2\)\s*сервис/i, ' (сервис)');
      if (cell(fio, i)) rows.push({dept: d.charAt(0).toUpperCase() + d.slice(1), sex: /^муж/i.test(cell(sex, i)) ? 'm' : /^жен/i.test(cell(sex, i)) ? 'w' : ''});
    }
    const t = dep.slice(0, head).map((r) => txt(r[0])).find((x) => /отчет за/i.test(x)) || '';
    return [{rows, month: t.replace(/^.*отчет за\s*/i, '')}];
  }});

  // ================= рисунки =================
  // Две колонки на месяц: a и b в одном масштабе, минус уходит вниз от нуля.
  const bars = (el, a, b, names, tone) => {
    const last = Math.max(...a.map((x, i) => x || b[i] ? i : -1));
    el.replaceChildren();
    if (last < 0) { el.textContent = 'Данных за год нет.'; return; }
    const top = Math.max(0, ...a, ...b), low = Math.min(0, ...a, ...b), span = top - low || 1, y = (n) => n / span * 100;
    const leg = make('div', 'kb-leg');
    names.forEach((n, i) => { const s = make('span'), c = make('i'); c.style.background = i ? tone || '#7a5cc7' : '#2f8a5b'; s.append(c, n); leg.append(s); });
    leg.append(make('span', '', 'млн тенге'));
    const box = make('div', 'kb-mon');
    MON.forEach((m, i) => {
      const c = make('div'), p = make('div', 'plot'), zero = -y(low);
      const bar = (n, cls) => { const e = make('i', cls + (n < 0 ? ' neg' : '')); e.style.height = Math.abs(y(n)) + '%'; e.style.bottom = (n < 0 ? zero + y(n) : zero) + '%'; if (cls === 'b' && n >= 0 && tone) e.style.background = tone; return e; };
      const hr = make('hr'); hr.style.bottom = zero + '%';
      if (i <= last) p.append(bar(a[i], 'a'), bar(b[i], 'b'));
      p.append(hr); p.title = FULL[i] + ': ' + names[0].toLowerCase() + ' ' + money(a[i]) + ', ' + names[1].toLowerCase() + ' ' + money(b[i]);
      c.append(p, make('b', '', i <= last ? mln(a[i]) : ''));
      const s = make('span', b[i] < 0 ? 'kb-neg' : '', i <= last ? mln(b[i]) : ''); if (tone && b[i] >= 0) s.style.color = '#8a5f00';
      c.append(s, make('small', '', m)); box.append(c);
    });
    el.append(leg, box);
  };
  const table = (el, heads, rows) => {
    const t = make('table', 'kb-tab'), h = make('tr'); heads.forEach((x) => h.append(make('th', '', x)));
    const th = make('thead'), tb = make('tbody'); th.append(h);
    for (const r of rows) { const tr = make('tr'); r.forEach((x, i) => tr.append(make('td', typeof x === 'number' && x < 0 ? 'kb-neg' : '', i ? (typeof x === 'number' ? money(x) : x) : x))); tb.append(tr); }
    t.append(th, tb); el.replaceChildren(t);
  };
  const wait = (el, ...names) => { if (failed(...names)) { el.textContent = 'нет данных'; return true; } if (names.some((n) => !ok(n))) { el.textContent = ''; return true; } return false; };

  // ================= Картина группы =================
  const pick = document.getElementById('kb-pic-co');
  const debts = () => {
    const s = ok('suppliers'), b = ok('buyers'), k = ok('bankDebt');
    if (!s || !b) return null;
    const by = new Map(), get = (c) => { const n = firm(c), o = by.get(n) || {name: n, buy: 0, adv: 0, owe: 0, got: 0, bank: 0}; by.set(n, o); return o; };
    for (const r of b) { const o = get(r.company); o.buy += r.dt; if (!(/pharmix/i.test(r.company) && /мунайл/i.test(r.counterparty))) o.got += r.kt; else o.buy -= r.kt; }
    for (const r of s) { const o = get(r.company); o.adv += r.dt; o.owe += r.kt; }
    if (k && k[0]) { get('Pharmix').bank = BANK(k[0], 'P'); get('Amanat Business').bank = BANK(k[0], 'A'); }
    for (const o of by.values()) { o.plus = o.buy + o.adv; o.minus = o.owe + o.got + o.bank; o.diff = o.plus - o.minus; }
    return [...by.values()].filter((o) => o.plus || o.minus).sort((x, y) => y.plus - x.plus);
  };
  const BANK = (k, x) => (k['od' + x] || 0) + (k['pct' + x] || 0);

  // Месяц считаем неполным, если расходов в нём меньше половины обычного за три предыдущих.
  const partial = (exp) => {
    const i = Math.max(...exp.map((x, j) => x ? j : -1));
    if (i < 3) return null;
    const usual = sum(exp.slice(i - 3, i)) / 3;
    return exp[i] < usual / 2 ? {i, now: exp[i], usual} : null;
  };
  const fill = () => {
    const names = new Set([...(debts() || []).map((o) => o.name), ...(ok('co1c') || []).map((o) => o.name)]);
    if (pick.options.length - 1 === names.size) return;
    const now = pick.value;
    pick.replaceChildren(new Option('Вся группа', ''), ...[...names].sort((a, b) => a.localeCompare(b, 'ru')).map((n) => new Option(n, n)));
    pick.value = names.has(now) ? now : '';
  };
  const redraw = () => document.querySelectorAll('[data-draw^="pic"]').forEach((el) => DRAW[el.dataset.draw](el));
  pick.addEventListener('change', redraw);

  // Одна цифра первого экрана: {v, note, day} или строка с причиной, почему её нет.
  const tile = (key) => {
    const co = window.kbAccess.can('access') ? pick.value : '';
    const t = (ok('totals') || [])[0], day = t && t.supAsOf ? t.supAsOf.replace(/^на\s*/, '') : '';
    if (key === 'cash') {
      if (co) return {off: 'только по всей группе', note: 'В таблице остатков итог общий'};
      const c = ok('cash'); if (!c) return failed('cash') ? {off: 'нет данных'} : null;
      const r = c.find((x) => x.key === 'cash_mt'); return r ? {v: r.value, note: 'последний день в таблице остатков'} : {off: 'нет данных'};
    }
    if (key === 'plus' || key === 'minus' || key === 'diff') {
      if (co) {
        const d = debts(); if (!d) return failed('suppliers', 'buyers') ? {off: 'нет данных'} : null;
        const o = d.find((x) => x.name === co); if (!o) return {off: 'долгов нет', day};
        return {v: o[key], sign: key === 'diff', day, note: key === 'minus' && o.bank ? 'вместе с кредитом банка' : ''};
      }
      const need = ['recv', 'totals', 'bankDebt'];
      if (failed(...need)) return {off: 'нет данных'};
      if (need.some((n) => !ok(n))) return null;
      const r = ok('recv')[0], k = ok('bankDebt')[0], plus = r.total + t.suppliersAdv, minus = t.buyersAdv + t.weOwe + k.total;
      return {v: key === 'plus' ? plus : key === 'minus' ? minus : plus - minus, sign: key === 'diff', day, note: key === 'minus' ? 'вместе с кредитами банка' : ''};
    }
    if (co) {
      const c = ok('co1c'); if (!c) return failed('co1c') ? {off: 'нет данных'} : null;
      const o = c.find((x) => x.name === co); if (!o) return {off: 'нет данных'};
      const rev = sum(o.rev), pbt = sum(o.pbt);
      return key === 'rev' ? {v: rev, note: 'по бухучёту 1С'} : {v: pbt, note: 'до налога' + (share(o) ? ' · ' + share(o) + ' от дохода' : '')};
    }
    const u = ok('uo'); if (!u) return failed('uo') ? {off: 'нет данных'} : null;
    const g = (k) => { const r = u.find((x) => x.key === k); return r ? r.value : 0; }, till = (u.find((x) => x.key === 'period') || {}).label;
    return key === 'rev' ? {v: g('rev'), note: 'январь — ' + till} : {v: g('pbt'), note: 'до налога · ' + pc(g('pbt') / (g('rev') || 1)) + ' от дохода'};
  };
  // При почти нулевом доходе процент ничего не говорит, не показываем.
  const share = (o) => { const r = sum(o.rev), p = sum(o.pbt); return r > 0 && Math.abs(p) <= r ? pc(p / r) : ''; };
  const pc = (x) => (x * 100).toLocaleString('ru-RU', {maximumFractionDigits: 1}) + '%';
  const stale = (day) => { const m = day.match(/^(\d{2})\.(\d{2})\.(\d{4})$/); return m ? Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(+m[3], m[2] - 1, +m[1])) / 864e5) : 0; };
  const source = () => {
    if (pick.value) { const c = ok('co1c'), o = c && c.find((x) => x.name === pick.value); return o ? {...o} : null; }
    const u = ok('uoMonths'); return u ? {...u[0], exp: u[0].opex} : null;
  };
  const DRAW = {
    pic: (el) => {
      const r = tile(el.dataset.field);
      el.classList.toggle('dash-skeleton', !r); if (!r) { el.textContent = '—'; return; }
      el.textContent = r.off || (r.sign ? signed(r.v) : money(r.v));
      el.classList.toggle('off', !!r.off); el.classList.toggle('kb-neg', r.v < 0);
    },
    picNote: (el) => {
      const r = tile(el.dataset.field) || {}, old = r.day ? stale(r.day) : 0;
      el.textContent = [r.day && 'на ' + r.day + (old > 1 ? ', ' + old + ' дн. назад' : ''), r.note].filter(Boolean).join(' · ');
      el.classList.toggle('old', old > 1);
    },
    picSrc: (el) => { fill(); el.textContent = pick.value ? pick.value + ', бухучёт 1С: вместе с оборотами внутри группы и курсовыми разницами' : 'Вся группа, «Управленка», обороты внутри группы исключены'; },
    picMonths: (el) => { if (wait(el, pick.value ? 'co1c' : 'uoMonths')) return; const s = source(); if (s) bars(el, s.rev, s.pbt, ['Доход', 'Прибыль до налога']); else el.textContent = 'По этой компании данных нет.'; },
    picWarn: (el) => {
      const u = ok('uoMonths'); warn(el, u && {exp: u[0].opex});
      if (pick.value && el.textContent) el.textContent = 'Расходы за последний месяц внесены по группе не полностью, прибыль компании тоже может быть завышена.';
    }
  };
  const warn = (el, s) => {
    const p = s && partial(s.exp);
    el.textContent = p ? 'Прибыль завышена: расходы за ' + FULL[p.i] + ' внесены не полностью. Сейчас ' + money(p.now) + ', обычно около ' + money(p.usual) + ' в месяц.' : '';
  };
  for (const [k, f] of Object.entries(DRAW)) dash.draw(k, f);

  // ================= Доход и прибыль =================
  dash.draw('uoMonthsBars', (el) => { if (!wait(el, 'uoMonths')) { const u = ok('uoMonths')[0]; bars(el, u.rev, u.pbt, ['Доход', 'Прибыль до налога']); } });
  dash.draw('uoWarn', (el) => { const u = ok('uoMonths'); warn(el, u && {exp: u[0].opex}); });
  dash.draw('uoCo', (el) => { if (!wait(el, 'co1c')) table(el, ['Компания', 'Доход', 'Расходы', 'Прибыль', 'От дохода'],
    ok('co1c').map((o) => [o.name, sum(o.rev), sum(o.exp), sum(o.pbt), share(o)]).sort((a, b) => b[3] - a[3])); });
  dash.draw('debtCo', (el) => { if (!wait(el, 'suppliers', 'buyers', 'bankDebt')) table(el, ['Компания', 'Должны нам', 'Должны мы', 'в т. ч. банку', 'Разница'],
    debts().map((o) => [o.name, o.plus, o.minus, o.bank || '', o.diff])); });

  // ================= Движение денег =================
  const IN = /^(Поступление от покупателей|Кредит|Возврат займов|Депозиты|Продажа ОС|Гарантия)$/;
  const LABEL = {'Acamar': 'Acamar', 'Кредит': 'Кредиты банка', 'Депозиты': 'Вознаграждение по депозитам', 'Гарантия': 'Возврат гарантий', 'Реализационые расходы': 'Расходы на реализацию', 'Погашение ОД': 'Погашение кредита', 'Погашение % по кредиту': 'Проценты по кредиту', 'Предоставление денег': 'Выдано займов', 'Адм.расходы': 'Административные расходы'};
  const flow = (sign) => ok('dds').map((r) => ({...r, sum: r.total * sign})).filter((r) => IN.test(r.name) === (sign > 0));
  dash.draw('ddsBars', (el) => { if (wait(el, 'dds')) return; const by = (sign) => MON.map((_, i) => sum(flow(sign).map((r) => r.months[i] * sign))); bars(el, by(1), by(-1), ['Пришло', 'Ушло'], '#c98500'); });
  for (const [name, sign] of [['ddsIn', 1], ['ddsOut', -1]]) hbars(name, 'dds', () => flow(sign).sort((a, b) => b.sum - a.sum).map((r) => ({label: LABEL[r.name] || r.name, amount: r.sum, tone: sign < 0 ? '#c98500' : undefined})));

  // ================= Кадры =================
  const people = () => ok('hrStruct')[0].rows;
  const cnt = (a, s) => a.filter((r) => r.sex === s).length;
  dash.draw('stSrc', (el) => { const h = ok('hrStruct'); el.textContent = '«Разбивка ОК»' + (h ? ', ' + h[0].month : ''); });
  dash.draw('stHead', (el) => { const h = ok('hrStruct'); el.textContent = h ? cnt(h[0].rows, 'm') + ' муж. · ' + cnt(h[0].rows, 'w') + ' жен.' : ''; });
  dash.draw('stSex', (el) => {
    if (wait(el, 'hrStruct')) return;
    const p = people(), none = cnt(p, ''), g = make('div', 'kb-grid');
    for (const [n, l] of [[p.length, 'Всего в штатной таблице'], [cnt(p, 'm'), 'Мужчин'], [cnt(p, 'w'), 'Женщин'], ...(none ? [[none, 'Пол не указан']] : [])]) { const m = make('div', 'kb-m'); m.append(make('span', 'n', String(n)), make('span', 'l', l)); g.append(m); }
    el.replaceChildren(g);
  });
  dash.draw('stDepts', (el) => {
    if (wait(el, 'hrStruct')) return;
    const by = new Map(); for (const r of people()) by.set(r.dept, [...(by.get(r.dept) || []), r]);
    const w = make('div', 'kb-scroll');
    table(w, ['Отдел', 'Всего', 'Мужчин', 'Женщин'], [...by].sort((a, b) => b[1].length - a[1].length).map(([d, a]) => [d || 'Без отдела', String(a.length), String(cnt(a, 'm')), String(cnt(a, 'w'))]));
    el.replaceChildren(w);
  });
  dash.draw('stDiff', (el) => {
    const h = ok('hrStruct'), s = ok('hrSum');
    el.textContent = h && s && s[0].working !== h[0].rows.length ? 'По ведомостям работают ' + s[0].working + ', в разбивке по отделам ' + h[0].rows.length + '. Отделу кадров нужно сверить списки.' : '';
  });
  dash.draw('leftMonths', (el) => {
    const b = ok('hrBook'); el.replaceChildren(); if (!b) return;
    const y = String(new Date().getFullYear()), n = MON.map(() => 0);
    for (const p of b[0].people) if (/^уволен/i.test(p.status) && p.left.startsWith(y)) n[p.left.slice(5, 7) - 1] += 1;
    if (!sum(n)) return;
    const max = Math.max(...n), c = make('div', 'kb-cols');
    n.forEach((x, i) => { const d = make('div'), bar = make('i'); bar.style.height = x / max * 90 + 'px'; d.append(make('b', '', x ? String(x) : ''), bar, make('small', '', MON[i])); c.append(d); });
    el.append(c);
  });
}
