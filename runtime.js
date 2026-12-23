// Загрузка данных из Google таблиц под аккаунтом вошедшего человека и отрисовка кабинета.
(function () {
  const SOURCES = {
    cash: {title: 'Кабинет', type: 'values', id: '1x-BqhWSvrlOHxNljWxfIr2U24TyHPa9KY7wFotwLjQY', range: "'Кабинет'!A5:D16"},
    loans: {title: 'Инфо по остаткам денег', type: 'values', id: '10obLuMf9BhdOrTH_Wd3n3scUGDSN-Tps53qXMrZI12A', range: "'остатки по ОД и %'!A1:E80"},
    suppliers: {title: 'КТ/ДТ поставщики', type: 'values', id: '1QudFnVt1vIDmutNxOFUgs0OQVWcKNyQzTrCv1jMdGC8', range: "'Свод по поставщикам'"},
    buyers: {title: 'КТ/ДТ покупатели', type: 'values', id: '14xBK-j_TgsTcEYOv0T6_u_W8Nvx97sDm5U35oVkTGPo', range: "'Свод по покупателям'"},
    rto: {title: 'РТО клиентского отдела', type: 'values', id: '1S6kccJ2VaPAULzq0h8EWWnehi0qHXViRDYQcGfqAmxM', range: "'РТ КО'!A1:AD1013"},
    registry: {title: 'Мастер-реестр', type: 'values', id: '14UJ36Oql1CUnDGBMc81zJhT8T6USwXC7heyGzTeHJL4', range: "'Реестр'!A1:O2000"},
    uo: {title: 'Управленка v9', type: 'grid', id: '1RWntnKm8NC4jcQEKDZAeXajosJLRZimwf69eDNcXngo', ranges: ["'УО 2026'!B1:B1300", "'УО 2026'!O1:O1300"],
      fields: 'sheets.data.rowData.values.formattedValue'},
    gk: {title: 'ГК 2026', type: 'grid', id: '1E9YLVhXZuT4rBF1PGmRC_QabHb_oAJZLGTw-NJB4qUs',
      ranges: ["'Сводная (кто кому должен)'!B12:B200", "'Сводная (кто кому должен)'!AI12:AI200", "'Сводная (кто кому должен)'!AJ12:AJ200"],
      fields: 'sheets.data.rowData.values.formattedValue,sheets.data.rowData.values.effectiveFormat.backgroundColor'}
  };

  const loaders = {}, calcs = {}, draws = {}, state = {};
  let token = null;

  window.dash = {
    loader: (name, def) => { loaders[name] = def; state[name] = {status: 'loading'}; },
    calc: (name, def) => { calcs[name] = def; state[name] = {status: 'loading'}; },
    draw: (name, fn) => { draws[name] = fn; },
    data: (name) => state[name] || {status: 'error', data: []}
  };

  const api = async (url) => {
    const r = await fetch(url, {headers: {Authorization: 'Bearer ' + token}});
    if (!r.ok) {
      const t = await r.text();
      let why = '';
      try { why = (JSON.parse(t).error || {}).message || ''; } catch (e) {}
      if (r.status === 403 && /has not been used|is disabled|SERVICE_DISABLED/i.test(t)) throw new Error('в Google Cloud не включён Google Sheets API для этого входа');
      if (r.status === 403 && /insufficient|scope/i.test(t)) throw new Error('при входе не дано разрешение на просмотр таблиц');
      throw new Error(r.status === 403 ? 'нет доступа к таблице' + (why ? ' (' + why.slice(0, 90) + ')' : '') : r.status + ' ' + t.slice(0, 120));
    }
    return r.json();
  };
  const fetchSource = (s) => {
    const base = 'https://sheets.googleapis.com/v4/spreadsheets/' + s.id;
    if (s.type === 'values') return api(base + '/values/' + encodeURIComponent(s.range));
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

  const loadAll = async () => {
    for (const k of Object.keys(loaders)) state[k] = {status: 'loading'};
    runCalcs(); render();
    const alertBox = document.getElementById('kb-alert');
    alertBox.hidden = true;
    document.getElementById('kb-status').textContent = 'Загружаю…';
    document.getElementById('kb-status').className = '';
    const errs = [];
    await Promise.all(Object.entries(loaders).map(async ([name, def]) => {
      try {
        const answer = await fetchSource(SOURCES[name]);
        const out = def.fn({answer});
        state[name] = {status: 'ok', data: out.rows || out};
      } catch (e) {
        console.error(name, e);
        errs.push((SOURCES[name].title || name) + ': ' + e.message);
        state[name] = {status: 'error', data: []};
      }
      runCalcs(); render();
    }));
    const st = document.getElementById('kb-status');
    const time = new Date().toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'});
    st.textContent = errs.length ? 'Не загрузилось: ' + errs.length + ' из ' + Object.keys(loaders).length : 'Обновлено ' + time;
    st.className = errs.length ? 'kb-err' : 'kb-ok';
    alertBox.hidden = !errs.length;
    alertBox.textContent = errs.length ? 'Не загрузилось: ' + errs.join('; ') : '';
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
        if (resp.error) { msg.textContent = 'Вход не выполнен: ' + resp.error; return; }
        if (!google.accounts.oauth2.hasGrantedAllScopes(resp, 'https://www.googleapis.com/auth/spreadsheets.readonly')) {
          needConsent = true;
          msg.textContent = 'Google не дал доступ к таблицам. Нажмите «Войти» ещё раз и в окне Google поставьте галочку «Просмотр таблиц Google».';
          return;
        }
        token = resp.access_token;
        try { sessionStorage.setItem('kb_tok', JSON.stringify({t: token, exp: Date.now() + ((resp.expires_in || 3600) - 60) * 1000})); } catch (e) {}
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
          gate.hidden = true; app.hidden = false;
          loadAll();
        } catch (e) { msg.textContent = 'Ошибка входа: ' + e.message; }
      }
    });
  };
  document.getElementById('kb-login').addEventListener('click', () => {
    if (!client) window.kbStart();
    let hint = '';
    try { hint = localStorage.getItem('kb_hint') || ''; } catch (e) {}
    const opt = {prompt: needConsent ? 'consent' : ''};
    if (hint) opt.login_hint = hint;
    if (client) client.requestAccessToken(opt);
  });
  // Если вход был недавно в этой вкладке, открываем кабинет без окон Google.
  window.addEventListener('load', () => { try {
    const saved = JSON.parse(sessionStorage.getItem('kb_tok') || 'null');
    if (saved && saved.exp > Date.now()) {
      token = saved.t;
      api('https://www.googleapis.com/oauth2/v3/userinfo').then((me) => {
        const email = String(me.email || '').toLowerCase();
        if (!allowed.includes(email)) { token = null; return; }
        document.getElementById('kb-user').textContent = email;
        gate.hidden = true; app.hidden = false; loadAll();
      }).catch(() => { token = null; });
    }
  } catch (e) {} });
  document.getElementById('kb-refresh').addEventListener('click', () => token && loadAll());
  document.getElementById('kb-logout').addEventListener('click', () => {
    // Разрешение не отзываем, чтобы в следующий раз не проходить все окна заново.
    try { sessionStorage.removeItem('kb_tok'); } catch (e) {}
    needConsent = true;
    token = null; app.hidden = true; gate.hidden = false; msg.textContent = '';
  });
})();
