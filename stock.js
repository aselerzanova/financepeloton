// Бухгалтерия: остатки товаров (1330) и материалов (1310). Названия и суммы приходят из таблицы после входа. Подключается после depts.js.
{
  const {money} = window.kb;
  const num = (s) => { const n = Number(String(s ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
  const txt = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const day = (s) => { const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(txt(s)); return m ? new Date(m[3], m[2] - 1, m[1]) : null; };
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const sum = (a) => a.reduce((s, r) => s + r.amount, 0);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  // В таблице коды компаний набраны то русскими, то латинскими буквами.
  const latin = (s) => s.toUpperCase().replace(/[АВЕКМНОРСТХ]/g, (c) => 'ABEKMHOPCTX'['АВЕКМНОРСТХ'.indexOf(c)]);
  const CO = {MAT: 'MedAxis Turkestan', SM: 'SanMed Plus', SMP: 'SanMed Plus', DL: 'DENSAULYQ Life', HM: 'Hydramed', MSP: 'MedServicePro', QMTE: 'QazMedTech Expert', TM: 'ТриМедика', QMEQ: 'QazMedEQ', JV: 'Jetisu Vita', PMX: 'Pharmix', FP: 'FORTIS PAI'};
  const AIR = 'Нет на складе, только по документам', NONE = 'Без отметки';
  const mark = (s) => { const x = txt(s).toLowerCase(); return !x ? NONE : /^воздух/.test(x) ? AIR : /свободном остатке/.test(x) ? 'На складе, в свободном остатке' : cap(txt(s).replace(/ктк/gi, 'КТК').replace(/ст-800/gi, 'СТ-800')); };

  dash.loader('accStock', {fn: ({answer}) => {
    const v = (answer && answer.values) || [], h = (v[0] || []).map(txt);
    const at = (n) => { const i = h.findIndex((x) => x.toLowerCase().startsWith(n)); if (i < 0) throw new Error('в остатках нет колонки «' + n + '»'); return i; };
    const code = at('код товара'), date = at('дата поступления'), wh = at('склад'), note = at('примечание');
    const asOf = h.map((x) => (/остаток на\s*(\d{1,2}\.\d{1,2}\.\d{4})/i.exec(x) || [])[1]).filter(Boolean).pop() || '';
    let acc = '1330', co = ''; const rows = [];
    v.forEach((r, i) => {
      const name = txt(r[code - 1]);
      if (/^13\d0$/.test(name)) { acc = name; co = ''; return; }
      if (/^итого/i.test(name)) return;
      if (i && txt(r[0])) co = CO[latin(txt(r[0]))] || txt(r[0]);
      if (!i || !name) return;
      rows.push({at: i + 1, acc, co, name, code: txt(r[code]), amount: num(r[code + 1]), date: day(r[date]), wh: txt(r[wh]), qty: num(r[wh + 1]), mark: mark(r[note + 1]), note: /^0?$/.test(txt(r[note])) ? '' : txt(r[note]), asOf});
    });
    if (!rows.some((r) => r.acc === '1330' && r.amount)) throw new Error('не нашлись товары по счёту 1330');
    return rows;
  }});
  const YEAR = 365 * 864e5;
  const goods = (r) => r.filter((x) => x.acc === '1330');
  const old = (r) => r.date && Date.now() - r.date > YEAR;
  dash.calc('stockSum', {inputs: ['accStock'], fn: (all) => {
    const r = goods(all), air = r.filter((x) => x.mark === AIR), aged = r.filter((x) => old(x) && x.mark !== AIR), none = r.filter((x) => x.mark === NONE);
    return [{total: sum(r), count: r.length, air: sum(air), aged: sum(aged), none: sum(none), mat: all.length - r.length, asOf: all[0].asOf}];
  }});
  const {hbars} = window.kb;
  const by = (rows, key) => { const m = new Map(); for (const r of rows) { const k = r[key], g = m.get(k) || {label: k, amount: 0, n: 0}; g.amount += r.amount; g.n += 1; m.set(k, g); } return [...m.values()].sort((a, b) => b.amount - a.amount).map((g) => ({label: g.label, note: g.n + ' поз.', amount: g.amount, tone: g.label === AIR ? '#b3412e' : g.label === NONE ? '#9aa39d' : undefined})); };
  hbars('stockCo', 'accStock', (r) => by(goods(r), 'co'));
  hbars('stockMark', 'accStock', (r) => by(goods(r), 'mark'));

  // ---- список с поиском ----
  const q = document.getElementById('kb-st-q'), co = document.getElementById('kb-st-co'), mk = document.getElementById('kb-st-mark'), ul = document.getElementById('kb-st-list'), info = document.getElementById('kb-st-info');
  let limit = 30;
  const fill = (el, first, items) => { if (el.options.length === items.length + 1) return; const now = el.value; el.replaceChildren(new Option(first, ''), ...items.map((x) => new Option(x, x))); el.value = items.includes(now) ? now : ''; };
  const show = () => {
    const g = dash.data('accStock'); ul.replaceChildren(); info.textContent = '';
    if (g.status !== 'ok') { info.textContent = g.status === 'error' ? 'нет данных' : ''; return; }
    const all = g.data, uniq = (k) => [...new Set(all.map((r) => r[k]))].sort((a, b) => a.localeCompare(b, 'ru'));
    fill(co, 'Все компании', uniq('co')); fill(mk, 'Все отметки', [...uniq('mark'), 'Лежит больше года', 'Материалы, счёт 1310']);
    const s = q.value.trim().toLowerCase(), m = mk.value;
    const rows = all.filter((r) => (m === 'Материалы, счёт 1310' ? r.acc === '1310' : s ? true : r.acc === '1330') && (!co.value || r.co === co.value) && (!s || (r.name + ' ' + r.code).toLowerCase().includes(s))
      && (!m || m === 'Материалы, счёт 1310' || (m === 'Лежит больше года' ? old(r) && r.mark !== AIR : r.mark === m))).sort((a, b) => b.amount - a.amount);
    info.textContent = 'Найдено ' + rows.length + ', на сумму ' + money(sum(rows)) + '.';
    for (const r of rows.slice(0, limit)) {
      const li = make('li'), a = make('a', '', r.name.length > 140 ? r.name.slice(0, 140) + '…' : r.name), b = make('b', r.mark === AIR ? 'kb-warn' : '', r.amount ? money(r.amount) : r.acc === '1310' ? '' : 'без суммы');
      a.href = kbLink.row('accStock', r.at); a.target = '_blank'; a.rel = 'noopener'; a.title = 'Открыть строку в таблице';
      a.append(make('small', '', [r.co, r.qty && r.qty.toLocaleString('ru-RU') + ' шт.', r.date && 'с ' + r.date.toLocaleDateString('ru-RU'), r.mark === NONE ? '' : r.mark, r.note].filter(Boolean).join(' · ')));
      li.append(a, b); ul.append(li);
    }
    if (rows.length > limit) { const li = make('li'), more = make('button', 'kb-btn', 'Показать ещё'); more.type = 'button'; more.onclick = () => { limit += 50; show(); }; li.append(more); ul.append(li); }
  };
  for (const [el, ev] of [[q, 'input'], [co, 'change'], [mk, 'change']]) el.addEventListener(ev, () => { limit = 30; show(); });
  dash.draw('stockList', show);
}
