// Права на разделы и раздел «Доступ». Подключается до runtime.js.
// Здесь права только убирают лишнее с экрана. Сами данные закрывает сервер: server/Code.gs.
(function () {
  const RIGHTS = [
    {group: 'Финансы', items: [['money', 'Деньги и займы'], ['pay', 'Оплаты'], ['uo', 'Управленка и прибыль'], ['debt', 'Дебиторка, кредиторка, ДДС'], ['gravix', 'GravIX'], ['regimes', 'Режимы контрагентов'], ['companies', 'Компании'], ['tables', 'Рабочие таблицы']]},
    {group: 'Кадры и HR', items: [['hr-people', 'Сотрудники'], ['hr-pay', 'Фонд оплаты труда'], ['hr-leave', 'Отпуска'], ['hr-left', 'Увольнения'], ['hr-trips', 'Командировки']]},
    {group: 'Бухгалтерия', items: [['acc-pay', 'Платежи отдела'], ['acc-kpn', 'КПН 2026'], ['acc-esf', 'ЭСФ'], ['acc-docs', 'Нехватка документов'], ['acc-notes', 'Уведомления'], ['acc-tasks', 'Список дел'], ['acc-errors', 'Замечания']]},
    {group: 'АХО', items: [['aho-rent', 'Аренда'], ['aho-pay', 'Платежи АХО'], ['aho-assets', 'Основные средства'], ['aho-car', 'Служебное авто']]}
  ];
  const DEPTS = {fin: 'Финансовый блок', acc: 'Бухгалтерия', hr: 'Кадры и HR', aho: 'АХО'};
  // Должен совпадать с NEED в server/Code.gs.
  const NEED = {cash: ['money', 'debt'], loans: ['money'], gk: ['money'], suppliers: ['debt'], buyers: ['debt'], rto: ['debt'], registry: ['pay', 'aho-pay'], uo: ['uo'],
    hrBook: ['hr-people', 'hr-pay', 'hr-left'], hrLeave: ['hr-leave'], hrTrips: ['hr-trips'],
    accPay: ['acc-pay'], accKpn: ['acc-kpn'], accEsf: ['acc-esf'], accDocs: ['acc-docs'], accNotes: ['acc-notes'], accTasks: ['acc-tasks'], accErrors: ['acc-errors'],
    ahoRent: ['aho-rent'], ahoAssets: ['aho-assets'], ahoCar: ['aho-car'], coInfo: ['companies'], coDocs: ['companies'], gravix: ['gravix'], regimes: ['regimes']};
  const SENSITIVE = ['money', 'gravix', 'companies', 'uo', 'debt', 'acc-kpn', 'hr-pay'];
  const $ = (id) => document.getElementById(id);
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  let now = null, owner = false; // now === null — видно всё
  // Раздел отдела открыт, если открыт хотя бы один его блок.
  const can = (key) => {
    if (key === 'overview') return true;
    if (key === 'access') return owner && !now;
    if (!now) return true;
    if (key === 'pulse') return now.some((r) => /^(hr|acc|aho)-/.test(r));
    return now.includes(key) || now.some((r) => r.startsWith(key + '-'));
  };
  const paint = () => {
    const mark = (el, key) => el.classList.toggle('no-access', !can(key));
    document.querySelectorAll('[data-nav]').forEach((a) => mark(a, a.dataset.nav));
    document.querySelectorAll('[data-group]').forEach((b) => mark(b.parentElement, b.dataset.group));
    document.querySelectorAll('details.kb-fold').forEach((d) => mark(d, d.id));
    document.querySelectorAll('.kb-go').forEach((a) => mark(a, a.getAttribute('href').slice(1)));
    document.querySelectorAll('[data-need]').forEach((e) => mark(e, e.dataset.need));
    $('kb-access').classList.toggle('no-access', !can('access'));
    window.dispatchEvent(new Event('hashchange'));
    if (window.kbPulse) window.kbPulse();
  };
  window.kbAccess = {
    can,
    sources: (r) => Object.keys(NEED).filter((s) => NEED[s].some((x) => (r || []).includes(x))),
    apply: (r, isOwner) => { now = r; owner = isOwner; base = null; $('kb-preview').hidden = true; paint(); if (owner && server) load(); }
  };

  // ---- «Посмотреть глазами сотрудника» ----
  const preview = (title, r) => {
    now = r;
    $('kb-preview-t').textContent = 'Так кабинет видит: ' + title;
    $('kb-preview').hidden = false;
    location.hash = 'overview';
    paint();
  };
  $('kb-preview-x').addEventListener('click', () => { now = null; $('kb-preview').hidden = true; paint(); location.hash = 'access'; });

  // ---- раздел «Доступ» ----
  const server = !!(window.KB_CONFIG || {}).accessUrl;
  let base = null;
  const box = $('kb-acc-msg');
  const say = (text, bad) => { box.textContent = text; box.className = 'kb-cover ' + (bad ? 'bad' : 'ok'); box.hidden = !text; };
  const send = async (action, data, done) => {
    say('Сохраняю…');
    try { base = await window.kbServer(action, data); say(done); draw(); return true; }
    catch (e) { say(e.message, true); draw(); return false; }
  };
  const load = async () => {
    try { base = await window.kbServer('list', {}); draw(); } catch (e) { say('Список доступов не загрузился: ' + e.message, true); }
  };

  const LAT = {а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', ә: 'a', ғ: 'g', қ: 'k', ң: 'n', ө: 'o', ұ: 'u', ү: 'u', һ: 'h', і: 'i'};
  const toLogin = (name) => name.trim().toLowerCase().split(/\s+/).slice(0, 2).map((w) => [...w].map((c) => LAT[c] ?? (/[a-z0-9]/.test(c) ? c : '')).join('')).filter(Boolean).join('.');
  // Без похожих символов: 0 O, 1 l I.
  const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const newPassword = () => { let s = ''; while (s.length < 10) { const [x] = crypto.getRandomValues(new Uint8Array(1)); if (x < 256 - 256 % ABC.length) s += ABC[x % ABC.length]; } return s; };
  const guessDept = (job) => /бухгалт/i.test(job) ? 'acc' : /\bhr\b|hr-|кадр/i.test(job) ? 'hr' : /финанс|экономист|кредитн/i.test(job) ? 'fin' : /офис-менедж|водитель|уборщ|системн|флорист|ахо|завхоз/i.test(job) ? 'aho' : '';
  const people = () => { const g = window.dash && window.dash.data('hrBook'); return g && g.status === 'ok' && g.data[0] ? g.data[0].people.filter((p) => !/^уволен/i.test(p.status)) : []; };

  const form = $('kb-acc-form');
  for (const [k, t] of Object.entries(DEPTS)) form.dept.appendChild(new Option(t, k));
  let ownLogin = false;
  form.name.addEventListener('focus', () => { $('kb-people').replaceChildren(...people().map((p) => new Option(p.job, p.name))); });
  form.name.addEventListener('input', () => {
    if (!ownLogin) form.login.value = toLogin(form.name.value);
    const p = people().find((x) => x.name === form.name.value.trim()), d = p && guessDept(p.job);
    if (d) form.dept.value = d;
  });
  form.login.addEventListener('input', () => { ownLogin = !!form.login.value; });
  $('kb-pass-new').addEventListener('click', () => { form.password.value = newPassword(); });
  form.password.value = newPassword();
  form.querySelectorAll('input,select,button').forEach((e) => { e.disabled = !server; });
  $('kb-acc-setup').hidden = server;

  // Пароль виден один раз: на сервере остаётся только хеш.
  const card = (name, login, password) => {
    const c = $('kb-acc-card'), text = 'Финансовый кабинет: ' + location.origin + location.pathname + '\nЛогин: ' + login + '\nПароль: ' + password;
    const b = make('button', 'kb-btn', 'Скопировать для отправки'); b.type = 'button';
    b.addEventListener('click', () => navigator.clipboard.writeText(text).then(() => { b.textContent = 'Скопировано'; }, () => { b.textContent = 'Не вышло, выделите текст'; }));
    c.replaceChildren(make('b', '', name), make('pre', '', text), make('p', 'kb-note', 'Пароль показан один раз. Потом его можно только заменить.'), b);
    c.hidden = false;
  };
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = {name: form.name.value.trim(), login: form.login.value.trim().toLowerCase(), password: form.password.value, dept: form.dept.value};
    const b = form.querySelector('[type=submit]'); b.disabled = true;
    if (await send('create', d, 'Доступ создан: ' + d.name)) { card(d.name, d.login, d.password); form.reset(); ownLogin = false; form.password.value = newPassword(); }
    b.disabled = false;
  });

  const chips = (list, onSave) => {
    const wrap = make('div', 'kb-chips'), picked = new Set(list);
    for (const g of RIGHTS) {
      const f = make('fieldset'), lg = make('legend'), all = make('button', '', g.group); all.type = 'button'; all.title = 'Включить или выключить всё';
      const boxes = [];
      all.addEventListener('click', () => { const on = !g.items.every(([k]) => picked.has(k)); g.items.forEach(([k], i) => { boxes[i].checked = on; if (on) picked.add(k); else picked.delete(k); }); save.hidden = false; });
      lg.appendChild(all); f.appendChild(lg);
      for (const [k, t] of g.items) {
        const l = make('label'), i = make('input'); i.type = 'checkbox'; i.checked = picked.has(k);
        i.addEventListener('change', () => { if (i.checked) picked.add(k); else picked.delete(k); save.hidden = false; });
        l.append(i, make('span', '', t + (SENSITIVE.includes(k) ? ' •' : ''))); boxes.push(i); f.appendChild(l);
      }
      wrap.appendChild(f);
    }
    const save = make('button', 'kb-btn main', 'Сохранить права'); save.type = 'button'; save.hidden = true;
    save.addEventListener('click', () => { save.disabled = true; onSave([...picked]); });
    const out = make('div', 'kb-chips-w'); out.append(wrap, save); return out;
  };
  const eye = (title, r) => { const b = make('button', 'kb-btn', 'Посмотреть глазами'); b.type = 'button'; b.addEventListener('click', () => preview(title, r)); return b; };
  // Пока сервер не подключён, показываем права отделов по умолчанию: их можно посмотреть «глазами отдела».
  const START = {fin: ['pay', 'debt'], hr: RIGHTS[1].items.map((x) => x[0]), acc: RIGHTS[2].items.map((x) => x[0]).filter((k) => k !== 'acc-kpn'), aho: RIGHTS[3].items.map((x) => x[0])};
  const opened = new Set();
  const remember = (d, key) => { d.open = opened.has(key); d.addEventListener('toggle', () => { if (d.open) opened.add(key); else opened.delete(key); }); };

  const draw = () => {
    const users = base ? base.users : [], depts = base ? base.depts : START;
    $('kb-dept-rights').replaceChildren(...Object.entries(DEPTS).map(([k, t]) => {
      const d = make('details', 'kb-row'), s = make('summary'), n = users.filter((u) => u.dept === k && !u.off).length;
      s.append(make('b', '', t), make('span', 'kb-note', 'открыто разделов: ' + depts[k].length + (base ? ' · сотрудников с доступом: ' + n : '')));
      d.append(s); remember(d, 'd:' + k);
      const body = make('div', 'kb-row-b'), c = chips(depts[k], (r) => send('dept', {dept: k, rights: r}, 'Права отдела «' + t + '» сохранены'));
      if (!server) c.querySelectorAll('input,button').forEach((e) => { e.disabled = true; });
      body.append(c, eye(t, depts[k])); d.append(body);
      return d;
    }));
    const on = users.filter((u) => !u.off).length;
    $('kb-acc-count').textContent = base ? 'с доступом: ' + on + ' · закрыто: ' + (users.length - on) : '';
    $('kb-acc-list').replaceChildren(...(users.length ? users.map(row) : [make('p', 'kb-note', server ? (base ? 'Пока никому не выдан.' : 'Загружаю…') : 'Появится, когда подключите сервер доступа.')]));
  };
  const row = (u) => {
    const d = make('details', 'kb-row' + (u.off ? ' off' : '')), s = make('summary');
    const r = u.rights || base.depts[u.dept] || [];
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
    const acts = make('div', 'kb-acts'), pass = make('button', 'kb-btn', 'Новый пароль'), del = make('button', 'kb-btn danger', 'Удалить');
    pass.type = del.type = 'button';
    pass.addEventListener('click', async () => { const p = newPassword(); if (await send('update', {login: u.login, password: p}, 'Пароль заменён, старый больше не работает')) card(u.name, u.login, p); });
    let sure = false;
    del.addEventListener('click', () => { if (!sure) { sure = true; del.textContent = 'Точно удалить?'; setTimeout(() => { sure = false; del.textContent = 'Удалить'; }, 4000); return; } send('remove', {login: u.login}, 'Доступ удалён: ' + u.name); });
    acts.append(eye(u.name, r), pass, del); body.append(acts); d.append(body);
    return d;
  };
  $('kb-code-copy').addEventListener('click', async (ev) => {
    const b = ev.currentTarget;
    try { const t = await fetch('server/Code.gs', {cache: 'no-store'}).then((r) => { if (!r.ok) throw 0; return r.text(); }); await navigator.clipboard.writeText(t); b.textContent = 'Код скопирован'; }
    catch (e) { b.textContent = 'Не скопировалось, откройте server/Code.gs'; }
  });
  draw();
})();
