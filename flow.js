// «Движение денег» с расшифровкой: кто заплатил и за что, за какой товар платили мы, налоги, займы, кредиты.
// Названия клиентов, товара и суммы приходят из таблиц после входа, в коде их нет. Подключается после picture.js.
{
  const {money} = window.kb;
  const num = (s) => { if (typeof s === 'number') return s; const n = Number(String(s ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
  const txt = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const sum = (a, f = (x) => x) => a.reduce((x, y) => x + f(y), 0);
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const ok = (name) => { const g = dash.data(name); return g.status === 'ok' ? g.data : null; };
  const failed = (name) => dash.data(name).status === 'error';
  const day = (s) => { const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(txt(s)); return m ? Date.UTC(m[3], m[2] - 1, m[1]) : NaN; };
  const cut = (s, n = 90) => s.length > n ? s.slice(0, n).replace(/[\s,.;:(-]+\S*$/, '') + '…' : s;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const tally = (rows, key, val) => { const m = new Map(); for (const r of rows) { const k = key(r); m.set(k, (m.get(k) || 0) + val(r)); } return [...m].map(([label, amount]) => ({label, amount})).sort((a, b) => b.amount - a.amount); };

  // ================= загрузка =================
  // Карточка счёта 1000: группа, дата, аналитика (6 колонок), приход, расход, валюта и сумма в валюте.
  dash.loader('flowPay', {fn: ({answer}) => {
    const [co, date, an, inn, out, cur] = answer, rows = [];
    an.forEach((r, i) => {
      const a = [0, 1, 2, 3, 4, 5].map((k) => txt(r[k])), plus = num((inn[i] || [])[0]), minus = num((out[i] || [])[0]);
      if (!plus && !minus) return;
      const c = cur[i] || [];
      rows.push({co: txt((co[i] || [])[0]), date: txt((date[i] || [])[0]), t: day((date[i] || [])[0]), a, inn: plus, out: minus, cur: txt(c[0]), val: num(c[1])});
    });
    if (!rows.length) throw new Error('на листе «1000» не нашлись платежи');
    return rows;
  }});
  const sales = (heads, pick) => ({fn: ({answer}) => {
    const v = (answer && answer.values) || [], h = (v[0] || []).map(txt), at = heads.map((n) => { const i = h.findIndex((x) => x.startsWith(n)); if (i < 0) throw new Error('не нашлась колонка «' + n + '»'); return i; });
    return v.slice(1).map((r) => pick(at.map((i) => txt(r[i])))).filter((r) => r && r.who && r.what && r.amount > 0);
  }});
  dash.loader('flowSold25', sales(['Период', 'Контрагент', 'Наименование', 'Сумма', 'Тип'], ([y, who, what, s, type]) => y === '2025' && !/^внутр/i.test(type) ? {who, what, amount: num(s)} : null));
  dash.loader('flowSold26', sales(['Контрагент (покупатель)', 'Номенклатура', 'Сумма реализации', 'Вид реализации'], ([who, what, s, type]) => /^внутр/i.test(type) ? null : {who, what, amount: num(s)}));
  // План оплат отдела закупа: платежи стоят в колонках с датами.
  dash.loader('flowPlan', {fn: ({answer}) => {
    const v = (answer && answer.values) || [], h = (v[1] || []).map(txt), at = (n) => { const i = h.findIndex((x) => x.startsWith(n)); if (i < 0) throw new Error('в «План оплат 2026» нет колонки «' + n + '»'); return i; };
    const iN = at('Наименование'), iC = at('Валюта'), end = at('Примечания'), out = [];
    for (const r of v.slice(2)) {
      const what = txt(r[iN]), cur = txt(r[iC]);
      if (!what || !/^[A-Z]{3}$/.test(cur)) continue;
      for (let c = iC + 1; c < end; c++) { const t = day(h[c]), s = num(r[c]); if (s > 0 && t) out.push({what, cur, t, val: s}); }
    }
    return out;
  }});

  // ================= одинаковые покупатели под разными названиями =================
  const SKIP = /^(гкп|кгп|ргп|на|пхв|тоо|too|ип|ао|г|при|мо|то|ао|упр|и|the)$/;
  const WHAT = /^(перин|онкол|детск|роди|карди|фтизи|полик|инфек|психи|стома|глазн|сельс|район)/;
  const words = (s) => {
    let x = ' ' + s.toLowerCase().replace(/ё/g, 'е').replace(/многобольница/g, 'многопрофильная больница').replace(/["«»“”'()*.,№\-–/]/g, ' ') + ' ';
    const tail = (/ (уз|уоз|управлен[а-я]*) (.*)$/.exec(x) || [])[2] || '';
    x = x.replace(/ (уз|уоз|управлен[а-я]*|здравоохр[а-я]*) .*$/, ' ').replace(/ црб /g, ' центральная районная больница ').replace(/ рб /g, ' районная больница ').replace(/ мгб /g, ' многопрофильная городская больница ').replace(/ гп /g, ' городская поликлиника ').replace(/ пц /g, ' перинатальный центр ');
    const w = [...new Set(x.split(/\s+/).filter((z) => z && !SKIP.test(z)))];
    // «Областной перинатальный центр» есть в каждой области: без места в названии добавляем область из хвоста.
    return w.some(place) ? w : [...w, ...tail.split(/\s+/).filter((z) => place(z) || /^(шымкент|алматы|астан)/.test(z))];
  };
  const place = (w) => /[а-я]{3,}(ск|цк)(ая|ий|ой|ое|ого)$/.test(w) && !/^(городс|детск|сельс|клинич|медиц|республ|област|гинек|хирург)/.test(w);
  const same = (a, b) => { const n = Math.min(a.length, b.length, 6); return /^\d+$/.test(a) || /^\d+$/.test(b) ? a === b : n >= 3 && a.slice(0, n) === b.slice(0, n); };
  const inside = (a, b) => a.every((w) => b.some((z) => same(w, z)));
  const twin = (a, b) => {
    if (!a.length || !b.length) return false;
    const [s, l] = a.length <= b.length ? [a, b] : [b, a];
    if (!inside(s, l)) return false;
    if (inside(l, s)) return true;
    if (!s.some(place) || s.length < 3) return false;
    return !l.some((w) => (WHAT.test(w) || /^\d+$/.test(w)) && !s.some((z) => same(z, w)));
  };
  const groups = () => {
    const list = [];
    return {list, find(name, make) {
      const w = words(name);
      let g = list.find((x) => x.names.has(name)) || list.find((x) => x.w.some((z) => inside(z, w) && inside(w, z))) || list.find((x) => x.w.some((z) => twin(z, w)));
      if (!g && make) { g = {name, names: new Set(), w: [], pays: []}; list.push(g); }
      if (g && make && !g.names.has(name)) { g.names.add(name); g.w.push(w); }
      return g;
    }};
  };
  const pretty = (s) => cut(cap(txt(s.replace(/["«»“”*]/g, '').replace(/(^|\s)[ГК][КГ]П на ПХВ(?=\s|$)/gi, ' ').replace(/\s(УЗ|УОЗ|управлен[а-я]*)\s.*$/i, ''))), 70);

  // ================= расшифровки =================
  let memo = null, from = '';
  const parts = () => {
    const pay = ok('flowPay'), d = ok('ddsArt');
    if (!pay || !d) return null;
    const stamp = ['flowPay', 'ddsArt', 'flowSold25', 'flowSold26', 'flowPlan'].map((n) => dash.data(n)), old = from;
    if (memo && old && old.every((x, i) => x === stamp[i].data)) return memo;
    from = stamp.map((x) => x.data);
    const arts = (group, kind) => new Set(d.filter((r) => r.group === group && r.kind === kind).map((r) => r.name));
    const got = (group) => { const s = arts(group, 'Поступление'); return pay.filter((r) => r.inn && (s.has(r.a[1]) || s.has(r.a[2]))); };
    const paid = (group) => { const s = arts(group, 'Выбытие'); return pay.filter((r) => r.out && (s.has(r.a[4]) || s.has(r.a[5]))); };
    const noise = (x) => !x || /подразделение$/i.test(x) || /^[A-Z]{3} - /.test(x);
    memo = {buyers: buyers(got('Поступление от покупателей'), noise), goods: goods(paid('За товар')), loans: loans(paid('Предоставление денег'), got('Возврат займов'), noise), credit: credit(got('Кредит'), paid('Погашение ОД'), noise)};
    return memo;
  };
  const buyers = (rows, noise) => {
    const g = groups();
    for (const r of rows) {
      const x = r.a.slice(3).filter((z) => !noise(z)), who = x[0] || 'Покупатель не указан';
      g.find(who, true).pays.push({amount: r.inn, date: r.date, contract: x[1] || ''});
    }
    const sold = [...(ok('flowSold25') || []), ...(ok('flowSold26') || [])], by = new Map();
    for (const s of sold) { const c = g.find(s.who); if (c) by.set(c, [...(by.get(c) || []), s]); }
    const list = g.list.map((c) => ({label: pretty([...c.names].sort((a, b) => words(b).length - words(a).length)[0]), amount: sum(c.pays, (p) => p.amount), sub: tally(by.get(c) || [], (s) => cut(s.what), (s) => s.amount), names: [...c.names]})).sort((a, b) => b.amount - a.amount);
    return list;
  };
  // Платёж из карточки 1000 и платёж из плана закупа — один и тот же, если совпали валюта и сумма, а даты рядом.
  const LOST = 'Товар, который в плане закупа не назван';
  const kind = (r) => /^(MSP|QMTE)$/.test(r.co) ? 'Запчасти и расходники сервисных компаний' : r.co === 'JV' ? 'Реагенты и расходники лаборатории' : LOST;
  const goods = (rows) => {
    const plan = (ok('flowPlan') || []).map((p) => ({...p})), free = rows.filter((r) => /^Расчеты с поставщиками/.test(r.a[5]) || /^Расчеты с поставщиками/.test(r.a[4])), out = [], D = 864e5;
    const near = (p, r, d) => r.cur === p.cur && Math.abs(r.t - p.t) <= d * D, eq = (a, b) => Math.abs(a - b) < 1;
    const take = (p, rs) => { p.done = true; for (const r of rs) { free.splice(free.indexOf(r), 1); out.push({what: p.what, amount: r.out}); } };
    for (const p of plan) { const r = free.filter((x) => near(p, x, 25) && eq(x.val, p.val)).sort((a, b) => Math.abs(a.t - p.t) - Math.abs(b.t - p.t))[0]; if (r) take(p, [r]); }
    for (const p of plan) if (!p.done) {
      const c = free.filter((x) => near(p, x, 25) && x.val < p.val);
      let hit = null; c.forEach((x, i) => { if (!hit) { const y = c.slice(i + 1).find((z) => eq(z.val + x.val, p.val)); if (y) hit = [x, y]; } });
      if (hit) take(p, hit);
    }
    const key = (s) => s.toLowerCase().replace(/[^a-zа-я]/g, '').slice(0, 10), m = new Map();
    for (const o of out) { const k = key(o.what), g = m.get(k) || {label: cut(cap(o.what.replace(/\s*[-–]\s*\d+\s*шт\s*$/i, ''))), amount: 0}; g.amount += o.amount; m.set(k, g); }
    return {items: [...m.values()].sort((a, b) => b.amount - a.amount), rest: tally(free, kind, (r) => r.out).map((x) => ({...x, note: x.label === LOST ? 'Крупные договоры: ' + tally(free.filter((r) => kind(r) === LOST), (r) => cut(r.a.filter((z) => /\d/.test(z) && !/^[A-Z]{3} - /.test(z))[0] || 'без договора', 45), (r) => r.out).slice(0, 4).map((c) => c.label + ' — ' + money(c.amount)).join('; ') : ''}))};
  };
  const loans = (out, back, noise) => {
    const g = groups(), who = (r, side) => r.a.slice(side, side + 3).filter((z) => !noise(z) && !/касса/i.test(z))[0] || 'Получатель не указан';
    for (const r of out) g.find(who(r, 0), true).pays.push({amount: r.out, back: 0});
    for (const r of back) { const c = g.find(who(r, 3)); if (c && (/^Возврат/.test(r.a[1]) || /^Возврат/.test(r.a[2]))) c.pays.push({amount: 0, back: r.inn}); }
    return g.list.map((c) => ({label: txt(c.name.replace(/\(УПР\)/i, '')), amount: sum(c.pays, (p) => p.amount), back: sum(c.pays, (p) => p.back)})).sort((a, b) => b.amount - a.amount);
  };
  // Сколько погасили из долга, который был до начала года, и сколько взяли и вернули внутри года.
  const credit = (got, paid, noise) => {
    const m = new Map(), key = (r, side) => { const x = r.a.slice(side, side + 3).filter((z) => !noise(z)); return r.co + '|' + (x[1] || ''); };
    const put = (r, k, s) => { const c = m.get(k) || []; c.push({t: r.t, date: r.date, s}); m.set(k, c); };
    for (const r of got) put(r, key(r, 3), r.inn);
    for (const r of paid) put(r, key(r, 0), -r.out);
    let old = 0, peak = 0;
    for (const c of m.values()) {
      c.sort((a, b) => a.t - b.t || b.s - a.s);
      let run = 0, low = 0; for (const x of c) { run += x.s; low = Math.min(low, run); }
      old -= low; run = -low; for (const x of c) { run += x.s; peak = Math.max(peak, run); }
    }
    const total = sum(paid, (r) => r.out);
    return {total, old, inside: total - old, got: sum(got, (r) => r.inn), peak, dates: tally(paid.slice().sort((a, b) => a.t - b.t), (r) => r.date, (r) => r.out).filter((x) => x.amount > 1e6).sort((a, b) => day(a.label) - day(b.label))};
  };

  // Крупные статьи вместо мелких.
  const TAX = [[/НДС/, 'НДС, вместе с НДС на таможне'], [/КПН/, 'КПН, вместе с авансовыми'], [/^(Оплата|Возврат( отчислений)?) (ВОСМС|ИПН|ОПВ|ОПВР|ОСМС|СН|СО)$/, 'Налоги и отчисления по зарплате'], [/имуществ/i, 'Налог на имущество'], [/^Пошлина/, 'Таможенная пошлина'], [/./, 'Сборы и прочие налоги']];
  const ADM = [[/^(Гарантийный взнос|Возврат (денежных|страховой))/, 'Гарантийные взносы и возвраты: вернулось больше, чем ушло'], [/^Командиров/, 'Командировки'], [/^(Аренда|Прочая аренда|Коммун|Эксплуат|Содержание офиса|Содержание осн|Охрана|Хоз|Канц|Обслуживание ОС)/i, 'Офис: аренда, коммунальные, содержание'], [/аутсорс/i, 'Бухгалтерский и юридический аутсорс'], [/^(Услуги банка|Комиссия)/, 'Услуги банка, за вычетом полученных комиссий'], [/^(Курьер|Услуги такси|Содержание авто)/, 'Курьеры, такси, авто'], [/^(Подписки|Услуги связи|Содержание орг)/, 'Программы, связь, оргтехника'], [/гос\.?пошлин/i, 'Госпошлина'], [/^Представит/, 'Представительские'], [/./, 'Прочее: страховка, взносы, подбор людей']];
  const into = (rows, map) => tally(rows, (r) => map.find(([re]) => re.test(r.name))[1], (r) => -r.total).filter((x) => Math.abs(x.amount) > 5e4);
  const isTax = (r) => r.group === 'Прочие налоги' || (r.group === 'Зарплата' && !/заработн/i.test(r.name));

  // ================= рисунок =================
  const open = new Set();
  const line = (label, value, note) => { const li = make('li'), n = make('span', '', label); if (note) n.append(make('small', '', note)); li.append(n, make('b', '', value)); return li; };
  const top = (box, list, rest, n = 10) => {
    const ul = make('ul', 'kb-fl'); list.slice(0, n).forEach((x) => ul.append(line(x.label, money(x.amount), x.note)));
    const other = sum(list.slice(n), (x) => x.amount); if (other) ul.append(line(rest || 'Остальные', money(other), 'ещё ' + list.slice(n).length));
    box.append(ul); return ul;
  };
  const note = (box, t) => box.append(make('p', 'kb-fl-p', t));
  const DETAIL = {
    'Поступление от покупателей': (box, p, amount) => {
      top(box, p.buyers.map((b) => ({label: b.label, amount: b.amount, note: b.sub.length ? b.sub.slice(0, 3).map((s) => s.label).join('; ') + (b.sub.length > 3 ? ' и ещё ' + (b.sub.length - 3) : '') : 'товар в продажах 1С не нашёлся'})), 'Остальные покупатели');
      note(box, 'Сумма — сколько пришло денег. Под покупателем — самое крупное, что ему продали в 2025 и 2026 годах.');
    },
    'За товар': (box, p, amount) => {
      const g = p.goods, ul = top(box, g.items, 'Остальной названный товар');
      g.rest.forEach((x) => ul.append(line(x.label, money(x.amount), x.note)));
      const all = sum(g.items, (x) => x.amount) + sum(g.rest, (x) => x.amount);
      ul.append(line('Возвраты от поставщиков, бонусы и курсовая разница', money(amount - all)));
      note(box, 'Названия взяты из «Плана оплат 2026» отдела закупа: платёж находим по валюте, сумме и дате.');
    },
    'Предоставление денег': (box, p) => {
      top(box, p.loans.map((l) => ({label: l.label, amount: l.amount, note: l.back ? 'вернули ' + money(l.back) + (l.back > l.amount ? ', вместе с долгами прошлых лет' : '') : 'в этом году не возвращали'})), 'Остальные', 20);
    },
    'Погашение ОД': (box, p) => {
      const c = p.credit;
      note(box, 'Линия возобновляемая: вернули и взяли снова, поэтому сумма погашений за год больше самой линии.');
      const ul = make('ul', 'kb-fl');
      ul.append(line('Погасили долг, взятый до начала года', money(c.old)), line('Взяли и вернули внутри года', money(c.inside)), line('Самый большой долг по одному договору за год', money(c.peak)));
      box.append(ul, make('p', 'kb-fl-h', 'По датам')); top(box, c.dates, '', 40);
    }
  };
  const IN = /^(Поступление от покупателей|Кредит|Возврат займов|Депозиты|Продажа ОС|Гарантия)$/;
  const LABEL = {'Кредит': 'Кредиты банка', 'Депозиты': 'Вознаграждение по депозитам', 'Гарантия': 'Возврат гарантий', 'Реализационые расходы': 'Расходы на реализацию', 'Погашение ОД': 'Погашение кредита', 'Погашение % по кредиту': 'Проценты по кредиту', 'Предоставление денег': 'Выдано займов', 'Адм.расходы': 'Административные расходы'};
  const draw = (sign) => (el) => {
    const d = ok('ddsArt');
    if (!d) { el.textContent = failed('ddsArt') ? 'нет данных' : ''; return; }
    const by = new Map();
    for (const r of d) { const k = isTax(r) ? 'Налоги и отчисления' : r.group; by.set(k, [...(by.get(k) || []), r]); }
    const rows = [...by].map(([name, list]) => ({name, list, amount: sum(list, (r) => r.total) * sign})).filter((r) => IN.test(r.name) === (sign > 0) && r.amount > 0).sort((a, b) => b.amount - a.amount);
    const total = sum(rows, (r) => r.amount), max = rows.length ? rows[0].amount : 1, p = parts(), wait = !p && !failed('flowPay');
    el.replaceChildren();
    for (const r of rows) {
      const head = make('div', 'kb-hb-t'), bar = make('div', 'kb-hb-track'), fill = make('div', 'kb-hb-fill');
      head.append(make('span', '', LABEL[r.name] || r.name), make('b', '', money(r.amount)), make('span', 'p', r.amount / total < 0.01 ? '<1%' : Math.round(r.amount / total * 100) + '%'));
      fill.style.width = Math.max(1.5, r.amount / max * 100) + '%'; if (sign < 0) fill.style.background = '#c98500'; bar.append(fill);
      const box = make('div', 'kb-fl-b'), arts = r.name === 'Налоги и отчисления' ? into(r.list, TAX) : r.name === 'Адм.расходы' ? into(r.list, ADM) : null;
      if (arts) top(box, arts, '', 20);
      else if (DETAIL[r.name]) { if (p) DETAIL[r.name](box, p, r.amount); else note(box, wait ? 'Загружаю расшифровку…' : 'Расшифровка не загрузилась.'); }
      if (!box.childNodes.length) { const w = make('div', 'kb-hb'); w.append(head, bar); el.append(w); continue; }
      const f = make('details', 'kb-hb kb-hb-d'), s = make('summary'); f.open = open.has(r.name);
      f.addEventListener('toggle', () => { if (f.open) open.add(r.name); else open.delete(r.name); });
      s.append(head, bar); f.append(s, box); el.append(f);
    }
  };
  dash.draw('ddsIn', draw(1));
  dash.draw('ddsOut', draw(-1));
  window.kbFlow = parts;
}
