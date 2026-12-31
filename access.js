// Права на разделы и раздел «Доступ». Подключается до runtime.js.
// Здесь права только убирают лишнее с экрана. Сами данные закрывает сервер: server/Code.gs.
(function () {
  const RIGHTS = [
    {group: 'Финансы', items: [['money', 'Деньги'], ['pay', 'Оплаты'], ['loans', 'Займы и обязательства'], ['uo', 'Управленка и прибыль'], ['debt', 'Дебиторка, кредиторка, ДДС'], ['gravix', 'GravIX'], ['regimes', 'Режимы контрагентов'], ['companies', 'Компании'], ['tables', 'Рабочие таблицы']]},
    {group: 'Кадры и HR', items: [['hr-people', 'Сотрудники'], ['hr-pay', 'Фонд оплаты труда'], ['hr-leave', 'Отпуска'], ['hr-left', 'Увольнения'], ['hr-trips', 'Командировки']]},
    {group: 'Бухгалтерия', items: [['acc-pay', 'Платежи отдела'], ['acc-kpn', 'КПН 2026'], ['acc-esf', 'ЭСФ'], ['acc-docs', 'Нехватка документов'], ['acc-notes', 'Уведомления'], ['acc-tasks', 'Список дел'], ['acc-errors', 'Замечания']]},
    {group: 'АХО', items: [['aho-rent', 'Аренда'], ['aho-pay', 'Платежи АХО'], ['aho-assets', 'Основные средства'], ['aho-car', 'Служебное авто']]}
  ];
  // Отделы — по колонке «Отделы» мастер-реестра.
  const DEPTS = {ceo: 'CEO', fin: 'Финансовый блок', acc: 'Бухгалтерия', hr: 'Кадры и HR', aho: 'АХО', buy: 'Отдел закупа', log: 'Отдел логистики', sale: 'Отдел продаж',
    client: 'Отдел клиентских отношений', tender: 'Тендерный отдел', project: 'Проектный отдел', reg: 'Отдел регистрации', market: 'Отдел маркетинга', law: 'Юридический отдел',
    ktp: 'Отдел КТП', service: 'Сервисная группа', eng: 'Инженерный отдел'};
  // Должен совпадать с NEED в server/Code.gs.
  const NEED = {cash: ['money', 'debt'], loans: ['loans', 'debt'], loansAmanat: ['loans', 'debt'], gk: ['loans'], suppliers: ['debt'], buyers: ['debt'], rto: ['debt'], registry: ['pay', 'aho-pay'], uo: ['uo'],
    hrBook: ['hr-people', 'hr-pay', 'hr-left'], hrLeave: ['hr-leave'], hrTrips: ['hr-trips'],
    accPay: ['acc-pay'], accKpn: ['acc-kpn'], accEsf: ['acc-esf'], accDocs: ['acc-docs'], accNotes: ['acc-notes'], accTasks: ['acc-tasks'], accErrors: ['acc-errors'],
    ahoRent: ['aho-rent'], ahoAssets: ['aho-assets'], ahoCar: ['aho-car'], coInfo: ['companies'], coDocs: ['companies'], gravix: ['gravix'], regimes: ['regimes']};
  const SENSITIVE = ['money', 'loans', 'gravix', 'companies', 'uo', 'debt', 'acc-kpn', 'hr-pay'];
  const $ = (id) => document.getElementById(id);
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  let now = null, owner = false; // now === null — видно всё
  // Раздел отдела открыт, если открыт хотя бы один его блок.
  const can = (key) => {
    if (key === 'overview') return true;
    if (key === 'access') return owner && !now;
    if (!now) return true;
    // Новые листы (месяцы, отделы, движение денег) пока отдаются только владельцу.
    if (key === 'dds' || key === 'hr-depts') return false;
    if (key === 'fin') return ['money', 'pay', 'loans', 'uo', 'debt'].some((r) => now.includes(r));
    if (key === 'proj') return ['companies', 'gravix'].some((r) => now.includes(r));
    if (key === 'acc' && now.includes('regimes')) return true;
    if (key === 'flow') return now.includes('money') || now.includes('pay'); // «Деньги и оплаты»: внутри каждый блок закрыт своим правом
    if (key === 'pulse') return now.some((r) => /^(hr|acc|aho)-/.test(r));
    return now.includes(key) || now.some((r) => r.startsWith(key + '-'));
  };
  const paint = () => {
    const mark = (el, key) => el.classList.toggle('no-access', !can(key));
    document.querySelectorAll('[data-nav]').forEach((a) => mark(a, a.dataset.nav));
    document.querySelectorAll('[data-group]').forEach((b) => mark(b.parentElement, b.dataset.group));
    document.querySelectorAll('details.kb-fold[id]').forEach((d) => mark(d, d.id));
    document.querySelectorAll('.kb-go').forEach((a) => mark(a, a.getAttribute('href').slice(1)));
    document.querySelectorAll('[data-need]').forEach((e) => mark(e, e.dataset.need));
    $('kb-access').classList.toggle('no-access', !can('access'));
    $('kb-empty').hidden = !now || now.length > 0;
    window.dispatchEvent(new Event('hashchange'));
    if (window.kbPulse) window.kbPulse();
  };
  window.kbAccess = {
    can,
    sources: (r) => Object.keys(NEED).filter((s) => NEED[s].some((x) => (r || []).includes(x))),
    back: (text) => { now = null; $('kb-preview').hidden = true; location.hash = 'access'; paint(); say(text || '', true); },
    apply: (r, isOwner) => { now = r; owner = isOwner; base = null; $('kb-preview').hidden = true; paint(); if (owner && server) load(); }
  };

  // ---- «Посмотреть глазами сотрудника» ----
  // Показываем не картинку, а настоящий вход: данные заново загружает сервер с правами этого человека или отдела.
  const preview = async (title, who) => {
    if (outdated(3)) { say(OLD, true); return; }
    say('Открываю вид: ' + title + '…');
    try { now = await window.kbPeek(who); } catch (e) { say(e.message, true); return; }
    say('');
    $('kb-preview-t').textContent = 'Так кабинет видит: ' + title + '. Данные отдаёт сервер, как при настоящем входе.';
    $('kb-preview').hidden = false;
    location.hash = 'overview';
    paint();
    window.kbReload();
  };
  $('kb-preview-x').addEventListener('click', () => window.kbUnpeek(''));

  // ---- раздел «Доступ» ----
  const server = !!(window.KB_CONFIG || {}).accessUrl;
  let base = null;
  const box = $('kb-acc-msg');
  const say = (text, bad) => { box.textContent = text; box.className = 'kb-cover ' + (bad ? 'bad' : 'ok'); box.hidden = !text; };
  // Кабинет на сайте новее, чем код в Apps Script.
  const outdated = (v) => !!base && !(base.version >= v);
  const OLD = 'Сначала обновите код сервера, карточка вверху страницы. Сейчас в Google работает старый код: он не знает новых отделов, поэтому их права не сохраняются.';
  const send = async (action, data, done) => {
    if (outdated(2) && data.dept && !['fin', 'acc', 'hr', 'aho'].includes(data.dept)) { say(OLD, true); draw(); return false; }
    say('Сохраняю…');
    try { base = await window.kbServer(action, data); say(base.mailed === false ? done + '. Письмо не ушло, сообщите сотруднику сами.' : done, base.mailed === false); draw(); return true; }
    catch (e) { say(e.message, true); draw(); return false; }
  };
  const load = async () => {
    try { base = await window.kbServer('list', {}); draw(); if (base.sheets === false) say('В проекте Apps Script не добавлен сервис Google Sheets API. Без него сотрудники войдут, но цифр не увидят.', true); } catch (e) { say('Список доступов не загрузился: ' + e.message, true); }
  };

  const JOBS = [['acc', /бухгалт/i], ['hr', /\bhr\b|hr-|кадр/i], ['fin', /финанс|экономист|кредитн/i], ['aho', /офис-менедж|водитель|уборщ|системн|флорист|ахо|завхоз/i], ['tender', /тендер|государственн.* закуп/i],
    ['buy', /закуп|снабжен/i], ['log', /логист|склад|кладов/i], ['client', /работе с клиент/i], ['ktp', /технико-клинич/i], ['service', /сервисн/i], ['market', /маркетинг/i], ['reg', /регистрац/i],
    ['law', /юри(ст|ск)/i], ['project', /проектн/i], ['sale', /продаж|коммерч/i], ['eng', /инженер/i]];
  const guessDept = (job) => (JOBS.find(([, re]) => re.test(job)) || [''])[0];
  const people = () => { const g = window.dash && window.dash.data('hrBook'); return g && g.status === 'ok' && g.data[0] ? g.data[0].people.filter((p) => !/^уволен/i.test(p.status)) : []; };

  const form = $('kb-acc-form');
  form.dept.append(new Option('Выберите отдел', ''), ...Object.entries(DEPTS).map(([k, t]) => new Option(t, k)));
  const hint = () => { const k = form.dept.value; $('kb-acc-hint').hidden = !base || !k || rightsBy(k).length > 0; };
  form.dept.addEventListener('change', hint);
  form.name.addEventListener('focus', () => { $('kb-people').replaceChildren(...people().map((p) => new Option(p.job, p.name))); });
  form.name.addEventListener('input', () => {
    const p = people().find((x) => x.name === form.name.value.trim()), d = p && guessDept(p.job);
    if (p) form.dept.value = d; // должность не подсказала отдел — выбирает владелец
    hint();
  });
  form.querySelectorAll('input,select,button').forEach((e) => { e.disabled = !server; });
  $('kb-acc-setup').hidden = server;

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = {name: form.name.value.trim(), login: form.login.value.trim().toLowerCase(), dept: form.dept.value};
    const b = form.querySelector('[type=submit]'); b.disabled = true;
    if (await send('create', d, 'Доступ открыт: ' + d.name + ', ' + d.login)) form.reset();
    b.disabled = false;
  });

  // Пока права не сохранены, просмотр закрыт: он показывает только то, что действует на самом деле.
  const chips = (list, onSave) => {
    const wrap = make('div', 'kb-chips'), picked = new Set(list);
    const dirty = () => { save.hidden = note.hidden = false; const e = out.closest('.kb-row-b').querySelector('.kb-eye'); if (e) e.disabled = true; };
    for (const g of RIGHTS) {
      const f = make('fieldset'), lg = make('legend'), all = make('button', '', g.group); all.type = 'button'; all.title = 'Включить или выключить всё';
      const boxes = [];
      all.addEventListener('click', () => { const on = !g.items.every(([k]) => picked.has(k)); g.items.forEach(([k], i) => { boxes[i].checked = on; if (on) picked.add(k); else picked.delete(k); }); dirty(); });
      lg.appendChild(all); f.appendChild(lg);
      for (const [k, t] of g.items) {
        const l = make('label'), i = make('input'); i.type = 'checkbox'; i.checked = picked.has(k);
        i.addEventListener('change', () => { if (i.checked) picked.add(k); else picked.delete(k); dirty(); });
        l.append(i, make('span', '', t + (SENSITIVE.includes(k) ? ' •' : ''))); boxes.push(i); f.appendChild(l);
      }
      wrap.appendChild(f);
    }
    const save = make('button', 'kb-btn main', 'Сохранить права'); save.type = 'button'; save.hidden = true;
    save.addEventListener('click', () => { save.disabled = true; onSave([...picked]); });
    const note = make('p', 'kb-note', 'Права ещё не сохранены. «Посмотреть глазами» откроется после сохранения.'); note.hidden = true;
    const out = make('div', 'kb-chips-w'); out.append(wrap, note, save); return out;
  };
  const eye = (title, who) => { const b = make('button', 'kb-btn kb-eye', 'Посмотреть глазами'); b.type = 'button'; b.addEventListener('click', () => preview(title, who)); b.disabled = !server || !!who.off; return b; };
  // Пока сервер не подключён, показываем права отделов по умолчанию: их можно посмотреть «глазами отдела».
  const START = {ceo: Object.keys(NEED).flatMap((s) => NEED[s]).concat('tables').filter((x, i, a) => a.indexOf(x) === i), fin: ['pay', 'debt'], hr: RIGHTS[1].items.map((x) => x[0]), acc: RIGHTS[2].items.map((x) => x[0]).filter((k) => k !== 'acc-kpn'), aho: RIGHTS[3].items.map((x) => x[0])};
  const rightsBy = (k) => (base && base.depts[k]) || START[k] || [];
  const opened = new Set();
  const remember = (d, key) => { d.open = opened.has(key); d.addEventListener('toggle', () => { if (d.open) opened.add(key); else opened.delete(key); }); };

  const draw = () => {
    const users = base ? base.users : [], depts = Object.fromEntries(Object.keys(DEPTS).map((k) => [k, rightsBy(k)]));
    $('kb-acc-update').hidden = !base || base.version >= 5;
    hint();
    $('kb-dept-rights').replaceChildren(...Object.entries(DEPTS).map(([k, t]) => {
      const d = make('details', 'kb-row'), s = make('summary'), n = users.filter((u) => u.dept === k && !u.off).length;
      s.append(make('b', '', t), make('span', 'kb-note', 'открыто разделов: ' + depts[k].length + (base ? ' · сотрудников с доступом: ' + n : '')));
      d.append(s); remember(d, 'd:' + k);
      const body = make('div', 'kb-row-b'), c = chips(depts[k], (r) => send('dept', {dept: k, rights: r}, 'Права отдела «' + t + '» сохранены'));
      if (!server) c.querySelectorAll('input,button').forEach((e) => { e.disabled = true; });
      body.append(c, eye('отдел «' + t + '»', {dept: k})); d.append(body);
      return d;
    }));
    const on = users.filter((u) => !u.off).length;
    $('kb-acc-count').textContent = base ? 'с доступом: ' + on + ' · закрыто: ' + (users.length - on) : '';
    $('kb-acc-list').replaceChildren(...(users.length ? users.map(row) : [make('p', 'kb-note', server ? (base ? 'Пока никому не выдан.' : 'Загружаю…') : 'Появится, когда подключите сервер доступа.')]));
  };
  const row = (u) => {
    const d = make('details', 'kb-row' + (u.off ? ' off' : '')), s = make('summary');
    const r = u.rights || rightsBy(u.dept);
    s.append(make('b', '', u.name), make('span', 'kb-note', u.login + ' · ' + (DEPTS[u.dept] || '') + ' · ' + (u.off ? 'доступ закрыт' : u.rights ? 'свой набор прав' : 'права отдела') + (u.last ? ' · вход ' + new Date(u.last).toLocaleString('ru-RU', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}) : ' · ещё не входил(а)')));
    d.append(s); remember(d, 'u:' + u.login);
    const body = make('div', 'kb-row-b'), line = make('div', 'kb-line');
    const field = (t, el) => { const l = make('label', 'kb-f'); l.append(make('span', '', t), el); return l; };
    const name = make('input'); name.value = u.name; name.addEventListener('change', () => send('update', {login: u.login, name: name.value}, 'Имя сохранено'));
    const dept = make('select'); for (const [k, t] of Object.entries(DEPTS)) dept.appendChild(new Option(t, k)); dept.value = u.dept;
    dept.addEventListener('change', () => send('update', {login: u.login, dept: dept.value}, 'Отдел изменён'));
    const mode = make('select'); mode.append(new Option('как у отдела', 'dept'), new Option('свой набор', 'own'), new Option('доступ закрыт', 'off')); mode.value = u.off ? 'off' : u.rights ? 'own' : 'dept';
    mode.addEventListener('change', () => send('update', mode.value === 'off' ? {login: u.login, off: true} : {login: u.login, off: false, rights: mode.value === 'own' ? r : null}, 'Уровень доступа изменён'));
    line.append(field('ФИО', name), field('Отдел', dept), field('Что видит', mode));
    body.append(line);
    if (u.rights && !u.off) body.append(chips(u.rights, (x) => send('update', {login: u.login, rights: x}, 'Права сохранены: ' + u.name)));
    const acts = make('div', 'kb-acts'), del = make('button', 'kb-btn danger', 'Удалить');
    del.type = 'button';
    let sure = false;
    del.addEventListener('click', () => { if (!sure) { sure = true; del.textContent = 'Точно удалить?'; setTimeout(() => { sure = false; del.textContent = 'Удалить'; }, 4000); return; } send('remove', {login: u.login}, 'Доступ удалён: ' + u.name); });
    acts.append(eye(u.name, {login: u.login, off: u.off}), del); body.append(acts); d.append(body);
    return d;
  };
  document.querySelectorAll('.kb-code-copy').forEach((x) => x.addEventListener('click', async (ev) => {
    const b = ev.currentTarget;
    try { const t = await fetch('server/Code.gs', {cache: 'no-store'}).then((r) => { if (!r.ok) throw 0; return r.text(); }); await navigator.clipboard.writeText(t); b.textContent = 'Код скопирован'; }
    catch (e) { b.textContent = 'Не скопировалось, откройте server/Code.gs'; }
  }));
  draw();
})();
