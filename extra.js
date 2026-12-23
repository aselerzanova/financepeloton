// Разделы «GravIX» и «Режимы контрагентов». Цифры и названия приходят из таблиц после входа, в коде их нет.
{
  const {money, hbars} = window.kb;
  const VIOLET = '#7a5cc7';
  const $ = (id) => document.getElementById(id);
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const link = (url, cls, text) => { const a = make('a', cls, text); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.title = 'Открыть строку в таблице'; return a; };
  const txt = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  // Минус в таблице бывает знаком или скобками: (1 000,00).
  const num = (s) => { const t = String(s ?? '').replace(/[\s\u00a0\u202f]/g, '').replace('−', '-').replace(',', '.'), m = t.match(/^\((.+)\)$/), n = Number(m ? '-' + m[1] : t); return Number.isFinite(n) ? n : 0; };
  const plain = (s) => txt(s).toLowerCase().replace(/["«»“”]/g, '').replace(/ё/g, 'е');
  const need = (v, what) => { if (!Array.isArray(v) || !v.length) throw new Error('пустой лист «' + what + '»'); return v; };
  const column = (head, re, what) => { const i = head.findIndex((h) => re.test(txt(h))); if (i < 0) throw new Error('не нашлась колонка «' + what + '»'); return i; };
  const sum = (a, f) => a.reduce((s, r) => s + f(r), 0);

  // Плитки, поиск и списки перерисовываем, только когда пришли новые данные. После выхода на экране ничего не остаётся.
  const section = (name, src, boxes, fill, reset) => {
    let last = null;
    dash.draw(name, (el) => {
      const g = dash.data(src);
      if (g.status === 'ok') { if (last === g.data) return; last = g.data; el.classList.remove('wait'); fill(g.data[0]); return; }
      last = null; reset();
      boxes.forEach((id) => $(id).replaceChildren());
      $(boxes[0]).textContent = g.status === 'error' ? 'нет данных' : 'Загружаю…'; el.classList.add('wait');
    });
  };
  const tiles = (list) => list.map(([value, label, url, bad]) => { const d = make('div', 'kb-m'), a = link(url, 'n' + (bad ? ' kb-neg' : ''), value); d.append(a, make('span', 'l', label)); return d; });
  const filters = (box, list, now, set) => box.replaceChildren(...list.map(([k, t, n]) => {
    const b = make('button', 'kb-btn' + (k === now ? ' main' : ''), t + ' · ' + n); b.type = 'button'; b.setAttribute('aria-pressed', k === now);
    b.addEventListener('click', () => { set(k); box.querySelector('.main').focus(); }); return b;
  }));

  // ================= GravIX =================
  dash.loader('gravix', {fn: ({answer}) => {
    const sheet = need(answer[0], 'Итог'), debt = need(answer[1], 'Долг по договорам');
    const tops = sheet.map((r, i) => txt(r[0]) === 'Показатель' ? i : -1).filter((i) => i >= 0);
    if (tops.length < 2) throw new Error('в листе «Итог» не нашлись таблицы НДС и КПН');
    const row = (from, to, re, what) => { for (let i = from + 1; i < to; i++) if (re.test(txt(sheet[i][0]))) return {at: i + 1, r: sheet[i]}; throw new Error('в листе «Итог» нет строки «' + what + '»'); };
    const vat = (re, what) => row(tops[0], tops[1], re, what), kpn = (re, what) => row(tops[1], sheet.length, re, what);

    const vh = sheet[tops[0]], fact = column(vh, /^факт итог/i, 'Факт ИТОГ'), plan = column(vh, /^план итог/i, 'План ИТОГ');
    const out = vat(/^НДС начисленный/i, 'НДС начисленный'), inn = vat(/^Итого НДС к зачёту/i, 'Итого НДС к зачёту'), pay = vat(/^НДС к уплате/i, 'НДС к уплате'), sales = vat(/^Оборот по реализации/i, 'Оборот по реализации');
    const quarters = vh.slice(1, fact).map((h, i) => ({label: txt(h), out: num(out.r[i + 1]), inn: num(inn.r[i + 1])}));

    const kh = sheet[tops[1]], kf = column(kh, /\(факт\)/i, 'факт'), ky = column(kh, /итог/i, 'ИТОГО');
    const income = kpn(/^Доход от реализации/i, 'Доход от реализации'), other = kpn(/^Прочие доходы/i, 'Прочие доходы'), costs = kpn(/^Вычеты, всего/i, 'Вычеты, всего'), base = kpn(/^Налогооблагаемый доход/i, 'Налогооблагаемый доход'), tax = kpn(/^КПН 20/i, 'КПН 20% к начислению');
    const year = [['Факт', kf], ['Факт и план до 31 декабря', ky]].map(([label, c]) => ({label, income: num(income.r[c]) + num(other.r[c]), costs: num(costs.r[c]), base: num(base.r[c]), tax: num(tax.r[c])}));

    const top = debt.findIndex((r) => txt(r[0]) === '№' && /^контрагент/i.test(txt(r[1])));
    if (top < 0) throw new Error('в листе «Долг по договорам» не нашлась таблица');
    const dh = debt[top], cT = column(dh, /^общая сумма/i, 'Общая сумма договора'), cD = column(dh, /^закрывающие/i, 'Закрывающие документы'), cP = column(dh, /^сумма оплат/i, 'Сумма оплат');
    const end = debt.findIndex((r, i) => i > top && /^итого/i.test(txt(r[1])));
    if (end < 0) throw new Error('в листе «Долг по договорам» нет строки «ИТОГО»');
    const list = [];
    for (let i = top + 1; i < end; i++) if (txt(debt[i][1])) { const r = debt[i], t = num(r[cT]), p = num(r[cP]); list.push({at: i + 1, name: txt(r[1]), total: t, docs: num(r[cD]), paid: p, left: t - p, note: ''}); }
    // Комментарии стоят во второй таблице того же листа.
    const second = debt.findIndex((r, i) => i > end && txt(r[0]) === '№');
    if (second > 0) {
      const c = debt[second].findIndex((h) => /^комментарий/i.test(txt(h)));
      if (c > 0) for (const r of debt.slice(second + 1)) { const x = list.find((y) => y.name === txt(r[1])); if (x) x.note = txt(r[c]); }
    }
    const total = debt[end], off = [['total', cT], ['docs', cD], ['paid', cP]].some(([k, c]) => Math.abs(sum(list, (r) => r[k]) - num(total[c])) > 1);
    const tech = debt.slice(end).find((r) => /^план: ещё оплатить за технику/i.test(txt(r[1])));
    const date = [...vh, ...sheet.slice(0, 3).flat()].map((h) => txt(h).match(/на (\d\d\.\d\d\.\d{4})/)).find(Boolean);
    return [{date: date ? date[1] : '', quarters, year, list, off, totalAt: end + 1, tech: tech ? Math.max(0, ...tech.slice(2).map(num)) : 0,
      vatFact: num(pay.r[fact]), vatPlan: num(pay.r[plan]), vatAt: pay.at, taxAt: tax.at, sold: num(sales.r[fact]), toSell: num(sales.r[plan]) - num(sales.r[fact]), salesAt: sales.at}];
  }});
  const vatText = (n) => n > 0 ? 'к уплате ' + money(n) : n < 0 ? 'к зачёту больше на ' + money(-n) : 'разницы нет';
  hbars('gxVat', 'gravix', ([g]) => g.quarters.flatMap((q) => { const group = q.label + ' — ' + vatText(q.out - q.inn); return [{group, label: 'начислено с реализации', amount: q.out, pct: false}, {group, label: 'к зачёту', amount: q.inn, pct: false, tone: VIOLET}]; }));
  hbars('gxKpn', 'gravix', ([g]) => g.year.flatMap((y) => { const group = y.label + ' — ' + (y.base < 0 ? 'убыток ' + money(-y.base) + ', КПН 0' : 'прибыль для налога ' + money(y.base) + ', КПН ' + money(y.tax)); return [{group, label: 'доходы', amount: y.income, pct: false}, {group, label: 'вычеты', amount: y.costs, pct: false, tone: VIOLET}]; }));

  const LEFT = (r) => r.left > 1, OVER = (r) => r.left < -1, BARE = (r) => r.paid - r.docs > 1, DONE = (r) => !LEFT(r) && !OVER(r);
  const GX = [['left', 'Осталось оплатить', LEFT, (r) => r.left], ['over', 'Нужна допка', OVER, (r) => -r.left], ['bare', 'Оплачено без документов', BARE, (r) => r.paid - r.docs], ['done', 'Без остатка', DONE, (r) => r.paid], ['all', 'Все', () => true, (r) => r.total]];
  let gx = null, gxOnly = 'left', gxFind = '';
  const contract = (r, [k, , , val]) => {
    const li = make('li'), a = link(kbLink.row('gxDebt', r.at), '', r.name), left = make('div'), b = make('b', k === 'over' || k === 'bare' ? 'kb-warn' : '', money(val(r)));
    left.append(a, make('small', '', 'договор ' + money(r.total) + ' · оплачено ' + money(r.paid) + ' · документы ' + money(r.docs) + (r.note ? ' · комментарий: ' + r.note : '')));
    const t = make('div', 'kb-co-track'), f = make('i', OVER(r) ? 'red' : ''); f.style.width = (r.total > 0 ? Math.min(100, r.paid / r.total * 100) : r.paid > 0 ? 100 : 0) + '%';
    t.title = r.total > 0 ? 'Оплачено ' + Math.round(r.paid / r.total * 100) + '% договора' : 'Сумма договора не заполнена'; t.append(f); left.append(t);
    li.append(left, b); return li;
  };
  const gxList = () => {
    if (!gx) return;
    const f = GX.find((x) => x[0] === gxOnly), rows = gx.list.filter((r) => f[2](r) && plain(r.name).includes(plain(gxFind))).sort((a, b) => f[3](b) - f[3](a));
    filters($('kb-gx-filters'), GX.map(([k, t, fn]) => [k, t, gx.list.filter(fn).length]), gxOnly, (k) => { gxOnly = k; gxList(); });
    $('kb-gx-sum').textContent = f[1] + ': ' + rows.length + ', на ' + money(sum(rows, f[3])) + ' тенге';
    $('kb-gx-list').replaceChildren(...(rows.length ? rows.map((r) => contract(r, f)) : [make('li', 'kb-note', 'Ничего не найдено.')]));
  };
  section('gravix', 'gravix', ['kb-gx-tiles', 'kb-gx-date', 'kb-gx-filters', 'kb-gx-sum', 'kb-gx-list', 'kb-gx-note'], (g) => {
    gx = g;
    const left = g.list.filter(LEFT), over = g.list.filter(OVER);
    $('kb-gx-date').textContent = g.date ? 'Факт в таблице посчитан на ' + g.date + ', план до конца года.' : '';
    $('kb-gx-tiles').replaceChildren(...tiles([
      [money(Math.abs(g.vatFact)), 'НДС по факту: ' + (g.vatFact < 0 ? 'к зачёту больше, чем начислено' : 'к уплате'), kbLink.row('gxSum', g.vatAt)],
      [money(Math.abs(g.vatPlan)), 'НДС за год с планом: ' + (g.vatPlan < 0 ? 'к зачёту больше, чем начислено' : 'к уплате'), kbLink.row('gxSum', g.vatAt)],
      [money(g.year[1].tax), 'КПН за год с планом (по факту ' + money(g.year[0].tax) + ')', kbLink.row('gxSum', g.taxAt)],
      [money(g.toSell), 'Ещё выставить реализации до конца года, без НДС (выставлено ' + money(g.sold) + ')', kbLink.row('gxSum', g.salesAt)],
      [money(sum(left, (r) => r.left)), 'Осталось оплатить по договорам' + (g.tech ? ', ещё ' + money(g.tech) + ' план по технике' : ''), kbLink.row('gxDebt', g.totalAt)],
      [money(-sum(over, (r) => r.left)), 'Оплачено больше договора, нужна допка: ' + over.length, kbLink.row('gxDebt', g.totalAt), over.length > 0]]));
    $('kb-gx-note').textContent = g.off ? 'Строка «ИТОГО» в листе «Долг по договорам» не равна сумме строк. Проверьте таблицу.' : '';
    gxList();
  }, () => { gx = null; gxOnly = 'left'; gxFind = ''; $('kb-gx-q').value = ''; });
  $('kb-gx-q').addEventListener('input', (e) => { gxFind = e.target.value; gxList(); });

  // ================= Режимы контрагентов =================
  // Колонку «БИН / ИИН» не запрашиваем: у ИП это личный номер человека.
  dash.loader('regimes', {fn: ({answer}) => {
    const [names, rest, no, where] = answer;
    if (!/^контрагент/i.test(txt((need(names, 'Контрагенты, сменившие режим')[0] || [])[0]))) throw new Error('в листе «Контрагенты, сменившие режим» изменился порядок колонок');
    const h = need(rest, 'Контрагенты, сменившие режим')[0], cO = column(h, /^организации/i, 'Организации'), cW = column(h, /^режим на начало/i, 'Режим на начало года'), cN = column(h, /^текущий режим/i, 'Текущий режим'), cD = column(h, /^дата смены/i, 'Дата смены режима'), cX = column(h, /^примечание/i, 'Примечание');
    // Часть кодов компаний набрана русскими буквами (МАТ, ТМ).
    const codes = (s) => txt(s).split(/\s*,\s*/).filter(Boolean).map((c) => /^[A-ZАВЕКМНОРСТХ]+$/.test(c) ? c.replace(/[АВЕКМНОРСТХ]/g, (x) => 'ABEKMHOPCTX'['АВЕКМНОРСТХ'.indexOf(x)]) : c);
    const list = names.map((r, i) => ({at: i + 1, name: txt(r[0]), r: rest[i] || []})).slice(1).filter((x) => x.name).map(({at, name, r}) => {
      const d = txt(r[cD]).match(/^(\d\d)\.(\d\d)\.(\d{4})$/), now = txt(r[cN]), note = txt(r[cX]);
      return {at, name, co: codes(r[cO]), was: txt(r[cW]), now, date: d ? d[3] + '-' + d[2] + '-' + d[1] : '', day: d ? d[0] : '', note,
        kind: /провер/i.test(note) || /нет|одновременно/i.test(now) ? 'check' : /упрощ/i.test(now) ? 'simple' : /общеустановлен/i.test(now) ? 'common' : 'check'};
    });
    const none = (no || []).map((r, i) => ({at: i + 1, name: txt(r[0]), co: codes(((where || [])[i] || [])[0])})).slice(1).filter((x) => x.name);
    return [{list, none}];
  }});
  const RG = [['all', 'Все', () => true], ['simple', 'Теперь упрощёнка', (r) => r.kind === 'simple'], ['common', 'Теперь общий режим', (r) => r.kind === 'common'], ['check', 'Проверить', (r) => r.kind === 'check']];
  let rg = null, rgOnly = 'all', rgCo = '', rgFind = '';
  const rgList = () => {
    if (!rg) return;
    const seen = (r) => (!rgCo || r.co.includes(rgCo)) && plain(r.name).includes(plain(rgFind));
    const rows = rg.list.filter((r) => seen(r) && RG.find((x) => x[0] === rgOnly)[2](r)).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
    filters($('kb-rg-filters'), RG.map(([k, t, fn]) => [k, t, rg.list.filter((r) => seen(r) && fn(r)).length]), rgOnly, (k) => { rgOnly = k; rgList(); });
    $('kb-rg-list').replaceChildren(...(rows.length ? rows.map((r) => {
      const li = make('li'), d = make('div'); d.append(link(kbLink.row('rgMain', r.at), '', r.name));
      d.append(make('small', '', 'Работает с: ' + r.co.join(', ')), make('small', '', r.was + ' → ' + r.now)); if (r.note) d.append(make('small', '', r.note));
      li.append(d, make('b', r.kind === 'check' ? 'kb-warn' : '', r.day || 'без даты')); return li;
    }) : [make('li', 'kb-note', 'Ничего не найдено.')]));
  };
  const MON = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  section('regimes', 'regimes', ['kb-rg-tiles', 'kb-rg-months', 'kb-rg-none', 'kb-rg-filters', 'kb-rg-list'], (g) => {
    rg = g;
    const n = (k) => g.list.filter((r) => r.kind === k).length;
    $('kb-rg-tiles').replaceChildren(...tiles([[String(g.list.length), 'Сменили режим', kbLink.row('rgMain')], [String(n('simple')), 'Перешли на упрощённую декларацию', kbLink.row('rgMain')], [String(n('common')), 'Перешли на общеустановленный порядок', kbLink.row('rgMain')], [String(n('check')), 'Нужно проверить', kbLink.row('rgMain'), n('check') > 0], [String(g.none.length), 'Нет справки о режиме', kbLink.row('rgNone'), g.none.length > 0]]));
    const year = g.list.map((r) => r.date.slice(0, 4)).sort().pop() || '', by = MON.map((_, i) => g.list.filter((r) => r.date.slice(0, 7) === year + '-' + String(i + 1).padStart(2, '0'))), max = Math.max(1, ...by.map((x) => x.length));
    $('kb-rg-months').replaceChildren(...by.map((x, i) => { const c = make('div'), b = make('i'); b.style.height = Math.max(2, x.length / max * 110) + 'px'; c.title = MON[i] + ' ' + year + ': ' + (x.map((r) => r.name).join(', ') || 'никто'); c.append(make('b', '', x.length || ''), b, make('small', '', MON[i])); return c; }));
    $('kb-rg-none').replaceChildren(...(g.none.length ? g.none.map((r) => { const li = make('li'); li.append(link(kbLink.row('rgNone', r.at), '', r.name), make('b', '', r.co.join(', '))); return li; }) : [make('li', 'kb-note', 'Справки есть по всем.')]));
    const cos = [...new Set(g.list.flatMap((r) => r.co))].sort(); if (!cos.includes(rgCo)) rgCo = '';
    $('kb-rg-co').replaceChildren(new Option('Все компании', ''), ...cos.map((c) => new Option(c, c))); $('kb-rg-co').value = rgCo;
    rgList();
  }, () => { rg = null; rgOnly = 'all'; rgCo = ''; rgFind = ''; $('kb-rg-q').value = ''; $('kb-rg-co').replaceChildren(); });
  $('kb-rg-q').addEventListener('input', (e) => { rgFind = e.target.value; rgList(); });
  $('kb-rg-co').addEventListener('change', (e) => { rgCo = e.target.value; rgList(); });
}
