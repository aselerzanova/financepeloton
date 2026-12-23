// Рисунки по данным: человечки, папки, дом, шкала сроков, график месяцев, день служебного авто. Подключается до pulse.js.
{
  const {money} = window.kb;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, at, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); e.append(...kids); return e; };
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const GREEN = '#2f8a5b', AMBER = '#c98500', RED = '#b3402a';
  const pad = (x) => String(x).padStart(2, '0');
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const rows = (name) => { const g = window.dash.data(name); return g.status === 'ok' ? g.data : null; };
  const ru = (d) => d.slice(8, 10) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4);
  const scene = (label, body, legend) => {
    const f = make('figure', 'kb-scene'); body.setAttribute('role', 'img'); body.setAttribute('aria-label', label); f.append(body);
    if (legend && legend.length) { const c = make('figcaption'); for (const [color, t] of legend) { const s = make('span', '', t), i = make('i'); i.style.background = color; s.prepend(i); c.append(s); } f.append(c); }
    return f;
  };
  // Подсказка под курсором или пальцем: текст лежит в data-tip.
  const tip = make('div', 'kb-tip'); tip.hidden = true; document.body.append(tip);
  const showTip = (e) => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    tip.hidden = !t; if (!t) return;
    tip.textContent = t.dataset.tip;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, e.clientX - w / 2)) + 'px';
    tip.style.top = (e.clientY - h - 14 < 8 ? e.clientY + 18 : e.clientY - h - 14) + 'px';
  };
  document.addEventListener('pointermove', showTip); document.addEventListener('pointerdown', showTip);
  document.addEventListener('scroll', () => { tip.hidden = true; }, true);
  const hot = (e, text, i, url) => {
    e.dataset.tip = text + (url ? '\nНажмите, чтобы открыть в таблице' : '');
    if (url) { e.setAttribute('href', url); e.setAttribute('target', '_blank'); e.setAttribute('rel', 'noopener'); e.setAttribute('tabindex', '-1'); }
    e.classList.add('hot'); e.style.setProperty('--i', i || 0); return e; };

  const S = {};
  // Каждый человечек — сотрудник, который не уволен.
  S.people = () => {
    const d = rows('hrBook'); if (!d) return null;
    const list = d[0].people.filter((p) => !/^уволен/i.test(p.status)).sort((a, b) => a.where < b.where ? -1 : 1);
    if (!list.length) return null;
    const box = make('div', 'kb-people');
    list.forEach((p, i) => {
      const check = /^проверить/i.test(p.status);
      const s = svg('svg', {viewBox: '0 0 20 30'}, svg('circle', {cx: 10, cy: 7, r: 5}), svg('path', {d: 'M2 29v-7a8 8 0 0 1 16 0v7z'}));
      s.style.fill = check ? AMBER : GREEN;
      const a = make('a'); a.append(s);
      box.append(hot(a, p.name + '\n' + p.where + (check ? '\n' + p.status : p.job ? '\n' + p.job : ''), Math.min(i, 60), kbLink.row('hrBook', p.at)));
    });
    const check = list.filter((p) => /^проверить/i.test(p.status)).length;
    return scene('Сотрудников: ' + list.length + ', проверить статус: ' + check, box, [[GREEN, 'работает'], ...(check ? [[AMBER, 'проверить статус']] : [])]);
  };
  // Каждая папка — компания, заполнена настолько, насколько собраны документы.
  S.folders = () => {
    const d = rows('accDocs'); if (!d || !d.length) return null;
    const box = make('div', 'kb-folders');
    d.forEach((r, i) => {
      const share = r.all ? (r.all - r.left) / r.all : 1, h = 34 * share, pct = r.left ? Math.min(99, Math.round(share * 100)) : 100;
      const s = svg('svg', {viewBox: '0 0 60 52'}, svg('path', {d: 'M4 10a4 4 0 0 1 4-4h14l5 6h25a4 4 0 0 1 4 4v28a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z', fill: '#dfe9e3'}),
        svg('rect', {x: 7, y: 45 - h, width: 46, height: Math.max(h, 0), rx: 2, fill: GREEN, class: 'fill'}),
        svg('path', {d: 'M4 10a4 4 0 0 1 4-4h14l5 6h25a4 4 0 0 1 4 4v28a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z', fill: 'none', stroke: pct < 80 ? AMBER : '#a9c6b7', 'stroke-width': 1.8}));
      const c = make('a'); c.append(s, make('b', '', pct + '%'), make('small', '', r.name));
      box.append(hot(c, r.name + '\nСобрано ' + (r.all - r.left) + ' из ' + r.all + (r.left ? '\nНе хватает ' + r.left + ' шт. на ' + money(r.amount) : ''), i, kbLink.docs(r)));
    });
    return scene('Сбор документов по компаниям', box, [[GREEN, 'собрано'], ['#dfe9e3', 'не хватает'], [AMBER, 'рамка: собрано меньше 80%']]);
  };
  // Каждое окно — договор аренды со сроком.
  S.house = () => {
    const d = rows('ahoRent'); if (!d) return null;
    const list = d.filter((r) => r.till && r.days !== null).sort((a, b) => b.days - a.days);
    if (!list.length) return null;
    const cols = 8, floors = Math.ceil(list.length / cols), W = cols * 26 + 24, H = floors * 28 + 46;
    const s = svg('svg', {viewBox: '0 0 ' + (W + 60) + ' ' + H, class: 'kb-house'},
      svg('path', {d: 'M0 ' + (H - 1) + 'h' + (W + 60), stroke: '#a9c6b7', 'stroke-width': 2}), svg('path', {d: 'M24 14 ' + (30 + W / 2) + ' 1l' + (W / 2 + 6) + ' 13z', fill: '#2c5540'}),
      svg('rect', {x: 30, y: 14, width: W, height: H - 15, fill: '#3f7355'}), svg('rect', {x: 20 + W / 2, y: H - 21, width: 20, height: 20, rx: 2, fill: '#1c2a22'}));
    list.forEach((r, i) => {
      const w = svg('rect', {x: 44 + i % cols * 26, y: 24 + Math.floor(i / cols) * 28, width: 18, height: 19, rx: 2, fill: r.days <= 14 ? '#f0a08c' : r.days <= 30 ? '#f3c25b' : '#d9efe2'});
      if (r.days <= 14) w.classList.add('blink');
      const a = svg('a', {}, w);
      s.append(hot(a, r.company + ': ' + r.what.toLowerCase() + '\nдо ' + ru(r.till) + ', ' + (r.days < 0 ? 'истёк' : 'осталось ' + r.days + ' дн.') + (r.amount ? '\n' + money(r.amount) + ' в месяц' : ''), i, kbLink.rent(r)));
    });
    return scene('Договоры аренды: ' + list.length + ', заканчиваются за 30 дней: ' + list.filter((r) => r.days <= 30).length, s,
      [['#d9efe2', 'срок больше 30 дней'], ['#f3c25b', '15–30 дней'], ['#f0a08c', '14 дней и меньше']]);
  };
  // Начисления по месяцам столбиками.
  S.months = () => {
    const d = rows('hrBook'); if (!d) return null;
    const m = d[0].months.filter((x) => x.amount > 0); if (!m.length) return null;
    const max = Math.max(...m.map((x) => x.amount)), box = make('div', 'kb-cols');
    m.forEach((x, i) => {
      const c = make('a'), b = make('i'), prev = i ? (x.amount / m[i - 1].amount - 1) * 100 : null; b.style.height = Math.max(2, x.amount / max * 150) + 'px';
      c.append(make('b', '', money(x.amount).replace(' млн', '')), b, make('small', '', x.label));
      box.append(hot(c, x.label + ': ' + money(x.amount) + (prev === null ? '' : '\nк прошлому месяцу ' + (prev > 0 ? '+' : '') + prev.toFixed(1).replace('.', ',') + '%'), i, kbLink.row('hrMonths')));
    });
    return scene('Начислено по месяцам', box, [[GREEN, 'начислено, ' + (max >= 1e6 ? 'млн тенге' : 'тенге')]]);
  };
  // Шкала сроков: чем левее точка, тем ближе срок.
  const strip = (label, items, max, marks) => {
    if (!items.length) return null;
    // На узком экране точек в ряд помещается меньше.
    const bins = innerWidth < 820 ? 18 : 48, box = make('div', 'kb-strip'), line = make('div', 'kb-strip-l'), used = {};
    for (const k of marks) { const t = make('span', '', k ? k + ' дн.' : 'сегодня'); t.style.left = k / max * 100 + '%'; line.append(t); }
    let top = 0;
    items.forEach((x, i) => {
      const at = Math.round(Math.max(0, Math.min(max, x.days)) / max * bins), n = used[at] = (used[at] || 0) + 1, p = make('a'); top = Math.max(top, n);
      p.style.left = at / bins * 100 + '%'; p.style.bottom = 4 + (n - 1) * 17 + 'px'; p.style.background = x.days <= x.red ? RED : x.days <= x.amber ? AMBER : GREEN;
      line.append(hot(p, x.tip, i, x.url));
    });
    line.style.height = top * 17 + 12 + 'px'; box.append(line);
    return scene(label, box, [[RED, items[0].red + ' дн. и меньше'], [AMBER, 'до ' + items[0].amber + ' дн.'], [GREEN, 'есть запас']]);
  };
  S.rentLine = () => { const d = rows('ahoRent'); return d && strip('Когда заканчиваются договоры аренды', d.filter((r) => r.till && r.days !== null).map((r) => ({url: kbLink.rent(r), days: r.days, red: 14, amber: 30, tip: r.company + ': ' + r.what.toLowerCase() + '\nдо ' + ru(r.till) + ', ' + (r.days < 0 ? 'истёк' : 'осталось ' + r.days + ' дн.')})), 540, [0, 90, 180, 360, 540]); };
  S.esfLine = () => { const d = rows('accEsf'); return d && strip('Ближайшие сроки ЭСФ', d.filter((r) => r.left && r.days !== null).map((r) => ({url: kbLink.esf(r), days: r.days, red: 3, amber: 7, tip: r.name + '\nне выписано строк: ' + r.left + '\nосталось ' + r.days + ' дн.'})), 15, [0, 5, 10, 15]); };
  window.kbStrip = strip;
  // День служебного авто с 8 до 20 часов.
  S.car = () => {
    const d = rows('ahoCar'); if (!d) return null;
    const h = (t) => { const m = String(t).match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] + m[2] / 60 : null; };
    const list = d.filter((x) => x.date === today() && h(x.time) !== null); if (!list.length) return null;
    const box = make('div', 'kb-day'), x = (t) => Math.max(0, Math.min(100, (t - 8) / 12 * 100));
    list.forEach((r, i) => {
      const a = h(r.time), b = h(r.back) > a ? h(r.back) : a + 1, row = make('div'), p = make('a');
      p.style.left = Math.min(98, x(a)) + '%'; p.style.width = Math.max(2, x(b) - x(a)) + '%';
      row.append(hot(p, (r.to || 'Куда не указано') + '\n' + r.time + (r.back ? '–' + r.back : '') + (r.who ? '\n' + r.who : ''), i, kbLink.row('ahoCar', r.at))); box.append(row);
    });
    const n = new Date(), t = n.getHours() + n.getMinutes() / 60;
    if (t >= 8 && t <= 20) { const l = make('em'); l.style.left = x(t) + '%'; l.title = 'сейчас'; box.append(l); }
    const ax = make('div', 'kb-day-x'); for (const k of [8, 11, 14, 17, 20]) ax.append(make('span', '', k + ':00')); box.append(ax);
    return scene('Поездки сегодня: ' + list.length, box, [[GREEN, 'авто занято'], [RED, 'сейчас']]);
  };
  // Перерисовываем, только когда поменялись данные: иначе анимация запускалась бы заново.
  for (const name in S) dash.draw('sc-' + name, (el) => {
    let f = null; try { f = S[name](); } catch (e) { console.error(name, e); }
    const key = f ? [...f.querySelectorAll('[data-tip]')].map((x) => x.dataset.tip).join('|') : '';
    if (el.dataset.key === key) return;
    el.dataset.key = key; el.replaceChildren(...(f ? [f] : []));
  });
  window.kbScenes = S;
}
