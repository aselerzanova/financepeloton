// «Пульс отделов»: результаты и сигналы по трём отделам. Всё считается из тех же таблиц, что и разделы.
{
  const {money, sumKzt} = window.kb;
  const can = (k) => window.kbAccess.can(k);
  const get = (name) => { const g = dash.data(name); return g.status === 'ok' ? g.data : null; };
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const today = () => { const d = new Date(), p = (x) => String(x).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const NAMES = {hr: 'Кадры и HR', acc: 'Бухгалтерия', aho: 'АХО'};
  const ru = (d) => d ? d.slice(8, 10) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4) : '';
  const paid = (r) => /^да$/i.test(r.status.trim());
  const unpaid = (r) => /^нет$/i.test(r.status.trim());
  let filter = 'all', beat = 0;

  // Кольца: сколько сделано из скольких. Пустой список — кольца нет.
  const collect = () => {
    const rings = [], signals = [], facts = [];
    const ring = (key, label, done, all, src, items) => { if (all) rings.push({key, label, done, all, src, items}); };
    const signal = (key, red, text, src, items) => signals.push({key, red, text, src, items});
    const use = (key, name, fn) => { if (!can(key)) return; const d = get(name); if (d) fn(d); };
    const due = (key, rows, name) => {
      const src = kbLink.row(name), pick = (l) => l.map((r) => ({label: r.to || r.recipient || 'Получатель не указан', note: ru(r.date) + ' · ' + r.company, value: !r.currency || r.currency.toUpperCase() === 'KZT' ? money(r.amount) : r.amount.toLocaleString('ru-RU') + ' ' + r.currency, url: kbLink.row(name, r.at)}));
      const t = today(), p = rows.filter((r) => r.date <= t && paid(r)).length, late = rows.filter((r) => r.date < t && unpaid(r)), now = rows.filter((r) => r.date === t && unpaid(r));
      ring(key, 'Платежи с наступившим сроком оплачены', p, p + late.length + now.length, src, pick([...late, ...now]));
      if (late.length) signal(key, true, 'Просроченные платежи: ' + late.length + ' на ' + money(sumKzt(late)), src, pick(late));
      if (now.length) signal(key, false, 'Оплатить сегодня: ' + now.length + ' на ' + money(sumKzt(now)), src, pick(now));
    };

    use('hr-people', 'hrBook', ([b]) => {
      const here = b.people.filter((p) => !/^уволен/i.test(p.status)), bad = here.filter((p) => /^проверить/i.test(p.status)), check = bad.length;
      const src = kbLink.row('hrBook'), items = bad.map((p) => ({label: p.name, note: p.where + ' · ' + p.status.replace(/^проверить:?\s*/i, ''), url: kbLink.row('hrBook', p.at)}));
      ring('hr-people', 'Статус сотрудника понятен', here.length - check, here.length, src, items);
      facts.push({key: 'hr-people', value: String(here.length - check), label: 'работают', src});
      if (check) signal('hr-people', false, 'Проверить статус сотрудников: ' + check, src, items);
    });
    use('hr-pay', 'hrBook', ([b]) => { facts.push({key: 'hr-pay', value: money(b.companies.reduce((s, r) => s + r.accrued, 0)), label: 'начислено за период, все компании', src: kbLink.row('hrMonths')}); });
    use('hr-left', 'hrBook', ([b]) => { const y = today().slice(0, 7); facts.push({key: 'hr-left', value: String(b.people.filter((p) => p.left.startsWith(y)).length), label: 'уволены в этом месяце', src: kbLink.row('hrBook')}); });
    use('hr-leave', 'hrLeave', (r) => {
      const over = r.filter((x) => x.rest >= 28).sort((a, b) => b.rest - a.rest), long = over.length, src = kbLink.row('hrLeave');
      const items = over.map((x) => ({label: x.name, note: x.company, value: Math.round(x.rest) + ' дн.', url: kbLink.row('hrLeave', x.at)}));
      ring('hr-leave', 'Без накопленного отпуска (меньше 28 дней)', r.length - long, r.length, src, items);
      if (long) signal('hr-leave', false, 'Накопили 28 дней отпуска и больше: ' + long + ' чел.', src, items);
    });
    use('hr-trips', 'hrTrips', (r) => {
      const bad = r.filter((x) => /^не\s/i.test(x.status) || !x.status), open = bad.length;
      const items = bad.map((x) => ({label: x.name, note: x.code + (x.no ? ' · приказ № ' + x.no : ''), value: ru(x.date), url: kbLink.trip(x)})), src = items.length ? items[0].url : kbLink.trip({code: 'PG', at: 1});
      ring('hr-trips', 'Командировки закрыты', r.length - open, r.length, src, items);
      if (open) signal('hr-trips', false, 'Не закрыты командировки: ' + open, src, items);
    });

    use('acc-docs', 'accDocs', (r) => {
      const all = r.reduce((s, x) => s + x.all, 0), left = r.reduce((s, x) => s + x.left, 0), worst = r.slice().sort((a, b) => b.amount - a.amount)[0], src = kbLink.row('accDocs');
      const items = r.filter((x) => x.left).sort((a, b) => b.left - a.left).map((x) => ({label: x.name, note: 'собрано ' + (x.all - x.left) + ' из ' + x.all + ' · на ' + money(x.amount), value: 'нет ' + x.left + ' шт.', url: kbLink.docs(x)}));
      ring('acc-docs', 'Документы собраны', all - left, all, src, items);
      if (worst && worst.left) signal('acc-docs', false, 'Больше всего не хватает документов: ' + worst.name + ', ' + worst.left + ' шт. на ' + money(worst.amount), src, items);
    });
    use('acc-tasks', 'accTasks', (r) => {
      const pick = (l) => l.slice().sort((a, b) => a.late - b.late).map((x) => ({label: x.task, note: [x.who, x.date && 'срок ' + x.date].filter(Boolean).join(' · '), value: x.late < 0 ? 'просрочено ' + -x.late + ' дн.' : '', url: kbLink.row('accTasks', x.at)}));
      const open = r.filter((x) => !x.done), hot = open.filter((x) => x.late < 0), late = hot.length, src = kbLink.row('accTasks');
      ring('acc-tasks', 'Задачи сделаны', r.length - open.length, r.length, src, pick(open));
      if (late) signal('acc-tasks', true, 'Просроченные задачи: ' + late, src, pick(hot));
    });
    use('acc-esf', 'accEsf', (r) => {
      const bad = r.filter((x) => x.left), hot = bad.filter((x) => x.days !== null && x.days <= 3), src = kbLink.row('accEsf');
      const pick = (l) => l.slice().sort((a, b) => (a.days ?? 1e9) - (b.days ?? 1e9)).map((x) => ({label: x.name, note: 'не выписано строк: ' + x.left, value: x.days === null ? '' : 'осталось ' + x.days + ' дн.', url: kbLink.esf(x)}));
      ring('acc-esf', 'Компании, где все ЭСФ выписаны', r.length - bad.length, r.length, src, pick(bad));
      if (hot.length) signal('acc-esf', true, 'ЭСФ: срок 3 дня или меньше — ' + hot.map((x) => x.name).join(', '), src, pick(hot));
      else if (bad.length) signal('acc-esf', false, 'Не все ЭСФ выписаны, компаний: ' + bad.length, src, pick(bad));
    });
    use('acc-pay', 'accPay', (r) => { due('acc-pay', r, 'accPay'); facts.push({key: 'acc-pay', value: money(sumKzt(r.filter(unpaid))), label: 'ждут оплаты', src: kbLink.row('accPay')}); });
    use('acc-notes', 'accNotes', (r) => {
      const bad = r.filter((x) => !/^(исполнен|ознакомлен|отозван)/i.test(x.status)), open = bad.length, src = kbLink.row('accNotes');
      const items = bad.map((x) => ({label: x.company + ': ' + x.about, note: x.date ? 'получено ' + ru(x.date) : '', value: x.status, url: kbLink.row('accNotes', x.at)}));
      ring('acc-notes', 'Уведомления закрыты', r.length - open, r.length, src, items);
      if (open) signal('acc-notes', true, 'Не исполнены уведомления: ' + open, src, items);
    });
    use('acc-kpn', 'accKpn', (r) => facts.push({key: 'acc-kpn', value: money(r.reduce((s, x) => s + x.amount, 0)), label: 'КПН к оплате по расчёту', src: kbLink.row('accKpn', r.length && r[0].at)}));

    use('aho-pay', 'ahoPay', (r) => { due('aho-pay', r, 'registry'); facts.push({key: 'aho-pay', value: money(sumKzt(r.filter(unpaid))), label: 'ждут оплаты', src: kbLink.row('registry')}); });
    use('aho-rent', 'ahoRent', (r) => {
      const c = r.filter((x) => x.till && x.days !== null), soon = c.filter((x) => x.days <= 30), hot = soon.filter((x) => x.days <= 14), src = kbLink.row('ahoRent');
      const pick = (l) => l.slice().sort((a, b) => a.days - b.days).map((x) => ({label: x.company + ': ' + x.what.toLowerCase(), note: 'до ' + ru(x.till), value: x.days < 0 ? 'истёк' : 'осталось ' + x.days + ' дн.', url: kbLink.rent(x)}));
      ring('aho-rent', 'Договоры аренды с запасом больше 30 дней', c.length - soon.length, c.length, src, pick(soon));
      facts.push({key: 'aho-rent', value: money(r.filter((x) => x.kind === 'out').reduce((s, x) => s + x.amount, 0)), label: 'аренда в месяц', src});
      if (hot.length) signal('aho-rent', true, 'Договоры аренды заканчиваются за 14 дней: ' + hot.length, src, pick(hot));
      if (soon.length > hot.length) signal('aho-rent', false, 'Договоры аренды заканчиваются за 30 дней: ' + (soon.length - hot.length), src, pick(soon.filter((x) => !hot.includes(x))));
    });
    use('aho-assets', 'ahoAssets', (r) => ring('aho-assets', 'Основные средства закреплены за людьми', r.filter((x) => x.who).length, r.length, kbLink.row('ahoAssets'),
      r.filter((x) => !x.who).sort((a, b) => b.amount - a.amount).map((x) => ({label: x.name, note: [x.type, x.company].filter(Boolean).join(' · '), value: money(x.amount), url: kbLink.row('ahoAssets', x.at)}))));
    use('aho-car', 'ahoCar', (r) => { const t = today(); facts.push({key: 'aho-car', value: String(r.filter((x) => x.date === t).length), label: 'поездок сегодня', src: kbLink.row('ahoCar')}); });

    signals.sort((a, b) => b.red - a.red);
    return {rings, signals, facts};
  };

  // Окно «что не так»: каждая строка ведёт на своё место в таблице.
  const sheet = (text, href, cls) => { const a = make('a', cls || 'kb-to', text); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };
  const LIMIT = 100;
  const drill = (x, title) => {
    const box = document.getElementById('kb-drill'), head = make('div', 'kb-co-head'), h = make('h2', '', title), acts = make('div', 'kb-acts');
    const shut = make('button', 'kb-btn', 'Закрыть'); shut.type = 'button'; shut.addEventListener('click', () => box.close());
    const part = make('a', 'kb-btn', 'Открыть раздел в кабинете'); part.href = '#' + x.key; part.addEventListener('click', () => box.close());
    h.tabIndex = -1; head.append(h, shut); acts.append(sheet('Открыть всю таблицу ↗', x.src, 'kb-btn main'), part);
    const ul = make('ul', 'kb-drill-l');
    for (const it of x.items.slice(0, LIMIT)) { const li = make('li'), a = sheet('', it.url, 'kb-drill-a'), s = make('span', '', it.label); if (it.note) s.append(make('small', '', it.note)); a.append(s, make('b', '', it.value || ''), make('i', '', '↗')); li.append(a); ul.append(li); }
    const note = make('p', 'kb-note', !x.items.length ? 'Незакрытых строк нет. Если сомневаетесь, проверьте в таблице.' : 'Нажмите на строку, чтобы открыть её в таблице.' + (x.items.length > LIMIT ? ' Показаны первые ' + LIMIT + ' из ' + x.items.length + '.' : ''));
    box.replaceChildren(head, acts, note, ul); if (!box.open) box.showModal(); h.focus(); box.scrollTop = 0;
  };
  { const box = document.getElementById('kb-drill'); box.addEventListener('click', (e) => { if (e.target === box) box.close(); }); box.addEventListener('close', () => box.replaceChildren()); }

  const NS = 'http://www.w3.org/2000/svg', LEN = 2 * Math.PI * 34;
  const drawRing = (r) => {
    const a = make('button', 'kb-ring'); a.type = 'button'; a.addEventListener('click', () => drill(r, r.label));
    const pct = r.done === r.all ? 100 : Math.min(99, Math.round(r.done / r.all * 100));
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 80 80'); svg.setAttribute('aria-hidden', 'true');
    for (const c of ['bg', 'fg']) {
      const o = document.createElementNS(NS, 'circle'); o.setAttribute('cx', 40); o.setAttribute('cy', 40); o.setAttribute('r', 34); o.setAttribute('class', c);
      if (c === 'fg') { o.setAttribute('stroke-dasharray', LEN * pct / 100 + ' ' + LEN); if (!pct) o.setAttribute('visibility', 'hidden'); }
      svg.appendChild(o);
    }
    const t = document.createElementNS(NS, 'text'); t.setAttribute('x', 40); t.setAttribute('y', 46); t.setAttribute('text-anchor', 'middle'); t.textContent = pct + '%'; svg.appendChild(t);
    const s = make('span'); s.append(make('b', '', r.done.toLocaleString('ru-RU') + ' из ' + r.all.toLocaleString('ru-RU')), make('small', '', r.label), make('small', 'go', r.items.length ? 'Что не так: ' + r.items.length + ' ›' : 'Проверить в таблице ›'));
    a.append(svg, s); a.setAttribute('aria-label', NAMES[r.key.split('-')[0]] + ': ' + r.label + ', ' + pct + '%');
    return a;
  };

  let last = '';
  const draw = () => {
    const el = document.getElementById('kb-pulse'), d = collect();
    const key = JSON.stringify([d, filter, Object.keys(NAMES).map(can)]);
    if (key === last) return; // не перезапускать анимацию без новых данных
    last = key;
    if (!d.rings.length) document.getElementById('kb-drill').close();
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
    const show = filter === 'all' ? depts : [filter], sig = d.signals.filter((s) => depts.some((k) => s.key.startsWith(k + '-')));
    const card = make('section', 'kb-card'); card.append(make('h2', '', 'Требует внимания'));
    if (!sig.length) card.append(make('p', 'kb-note', d.rings.length ? 'Срочного нет.' : 'Загружаю данные…'));
    else {
      const ul = make('ul', 'kb-sig');
      for (const s of sig) { const li = make('li'), a = make('button', s.red ? 'red' : ''); a.type = 'button'; a.addEventListener('click', () => drill(s, s.text)); a.append(make('i'), make('span', '', s.text), make('small', '', (s.red ? 'срочно · ' : '') + NAMES[s.key.split('-')[0]])); li.appendChild(a); ul.appendChild(li); }
      card.append(ul);
    }
    const cards = show.map((k) => {
      const c = make('section', 'kb-card'), h = make('div', 'kb-h'), open = make('a', 'kb-btn', 'Открыть отдел'); open.href = '#' + k;
      h.append(make('h2', '', NAMES[k]), open); c.append(h);
      const f = make('div', 'kb-facts'); for (const x of of(d.facts, k)) { const a = make('a'); a.href = '#' + x.key; a.append(make('b', '', x.value), make('span', '', x.label));
        const w = make('div', 'kb-fact'), t = sheet('↗', x.src); t.title = 'Открыть таблицу'; t.setAttribute('aria-label', 'Открыть таблицу: ' + x.label); w.append(a, t); f.appendChild(w); }
      const g = make('div', 'kb-rings'); g.append(...of(d.rings, k).map(drawRing));
      // Рисунок отдела: виден тем, у кого открыт соответствующий блок.
      const [need, name] = {hr: ['hr-people', 'people'], acc: ['acc-docs', 'folders'], aho: ['aho-rent', 'house']}[k];
      const pic = can(need) && window.kbScenes[name]();
      if (pic) { const w = make('div', 'kb-duo'); w.append(pic, g); c.append(f, w); } else c.append(f, g);
      return c;
    });
    // На первом экране только то, что требует внимания. Подробности по отделам свёрнуты.
    const was = el.querySelector('details.kb-more'), more = make('details', 'kb-fold kb-more'), su = make('summary'), body = make('div', 'kb-fold-b');
    su.append(make('span', 'kb-fold-t', 'Подробно по отделам')); more.open = !!was && was.open;
    body.append(tabs, ...cards); more.append(su, body);
    el.replaceChildren(card, more);
    window.kbSignals = d.signals; tick();
  };

  // Строка пульса в меню: по очереди показывает сигналы.
  const tick = () => {
    const s = window.kbSignals || [], a = document.getElementById('kb-beat');
    const red = s.filter((x) => x.red).length, badge = document.getElementById('kb-pulse-n');
    badge.hidden = !red; badge.textContent = red || '';
    a.hidden = !can('pulse');
    const x = s.length ? s[beat % s.length] : null;
    a.href = '#' + (x ? x.key : 'overview'); a.classList.toggle('red', !!(x && x.red));
    a.querySelector('small').textContent = x ? NAMES[x.key.split('-')[0]] : 'Пульс отделов';
    a.querySelector('span').textContent = x ? x.text : 'Срочного нет';
  };
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) setInterval(() => { const a = document.getElementById('kb-beat'); if (a.matches(':hover,:focus')) return; beat += 1; tick(); }, 6000);

  dash.draw('pulse', draw);
  window.kbPulse = draw;
}
