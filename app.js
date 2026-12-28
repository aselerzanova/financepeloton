{
  dash.loader('cash', {
    description: 'Берёт строки с ключом из листа «Кабинет» и превращает суммы в числа.',
    fn: ({answer}) => {
      const num = (s) => { if (typeof s === 'number') return s; if (s == null) return 0; const n = Number(String(s).replace(/[\s  ]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
      const v = answer && answer.values;
      if (!Array.isArray(v)) throw new Error('Таблица «0. Кабинет» не вернула данные');
      const rows = v.filter((r) => r[3]).map((r) => ({key: String(r[3]), label: String(r[0] || ''), value: num(r[1])}));
      return {columns: ['key', 'label', 'value'], rows};
    }
  });

  // Оплата Мунайлинской РБ у Pharmix (≈100 млн) в 1С сидит на 3510 как аванс, хотя гасит долг по 1210 — по логике это не кредиторка.
  const notAdvance = (r) => /pharmix/i.test(r.company) && /мунайл/i.test(r.counterparty);
  dash.loader('loans', {
    description: 'Лимит кредитной линии, освоено, свободно; график платежей по ОД и % (дата, ОД, %, всего); строка «Итого».',
    fn: ({answer}) => {
      const num = (s) => { if (typeof s === 'number') return s; if (s == null) return 0; const t = String(s).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'); if (!t || t === '-') return 0; const n = Number(t); return Number.isFinite(n) ? n : 0; };
      const v = (answer && answer.values) || [];
      const rows = [];
      let limit = 0, used = 0, free = 0, od = 0, pct = 0;
      for (const r of v) {
        const b = String(r[1] || '').trim();
        if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(b)) { limit = num(r[2]); used = num(r[3]); free = num(r[4]); continue; }
        if (/^итого/i.test(b)) { od = num(r[2]); pct = num(r[3]); continue; }
        const m = b.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
        if (m && (num(r[2]) || num(r[3]))) rows.push({kind: 'pay', date: m[3] + '-' + m[2] + '-' + m[1], od: num(r[2]), pct: num(r[3]), total: num(r[4])});
      }
      rows.push({kind: 'sum', date: '', od, pct, total: od + pct, limit, used, free});
      return {columns: ['kind', 'date', 'od', 'pct', 'total', 'limit', 'used', 'free'], rows};
    }
  });

  dash.loader('loansAmanat', {
    description: 'График погашения Amanat Business: номер, дата платежа, ОД, вознаграждение, всего, остаток ОД.',
    fn: ({answer}) => {
      const num = (s) => { if (typeof s === 'number') return s; if (s == null) return 0; const t = String(s).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'); if (!t || t === '-') return 0; const n = Number(t); return Number.isFinite(n) ? n : 0; };
      const rows = [];
      for (const r of ((answer && answer.values) || [])) {
        const m = String(r[1] || '').trim().match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
        if (m && /^\d+$/.test(String(r[0] || '').trim())) rows.push({date: m[3] + '-' + m[2] + '-' + m[1], od: num(r[2]), pct: num(r[3])});
      }
      return {columns: ['date', 'od', 'pct'], rows};
    }
  });

  const ktdt = {
    description: 'Находит последнюю дату перед колонкой «Акт сверки 2026» и берёт её Дт и Кт по каждому контрагенту; название компании протягивается вниз.',
    fn: ({answer}) => {
      const num = (s) => { if (typeof s === 'number') return s; if (s == null) return 0; const n = Number(String(s).replace(/[\s  ]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
      const v = answer && answer.values;
      if (!Array.isArray(v) || v.length < 3) throw new Error('Свод пустой');
      const c = (v[1] || []).findIndex((x) => String(x).trim() === 'Акт сверки 2026');
      if (c < 2) throw new Error('Не нашла колонку «Акт сверки 2026»');
      const asOf = String(v[0][c - 2] || '').trim();
      let company = '';
      const rows = [];
      for (const r of v.slice(2)) {
        if (r[0]) company = String(r[0]).trim();
        const cp = String(r[1] || '').trim();
        if (!cp) continue;
        const dt = num(r[c - 2]), kt = num(r[c - 1]);
        if (!dt && !kt) continue;
        rows.push({company, counterparty: cp, dt, kt, asOf});
      }
      return {columns: ['company', 'counterparty', 'dt', 'kt', 'asOf'], rows};
    }
  };
  dash.loader('suppliers', ktdt);
  dash.loader('buyers', ktdt);

  dash.loader('rto', {
    description: 'Строки листа «РТ КО» с учреждением. Долг: по реализованным — сумма договора минус поступившие аванс и постоплата; по остальным — неоплаченный аванс.',
    fn: ({answer}) => {
      const num = (s) => { if (typeof s === 'number') return s; if (s == null) return 0; const n = Number(String(s).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
      const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
      const v = answer && answer.values;
      if (!Array.isArray(v) || !v.length) throw new Error('РТ КО не вернул данные');
      const h = v[0].map(clean);
      const col = (name, exact) => { const i = h.findIndex((x) => exact ? x === name : x.startsWith(name)); if (i < 0) throw new Error('В РТ КО нет колонки «' + name + '»'); return i; };
      const iP = col('Номер', true), iC = col('Компания'), iE = col('Учреждение'), iM = col('Общая сумма договора'), iS = col('Статус реализации'), iA = col('Сумма аванса по договору'), iAP = col('Поступивщие оплаты по авансу'), iW = col('Поступивщие оплаты', true);
      const rows = [];
      v.slice(1).forEach((r, i) => {
        const customer = clean(r[iE]);
        const total = num(r[iM]);
        if (!customer || !total) return;
        const status = clean(r[iS]);
        const adv = num(r[iA]), advPaid = num(r[iAP]), paid = num(r[iW]);
        const realized = /^реализован/i.test(status);
        const debt = realized ? Math.max(adv - advPaid, 0) + Math.max(total - adv - paid, 0) : Math.max(adv - advPaid, 0);
        rows.push({row: i + 2, customer, company: clean(r[iC]), project: clean(r[iP]), status, total, debt});
      });
      return {columns: ['row', 'customer', 'company', 'project', 'status', 'total', 'debt'], rows};
    }
  });

  dash.loader('registry', {
    description: 'Берёт из листа «Реестр» строки с датой оплаты; колонки находит по заголовкам («Дата оплаты», «Получатель», «Сумма», «Валюта», «Статья ДДС», «Статус оплаты», «ID записи»). Наши компании — заголовки блоков в колонке A; если получатель тоже наша компания, строка помечается как внутренний оборот.',
    fn: ({answer}) => {
      const num = (s) => { if (typeof s === 'number') return s; if (s == null) return 0; const n = Number(String(s).replace(/[\s  ]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
      const v = answer && answer.values;
      if (!Array.isArray(v)) throw new Error('Реестр не вернул данные');
      const norm = (s) => String(s || '').toLowerCase().replace(/[«»"'“”.,()]/g, ' ').replace(/(^|\s)(тоо|too|llp|ип)(?=\s|$)/g, ' ').replace(/\s+/g, '');
      const own = new Set();
      for (const r of v.slice(1)) { const a = String(r[0] || '').trim(); if (a && a !== 'Итого:' && !String(r[1] || '').trim() && !String(r[2] || '').trim()) own.add(norm(a)); }
      const head = (v[0] || []).map((h) => String(h || '').trim().toLowerCase());
      const col = (name, fb) => { const i = head.findIndex((h) => h.startsWith(name)); return i >= 0 ? i : fb; };
      const cD = col('дата оплаты', 1), cR = col('получатель', 2), cS = col('сумма', 5), cC = col('валюта', 6), cA = col('статья', 9), cSt = col('статус', 13), cDep = col('отдел', 7), cId = col('id', 14);
      const rows = [];
      v.slice(1).forEach((r, i) => {
        const m = String(r[cD] || '').trim().match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
        if (!m) return;
        rows.push({at: i + 2, id: String(r[cId] || 'row' + (i + 2)), company: String(r[0] || ''), date: m[3] + '-' + m[2] + '-' + m[1], recipient: String(r[cR] || ''), amount: num(r[cS]), currency: String(r[cC] || ''), article: String(r[cA] || ''), status: String(r[cSt] || ''), dept: String(r[cDep] || '').trim(), internal: own.has(norm(r[cR]))});
      });
      return {columns: ['id', 'company', 'date', 'recipient', 'amount', 'currency', 'article', 'status', 'internal'], rows};
    }
  });

  dash.calc('totals', {
    title: 'Итоги по КТ/ДТ',
    description: 'Долг заказчиков — сумма долга по РТ КО; остальное — суммы последней даты из сводов КТ/ДТ.',
    inputs: ['suppliers', 'buyers', 'rto'],
    fn: (suppliers, buyers, rto) => [{
      owedToUs: rto.reduce((s, r) => s + r.debt, 0),
      buyersAdv: buyers.filter((r) => !notAdvance(r)).reduce((s, r) => s + r.kt, 0),
      weOwe: suppliers.reduce((s, r) => s + r.kt, 0),
      suppliersAdv: suppliers.reduce((s, r) => s + r.dt, 0),
      supAsOf: suppliers.length ? 'на ' + suppliers[0].asOf : '',
      buyAsOf: buyers.length ? 'на ' + buyers[0].asOf : ''
    }]
  });

  dash.loader('uo', {
    description: 'Из листа «УО 2026»: название месяца в B3 и строки «Доход», «Валовая прибыль», «Прибыль до налогообложения», «Чистая прибыль после налогообложения» — колонка «Итого» (O).',
    fn: ({answer}) => {
      const num = (s) => { if (typeof s === 'number') return s; if (s == null) return 0; const n = Number(String(s).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
      const sheets = answer && (answer.content || answer).sheets;
      const data = sheets && sheets[0] && sheets[0].data;
      if (!data || data.length < 2) throw new Error('Управленка не вернула данные');
      const cell = (rd, i) => ((rd[i] && rd[i].values) || [{}])[0] || {};
      const b = data[0].rowData || [], o = data[1].rowData || [];
      const want = {'Доход': 'rev', 'Валовая прибыль': 'gross', 'Прибыль до налогообложения': 'pbt', 'Чистая прибыль после налогообложения': 'net', 'Реализация МТ': 'r_mt', 'Медтехника сервис': 'r_srv', 'Аренда': 'r_rent', 'Финансовые доходы': 'r_fin', 'Прочие операционные доходы': 'r_oth', 'Аутсорсинговые и управленческие услуги': 'r_svc', 'Себестоимость МТ': 'c_mt', 'Маржа по медоборудованию (Д101 − С101)': 'm_eq', 'Валовая прибыль: Медтехника сервис (Д200 − С200)': 'g_srv', 'Персонал': 'x_pers', 'Помещения': 'x_prem', 'Связь и ПО': 'x_it', 'Внешние услуги': 'x_ext', 'Банк': 'x_bank', 'Налоги, пошлины, штрафы (кроме КПН)': 'x_tax', 'Маркетинг и представительские': 'x_mkt', 'Прочие расходы': 'x_int', 'Заработная плата': 'x_sal', 'Штрафы и пени': 'x_fine', 'Командировки: суточные': 'x_t1', 'Командировки: проживание': 'x_t2', 'Командировки: проезд': 'x_t3', 'Командировки: визы': 'x_t4', 'Налоги и взносы с ФОТ (СН, СО, ОПВР, ОСМС)': 'x_saltax'};
      const rows = [{key: 'period', label: String(cell(b, 2).formattedValue || '').toLowerCase(), value: 0}];
      const seen = new Set();
      for (let i = 0; i < b.length; i++) {
        const lab = String(cell(b, i).formattedValue || '').trim();
        const k = want[lab];
        if (k && !seen.has(k)) { seen.add(k); rows.push({key: k, label: lab, value: num(cell(o, i).formattedValue)}); }
      }
      const v = (k) => { const r = rows.find((x) => x.key === k); return r ? r.value : 0; };
      if (seen.has('c_mt') && seen.has('m_eq')) {
        rows.push({key: 'g_mt', label: 'Валовая по медтехнике', value: v('r_mt') - v('c_mt')});
        rows.push({key: 'g_mtx', label: 'Доставка, сертификация, гарантия, утилизация', value: v('c_mt') - (v('r_mt') - v('m_eq'))});
      }
      const xt = v('gross') - v('pbt');
      rows.push({key: 'x_total', label: 'Расходы', value: xt});
      rows.push({key: 'x_pay', label: 'Зарплата с налогами', value: v('x_sal') + v('x_saltax')});
      rows.push({key: 'x_rest', label: 'Офис и административные', value: xt - v('x_sal') - v('x_saltax') - v('x_int') - v('x_tax') - v('x_t1') - v('x_t2') - v('x_t3') - v('x_t4')});
      rows.push({key: 'x_taxonly', label: 'Налоги', value: v('x_tax') - v('x_fine')});
      rows.push({key: 'x_trip', label: 'Командировки', value: v('x_t1') + v('x_t2') + v('x_t3') + v('x_t4')});
      rows.push({key: 'g_oth', label: 'Без себестоимости', value: v('r_rent') + v('r_fin') + v('r_oth') + v('r_svc')});
      if (!['rev','gross','pbt','net'].every(k => seen.has(k))) throw new Error('В управленке не нашлись итоговые строки');
      return {columns: ['key', 'label', 'value'], rows};
    }
  });

  dash.loader('gk', {
    description: 'Строки листа «Сводная (кто кому должен)»: имя из колонки B, сумма из «Итого» (AI). Строки идут над итогом своей группы. Строка не учитывается, если в колонке AJ стоит «искл» или ячейка «Итого» закрашена.',
    fn: ({answer}) => {
      const num = (s) => { if (typeof s === 'number') return s; if (s == null) return 0; const n = Number(String(s).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
      const sheets = answer && (answer.content || answer).sheets;
      const data = sheets && sheets[0] && sheets[0].data;
      if (!data || data.length < 2) throw new Error('Таблица ГК не вернула данные');
      const groups = ['Внутригрупповые компании', 'Внутренние инвестиции', 'Внешние инвестиции акционера', 'Затраты по проектам', 'Проблемные проекты', 'Компании компаньон', 'Финансовая помощь'];
      const cell = (rd, i) => ((rd[i] && rd[i].values) || [{}])[0] || {};
      const names = data[0].rowData || [], sums = data[1].rowData || [], marks = (data[2] && data[2].rowData) || [];
      const rows = [], pending = [], seen = new Set();
      for (let i = 0; i < names.length; i++) {
        const name = String(cell(names, i).formattedValue || '').replace(/\s+/g, ' ').trim();
        if (!name) continue;
        if (name === 'ИТОГО') break;
        const c = cell(sums, i);
        if (groups.includes(name) && !seen.has(name)) {
          seen.add(name);
          for (const p of pending) rows.push({...p, group: name});
          pending.length = 0;
          continue;
        }
        const bg = (c.effectiveFormat && c.effectiveFormat.backgroundColor) || {};
        const white = (bg.red ?? 0) > 0.98 && (bg.green ?? 0) > 0.98 && (bg.blue ?? 0) > 0.98;
        pending.push({row: 12 + i, name, amount: num(c.formattedValue), excluded: /^искл/i.test(String(cell(marks, i).formattedValue || '').trim()) || (!white && Object.keys(bg).length > 0)});
      }
      return {columns: ['row', 'group', 'name', 'amount', 'excluded'], rows};
    }
  });

  dash.calc('otherRecv', {
    title: 'Прочая дебиторка',
    description: 'Авансы поставщикам (Дт 1710 из КТ/ДТ), отдельно стройка GravIX и здание ERDA Holding, и группы таблицы ГК, кроме внутригрупповых, без закрашенных строк; последняя строка — итог.',
    inputs: ['gk'],
    fn: (gk) => {
      const groups = ['Внутренние инвестиции', 'Внешние инвестиции акционера', 'Затраты по проектам', 'Проблемные проекты', 'Компании компаньон', 'Финансовая помощь'];
      const rows = [];
      groups.forEach((g, i) => rows.push({n: i + 3, label: g, note: 'ГК', amount: gk.filter((r) => r.group === g && !r.excluded).reduce((a, r) => a + r.amount, 0)}));
      rows.push({n: 99, label: 'Итого', note: '', amount: rows.reduce((a, r) => a + r.amount, 0)});
      return rows;
    }
  });

  dash.calc('recv', {
    title: 'Дебиторка',
    description: 'Покупатели 2025 = ЛПУ + ПДК + МРТ 2025; проекты 2026 = аванс + постоплата; сервисники = Дт 1210 MedServicePro и QazMedTech Expert; всего = сумма.',
    inputs: ['cash', 'buyers', 'rto'],
    fn: (cash, buyers, rto) => {
      const g = (k) => { const r = cash.find((x) => x.key === k); return r ? r.value : 0; };
      const buyers25 = g('lpu25') + g('pdk25') + g('mrt25');
      const advUnreal = rto.filter((r) => !/^реализован/i.test(r.status)).reduce((s, r) => s + r.debt, 0);
      const projects26 = g('adv') + g('post');
      const service = buyers.filter((r) => /medservicepro|qazmedtech/i.test(r.company)).reduce((s, r) => s + r.dt, 0);
      return [{buyers25, projects26, service, advUnreal, total: buyers25 + projects26 + service}];
    }
  });

  dash.calc('buyAdv', {
    title: 'Расшифровка авансов от покупателей',
    description: 'Кт 3510 из КТ/ДТ покупателей: проекты медтехники (аванс получен, не поставлено) с крупными строками, Union Finance, аренда Amanat, прочее; последняя строка — итог.',
    inputs: ['buyers'],
    fn: (buyers) => {
      const short = (c) => String(c || '').replace(/^ТОО\s*/i, '').replace(/["«»]/g, '').replace(/\s*\(.*$/, '').trim();
      const rows = buyers.filter((r) => r.kt > 0 && !notAdvance(r));
      const isUF = (r) => /union finance/i.test(r.company), isAB = (r) => /amanat/i.test(r.company);
      const mt = rows.filter((r) => !isUF(r) && !isAB(r)).sort((a, b) => b.kt - a.kt);
      const sum = (a) => a.reduce((s, r) => s + r.kt, 0);
      const out = [{n: 1, label: 'Проекты медтехники: аванс получен, ещё не поставлено', note: 'РТО клиентского отдела', amount: sum(mt), cat: 1}];
      const big = mt.filter((r) => r.kt >= 1e6), small = mt.filter((r) => r.kt < 1e6);
      big.forEach((r, i) => out.push({n: 10 + i, label: r.counterparty, note: short(r.company), amount: r.kt, sub: 1}));
      if (small.length) out.push({n: 9, label: 'остальные, ' + small.length + ' шт.', note: '', amount: sum(small), sub: 1});
      const uf = rows.filter(isUF), ab = rows.filter(isAB);
      if (uf.length) out.push({n: 2, label: 'Union Finance: ' + uf.map((r) => r.counterparty).join(', '), note: 'Union Finance', amount: sum(uf), cat: 1});
      if (ab.length) out.push({n: 3, label: 'Аренда Amanat (гарантийный взнос)', note: 'Amanat Business', amount: sum(ab), cat: 1});
      out.push({n: 99, label: 'Итого', note: '', amount: sum(rows)});
      return out;
    }
  });

  dash.calc('recvParts', {
    title: 'Из чего дебиторка по покупателям',
    description: 'ЛПУ, ПДК, МРТ 2025 из «Инфо по остаткам денег»; проекты 2026 (аванс и постоплата) из РТО через тот же файл; сервисники — Дт 1210 MedServicePro и QazMedTech Expert из КТ/ДТ покупателей.',
    inputs: ['cash', 'buyers', 'rto'],
    fn: (cash, buyers, rto) => {
      const g = (k) => { const r = cash.find((x) => x.key === k); return r ? r.value : 0; };
      const svc = (re) => buyers.filter((r) => re.test(r.company)).reduce((s, r) => s + r.dt, 0);
      const advUnreal = rto.filter((r) => !/^реализован/i.test(r.status)).reduce((s, r) => s + r.debt, 0);
      return [
        {n: 1, label: 'МРТ 2025', note: 'Мунайлинская РБ, Pharmix', amount: g('mrt25')},
        {n: 2, label: 'ПДК 2025', note: 'Казстройподряд, ТриМедика', amount: g('pdk25')},
        {n: 3, label: 'ЛПУ 2025', note: 'больницы', amount: g('lpu25')},
        {n: 4, label: 'Проекты 2026: постоплата по реализованным', note: 'РТО', amount: g('post')},
        {n: 5, label: 'Проекты 2026: неоплаченные авансы', note: 'РТО', amount: g('adv')},
        {n: 6, label: 'Сервисники: MedServicePro', note: 'Дт 1210', amount: svc(/medservicepro/i)},
        {n: 7, label: 'Сервисники: QazMedTech Expert', note: 'Дт 1210', amount: svc(/qazmedtech/i)}];
    }
  });

  dash.calc('supAdv', {
    title: 'Из чего авансы поставщикам',
    description: 'Дт 1710 из КТ/ДТ поставщиков: здание ERDA Holding, стройка GravIX, текущие поставщики (крупные отдельно, остальные одной строкой).',
    inputs: ['suppliers'],
    fn: (suppliers) => {
      const short = (c) => String(c || '').replace(/^ТОО\s*/i, '').replace(/["«»]/g, '').replace(/\s*\(.*$/, '').trim();
      const rows = suppliers.filter((r) => r.dt > 0);
      const isErda = (r) => /erda/i.test(r.counterparty), isGx = (r) => /gravix/i.test(r.company);
      const sum = (a) => a.reduce((s, r) => s + r.dt, 0);
      const cur = rows.filter((r) => !isErda(r) && !isGx(r)).sort((a, b) => b.dt - a.dt);
      const gx = rows.filter(isGx).sort((a, b) => b.dt - a.dt);
      const out = [
        {n: 1, label: 'Покупка здания', note: 'ERDA Holding, Amanat', amount: sum(rows.filter(isErda)), cat: 1},
        {n: 2, label: 'Стройка', note: 'подрядчики GravIX', amount: sum(gx), cat: 1},
        {n: 3, label: 'Текущие поставщики', note: '', amount: sum(cur), cat: 1}];
      gx.slice(0, 8).forEach((r, i) => out.push({n: 100 + i, grp: 2, label: r.counterparty, note: short(r.company), amount: r.dt}));
      cur.slice(0, 10).forEach((r, i) => out.push({n: 200 + i, grp: 3, label: r.counterparty, note: short(r.company), amount: r.dt}));
      return out;
    }
  });

  dash.calc('loanSum', {
    title: 'Обязательства по кредитной линии',
    description: 'Освоено (ОД), проценты по графику, всего; лимит и свободный остаток; ближайшие платежи с сегодняшнего дня.',
    inputs: ['loans'],
    fn: (loans) => {
      const s = loans.find((r) => r.kind === 'sum') || {};
      const d = new Date(), p = (x) => String(x).padStart(2, '0'), today = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
      const next = loans.filter((r) => r.kind === 'pay' && r.date >= today).sort((a, b) => a.date < b.date ? -1 : 1);
      const fmt = (iso) => iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4);
      const in2026 = next.filter((r) => r.date <= d.getFullYear() + '-12-31').reduce((a, r) => a + r.total, 0);
      return [{od: s.od || 0, pct: s.pct || 0, total: s.total || 0, limit: s.limit || 0, free: s.free || 0, in2026,
        nextText: next.slice(0, 3).map((r) => fmt(r.date) + ' — ' + money(r.total)).join(' · ')}];
    }
  });

  // Кредиты банка в кредиторку: весь основной долг и вознаграждение только за ближайшую дату платежа (оплаченные не считаем).
  dash.calc('bankDebt', {
    title: 'Кредиты банка в кредиторке',
    description: 'Pharmix: освоено (ОД) из строки «Итого» и вознаграждение ближайшей даты графика. Amanat: ОД неоплаченных платежей и вознаграждение ближайшей даты.',
    inputs: ['loans', 'loansAmanat'],
    fn: (loans, amanat) => {
      const d = new Date(), p = (x) => String(x).padStart(2, '0'), today = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
      const fmt = (iso) => iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) : '';
      const nextPct = (rows) => {
        const f = rows.filter((r) => r.date >= today).map((r) => r.date).sort();
        if (!f.length) return {date: '', pct: 0};
        return {date: f[0], pct: rows.filter((r) => r.date === f[0]).reduce((s, r) => s + r.pct, 0)};
      };
      const sum = loans.find((r) => r.kind === 'sum') || {};
      const pay = loans.filter((r) => r.kind === 'pay');
      const np = nextPct(pay), na = nextPct(amanat);
      const odP = sum.od || 0, odA = amanat.filter((r) => r.date >= today).reduce((s, r) => s + r.od, 0);
      return [{odP, odA, od: odP + odA, pctP: np.pct, pctA: na.pct, pct: np.pct + na.pct, total: odP + odA + np.pct + na.pct,
        nextP: fmt(np.date), nextA: fmt(na.date)}];
    }
  });

  dash.calc('topBuyers', {
    title: 'Крупнейшие должники',
    description: 'Заказчики из РТ КО с наибольшим долгом, договоры одного заказчика сложены.',
    inputs: ['rto'],
    fn: (rto) => {
      const by = new Map();
      for (const r of rto) {
        if (r.debt <= 0) continue;
        const k = r.customer + '|' + r.company;
        const g = by.get(k) || {counterparty: r.customer, company: r.company, amount: 0};
        g.amount += r.debt; by.set(k, g);
      }
      return [...by.values()].sort((a, b) => b.amount - a.amount).slice(0, 15).map((g, i) => ({n: i + 1, ...g}));
    }
  });

  dash.calc('supOwe', {
    title: 'Расшифровка кредиторки по поставщикам',
    description: 'Кт 3310 из КТ/ДТ поставщиков: строки от 5 млн отдельно, остальные одной строкой; последняя строка — итог.',
    inputs: ['suppliers'],
    fn: (suppliers) => {
      const short = (c) => String(c || '').replace(/^ТОО\s*/i, '').replace(/["«»]/g, '').replace(/\s*\(.*$/, '').trim();
      const rows = suppliers.filter((r) => r.kt > 0).sort((a, b) => b.kt - a.kt);
      const big = rows.filter((r) => r.kt >= 5e6), small = rows.filter((r) => r.kt < 5e6);
      const out = big.map((r, i) => ({n: i + 1, counterparty: r.counterparty, company: short(r.company), amount: r.kt}));
      if (small.length) out.push({n: 98, counterparty: 'остальные, ' + small.length + ' шт.', company: '', amount: small.reduce((s, r) => s + r.kt, 0)});
      out.push({n: 99, counterparty: 'Итого', company: '', amount: rows.reduce((s, r) => s + r.kt, 0)});
      return out;
    }
  });

  dash.calc('topSuppliers', {
    title: 'Кому мы должны больше всех',
    description: 'Поставщики с наибольшим Кт 3310 на последнюю дату.',
    inputs: ['suppliers'],
    fn: (suppliers) => suppliers.filter((r) => r.kt > 0).sort((a, b) => b.kt - a.kt).slice(0, 15).map((r, i) => ({n: i + 1, counterparty: r.counterparty, company: r.company, amount: r.kt}))
  });

  // Суммы в разных валютах не складываем: тенге отдельно, остальные валюты отдельным списком без пересчёта.
  const isKzt = (r) => { const c = String(r.currency || '').trim().toUpperCase(); return !c || c === 'KZT'; };
  const sumKzt = (rows) => rows.filter(isKzt).reduce((a, r) => a + r.amount, 0);
  const sumFx = (rows) => {
    const by = {};
    for (const r of rows) if (!isKzt(r)) { const c = String(r.currency).trim().toUpperCase(); by[c] = (by[c] || 0) + r.amount; }
    return Object.entries(by).map(([c, a]) => a.toLocaleString('ru-RU', {minimumFractionDigits: Number.isInteger(a) ? 0 : 2, maximumFractionDigits: 2}) + ' ' + c).join(' + ');
  };

  dash.calc('payToday', {
    title: 'Оплаты на сегодня',
    description: 'Сумма строк мастер-реестра в тенге с сегодняшней датой оплаты (другие валюты отдельно, fx) без внутренних оборотов между нашими компаниями; «не оплачено» — статус «НЕТ».',
    inputs: ['registry'],
    fn: (all) => {
      const registry = all.filter((r) => !r.internal);
      const d = new Date(), p = (x) => String(x).padStart(2, '0');
      const today = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
      const t = registry.filter((r) => r.date === today);
      const intToday = all.filter((r) => r.internal && r.date === today);
      const late = registry.filter((r) => r.date < today && r.status.trim().toUpperCase() === 'НЕТ');
      return [{
        date: today,
        sum: sumKzt(t),
        fx: sumFx(t),
        count: t.length,
        unpaid: sumKzt(t.filter((r) => r.status.trim().toUpperCase() === 'НЕТ')),
        unpaidFx: sumFx(t.filter((r) => r.status.trim().toUpperCase() === 'НЕТ')),
        lateCount: late.length,
        lateSum: sumKzt(late),
        lateFx: sumFx(late),
        internalSum: sumKzt(intToday),
        rows: t, late
      }];
    }
  });

  dash.calc('week', {
    title: 'Платежи на 7 дней',
    description: 'Сумма строк мастер-реестра в тенге за 7 дней, считая сегодняшний (другие валюты отдельно, fx), без внутренних оборотов, и остаток на счетах.',
    inputs: ['registry', 'cash'],
    fn: (all, cash) => {
      const mt = cash.find((x) => x.key === 'cash_mt');
      if (!mt) return []; // остаток закрыт правами: не сравниваем платежи с нулём
      const acc = mt.value || 0;
      const d = new Date(), p = (x) => String(x).padStart(2, '0'), f = (x) => x.getFullYear() + '-' + p(x.getMonth() + 1) + '-' + p(x.getDate());
      const from = f(d); const e = new Date(d); e.setDate(e.getDate() + 6); const to = f(e);
      const rows = all.filter((r) => !r.internal && r.date >= from && r.date <= to);
      return [{sum: sumKzt(rows), fx: sumFx(rows), count: rows.length, acc}];
    }
  });

  dash.calc('upcoming', {
    title: 'Ближайшие оплаты по дням',
    description: 'Строки мастер-реестра на 7 дней, считая сегодняшний, без внутренних оборотов, сгруппированные по дате оплаты.',
    inputs: ['registry'],
    fn: (all) => {
      const registry = all.filter((r) => !r.internal);
      const d = new Date(), p = (x) => String(x).padStart(2, '0');
      const today = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
      const e = new Date(d); e.setDate(e.getDate() + 6);
      const to = e.getFullYear() + '-' + p(e.getMonth() + 1) + '-' + p(e.getDate());
      const by = new Map();
      for (const r of registry) {
        if (r.date < today || r.date > to) continue;
        const g = by.get(r.date) || {date: r.date, rows: []};
        g.rows.push(r); by.set(r.date, g);
      }
      return [...by.values()].sort((a, b) => a.date < b.date ? -1 : 1).map((g) => {
        const [y, m, dd] = g.date.split('-');
        return {date: g.date, label: (g.date === today ? 'Сегодня, ' : '') + dd + '.' + m + '.' + y, count: g.rows.length, sum: sumKzt(g.rows), fx: sumFx(g.rows), rows: g.rows};
      });
    }
  });

  const money = (n) => {
    const a = Math.abs(n);
    if (a >= 1e9) return (n / 1e9).toLocaleString('ru-RU', {maximumFractionDigits: 2}) + ' млрд';
    if (a >= 1e6) return (n / 1e6).toLocaleString('ru-RU', {maximumFractionDigits: 1}) + ' млн';
    return Math.round(n).toLocaleString('ru-RU');
  };
  window.kbMoney = money;

  const pick = (el) => {
    const g = dash.data(el.dataset.source);
    if (g.status !== 'ok' || !Array.isArray(g.data)) return {g};
    let row;
    if (el.dataset.where) {
      const [k, val] = el.dataset.where.split('=');
      row = g.data.find((r) => String(r[decodeURIComponent(k)]) === decodeURIComponent(val));
    } else row = g.data[Number(el.dataset.row || 0)];
    return {g, v: row ? row[el.dataset.field] : undefined};
  };

  dash.draw('v', (el) => {
    const {g, v} = pick(el);
    if (g.status !== 'loading') el.classList.remove('dash-skeleton');
    if (g.status === 'error') { el.textContent = 'нет данных'; return; }
    if (v === undefined || v === null) { el.textContent = '—'; return; }
    el.textContent = el.dataset.fmt === 'int' ? String(v) : money(Number(v));
  });

  // Порядок цветов подобран так, чтобы соседние различались и при дальтонизме. Не переставлять.
  const pal = ['#2f8a5b', '#7a5cc7', '#c98500', '#2a78d6', '#d9552f', '#12a08a', '#8a3fa0'];
  const GREY = '#94a39b';

  const donut = (name, title, center, partsFn) => dash.draw(name, (el) => {
    const g = dash.data('uo');
    if (g.status !== 'ok') { el.textContent = g.status === 'error' ? 'нет данных' : ''; return; }
    const v = (k) => { const r = g.data.find((x) => x.key === k); return r ? Number(r.value) || 0 : 0; };
    const parts = partsFn(v).filter((p) => p[1] > 0);
    const total = parts.reduce((a, p) => a + p[1], 0);
    el.replaceChildren();
    if (!total) return;
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 120 120'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', title);
    const R = 46, C = 2 * Math.PI * R; let off = 0;
    for (const [nm, val, col] of parts) {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', 60); c.setAttribute('cy', 60); c.setAttribute('r', R); c.setAttribute('fill', 'none');
      c.setAttribute('stroke', col); c.setAttribute('stroke-width', 20);
      const len = Math.max(val / total * C - 1, 0.5);
      c.setAttribute('stroke-dasharray', len + ' ' + (C - len));
      c.setAttribute('stroke-dashoffset', -off); c.setAttribute('transform', 'rotate(-90 60 60)');
      const t = document.createElementNS(NS, 'title'); t.textContent = nm + ': ' + money(val); c.appendChild(t);
      svg.appendChild(c); off += val / total * C;
    }
    const tx = document.createElementNS(NS, 'text'); tx.setAttribute('x', 60); tx.setAttribute('y', 58); tx.setAttribute('text-anchor', 'middle'); tx.setAttribute('font-size', 11); tx.setAttribute('fill', 'currentColor'); tx.textContent = center;
    const tv = document.createElementNS(NS, 'text'); tv.setAttribute('x', 60); tv.setAttribute('y', 72); tv.setAttribute('text-anchor', 'middle'); tv.setAttribute('font-size', 12); tv.setAttribute('font-weight', 600); tv.setAttribute('fill', 'currentColor'); tv.textContent = money(total);
    svg.append(tx, tv);
    const box = document.createElement('div');
    const h = document.createElement('h3'); h.textContent = title; box.appendChild(h);
    const ul = document.createElement('ul');
    for (const [nm, val, col] of parts) {
      const li = document.createElement('li');
      const i = document.createElement('i'); i.style.background = col;
      const n = document.createElement('span'); n.textContent = nm;
      const m = document.createElement('span'); m.textContent = money(val);
      const p = document.createElement('span'); p.className = 'p'; p.textContent = Math.round(val / total * 100) + '%';
      li.append(i, n, m, p); ul.appendChild(li);
    }
    box.appendChild(ul);
    el.append(svg, box);
  });
  donut('xdonut', 'Структура расходов', 'расходы', (v) => [
    ['Зарплата с налогами', v('x_pay'), pal[0]], ['Командировки', v('x_trip'), pal[1]],
    ['Офис и прочие административные', v('x_rest'), pal[2]], ['Проценты банка по займам', v('x_int'), pal[3]],
    ['Налоги', v('x_taxonly'), pal[4]], ['Штрафы и пени (FP)', v('x_fine'), pal[5]]]);
  donut('rdonut', 'Структура дохода', 'доход', (v) => [
    ['Медтехника (МТ)', v('r_mt'), pal[0]], ['Сервисники MedServicePro и QazMedTech', v('r_srv'), pal[1]],
    ['Аренда Amanat', v('r_rent'), pal[2]], ['Депозиты', v('r_fin'), pal[3]],
    ['Прочие доходы', v('r_oth'), GREY], ['Услуги Legal Space и Account Line', v('r_svc'), pal[4]]]);

  const stack = (name, src, partsFn, detailFn) => dash.draw(name, (el) => {
    const g = dash.data(src);
    if (g.status !== 'ok') { el.textContent = g.status === 'error' ? 'нет данных' : ''; return; }
    const parts = partsFn(g.data).filter((p) => p.amount > 0);
    const total = parts.reduce((a, p) => a + p.amount, 0);
    el.replaceChildren();
    if (!total) { el.textContent = 'Нет данных.'; return; }
    const bar = document.createElement('div'); bar.className = 'kb-stack-bar';
    const leg = document.createElement('ul'); leg.className = 'kb-stack-leg';
    for (const p of parts) {
      const seg = document.createElement('span');
      seg.style.width = (p.amount / total * 100) + '%'; seg.style.background = p.color;
      seg.title = p.label + ': ' + money(p.amount);
      bar.appendChild(seg);
      const li = document.createElement('li');
      const i = document.createElement('i'); i.style.background = p.color;
      const n = document.createElement('span'); n.textContent = p.label;
      if (p.note) { const sm = document.createElement('small'); sm.textContent = ' · ' + p.note; n.appendChild(sm); }
      const m = document.createElement('span'); m.className = 'm'; m.textContent = money(p.amount);
      const pc = document.createElement('span'); pc.className = 'p'; pc.textContent = Math.round(p.amount / total * 100) + '%';
      li.append(i, n, m, pc); leg.appendChild(li);
    }
    el.append(bar, leg);
    const det = detailFn && detailFn(g.data);
    if (det && det.items.length) {
      const d = document.createElement('details'); d.className = 'kb-stack-det';
      const su = document.createElement('summary'); su.textContent = det.title; d.appendChild(su);
      const ul = document.createElement('ul');
      for (const it of det.items) {
        const li = document.createElement('li');
        const n = document.createElement('span'); n.textContent = it.label;
        if (it.note) { const sm = document.createElement('small'); sm.textContent = ' · ' + it.note; n.appendChild(sm); }
        const m = document.createElement('span'); m.className = 'm'; m.textContent = money(it.amount);
        li.append(n, m); ul.appendChild(li);
      }
      d.appendChild(ul); el.appendChild(d);
    }
  });
  stack('buyBar', 'buyAdv', (rows) => rows.filter((r) => r.cat).map((r, i) => ({
    label: r.n === 1 ? 'Медтехника: аванс получен, не поставлено' : r.n === 3 ? 'Аренда Amanat (гарантийный взнос)' : r.label,
    note: '', amount: r.amount, color: pal[i]})),
    (rows) => ({title: 'Проекты медтехники — раскрыть', items: rows.filter((r) => r.sub).map((r) => ({label: r.label, note: r.note, amount: r.amount}))}));

  const hbars = (name, src, partsFn, detailFn) => dash.draw(name, (el) => {
    const g = dash.data(src);
    if (g.status !== 'ok') { el.textContent = g.status === 'error' ? 'нет данных' : ''; return; }
    const parts = partsFn(g.data).filter((p) => p.amount > 0);
    const total = parts.reduce((a, p) => a + p.amount, 0);
    const max = Math.max(1, ...parts.map((p) => p.amount));
    el.replaceChildren();
    if (!total) { el.textContent = 'Нет данных.'; return; }
    let lastGroup = null;
    for (const p of parts) {
      if (p.group && p.group !== lastGroup) { const h = document.createElement('div'); h.className = 'kb-hb-g'; h.textContent = p.group; el.appendChild(h); lastGroup = p.group; }
      const row = document.createElement('div'); row.className = 'kb-hb';
      const top = document.createElement('div'); top.className = 'kb-hb-t';
      const n = document.createElement('span'); n.textContent = p.label;
      if (p.note) { const sm = document.createElement('small'); sm.textContent = ' · ' + p.note; n.appendChild(sm); }
      const m = document.createElement('b'); m.textContent = p.text || money(p.amount);
      const pc = document.createElement('span'); pc.className = 'p'; pc.textContent = p.pct === false ? '' : Math.round(p.amount / total * 100) + '%';
      top.append(n, m, pc);
      const track = document.createElement('div'); track.className = 'kb-hb-track';
      const fill = document.createElement('div'); fill.className = 'kb-hb-fill'; fill.style.width = Math.max(1.5, p.amount / max * 100) + '%';
      if (p.tone) fill.style.background = p.tone;
      track.appendChild(fill); row.append(top, track); el.appendChild(row);
    }
    const det = detailFn && detailFn(g.data);
    if (det && det.items.length) {
      const d = document.createElement('details'); d.className = 'kb-stack-det';
      const su = document.createElement('summary'); su.textContent = det.title; d.appendChild(su);
      const ul = document.createElement('ul');
      for (const it of det.items) {
        const li = document.createElement('li');
        const n = document.createElement('span'); n.textContent = it.label;
        if (it.note) { const sm = document.createElement('small'); sm.textContent = ' · ' + it.note; n.appendChild(sm); }
        const m = document.createElement('span'); m.className = 'm'; m.textContent = money(it.amount);
        li.append(n, m); ul.appendChild(li);
      }
      d.appendChild(ul); el.appendChild(d);
    }
  });
  hbars('supBar', 'supOwe', (rows) => rows.filter((r) => r.n !== 99).map((r) => ({
    label: r.counterparty, note: r.company, amount: r.amount, tone: r.n === 98 ? GREY : ''})));

  const tiles = (name, src, partsFn, detailFn) => dash.draw(name, (el) => {
    const g = dash.data(src);
    if (g.status !== 'ok') { el.textContent = g.status === 'error' ? 'нет данных' : ''; return; }
    const parts = partsFn(g.data).filter((p) => p.amount > 0);
    const total = parts.reduce((a, p) => a + p.amount, 0);
    el.replaceChildren();
    if (!total) { el.textContent = 'Нет данных.'; return; }
    const grid = document.createElement('div'); grid.className = 'kb-tiles';
    for (const p of parts) {
      const t = document.createElement('div'); t.className = 'kb-tile'; t.style.setProperty('--c', p.color);
      const pc = document.createElement('span'); pc.className = 'p'; pc.textContent = Math.round(p.amount / total * 100) + '%';
      const m = document.createElement('b'); m.textContent = money(p.amount);
      const l = document.createElement('span'); l.className = 'l'; l.textContent = p.label;
      t.append(pc, m, l);
      if (p.note) { const n = document.createElement('small'); n.textContent = p.note; t.appendChild(n); }
      grid.appendChild(t);
    }
    el.appendChild(grid);
    const det = detailFn && detailFn(g.data);
    if (det && det.items.length) {
      const d = document.createElement('details'); d.className = 'kb-stack-det';
      const su = document.createElement('summary'); su.textContent = det.title; d.appendChild(su);
      const ul = document.createElement('ul');
      for (const it of det.items) {
        const li = document.createElement('li');
        const n = document.createElement('span'); n.textContent = it.label;
        if (it.note) { const sm = document.createElement('small'); sm.textContent = ' · ' + it.note; n.appendChild(sm); }
        const mm = document.createElement('span'); mm.className = 'm'; mm.textContent = money(it.amount);
        li.append(n, mm); ul.appendChild(li);
      }
      d.appendChild(ul); el.appendChild(d);
    }
  });
  stack('recvBar', 'recvParts', (rows) => rows.map((r, i) => ({label: r.label, note: r.note, amount: r.amount,
    color: pal[i]})));
  stack('supAdvBar', 'supAdv', (rows) => rows.filter((r) => r.cat).map((r, i) => ({label: r.label, note: r.note, amount: r.amount, color: pal[i]})),
    (rows) => ({title: 'Подрядчики стройки и крупные текущие поставщики — раскрыть', items: rows.filter((r) => r.grp).map((r) => ({label: (r.grp === 2 ? 'стройка: ' : '') + r.label, note: r.note, amount: r.amount}))}));
  stack('gkBar', 'otherRecv', (rows) => rows.filter((r) => r.n !== 99).map((r, i) => ({label: r.label, note: '', amount: r.amount, color: pal[i]})));
  stack('loanBar', 'loanSum', (rows) => rows.length ? [{label: 'Основной долг (освоено)', note: '', amount: rows[0].od, color: pal[0]}, {label: 'Проценты по графику', note: '', amount: rows[0].pct, color: pal[2]}] : []);
  dash.draw('cover', (el) => {
    const w = dash.data('week');
    el.classList.remove('ok', 'bad');
    if (w.status !== 'ok' || !w.data.length) { el.textContent = ''; return; }
    const acc = (w.data[0] || {}).acc || 0;
    const need = (w.data[0] || {}).sum || 0;
    const ok = acc >= need;
    el.classList.add(ok ? 'ok' : 'bad');
    const fx = (w.data[0] || {}).fx;
    el.textContent = 'Платежи по реестру на 7 дней, считая сегодня: ' + money(need) + '. Денег ' + money(acc) + (ok ? ' — хватает, запас ' + money(acc - need) + '.' : ' — не хватает ' + money(need - acc) + '.') + (fx ? ' Ещё ' + fx + ' в валюте, в этот расчёт не входят.' : '');
  });

  // Баланс долгов: четыре итога этого же раздела, новых источников нет. Без любого из них баланс не показываем.
  const balance = () => {
    const r = dash.data('recv'), t = dash.data('totals'), k = dash.data('bankDebt');
    if (r.status === 'error' || t.status === 'error' || k.status === 'error') return 'нет данных';
    if (r.status !== 'ok' || t.status !== 'ok' || k.status !== 'ok' || !r.data.length || !t.data.length || !k.data.length) return '';
    const buy = r.data[0].total, adv = t.data[0].suppliersAdv, got = t.data[0].buyersAdv, owe = t.data[0].weOwe, bank = k.data[0].total;
    return {buy, adv, got, owe, bank, plus: buy + adv, minus: got + owe + bank, diff: buy + adv - got - owe - bank, live: buy - owe - bank, asOf: t.data[0].supAsOf};
  };
  const signed = (n) => (n > 0 ? '+' : '') + money(n);
  const whose = (n) => n < 0 ? 'мы должны больше, чем нам' : n > 0 ? 'нам должны больше, чем мы' : 'поровну';
  dash.draw('balV', (el) => {
    const b = balance();
    if (b) el.classList.remove('dash-skeleton');
    const k = el.dataset.field;
    el.textContent = typeof b === 'string' ? b || '—' : k === 'diff' || k === 'live' ? signed(b[k]) : k === 'whose' ? whose(b.diff) : money(b[k]);
    if (k === 'diff') el.classList.toggle('kb-neg', b.diff < 0);
  });
  // Полосы двух сторон в одном масштабе: их длину можно сравнивать.
  dash.draw('balBar', (el) => {
    const b = balance();
    el.replaceChildren();
    if (typeof b === 'string') return;
    const max = Math.max(b.plus, b.minus);
    const parts = el.dataset.field === 'plus' ? [['покупатели', b.buy, pal[0]], ['авансы поставщикам', b.adv, '#8cc3a3']]
      : [['поставщикам', b.owe, pal[2]], ['кредиты банка', b.bank, pal[1]], ['авансы покупателей', b.got, '#e8c583']];
    const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
    const bar = make('div', 'kb-stack-bar'), leg = make('div', 'kb-bal-leg');
    parts.filter((p) => p[1] > 0).forEach(([label, sum, color]) => {
      const s = make('span'); s.style.width = sum / max * 100 + '%'; s.style.background = color; s.title = label + ': ' + money(sum); bar.append(s);
      const l = make('span'), i = make('i'); i.style.background = color; l.append(i, label + ' ', make('b', '', money(sum))); leg.append(l);
    });
    el.append(bar, leg);
  });

  dash.draw('t', (el) => {
    const {v} = pick(el);
    el.textContent = v ? String(v) : '';
  });

  dash.draw('today', (el) => {
    el.textContent = new Date().toLocaleDateString('ru-RU', {day: 'numeric', month: 'long'});
  });

  dash.draw('internal', (el) => {
    const g = dash.data('payToday');
    const r = g.status === 'ok' && g.data[0];
    el.textContent = r && r.internalSum ? ', сегодня таких ' + money(r.internalSum) : '';
  });

  dash.draw('payFx', (el) => {
    const g = dash.data('payToday');
    const v = g.status === 'ok' && g.data[0] && g.data[0][el.dataset.field];
    el.hidden = !v; el.textContent = v ? (el.dataset.prefix || '') + v : '';
  });

  dash.draw('overdueBadge', (el) => {
    const g = dash.data('payToday');
    const n = g.status === 'ok' && g.data[0] ? g.data[0].lateCount : 0;
    el.hidden = !n; el.textContent = n ? String(n) : ''; el.title = n ? 'Просрочено и не оплачено' : '';
  });

  dash.draw('overdue', (el) => {
    const g = dash.data('payToday');
    const r = g.status === 'ok' && g.data[0];
    if (!r || !r.lateCount) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.textContent = 'Просрочено и не оплачено: ' + r.lateCount + ' на ' + money(r.lateSum) + (r.lateFx ? ' и ' + r.lateFx : '') + '.';
  });

  const table = (id, cells, empty) => dash.draw(id, (tb) => {
    const g = dash.data(id);
    tb.replaceChildren();
    const msg = g.status === 'error' ? 'Не загрузилось' : g.status === 'ok' && !g.data.length ? empty : null;
    if (g.status !== 'ok' || msg) {
      const tr = tb.insertRow(), td = tr.insertCell();
      td.colSpan = 3; td.className = g.status === 'error' ? 'kb-err' : 's'; td.textContent = msg || 'Загружаю…';
      return;
    }
    const bar = id === 'topBuyers' || id === 'topSuppliers';
    const max = Math.max(1, ...g.data.filter((r) => r.n !== 99).map((r) => Number(r.amount) || 0));
    for (const r of g.data) {
      const tr = tb.insertRow();
      tr.dataset.key = String(id === 'upcoming' ? r.date : r.n);
      if (r.n === 99) tr.className = 'tot';
      if (r.cat) tr.classList.add('cat');
      if (r.sub) tr.classList.add('sub');
      cells(r).forEach(([text, cls]) => { const td = tr.insertCell(); td.textContent = text; if (cls) td.className = cls; });
      if (bar && r.n !== 99) { const td = tr.cells[tr.cells.length - 1]; const b = document.createElement('div'); b.className = 'kb-bar'; b.style.width = Math.max(2, Math.round((Number(r.amount) || 0) / max * 100)) + '%'; td.appendChild(b); }
    }
  });
  // Платежи строками мастер-реестра: нажатие открывает эту строку в Google Таблице.
  const payRows = (rows, withDate) => {
    const ul = document.createElement('ul');
    for (const r of [...rows].sort((a, b) => b.amount - a.amount)) {
      const li = document.createElement('li'), a = document.createElement('a'), sm = document.createElement('small'), b = document.createElement('b');
      const no = r.status.trim().toUpperCase() === 'НЕТ';
      a.href = window.kbLink.row('registry', r.at); a.target = '_blank'; a.rel = 'noopener'; a.title = 'Открыть строку в мастер-реестре';
      a.textContent = r.recipient || 'Без получателя';
      sm.textContent = [withDate && r.date.split('-').reverse().join('.'), r.company, r.article, no ? 'не оплачено' : r.status].filter(Boolean).join(' · ');
      a.append(sm);
      b.textContent = isKzt(r) ? money(r.amount) : r.amount.toLocaleString('ru-RU') + ' ' + r.currency.trim().toUpperCase();
      li.append(a, b); ul.append(li);
    }
    return ul;
  };
  const payList = (name, title, key, withDate) => dash.draw(name, (el) => {
    const g = dash.data('payToday'), rows = g.status === 'ok' && g.data[0] ? g.data[0][key] : [];
    const was = el.querySelector('details'), open = !!was && was.open;
    el.replaceChildren(); el.hidden = !rows.length;
    if (!rows.length) return;
    const d = document.createElement('details'), su = document.createElement('summary');
    d.className = 'kb-list kb-pays'; d.open = open; su.textContent = title + ' (' + rows.length + ')';
    d.append(su, payRows(rows, withDate)); el.append(d);
  });
  payList('todayPays', 'Платежи на сегодня', 'rows');
  payList('latePays', 'Просроченные платежи', 'late', true);
  dash.draw('regLink', (el) => { el.href = window.kbLink.row('registry'); });

  dash.draw('upcomingTl', (el) => {
    const opened = new Set([...el.querySelectorAll('details[open]')].map((x) => x.dataset.date));
    const g = dash.data('upcoming');
    if (g.status !== 'ok') { el.textContent = g.status === 'error' ? 'нет данных' : ''; return; }
    el.replaceChildren();
    if (!g.data.length) { el.textContent = 'На ближайшие 7 дней оплат в реестре нет.'; return; }
    const mon = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
    const wd = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const max = Math.max(...g.data.map((r) => r.sum));
    const total = g.data.reduce((a, r) => a + r.sum, 0);
    const totalFx = sumFx(g.data.flatMap((r) => r.rows));
    const plural = (n) => n % 10 === 1 && n % 100 !== 11 ? 'платёж' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? 'платежа' : 'платежей';
    for (const r of g.data) {
      const [y, m, d] = r.date.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      const days = Math.round((dt - now) / 864e5);
      const row = document.createElement('summary'); row.className = 'kb-tl-row' + (days === 0 ? ' today' : '') + (r.sum === max && max > 0 && g.data.length > 1 ? ' peak' : '');
      const chip = document.createElement('div'); chip.className = 'kb-tl-chip';
      const dn = document.createElement('b'); dn.textContent = d;
      const mn = document.createElement('span'); mn.textContent = mon[m - 1] + ', ' + wd[dt.getDay()];
      chip.append(dn, mn);
      const body = document.createElement('div'); body.className = 'kb-tl-body';
      const top = document.createElement('div'); top.className = 'kb-tl-top';
      const ar = document.createElement('i'); ar.className = 'kb-tl-ar'; ar.textContent = '↗'; ar.setAttribute('aria-hidden', 'true');
      const sm = document.createElement('strong'); sm.textContent = r.sum || !r.fx ? money(r.sum) : r.fx;
      const fx = document.createElement('div'); fx.className = 'kb-tl-fx'; fx.textContent = r.sum && r.fx ? '+ ' + r.fx : '';
      const when = document.createElement('span'); when.className = 'kb-tl-when';
      when.textContent = days === 0 ? 'сегодня' : days === 1 ? 'завтра' : 'через ' + days + ' дн.';
      top.append(ar, sm, when);
      const bar = document.createElement('div'); bar.className = 'kb-tl-bar';
      const fill = document.createElement('span'); fill.style.width = (r.sum ? Math.max(3, r.sum / max * 100) : 0) + '%'; bar.appendChild(fill);
      const meta = document.createElement('div'); meta.className = 'kb-tl-meta';
      meta.textContent = r.count + ' ' + plural(r.count) + (r.sum ? ' · ' + Math.round(r.sum / total * 100) + '% от всех ближайших в тенге' : '') + (r.sum === max && max > 0 && g.data.length > 1 ? ' · самый крупный день' : '');
      body.append(top);
      if (fx.textContent) body.append(fx);
      body.append(bar, meta);
      const more = document.createElement('div'); more.className = 'kb-tl-more'; body.append(more);
      const det = document.createElement('details'); det.className = 'kb-list kb-pays'; det.dataset.date = r.date; det.open = opened.has(r.date);
      row.append(chip, body); det.append(row, payRows(r.rows)); el.appendChild(det);
    }
    const ft = document.createElement('div'); ft.className = 'kb-tl-foot';
    ft.textContent = 'Всего за 7 дней: ' + money(total) + (totalFx ? ' и ' + totalFx : '');
    el.appendChild(ft);
  });

  // Общие инструменты для разделов отделов (depts.js).
  window.kb = {money, hbars, sumKzt, sumFx, GREY};
}
