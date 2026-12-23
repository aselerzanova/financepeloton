// «Пульс отделов»: результаты и сигналы по трём отделам. Всё считается из тех же таблиц, что и разделы.
{
  const {money, sumKzt} = window.kb;
  const can = (k) => window.kbAccess.can(k);
  const get = (name) => { const g = dash.data(name); return g.status === 'ok' ? g.data : null; };
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const today = () => { const d = new Date(), p = (x) => String(x).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const NAMES = {hr: 'Кадры и HR', acc: 'Бухгалтерия', aho: 'АХО'};
  const paid = (r) => /^да$/i.test(r.status.trim());
  const unpaid = (r) => /^нет$/i.test(r.status.trim());
  let filter = 'all', beat = 0;

  // Кольца: сколько сделано из скольких. Пустой список — кольца нет.
  const collect = () => {
    const rings = [], signals = [], facts = [];
    const ring = (key, label, done, all) => { if (all) rings.push({key, label, done, all}); };
    const signal = (key, red, text) => signals.push({key, red, text});
    const use = (key, name, fn) => { if (!can(key)) return; const d = get(name); if (d) fn(d); };
    const due = (key, rows) => {
      const t = today(), p = rows.filter((r) => r.date <= t && paid(r)).length, late = rows.filter((r) => r.date < t && unpaid(r)), now = rows.filter((r) => r.date === t && unpaid(r));
      ring(key, 'Платежи с наступившим сроком оплачены', p, p + late.length + now.length);
      if (late.length) signal(key, true, 'Просроченные платежи: ' + late.length + ' на ' + money(sumKzt(late)));
      if (now.length) signal(key, false, 'Оплатить сегодня: ' + now.length + ' на ' + money(sumKzt(now)));
    };

    use('hr-people', 'hrBook', ([b]) => {
      const here = b.people.filter((p) => !/^уволен/i.test(p.status)), check = here.filter((p) => /^проверить/i.test(p.status)).length;
      ring('hr-people', 'Статус сотрудника понятен', here.length - check, here.length);
      facts.push({key: 'hr-people', value: String(here.length - check), label: 'работают'});
      if (check) signal('hr-people', false, 'Проверить статус сотрудников: ' + check);
    });
    use('hr-pay', 'hrBook', ([b]) => { facts.push({key: 'hr-pay', value: money(b.companies.reduce((s, r) => s + r.accrued, 0)), label: 'начислено за период, все компании'}); });
    use('hr-left', 'hrBook', ([b]) => { const y = today().slice(0, 7); facts.push({key: 'hr-left', value: String(b.people.filter((p) => p.left.startsWith(y)).length), label: 'уволены в этом месяце'}); });
    use('hr-leave', 'hrLeave', (r) => {
      const long = r.filter((x) => x.rest >= 28).length;
      ring('hr-leave', 'Без накопленного отпуска (меньше 28 дней)', r.length - long, r.length);
      if (long) signal('hr-leave', false, 'Накопили 28 дней отпуска и больше: ' + long + ' чел.');
    });
    use('hr-trips', 'hrTrips', (r) => {
      const open = r.filter((x) => /^не\s/i.test(x.status) || !x.status).length;
      ring('hr-trips', 'Командировки закрыты', r.length - open, r.length);
      if (open) signal('hr-trips', false, 'Не закрыты командировки: ' + open);
    });

    use('acc-docs', 'accDocs', (r) => {
      const all = r.reduce((s, x) => s + x.all, 0), left = r.reduce((s, x) => s + x.left, 0), worst = r.slice().sort((a, b) => b.amount - a.amount)[0];
      ring('acc-docs', 'Документы собраны', all - left, all);
      if (worst && worst.left) signal('acc-docs', false, 'Больше всего не хватает документов: ' + worst.name + ', ' + worst.left + ' шт. на ' + money(worst.amount));
    });
    use('acc-tasks', 'accTasks', (r) => {
      const late = r.filter((x) => !x.done && x.late < 0).length;
      ring('acc-tasks', 'Задачи сделаны', r.filter((x) => x.done).length, r.length);
      if (late) signal('acc-tasks', true, 'Просроченные задачи: ' + late);
    });
    use('acc-esf', 'accEsf', (r) => {
      const bad = r.filter((x) => x.left), hot = bad.filter((x) => x.days !== null && x.days <= 3);
      ring('acc-esf', 'Компании, где все ЭСФ выписаны', r.length - bad.length, r.length);
      if (hot.length) signal('acc-esf', true, 'ЭСФ: срок 3 дня или меньше — ' + hot.map((x) => x.name).join(', '));
      else if (bad.length) signal('acc-esf', false, 'Не все ЭСФ выписаны, компаний: ' + bad.length);
    });
    use('acc-pay', 'accPay', (r) => { due('acc-pay', r); facts.push({key: 'acc-pay', value: money(sumKzt(r.filter(unpaid))), label: 'ждут оплаты'}); });
    use('acc-notes', 'accNotes', (r) => {
      const open = r.filter((x) => !/^(исполнен|ознакомлен|отозван)/i.test(x.status)).length;
      ring('acc-notes', 'Уведомления закрыты', r.length - open, r.length);
      if (open) signal('acc-notes', true, 'Не исполнены уведомления: ' + open);
    });
    use('acc-kpn', 'accKpn', (r) => facts.push({key: 'acc-kpn', value: money(r.reduce((s, x) => s + x.amount, 0)), label: 'КПН к оплате по расчёту'}));

    use('aho-pay', 'ahoPay', (r) => { due('aho-pay', r); facts.push({key: 'aho-pay', value: money(sumKzt(r.filter(unpaid))), label: 'ждут оплаты'}); });
    use('aho-rent', 'ahoRent', (r) => {
      const c = r.filter((x) => x.till && x.days !== null), soon = c.filter((x) => x.days <= 30), hot = soon.filter((x) => x.days <= 14);
      ring('aho-rent', 'Договоры аренды с запасом больше 30 дней', c.length - soon.length, c.length);
      facts.push({key: 'aho-rent', value: money(r.filter((x) => x.kind === 'out').reduce((s, x) => s + x.amount, 0)), label: 'аренда в месяц'});
      if (hot.length) signal('aho-rent', true, 'Договоры аренды заканчиваются за 14 дней: ' + hot.length);
      if (soon.length > hot.length) signal('aho-rent', false, 'Договоры аренды заканчиваются за 30 дней: ' + (soon.length - hot.length));
    });
    use('aho-assets', 'ahoAssets', (r) => ring('aho-assets', 'Основные средства закреплены за людьми', r.filter((x) => x.who).length, r.length));
    use('aho-car', 'ahoCar', (r) => { const t = today(); facts.push({key: 'aho-car', value: String(r.filter((x) => x.date === t).length), label: 'поездок сегодня'}); });

    signals.sort((a, b) => b.red - a.red);
    return {rings, signals, facts};
  };

  const NS = 'http://www.w3.org/2000/svg', LEN = 2 * Math.PI * 34;
  const drawRing = (r) => {
    const a = make('a', 'kb-ring'); a.href = '#' + r.key;
    const pct = r.done === r.all ? 100 : Math.min(99, Math.round(r.done / r.all * 100));
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 80 80'); svg.setAttribute('aria-hidden', 'true');
    for (const c of ['bg', 'fg']) {
      const o = document.createElementNS(NS, 'circle'); o.setAttribute('cx', 40); o.setAttribute('cy', 40); o.setAttribute('r', 34); o.setAttribute('class', c);
      if (c === 'fg') { o.setAttribute('stroke-dasharray', LEN * pct / 100 + ' ' + LEN); if (!pct) o.setAttribute('visibility', 'hidden'); }
      svg.appendChild(o);
    }
    const t = document.createElementNS(NS, 'text'); t.setAttribute('x', 40); t.setAttribute('y', 46); t.setAttribute('text-anchor', 'middle'); t.textContent = pct + '%'; svg.appendChild(t);
    const s = make('span'); s.append(make('b', '', r.done.toLocaleString('ru-RU') + ' из ' + r.all.toLocaleString('ru-RU')), make('small', '', r.label));
    a.append(svg, s); a.setAttribute('aria-label', NAMES[r.key.split('-')[0]] + ': ' + r.label + ', ' + pct + '%');
    return a;
  };

  let last = '';
  const draw = () => {
    const el = document.getElementById('kb-pulse'), d = collect();
    const key = JSON.stringify([d, filter, Object.keys(NAMES).map(can)]);
    if (key === last) return; // не перезапускать анимацию без новых данных
    last = key;
    const depts = Object.keys(NAMES).filter(can);
    if (filter !== 'all' && !depts.includes(filter)) filter = 'all';
    const of = (list, k) => list.filter((x) => x.key.startsWith(k + '-'));
    const tabs = make('div', 'kb-tabs'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Отдел');
    if (depts.length > 1) for (const k of ['all', ...depts]) {
      const b = make('button', '', k === 'all' ? 'Все отделы' : NAMES[k]); b.type = 'button'; b.dataset.tab = k; b.setAttribute('aria-pressed', k === filter);
      const red = (k === 'all' ? d.signals : of(d.signals, k)).filter((s) => s.red).length;
      if (red) b.appendChild(make('span', 'kb-badge', String(red)));
      b.addEventListener('click', () => { filter = k; draw(); el.querySelector('[data-tab="' + k + '"]').focus(); });
      tabs.appendChild(b);
    }
    const show = filter === 'all' ? depts : [filter], sig = d.signals.filter((s) => show.some((k) => s.key.startsWith(k + '-')));
    const card = make('section', 'kb-card'); card.append(make('h2', '', 'Требует внимания'));
    if (!sig.length) card.append(make('p', 'kb-note', d.rings.length ? 'Срочного нет.' : 'Загружаю данные…'));
    else {
      const ul = make('ul', 'kb-sig');
      for (const s of sig) { const li = make('li'), a = make('a', s.red ? 'red' : ''); a.href = '#' + s.key; a.append(make('i'), make('span', '', s.text), make('small', '', (s.red ? 'срочно · ' : '') + NAMES[s.key.split('-')[0]])); li.appendChild(a); ul.appendChild(li); }
      card.append(ul);
    }
    const cards = show.map((k) => {
      const c = make('section', 'kb-card'), h = make('div', 'kb-h'), open = make('a', 'kb-btn', 'Открыть отдел'); open.href = '#' + k;
      h.append(make('h2', '', NAMES[k]), open); c.append(h);
      const f = make('div', 'kb-facts'); for (const x of of(d.facts, k)) { const a = make('a'); a.href = '#' + x.key; a.append(make('b', '', x.value), make('span', '', x.label)); f.appendChild(a); }
      const g = make('div', 'kb-rings'); g.append(...of(d.rings, k).map(drawRing));
      // Рисунок отдела: виден тем, у кого открыт соответствующий блок.
      const [need, name] = {hr: ['hr-people', 'people'], acc: ['acc-docs', 'folders'], aho: ['aho-rent', 'house']}[k];
      const pic = can(need) && window.kbScenes[name]();
      if (pic) { const w = make('div', 'kb-duo'); w.append(pic, g); c.append(f, w); } else c.append(f, g);
      return c;
    });
    el.replaceChildren(tabs, card, ...cards);
    window.kbSignals = d.signals; tick();
  };

  // Строка пульса в меню: по очереди показывает сигналы.
  const tick = () => {
    const s = window.kbSignals || [], a = document.getElementById('kb-beat');
    const red = s.filter((x) => x.red).length, badge = document.getElementById('kb-pulse-n');
    badge.hidden = !red; badge.textContent = red || '';
    a.hidden = !can('pulse');
    const x = s.length ? s[beat % s.length] : null;
    a.href = '#' + (x ? x.key : 'pulse'); a.classList.toggle('red', !!(x && x.red));
    a.querySelector('small').textContent = x ? NAMES[x.key.split('-')[0]] : 'Пульс отделов';
    a.querySelector('span').textContent = x ? x.text : 'Срочного нет';
  };
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) setInterval(() => { const a = document.getElementById('kb-beat'); if (a.matches(':hover,:focus')) return; beat += 1; tick(); }, 6000);

  dash.draw('pulse', draw);
  window.kbPulse = draw;
}
