/* مديونية مذاخر صيدلية سما الدير — لوحة الموبايل (قراءة فقط، تتحدث لحظياً) */
'use strict';
const C = window.SAMA_CONFIG;
const sb = supabase.createClient(C.url, C.key);
const $ = (s) => document.querySelector(s);
const S = { data: null, synced: null, chart: null, channel: null, filter: 'debt', open: null, showAll: false, loading: false };

const NF = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const fmt = (n) => NF.format(Math.round(Number(n) || 0));
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
const pd = (s) => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const iso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dm = (s) => { const d = pd(s); return `${d.getDate()}/${d.getMonth() + 1}`; };
const credit = (t) => (+t.payment_amount || 0) + (+t.discount_amount || 0) + (+t.return_amount || 0);
function ago(ts) {
  if (!ts) return '—';
  const s = Math.max(0, (Date.now() - new Date(ts).getTime()) / 1000);
  if (s < 60) return 'قبل لحظات'; if (s < 3600) return `قبل ${Math.round(s / 60)} د`; if (s < 86400) return `قبل ${Math.round(s / 3600)} س`;
  return new Date(ts).toLocaleString('ar-IQ', { dateStyle: 'short', timeStyle: 'short' });
}
function countUp(el, to) {
  const from = Number(el.dataset.v || 0); el.dataset.v = to; const t0 = performance.now();
  const step = (t) => { const k = Math.min(1, (t - t0) / 800), e = 1 - Math.pow(1 - k, 4); el.textContent = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
const BADGE = {
  overdue: ['over', 'متأخر'], due_soon: ['soon', 'قريب'], normal: ['ok', 'منتظم'], consign_due: ['cons', 'تصريف مستحق'],
  consign: ['cons', 'على التصريف'], clear: ['ok', 'مسدد'], credit: ['ok', 'له رصيد'],
};

/* ------------------------------------------------------------ البيانات */
async function load() {
  if (S.loading) return; S.loading = true;
  try {
    const { data, error } = await sb.from('pharm_state').select('synced_at,payload').maybeSingle();
    if (error) throw error;
    if (!data) { denied(); return; }
    S.data = data.payload; S.synced = data.synced_at;
    render();
  } catch (e) { console.error(e); setLive('warn', 'تعذر التحميل — سيُعاد'); }
  finally { S.loading = false; }
}

/* ------------------------------------------------------------ العرض */
function render() {
  const D = S.data, sm = D.summary || {};
  const debt = sm.total_debt || 0, over = sm.overdue_amount || 0;
  countUp($('#kDebt'), debt);
  $('#kDebtSub').textContent = `${sm.suppliers_with_debt || 0} مذخر مدين من أصل ${sm.suppliers_count || 0}`;
  const pct = debt > 0 ? over / debt * 100 : 0;
  $('#kOverPct').textContent = `${pct.toFixed(0)}%`;
  $('#ringFg').style.strokeDashoffset = 263.9 - 263.9 * Math.min(100, pct) / 100;
  countUp($('#kOver'), over); $('#kOverSub').textContent = `${sm.overdue_suppliers || 0} مذخر`;
  countUp($('#kSoon'), sm.due_soon_amount || 0); $('#kSoonSub').textContent = `${sm.due_soon_suppliers || 0} مذخر`;
  countUp($('#kPay'), sm.month_payments || 0); $('#kPaySub').textContent = `قوائم الشهر ${fmt(sm.month_lists)}`;
  countUp($('#kInc'), sm.month_income || 0); $('#kIncSub').textContent = sm.income_days ? `${sm.income_days} يوم · معدل ${fmt(sm.daily_avg_income)}` : 'لا يوجد دخل مسجل';

  // الأولوية
  const urgent = (D.dues || []).filter((d) => d.status === 'overdue' || d.status === 'due_soon')
    .sort((a, b) => a.days_left - b.days_left).slice(0, 8);
  $('#urgent').innerHTML = urgent.length ? urgent.map((d) => `<div class="fi"><i class="k" style="background:var(--${d.status === 'overdue' ? 'exp' : 'warn'})"></i>
      <div class="t"><b>${esc(d.supplier_name)}</b><small>${d.kind === 'consignment' ? 'مُصرَّف غير مسدد' : `قائمة ${dm(d.date)} · ${d.days_left < 0 ? `متأخرة ${-d.days_left} يوم` : `تستحق بعد ${d.days_left} يوم`}`}</small></div>
      <span class="a c-exp">${fmt(d.remaining)}</span></div>`).join('')
    : '<div class="empty">لا توجد مستحقات عاجلة</div>';

  renderAnalysis(D.analysis, sm.health || {});
  renderSuppliers();
  renderChart(sm.trend || []);

  // آخر الحركات
  const tx = [...(D.transactions || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.id - a.id).slice(0, 10);
  $('#feed').innerHTML = tx.length ? tx.map((t) => txRow(t, true)).join('') : '<div class="empty">لا توجد حركات</div>';

  setLive('on', `مباشر · آخر تحديث ${ago(S.synced)}`);
  $('#syncNote').textContent = `البيانات من حاسبة المجمع · ${ago(S.synced)}`;
}

const line = (l, v, sub = '', bc = '') => `<div class="ln"><span>${l}${sub ? `<small>${sub}</small>` : ''}</span><b class="${bc}">${v}</b></div>`;
/** تجي جاهزة من الحاسبة؛ تختفي إذا الحاسبة بعدها على نسخة قديمة */
function renderAnalysis(A, H) {
  $('#ageCard').classList.toggle('hidden', !A); $('#anCard').classList.toggle('hidden', !A);
  if (!A) return;
  const T = A.totals, B = A.base;
  const bk = [['a30', 'حتى 30 يوم', 'var(--rev)'], ['a60', '31 - 60 يوم', 'var(--brand)'], ['a90', '61 - 90 يوم', 'var(--warn)'], ['old', 'أكثر من 90 يوم', 'var(--exp)'], ['consign', 'على التصريف', 'var(--doc)']].filter(([k]) => T[k] > 0.5);
  $('#age').innerHTML = bk.length ? `<div class="stack">${bk.map(([k, , c]) => `<span style="flex:${T[k]};background:${c}"></span>`).join('')}</div>`
    + bk.map(([k, l, c]) => line(`<i class="sw" style="background:${c}"></i>${l}`, fmt(T[k]), `${(T[k] / T.balance * 100).toFixed(0)}%`)).join('') : '<div class="empty">لا توجد ديون</div>';
  const mn = (m) => MONTHS[Number(m.slice(5)) - 1], span = B.months.length ? `معدل ${mn(B.months[0])} - ${mn(B.months[B.months.length - 1])}` : '';
  const down = B.credits - B.lists, out = [];
  out.push(line('التسديد بالشهر', fmt(B.credits), span), line('الشراء بالشهر', fmt(B.lists)));
  out.push(line('ينزل من الدين بالشهر', fmt(down), H.months_to_clear ? `يصفّر بعد ${H.months_to_clear.toFixed(0)} شهر` : '', down > 0 ? 'c-rev' : 'c-exp'));
  out.push(line('أكبر 3 مذاخر', `${(A.top3_share * 100).toFixed(0)}%`, 'من الدين'));
  const bad = (A.recon || []).filter((r) => Math.abs(r.diff) >= 1000);
  bad.slice(-2).forEach((r) => out.push(line(`فرق ويا نظام الإيرادات`, fmt(Math.abs(r.diff)), mn(r.month), 'c-exp')));
  $('#an').innerHTML = out.join('');
}

function txRow(t, withName) {
  const list = +t.list_amount || 0, cr = credit(t), sold = +t.sold_amount || 0;
  const kind = list ? 'قائمة' : t.payment_amount ? 'تسديد' : t.discount_amount ? 'خصم' : t.return_amount ? 'استرجاع' : sold ? 'تصريف' : 'حركة';
  const color = list ? 'brand' : sold && !cr ? 'doc' : 'rev';
  const amt = list ? `+${fmt(list)}` : cr ? `−${fmt(cr)}` : fmt(sold);
  return `<div class="fi"><i class="k" style="background:var(--${color})"></i>
    <div class="t"><b>${withName ? esc(t.supplier) + ' · ' : ''}${kind}</b><small>${DAYS[pd(t.date).getDay()]} ${dm(t.date)}${t.notes ? ' · ' + esc(t.notes) : ''}</small></div>
    <span class="a" style="color:var(--${color === 'brand' ? 'ink' : color})">${amt}</span></div>`;
}

function renderSuppliers() {
  let list = [...(S.data.suppliers || [])];
  if (S.filter === 'debt') list = list.filter((s) => s.balance > 0.5);
  if (S.filter === 'over') list = list.filter((s) => s.overdue_amount > 0.5);
  list.sort((a, b) => b.balance - a.balance);
  const total = list.length;
  if (!S.showAll) list = list.slice(0, 12);
  const max = Math.max(1, ...list.map((s) => s.balance));
  $('#sups').innerHTML = list.length ? list.map((s) => {
    const [cls, lbl] = BADGE[s.status] || ['ok', ''];
    const terms = s.payment_mode === 'consignment' ? 'على التصريف' : s.terms_set ? `${s.due_days} يوم` : 'شروط غير محددة';
    return `<div class="row tap" data-id="${s.id}">
      <div class="rt"><span>${esc(s.name)}<span class="badge ${cls}">${lbl}</span></span><b>${fmt(s.balance)}</b></div>
      <div class="bar ${s.overdue_amount > 0.5 ? 'exp' : ''}"><i style="width:${Math.max(0, s.balance / max * 100).toFixed(1)}%"></i></div>
      <div class="rs"><span>مستحق <b class="c-exp">${fmt(s.overdue_amount)}</b></span><span>${terms}${s.last_payment_date ? ` · آخر تسديد ${dm(s.last_payment_date)}` : ''}</span></div>
      ${S.open === s.id ? supDetail(s) : ''}</div>`;
  }).join('') + (total > 12 ? `<button class="more" id="moreSup">${S.showAll ? 'عرض أقل' : `عرض الكل (${total})`}</button>` : '')
    : '<div class="empty">لا يوجد</div>';
}
function supDetail(s) {
  const tx = (S.data.transactions || []).filter((t) => t.supplier_id === s.id).sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.id - a.id).slice(0, 6);
  const due = (S.data.dues || []).filter((d) => d.supplier_id === s.id).slice(0, 4);
  return `<div class="sup-detail">
    <div class="rs" style="margin:0 0 4px"><span>قوائم <b>${fmt(s.total_lists)}</b></span><span>تسديد <b class="c-rev">${fmt(s.total_payments)}</b></span><span>خصم ${fmt(s.total_discounts)}</span></div>
    ${due.length ? `<div class="rs" style="margin:6px 0 2px"><span>أقدم القوائم المفتوحة</span></div>${due.map((d) => `<div class="fi"><div class="t"><b>${dm(d.date)} · ${fmt(d.amount)}</b><small>${d.days_left < 0 ? `متأخرة ${-d.days_left} يوم` : `تستحق ${dm(d.due_date)}`}</small></div><span class="a c-exp">${fmt(d.remaining)}</span></div>`).join('')}` : ''}
    <div class="rs" style="margin:6px 0 2px"><span>آخر الحركات</span></div>${tx.map((t) => txRow(t, false)).join('') || '<div class="empty">لا توجد</div>'}
  </div>`;
}

function renderChart(trend) {
  if (S.chart) S.chart.destroy();
  Chart.defaults.font.family = 'Janna, Tahoma, sans-serif'; Chart.defaults.color = '#7A8695';
  const ctx = $('#chart').getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 190); g.addColorStop(0, 'rgba(92,200,214,.25)'); g.addColorStop(1, 'rgba(92,200,214,0)');
  S.chart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: trend.map((t) => { const [y, m] = t.month.split('-').map(Number); return `${MONTHS[m - 1].split(' ')[0]} ${String(y).slice(2)}`; }),
      datasets: [
        { label: 'الرصيد', data: trend.map((t) => t.balance), borderColor: '#5CC8D6', backgroundColor: g, fill: true, tension: .35, pointRadius: 2, borderWidth: 2 },
        { label: 'التسديد', data: trend.map((t) => t.payments), borderColor: '#52C08A', borderDash: [4, 4], pointRadius: 0, borderWidth: 1.5, tension: .35 },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false, animation: { duration: 500 }, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { display: false }, tooltip: { rtl: true, backgroundColor: 'rgba(10,18,32,.95)', borderColor: 'rgba(120,200,255,.24)', borderWidth: 1, callbacks: { label: (c) => ` ${c.dataset.label}: ${fmt(c.raw)}` } } },
      scales: { x: { reverse: true, grid: { display: false }, border: { display: false }, ticks: { font: { size: 9 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 6 } },
        y: { position: 'right', border: { display: false }, grid: { color: 'rgba(120,200,255,.08)' }, ticks: { font: { size: 9 }, maxTicksLimit: 5, callback: (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(0)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}K` : v) } } },
    },
  });
}

function setLive(state, text) { $('#liveDot').className = `dot ${state}`; $('#liveText').lastChild.textContent = text; }
function flash() { const f = $('#flash'); f.classList.add('show'); setTimeout(() => f.classList.remove('show'), 1800); if (navigator.vibrate) navigator.vibrate(20); }
function denied() {
  $('#app').classList.add('hidden'); $('#login').classList.remove('hidden');
  const m = $('#loginMsg'); m.textContent = 'هذا الحساب ما عنده صلاحية (للمدير فقط).'; m.classList.remove('hidden');
}

/* ------------------------------------------------------------ تقرير PDF */
const Rep = { mode: 'month' };
function repDates() {
  const now = new Date();
  if (Rep.mode === 'custom') return { from: $('#repFrom').value, to: $('#repTo').value };
  const base = Rep.mode === 'prev' ? new Date(now.getFullYear(), now.getMonth() - 1, 1) : new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(base.getFullYear(), base.getMonth() + 1, 0);
  return { from: iso(base), to: Rep.mode === 'prev' ? iso(end) : iso(now) };
}
function repHint() { const { from, to } = repDates(); $('#repHint').textContent = from && to ? `حالة الديون الحالية + حركة الفترة من ${from} إلى ${to}` : 'اختر التاريخين'; }

function repHTML(from, to) {
  const D = S.data, sm = D.summary || {};
  const sups = [...(D.suppliers || [])].filter((s) => Math.abs(s.balance) > 0.5).sort((a, b) => b.balance - a.balance);
  const tx = (D.transactions || []).filter((t) => t.date >= from && t.date <= to);
  const bySup = {};
  tx.forEach((t) => { const k = t.supplier || '—'; const o = bySup[k] = bySup[k] || { l: 0, p: 0, d: 0, r: 0, n: 0 }; o.l += +t.list_amount || 0; o.p += +t.payment_amount || 0; o.d += +t.discount_amount || 0; o.r += +t.return_amount || 0; o.n++; });
  const mv = Object.entries(bySup).sort((a, b) => (b[1].l + b[1].p) - (a[1].l + a[1].p));
  const T = mv.reduce((a, [, o]) => ({ l: a.l + o.l, p: a.p + o.p, d: a.d + o.d, r: a.r + o.r }), { l: 0, p: 0, d: 0, r: 0 });
  const dues = (D.dues || []).filter((d) => d.status === 'overdue' || d.status === 'due_soon').sort((a, b) => a.days_left - b.days_left);
  const inc = (D.income || []).filter((i) => i.date >= from && i.date <= to);
  const incT = inc.reduce((a, i) => a + (+i.amount || 0), 0);
  const box = (t, v, c) => `<div class="box"><h5>${t}</h5><p style="color:${c}">${v}</p></div>`;
  const terms = (s) => s.payment_mode === 'consignment' ? 'تصريف' : s.terms_set ? `${s.due_days} يوم` : 'غير محدد';
  const issued = new Date().toLocaleString('en-GB', { hour12: false }).replace(',', '');
  return `<div class="rp"><style>
.rp{font-family:'Cairo',Tahoma,sans-serif;direction:rtl;color:#1e293b;background:#fff;padding:28px 30px;width:794px;box-sizing:border-box;line-height:1.5}
.rp .header{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #0d9488;padding-bottom:12px;margin-bottom:14px}
.rp h1{margin:0;color:#0f766e;font-size:22px;font-weight:900}.rp .header p{margin:2px 0 0;font-size:11px;color:#475569}
.rp .logo{width:48px;height:48px;border-radius:13px;background:#0E2A33;color:#3FE0FF;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:900}
.rp .grid4{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:8px}
.rp .box{border:1px solid #e2e8f0;border-radius:9px;padding:7px 9px;text-align:center}.rp .box h5{margin:0;font-size:9.5px;color:#64748b}.rp .box p{margin:2px 0 0;font-size:12.5px;font-weight:900}
.rp h3{color:#0f766e;border-right:4px solid #0d9488;padding-right:8px;margin:18px 0 8px;font-size:14px;font-weight:900}
.rp table{width:100%;border-collapse:collapse;font-size:10.5px}.rp th{background:#0f766e;color:#fff;padding:6px;font-weight:800}
.rp td{border-bottom:1px solid #e2e8f0;padding:5px 6px;text-align:center}.rp tfoot td{background:#f1f5f9;font-weight:900}
.rp tr{page-break-inside:avoid}.rp .tr{text-align:right}.rp .b{font-weight:800}.rp .pos{color:#059669;font-weight:800}.rp .neg{color:#e11d48;font-weight:800}.rp .net{color:#2563eb;font-weight:800}
.rp .foot{text-align:center;font-size:9.5px;color:#94a3b8;margin-top:18px}</style>
  <div class="header"><div><h1>صيدلية سما الدير</h1><p>تقرير مديونية المذاخر</p><p>حركة الفترة من ${from} إلى ${to}</p><p>تاريخ الإصدار ${issued}</p></div><div class="logo">S</div></div>
  <div class="grid4">${box('إجمالي المديونية', fmt(sm.total_debt) + ' د.ع', '#0f172a')}${box('المستحق الآن', fmt(sm.overdue_amount) + ' د.ع', '#e11d48')}${box('يستحق خلال 7 أيام', fmt(sm.due_soon_amount) + ' د.ع', '#d97706')}${box('مذاخر مدينة', `${sm.suppliers_with_debt || 0} من ${sm.suppliers_count || 0}`, '#2563eb')}</div>
  <div class="grid4">${box('قوائم الفترة', fmt(T.l) + ' د.ع', '#2563eb')}${box('تسديدات الفترة', fmt(T.p) + ' د.ع', '#059669')}${box('خصم واسترجاع', fmt(T.d + T.r) + ' د.ع', '#7c3aed')}${box('دخل الفترة', fmt(incT) + ' د.ع', '#0d9488')}</div>
  <h3>أرصدة المذاخر الحالية</h3>
  <table><thead><tr><th class="tr">المذخر</th><th>الشروط</th><th>الرصيد</th><th>المستحق الآن</th><th>آخر تسديد</th></tr></thead><tbody>
  ${sups.map((s) => `<tr><td class="tr b">${esc(s.name)}</td><td>${terms(s)}</td><td class="b">${fmt(s.balance)}</td><td class="neg">${fmt(s.overdue_amount)}</td><td>${s.last_payment_date || '-'}</td></tr>`).join('')}
  </tbody><tfoot><tr><td class="tr">المجموع</td><td></td><td>${fmt(sm.total_debt)}</td><td class="neg">${fmt(sm.overdue_amount)}</td><td></td></tr></tfoot></table>
  <h3>حركة الفترة حسب المذخر</h3>
  ${mv.length ? `<table><thead><tr><th class="tr">المذخر</th><th>الحركات</th><th>قوائم</th><th>تسديد</th><th>خصم</th><th>استرجاع</th></tr></thead><tbody>
  ${mv.map(([k, o]) => `<tr><td class="tr b">${esc(k)}</td><td>${o.n}</td><td class="net">${fmt(o.l)}</td><td class="pos">${fmt(o.p)}</td><td>${fmt(o.d)}</td><td>${fmt(o.r)}</td></tr>`).join('')}
  </tbody><tfoot><tr><td class="tr">المجموع</td><td>${tx.length}</td><td>${fmt(T.l)}</td><td>${fmt(T.p)}</td><td>${fmt(T.d)}</td><td>${fmt(T.r)}</td></tr></tfoot></table>` : '<p class="foot">لا توجد حركات في هذه الفترة</p>'}
  ${dues.length ? `<h3>المستحقات العاجلة (أقدمها أولاً)</h3><table><thead><tr><th class="tr">المذخر</th><th>تاريخ القائمة</th><th>الاستحقاق</th><th>التأخير</th><th>المتبقي</th></tr></thead><tbody>
  ${dues.slice(0, 60).map((d) => `<tr><td class="tr b">${esc(d.supplier_name)}</td><td>${d.kind === 'consignment' ? 'تصريف' : d.date}</td><td>${d.due_date}</td><td class="neg">${d.days_left < 0 ? -d.days_left + ' يوم' : 'قريب'}</td><td class="neg">${fmt(d.remaining)}</td></tr>`).join('')}
  </tbody></table>${dues.length > 60 ? `<p class="foot">و ${dues.length - 60} قائمة أخرى</p>` : ''}` : ''}
  <p class="foot">صادر من لوحة مديونية المذاخر · البيانات متزامنة من حاسبة المجمع (${ago(S.synced)})</p></div>`;
}
function splitWords(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentNode.nodeName !== 'STYLE' && /\S\s+\S/.test(n.nodeValue)) ? 1 : 3 });
  const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  nodes.forEach((n) => {
    const f = document.createDocumentFragment();
    n.nodeValue.split(/(\s+)/).forEach((p) => {
      if (!p) return;
      if (/^\s+$/.test(p)) f.appendChild(document.createTextNode(' '));
      else { const s = document.createElement('span'); s.style.display = 'inline-block'; s.textContent = p; f.appendChild(s); }
    });
    n.parentNode.replaceChild(f, n);
  });
}
async function repExport() {
  const btn = $('#repGo'), msg = $('#repMsg'); msg.classList.add('hidden');
  const { from, to } = repDates();
  if (!from || !to || from > to) { msg.textContent = 'اختر فترة صحيحة'; msg.classList.remove('hidden'); return; }
  if (typeof html2pdf === 'undefined') { msg.textContent = 'تعذر تحميل أداة PDF — تأكد من الإنترنت'; msg.classList.remove('hidden'); return; }
  btn.disabled = true; btn.textContent = 'جاري تجهيز التقرير…';
  try {
    await load();
    const stage = $('#repStage'); stage.innerHTML = repHTML(from, to);
    splitWords(stage.querySelector('.rp'));
    await document.fonts.ready;
    const sy = window.scrollY; window.scrollTo(0, 0);
    const name = `مديونية-المذاخر-${from}_${to}.pdf`;
    const blob = await html2pdf().set({
      margin: [8, 0, 10, 0], filename: name, image: { type: 'jpeg', quality: 0.92 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', windowWidth: 794, scrollX: 0, scrollY: 0, x: 0, y: 0 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }, pagebreak: { mode: ['css', 'legacy'], avoid: ['tr', 'h3', '.box'] },
    }).from(stage.querySelector('.rp')).outputPdf('blob');
    stage.innerHTML = ''; window.scrollTo(0, sy);
    const file = new File([blob], name, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'تقرير مديونية المذاخر' }); } catch (e) { if (e.name !== 'AbortError') download(blob, name); }
    } else download(blob, name);
    $('#repSheet').classList.add('hidden');
  } catch (e) { console.error(e); msg.textContent = 'تعذر تجهيز التقرير، حاول مرة ثانية'; msg.classList.remove('hidden'); }
  finally { btn.disabled = false; btn.textContent = 'تحميل PDF'; }
}
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

/* ------------------------------------------------------------ التشغيل */
function subscribe() {
  if (S.channel) sb.removeChannel(S.channel);
  S.channel = sb.channel('pharm-state')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'pharm_state' }, async () => { await load(); flash(); })
    .subscribe((st) => { if (st === 'SUBSCRIBED') setLive('on', `مباشر · آخر تحديث ${ago(S.synced)}`); else if (S.data) setLive('warn', 'إعادة الاتصال…'); });
}
async function enter() { $('#login').classList.add('hidden'); $('#app').classList.remove('hidden'); await load(); subscribe(); }
async function boot() {
  const { data: { session } } = await sb.auth.getSession();
  $('#boot').classList.add('done');
  if (session) enter(); else $('#login').classList.remove('hidden');
}

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const m = $('#loginMsg'); m.classList.add('hidden');
  const u = $('#lUser').value.trim().toLowerCase();
  const { error } = await sb.auth.signInWithPassword({ email: u.includes('@') ? u : `${u}@${C.staffDomain}`, password: $('#lPass').value });
  if (error) { m.textContent = 'اسم المستخدم أو كلمة المرور غير صحيحة'; m.classList.remove('hidden'); return; }
  $('#lPass').value = ''; enter();
});
$('#logout').addEventListener('click', async () => { if (S.channel) sb.removeChannel(S.channel); await sb.auth.signOut(); location.reload(); });
$('#supFilter').addEventListener('click', (e) => {
  const b = e.target.closest('[data-f]'); if (!b) return;
  S.filter = b.dataset.f; S.showAll = false;
  document.querySelectorAll('#supFilter button').forEach((x) => x.classList.toggle('on', x === b));
  renderSuppliers();
});
$('#sups').addEventListener('click', (e) => {
  if (e.target.id === 'moreSup') { S.showAll = !S.showAll; renderSuppliers(); return; }
  const r = e.target.closest('.row[data-id]'); if (!r) return;
  const id = Number(r.dataset.id); S.open = S.open === id ? null : id; renderSuppliers();
});
const sheet = $('#repSheet');
$('#openReport').addEventListener('click', () => { const d = repDates(); $('#repFrom').value = d.from; $('#repTo').value = d.to; repHint(); sheet.classList.remove('hidden'); });
$('#repClose').addEventListener('click', () => sheet.classList.add('hidden'));
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.classList.add('hidden'); });
$('#repRange').addEventListener('click', (e) => {
  const b = e.target.closest('[data-r]'); if (!b) return;
  Rep.mode = b.dataset.r; document.querySelectorAll('#repRange button').forEach((x) => x.classList.toggle('on', x === b));
  $('#repDates').classList.toggle('hidden', Rep.mode !== 'custom'); repHint();
});
['repFrom', 'repTo'].forEach((id) => $('#' + id).addEventListener('change', repHint));
$('#repGo').addEventListener('click', repExport);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.data) load(); });
setInterval(() => { if (!document.hidden && S.data) load(); }, 60000);
boot();
