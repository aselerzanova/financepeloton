// Загрузка данных из Google таблиц под аккаунтом вошедшего человека и отрисовка кабинета.
(function () {
  // gid — постоянный номер листа: по нему находим лист, если его переименовали.
  const SOURCES = {
    cash: {title: 'Кабинет', type: 'values', id: '1x-BqhWSvrlOHxNljWxfIr2U24TyHPa9KY7wFotwLjQY', range: "'Кабинет'!A5:D16"},
    loans: {title: 'Инфо по остаткам денег', type: 'values', id: '10obLuMf9BhdOrTH_Wd3n3scUGDSN-Tps53qXMrZI12A', range: "'Pharmix график погашения'!A1:E80", gid: 1324452597},
    loansAmanat: {title: 'Инфо по остаткам денег, Amanat', type: 'values', id: '10obLuMf9BhdOrTH_Wd3n3scUGDSN-Tps53qXMrZI12A', range: "'Amanat График погашения'!A1:F80", gid: 1328959895},
    suppliers: {title: 'КТ/ДТ поставщики', type: 'values', id: '1QudFnVt1vIDmutNxOFUgs0OQVWcKNyQzTrCv1jMdGC8', range: "'Свод по поставщикам'"},
    buyers: {title: 'КТ/ДТ покупатели', type: 'values', id: '14xBK-j_TgsTcEYOv0T6_u_W8Nvx97sDm5U35oVkTGPo', range: "'Свод по покупателям'"},
    rto: {title: 'РТО клиентского отдела', type: 'values', id: '1S6kccJ2VaPAULzq0h8EWWnehi0qHXViRDYQcGfqAmxM', range: "'РТ КО'!A1:AD1013"},
    registry: {title: 'Мастер-реестр', type: 'values', id: '14UJ36Oql1CUnDGBMc81zJhT8T6USwXC7heyGzTeHJL4', range: "'Реестр'!A1:O2000", gid: 2069149113},
    uo: {title: 'Управленка v9', type: 'grid', id: '1RWntnKm8NC4jcQEKDZAeXajosJLRZimwf69eDNcXngo', ranges: ["'УО 2026'!B1:B1300", "'УО 2026'!O1:O1300"],
      fields: 'sheets.data.rowData.values.formattedValue'},
    gk: {title: 'ГК 2026', type: 'grid', id: '1E9YLVhXZuT4rBF1PGmRC_QabHb_oAJZLGTw-NJB4qUs',
      ranges: ["'Сводная (кто кому должен)'!B12:B200", "'Сводная (кто кому должен)'!AI12:AI200", "'Сводная (кто кому должен)'!AJ12:AJ200"],
      fields: 'sheets.data.rowData.values.formattedValue,sheets.data.rowData.values.effectiveFormat.backgroundColor'},
    // Кадры и HR. Личные оклады, даты рождения и телефоны не запрашиваем.
    hrBook: {title: 'Сводная таблица сотрудников', type: 'batch', id: '134m-l0FwhX1Chmu_3lIstjArJ8uWZuAjh5RLemjp_5s',
      ranges: ["'Компании'!A1:I60", "'По месяцам'!A1:O60", "'Сотрудники'!A1:G1000"]},
    hrLeave: {title: 'Разбивка ОК, лист «Отпуск»', type: 'values', id: '1B7VUiyE3mChzvEWVjJtuSGDqE779cU14dSNkO950MNw', range: "'Отпуск'!A1:I1000"},
    hrTrips: {title: 'Приказы и статус командировок', type: 'batch', id: '1ymRMaBWSOTuaI22VoPdy6QdlU8OoJ8E4M8P6nPtm5qo',
      ranges: ["'PG'!A1:H1000", "'PMX'!A1:H1000", "'MAT'!A1:H1000", "'HM'!A1:H1000", "'АЕ'!A1:H1000", "'QMEQ'!A1:H1000", "'LS'!A1:H1000", "'JV'!A1:H1000"]},
    // Бухгалтерия
    accPay: {title: 'Отдел бухгалтерии', type: 'values', id: '1IgXDLv5BeMLGiLRgOJh6YlPXvo1G8tKBAlvcY7YhCl8', range: "'Рабочий'!A1:M1000"},
    accKpn: {title: 'КПН 2026', type: 'values', id: '19Qzbo8kqicuERvyXYP3je-lGCYo3r2KNIhGwVagn6Nk', range: "'Факт'!A1:V200"},
    accEsf: {title: 'Контроль ЭСФ', type: 'values', id: '174AaQnp-BV07K283LZxVdbtR27airKerC9JXoPGT060', range: "'Навигатор'!A1:H40"},
    accNotes: {title: 'Отчёты по уведомлениям', type: 'values', id: '1yIoh_fpufLGKDZ18UaemsCbwvX869j61wG2i1UZhKN8', range: "'2026'!A1:H1000"},
    accDocs: {title: 'Нехватка документов 3310', type: 'values', id: '1LDgmoL5fPl4ADszHwgS0WcXgysO0f0XOJ1Ji1Ekd8qk', range: "'Свод'!A1:F40"},
    // Остатки товаров. На сервере доступа этого листа пока нет: видит только владелец.
    accStock: {title: 'Остатки (1330) по МТ', type: 'values', id: '1lyIVqxwAeB-JubY2a2vzoLlg9jEJ0XGI4goErnLQXO8', range: "'Лист1'!A1:N3000", gid: 0},
    accTasks: {title: 'Список дел бухгалтерии', type: 'values', id: '1b9giqORgLgFSvWueXHHU4H_3_jk63j2d0wAwln8-U38', range: "'Задачи Нади'!A1:E1000"},
    accErrors: {title: 'Замечания', type: 'values', id: '1GGVRpEgTVfevcO9V9dBj7wWzWwmZO6IKmiuOXId4Z5g', range: "'Лист1'!B1:E999"},
    // АХО
    ahoRent: {title: 'Инфо аренда', type: 'batch', id: '19DFKK0OqsYlC6gneaNt-1HonXm9G3O3GtuRGNH3lNUk',
      ranges: ["'сведения о аренде'!A1:K200", "'Прочая аренда'!A1:F100", "'Арендаторы'!A1:L100"]},
    ahoAssets: {title: 'ОС сотрудников', type: 'values', id: '1Q0Bi2lIIf3n43mdZSMnH5yE8sjLPi9Feaw_XfvhZxP4', range: "'свод ОС'!A1:G2000"},
    ahoCar: {title: 'Бронь служебного авто', type: 'values', id: '1vezqxsIn8zrkCyZRiAvV-vcrhz5C11yFsrkKmB9qU50', range: "'Заявки на авто'!A1:M1000"},
    // Компании: реквизиты, сроки, личные данные руководителей показываются только владельцу
    coInfo: {title: 'Данные всех ТОО', type: 'values', id: '1tAHSceUh4vvkIW2nJ6tS0Ud-g0qR6mFjpEClS3iWAE8', range: "'Сведения'!B1:AZ80"},
    // Файлы, прикреплённые ссылками в том же листе.
    coDocs: {title: 'Документы компаний', type: 'grid', id: '1tAHSceUh4vvkIW2nJ6tS0Ud-g0qR6mFjpEClS3iWAE8', ranges: ["'Сведения'!B1:AZ80"],
      fields: 'sheets.data.rowData.values(formattedValue,hyperlink,textFormatRuns.format.link.uri,chipRuns.chip.richLinkProperties.uri)'},
    // Только для владельца: на сервере доступа (Code.gs) этих листов нет.
    uoMonths: {title: 'Управленка v9, по месяцам', type: 'values', id: '1RWntnKm8NC4jcQEKDZAeXajosJLRZimwf69eDNcXngo', range: "'УО 2026'!B1:N900"},
    co1c: {title: 'Управленка v9, лист «Данные 1С»', type: 'values', id: '1RWntnKm8NC4jcQEKDZAeXajosJLRZimwf69eDNcXngo', range: "'Данные 1С'!A1:O2000"},
    dds: {title: 'ОДДС 2026, лист «ПК 2026»', type: 'values', id: '1EhhbnsR9CZD0HP-EMcWY_Yu9B-10htqafcaGLE_HYNU', range: "'ПК 2026'!A1:R400"},
    // Расшифровка движения денег: карточка счёта 1000, продажи по покупателям, план оплат отдела закупа.
    flowPay: {title: 'ОДДС 2026, лист «1000»', type: 'batch', id: '1EhhbnsR9CZD0HP-EMcWY_Yu9B-10htqafcaGLE_HYNU',
      ranges: ["'1000'!A2:A", "'1000'!D2:D", "'1000'!F2:K", "'1000'!M2:M", "'1000'!O2:O", "'1000'!R2:S"]},
    flowSold25: {title: 'Консолид УО, лист «Расш дохода»', type: 'values', id: '1SB-h_-AkSyS_gbGJjnohD_GMqVYGAmih7jxFkne_gnU', range: "'Расш дохода'!A1:I6000"},
    flowSold26: {title: 'Управленка v9, лист «Продажи»', type: 'values', id: '1RWntnKm8NC4jcQEKDZAeXajosJLRZimwf69eDNcXngo', range: "'Продажи'!A1:L4000"},
    flowPlan: {title: 'Инфо по закупу, лист «План оплат 2026»', type: 'values', id: '1HwTMm1wd0lDKlFyOAteABrnqhxZsV-akmIHBXRxoPl4', range: "'План оплат 2026'!A1:DZ560"},
    // Даты рождения и оклады из этой таблицы не запрашиваем: только отдел, ФИО и пол.
    hrStruct: {title: 'Разбивка ОК, лист «Сентябрь»', type: 'batch', id: '1B7VUiyE3mChzvEWVjJtuSGDqE779cU14dSNkO950MNw',
      ranges: ["'Сентябрь'!B1:B400", "'Сентябрь'!E1:E400", "'Сентябрь'!J1:J400"]},
    // GravIX и режимы контрагентов. Колонку «БИН / ИИН» не запрашиваем.
    gravix: {title: 'Расчёты GravIX', type: 'batch', id: '1Eftp6mCopwpq5tQCWKKgaY9yns9_AypDRmQ-BNT4H8o', ranges: ["'Итог'!A1:J100", "'Долг по договорам'!A1:H300"]},
    regimes: {title: 'Налоговый режим контрагентов', type: 'batch', id: '1pwPgSYi3w1M8eb9ELbz8SUhAym_LgMnKd74uk6BocU4',
      ranges: ["'Контрагенты, сменившие режим'!A1:A1000", "'Контрагенты, сменившие режим'!C1:H1000", "'Без справок'!A1:A1000", "'Без справок'!C1:C1000"]}
  };

  const loaders = {}, calcs = {}, draws = {}, state = {};
  let token = null, tokenExp = 0;

  window.dash = {
    loader: (name, def) => { loaders[name] = def; state[name] = {status: 'loading'}; },
    calc: (name, def) => { calcs[name] = def; state[name] = {status: 'loading'}; },
    draw: (name, fn) => { draws[name] = fn; },
    id: (name) => SOURCES[name].id,
    data: (name) => state[name] || {status: 'error', data: []}
  };

  const api = async (url) => {
    const get = () => fetch(url, {headers: {Authorization: 'Bearer ' + token}, cache: 'no-store'});
    let r = await get();
    // Google ограничивает число запросов в минуту: ждём и пробуем ещё раз.
    for (const pause of [4000, 15000]) {
      if (r.status !== 429) break;
      await new Promise((ok) => setTimeout(ok, pause));
      r = await get();
    }
    if (!r.ok) {
      const t = await r.text();
      let why = '';
      try { why = (JSON.parse(t).error || {}).message || ''; } catch (e) {}
      if (r.status === 400 && /Unable to parse range/i.test(why)) { const e = new Error('не нашёлся лист ' + why.replace(/^.*range:\s*/i, '').replace(/!.*$/, '') + ', его переименовали или удалили'); e.noSheet = true; throw e; }
      if (r.status === 403 && /has not been used|is disabled|SERVICE_DISABLED/i.test(t)) throw new Error('в Google Cloud не включён Google Sheets API для этого входа');
      if (r.status === 403 && /insufficient|scope/i.test(t)) throw new Error('при входе не дано разрешение на просмотр таблиц');
      throw new Error(r.status === 403 ? 'нет доступа к таблице' + (why ? ' (' + why.slice(0, 90) + ')' : '') : r.status + ' ' + t.slice(0, 120));
    }
    return r.json();
  };
  // ---- сотрудник: данные отдаёт сервер доступа (server/Code.gs) ----
  let session = null, rights = null, running = 0;
  const queue = [];
  const call = async (body) => {
    const url = (window.KB_CONFIG || {}).accessUrl;
    if (!url) throw new Error('сервер доступа ещё не подключён');
    let r;
    try { r = await fetch(url, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify(body)}).then((x) => x.json()); }
    catch (e) { throw new Error('сервер доступа не отвечает'); }
    if (!r.ok) { const e = new Error(r.error); e.code = r.code; throw e; }
    return r.data;
  };
  // Не больше пяти запросов сразу: у Apps Script есть предел одновременных запусков.
  const slot = async (fn) => {
    if (running >= 5) await new Promise((ok) => queue.push(ok)); else running += 1;
    try { return await fn(); } finally { const next = queue.shift(); if (next) next(); else running -= 1; }
  };
  const fetchSource = (s, name) => {
    if (session) { const s0 = session; return slot(() => call({action: 'data', session: s0, source: name})); }
    const base = 'https://sheets.googleapis.com/v4/spreadsheets/' + s.id;
    if (s.type === 'values') {
      const read = (range) => api(base + '/values/' + encodeURIComponent(range));
      return read(s.range).catch(async (e) => {
        if (!e.noSheet || s.gid === undefined) throw e;
        const list = (await api(base + '?fields=' + encodeURIComponent('sheets.properties(sheetId,title)'))).sheets || [];
        const now = list.find((x) => x.properties.sheetId === s.gid);
        if (!now) throw e;
        return read("'" + now.properties.title.replace(/'/g, "''") + "'" + s.range.slice(s.range.lastIndexOf('!')));
      });
    }
    if (s.type === 'batch') return api(base + '/values:batchGet?' + s.ranges.map((r) => 'ranges=' + encodeURIComponent(r)).join('&')).then((a) => (a.valueRanges || []).map((x) => x.values || []));
    const q = s.ranges.map((r) => 'ranges=' + encodeURIComponent(r)).join('&');
    return api(base + '?includeGridData=true&' + q + '&fields=' + encodeURIComponent(s.fields));
  };

  const render = () => {
    document.querySelectorAll('[data-draw]').forEach((el) => {
      const fn = draws[el.dataset.draw];
      if (!fn) return;
      try { fn(el); } catch (e) { console.error(el.dataset.draw, e); }
    });
  };

  const runCalcs = () => {
    for (const [name, def] of Object.entries(calcs)) {
      const ins = def.inputs.map((i) => state[i]);
      if (ins.some((x) => x.status === 'loading')) { state[name] = {status: 'loading'}; continue; }
      if (ins.some((x) => x.status === 'error')) { state[name] = {status: 'error', data: []}; continue; }
      try { state[name] = {status: 'ok', data: def.fn(...ins.map((x) => x.data))}; }
      catch (e) { console.error(name, e); state[name] = {status: 'error', data: []}; }
    }
  };

  let busy = false;
  // Номер входа. Ответы, пришедшие уже после смены входа, выбрасываем: чужие цифры не должны попасть на экран.
  let turn = 0;
  const wipe = () => {
    turn += 1; busy = false;
    for (const k of Object.keys(state)) state[k] = {status: 'loading'};
    render();
  };
  const loadAll = async () => {
    if (busy) return;
    busy = true;
    const mine = turn;
    const btn = document.getElementById('kb-refresh');
    btn.disabled = true;
    // При обновлении старые цифры остаются на экране, пока не придут новые.
    const names = Object.keys(loaders).filter((k) => !session || window.kbAccess.sources(rights).includes(k));
    for (const k of Object.keys(loaders)) {
      if (!names.includes(k)) state[k] = {status: 'error', data: []};
      else if (state[k].status !== 'ok') state[k] = {status: 'loading'};
    }
    runCalcs(); render();
    const alertBox = document.getElementById('kb-alert');
    alertBox.hidden = true;
    document.getElementById('kb-status').textContent = 'Загружаю…';
    document.getElementById('kb-status').className = '';
    const errs = [];
    let ended = false;
    await Promise.all(names.map(async (name) => {
      const def = loaders[name];
      try {
        const answer = await fetchSource(SOURCES[name], name);
        if (mine !== turn) return;
        const out = def.fn({answer});
        state[name] = {status: 'ok', data: out.rows || out};
      } catch (e) {
        if (mine !== turn) return;
        console.error(name, e);
        if (e.code === 'session') ended = true;
        errs.push((SOURCES[name].title || name) + ': ' + e.message);
        state[name] = {status: 'error', data: []};
      }
      runCalcs(); render();
    }));
    if (mine !== turn) return;
    if (ended && peeking) { window.kbUnpeek('Просмотр закончился. Откройте его ещё раз.'); return; }
    if (ended) { btn.disabled = false; busy = false; leave('Вход закончился, войдите ещё раз.'); return; }
    const st = document.getElementById('kb-status');
    const time = new Date().toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'});
    st.textContent = errs.length ? 'Не загрузилось: ' + errs.length + ' из ' + names.length : 'Обновлено ' + time;
    st.className = errs.length ? 'kb-err' : 'kb-ok';
    alertBox.hidden = !errs.length;
    alertBox.textContent = errs.length ? 'Не загрузилось: ' + errs.join('; ') : '';
    btn.disabled = false;
    busy = false;
  };

  // ---- вход через Google ----
  const cfg = window.KB_CONFIG || {};
  const allowed = (cfg.allowedEmails || []).map((x) => String(x).trim().toLowerCase());
  const gate = document.getElementById('kb-gate'), app = document.getElementById('kb-app'), msg = document.getElementById('kb-gate-msg');

  let client, needConsent = false;
  window.kbStart = () => {
    if (!window.google || !google.accounts) { msg.textContent = 'Не загрузился вход Google. Обновите страницу.'; return; }
    client = google.accounts.oauth2.initTokenClient({
      client_id: cfg.clientId,
      scope: 'https://www.googleapis.com/auth/spreadsheets.readonly https://www.googleapis.com/auth/userinfo.email',
      callback: async (resp) => {
        if (resp.error) {
          msg.textContent = 'Вход не выполнен: ' + resp.error;
          if (!app.hidden) { const box = document.getElementById('kb-alert'); box.textContent = 'Данные не обновлены, вход Google не продлён: ' + resp.error; box.hidden = false; }
          return;
        }
        if (!google.accounts.oauth2.hasGrantedAllScopes(resp, 'https://www.googleapis.com/auth/spreadsheets.readonly')) {
          needConsent = true;
          msg.textContent = 'Google не дал доступ к таблицам. Нажмите «Войти» ещё раз и в окне Google поставьте галочку «Просмотр таблиц Google».';
          return;
        }
        token = resp.access_token;
        tokenExp = Date.now() + ((resp.expires_in || 3600) - 60) * 1000;
        try { sessionStorage.setItem('kb_tok', JSON.stringify({t: token, exp: tokenExp})); } catch (e) {}
        try {
          const me = await api('https://www.googleapis.com/oauth2/v3/userinfo');
          const email = String(me.email || '').toLowerCase();
          if (!allowed.includes(email)) {
            google.accounts.oauth2.revoke(token, () => {});
            token = null;
            try { sessionStorage.removeItem('kb_tok'); localStorage.removeItem('kb_hint'); } catch (e) {}
            msg.textContent = 'У почты ' + email + ' нет доступа к кабинету.';
            return;
          }
          try { localStorage.setItem('kb_hint', email); } catch (e) {}
          document.getElementById('kb-user').textContent = email;
          if (session) wipe();
          session = null; rights = null; peeking = false; window.kbAccess.apply(null, true);
          gate.hidden = true; app.hidden = false;
          loadAll();
        } catch (e) { msg.textContent = 'Ошибка входа: ' + e.message; }
      }
    });
  };
  const signIn = () => {
    if (!client) window.kbStart();
    let hint = '';
    try { hint = localStorage.getItem('kb_hint') || ''; } catch (e) {}
    const opt = {prompt: needConsent ? 'consent' : ''};
    if (hint) opt.login_hint = hint;
    if (client) client.requestAccessToken(opt);
  };
  document.getElementById('kb-login').addEventListener('click', signIn);
  // Вход сотрудника: почта, затем код из письма.
  const staff = document.getElementById('kb-staff');
  staff.hidden = !cfg.accessUrl;
  // «Посмотреть глазами»: тот же вход и та же загрузка, что у сотрудника. Свои цифры сначала стираем.
  let peeking = false;
  window.kbPeek = async (who) => {
    const me = await window.kbServer('peek', who);
    wipe();
    session = me.session; rights = me.rights; peeking = true;
    return rights;
  };
  window.kbUnpeek = (text) => {
    if (session) call({action: 'logout', session}).catch(() => {});
    wipe();
    session = null; rights = null; peeking = false;
    window.kbAccess.back(text);
    if (token && tokenExp > Date.now()) loadAll(); else signIn();
  };
  window.kbReload = () => loadAll();
  const enter = (s, me) => {
    wipe(); peeking = false;
    session = s; rights = me.rights; token = null;
    document.getElementById('kb-user').textContent = me.name;
    window.kbAccess.apply(rights, false);
    gate.hidden = true; app.hidden = false; msg.textContent = '';
    loadAll();
  };
  const leave = (text) => {
    try { sessionStorage.removeItem('kb_tok'); sessionStorage.removeItem('kb_ses'); } catch (e) {}
    token = null; session = null; rights = null; peeking = false;
    // Чужие цифры не должны остаться на экране для следующего вошедшего.
    wipe();
    app.hidden = true; gate.hidden = false; msg.textContent = text || '';
  };
  const codeRow = document.getElementById('kb-code-row'), again = document.getElementById('kb-code-again'), go = staff.querySelector('[type=submit]');
  const step = (two) => { staff.querySelector('p').textContent = 'Сотрудникам: вход по почте'; codeRow.hidden = again.hidden = !two; staff.code.required = two; staff.login.readOnly = two; staff.code.value = ''; go.textContent = two ? 'Войти' : 'Получить код'; (two ? staff.code : staff.login).focus(); };
  try { staff.login.value = localStorage.getItem('kb_mail') || ''; } catch (e) {}
  again.addEventListener('click', () => { msg.textContent = ''; step(false); });
  staff.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    go.disabled = true; msg.textContent = '';
    const login = staff.login.value.trim();
    try {
      if (codeRow.hidden) {
        await call({action: 'code', login});
        try { localStorage.setItem('kb_mail', login); } catch (e) {}
        step(true);
        staff.querySelector('p').textContent = 'Если эта почта есть в списке, код уже отправлен. Проверьте входящие и «Спам».';
      } else {
        const me = await call({action: 'login', login, code: staff.code.value});
        try { sessionStorage.setItem('kb_ses', me.session); } catch (e) {}
        enter(me.session, me); step(false);
      }
    } catch (e) { msg.textContent = e.message; }
    go.disabled = false;
  });
  // Команды раздела «Доступ»: владелец подтверждает себя своим входом Google.
  window.kbServer = (action, data) => {
    if (!token || tokenExp < Date.now()) return Promise.reject(new Error('Вход Google закончился. Нажмите «Обновить» и повторите.'));
    return call({...data, action, gtoken: token});
  };
  // Если вход был недавно в этой вкладке, открываем кабинет без окон Google.
  window.addEventListener('load', () => { try {
    const ses = sessionStorage.getItem('kb_ses');
    if (ses && cfg.accessUrl) { call({action: 'me', session: ses}).then((me) => enter(ses, me)).catch(() => leave('')); return; }
    const saved = JSON.parse(sessionStorage.getItem('kb_tok') || 'null');
    if (saved && saved.exp > Date.now()) {
      token = saved.t; tokenExp = saved.exp;
      api('https://www.googleapis.com/oauth2/v3/userinfo').then((me) => {
        const email = String(me.email || '').toLowerCase();
        if (!allowed.includes(email)) { token = null; return; }
        document.getElementById('kb-user').textContent = email;
        window.kbAccess.apply(null, true);
        gate.hidden = true; app.hidden = false; loadAll();
      }).catch(() => { token = null; });
    }
  } catch (e) {} });
  document.getElementById('kb-refresh').addEventListener('click', () => {
    // Вход Google действует около часа. Если он истёк, сначала продлеваем, затем загружаем.
    if (session || (token && tokenExp > Date.now())) loadAll(); else signIn();
  });
  document.getElementById('kb-logout').addEventListener('click', () => {
    // Разрешение не отзываем, чтобы в следующий раз не проходить все окна заново.
    if (session) call({action: 'logout', session}).catch(() => {}); else needConsent = true;
    leave('');
  });
})();
