// Ссылки в Google Таблицы: на лист и, где можно, на точную строку. Подключается после runtime.js.
(function () {
  // Источник: [номер листа, последняя колонка для выделения].
  const SHEET = {
    hrBook: [1217753561, 'G'], hrMonths: [973309540, 'O', 'hrBook'], hrLeave: [365461424, 'I'],
    accPay: [1112751700, 'M'], accKpn: [0, 'V'], accEsf: [777, 'H'], accEsfRow: [0, 'L', 'accEsf'], accNotes: [365149804, 'H'], accDocs: [900300100, 'F'], accStock: [0, 'N'], accTasks: [0, 'E'], accErrors: [0, 'E'],
    ahoRent: [0, 'K'], ahoRentOther: [1197974124, 'F', 'ahoRent'], ahoRentIn: [522843559, 'L', 'ahoRent'], ahoAssets: [272421472, 'G'], ahoCar: [1309254516, 'M'], registry: [2069149113, 'O'], coInfo: [695114181, 'B'],
    gxSum: [814103495, 'G', 'gravix'], gxDebt: [201414099, 'H', 'gravix'], rgMain: [770012, 'H', 'regimes'], rgNone: [6020153, 'D', 'regimes']
  };
  // Листы компаний в «Нехватке документов» и листы командировок по коду компании.
  const DOCS = {PG: 339069325, PMX: 0, FP: 1427496456, 'МАТ': 1034189719, SMP: 1881374285, TM: 312729482, HM: 1740775049, QM: 961974050, AE: 288688711, LS: 1405450066, UF: 252440888, AB: 2083397254, MSP: 1744221082, QMTE: 197401202, DL: 696800246, 'ГЖ': 251805501, JV: 675261909};
  const TRIPS = {PG: 0, PMX: 1967521467, MAT: 965401161, HM: 1003887381, AE: 940655955, QMEQ: 737157085, LS: 45427509, JV: 856172531};
  const url = (id, gid, range) => 'https://docs.google.com/spreadsheets/d/' + id + '/edit?gid=' + gid + '#gid=' + gid + (range ? '&range=' + range : '');
  const link = (name, at) => {
    const [gid, last, src] = SHEET[name];
    // Сотруднику сервер отдаёт реестр без чужих строк, номера не совпадают с таблицей: открываем только лист.
    const exact = at && (name !== 'registry' || window.kbAccess.can('access'));
    return url(dash.id(src || name), gid, exact ? 'A' + at + ':' + last + at : '');
  };
  window.kbLink = {
    row: link,
    cell: (name, a1) => url(dash.id(name), SHEET[name][0], a1),
    docs: (r) => DOCS[r.code] === undefined ? link('accDocs', r.at) : url(dash.id('accDocs'), DOCS[r.code]),
    trip: (r) => url(dash.id('hrTrips'), TRIPS[r.code], 'A' + r.at + ':H' + r.at),
    esf: (r) => r.full ? link('accEsfRow', r.full) : link('accEsf', r.at),
    rent: (r) => link({out: 'ahoRent', other: 'ahoRentOther', in: 'ahoRentIn'}[r.kind], r.at)
  };
})();
