/* لوحة المؤشرات المالية على الموبايل — تقرأ نسخة البيانات التي ترفعها حاسبة المجمع، وتتحدث لحظياً */
'use strict';
const C = window.SAMA_CONFIG;
const sb = supabase.createClient(C.url, C.key);
const $ = s => document.querySelector(s);
const S = { period: '', real: '', meta: {}, rev: [], exp: [], vis: [], prevRev: [], prevExp: [], hist: {}, state: null, chart: null, channel: null, loading: false };

const NF = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const fmt = n => NF.format(Math.round(Number(n) || 0));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sum = (l, k = 'amount') => l.reduce((s, x) => s + (Number(x[k]) || 0), 0);
const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
const DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const startDay = () => S.meta.month_start_day || 6;
const DOC = () => S.meta.doctors_dept || 'الاطباء';
const iso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
function periodOf(s) { const [y, m, d] = s.split('-').map(Number); if (d < startDay()) return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; return `${y}-${String(m).padStart(2, '0')}`; }
function shift(p, n) { let [y, m] = p.split('-').map(Number); m += n; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return `${y}-${String(m).padStart(2, '0')}`; }
function range(p) { const n = shift(p, 1), sd = startDay(); return { start: `${p}-${String(sd).padStart(2, '0')}`, end: `${n}-${String(sd - 1).padStart(2, '0')}` }; }
const pName = p => { const [y, m] = p.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };
function delta(cur, prev) {
  if (!prev) return '';
  const d = (cur - prev) / Math.abs(prev) * 100;
  return `<span class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(0)}%</span> عن الشهر السابق`;
}
function countUp(el, to) {
  const from = Number(el.dataset.v || 0); el.dataset.v = to;
  const t0 = performance.now();
  const step = t => { const k = Math.min(1, (t - t0) / 800), e = 1 - Math.pow(1 - k, 4); el.textContent = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function ago(ts) {
  if (!ts) return '—';
  const s = Math.max(0, (Date.now() - new Date(ts).getTime()) / 1000);
  if (s < 60) return 'قبل لحظات'; if (s < 3600) return `قبل ${Math.round(s / 60)} د`; if (s < 86400) return `قبل ${Math.round(s / 3600)} س`;
  return new Date(ts).toLocaleString('ar-IQ', { dateStyle: 'short', timeStyle: 'short' });
}

/* ------------------------------------------------------------ البيانات */
async function all(table, period) {
  const out = []; const size = 1000;
  for (let from = 0; ; from += size) {
    const { data, error } = await sb.from(table).select('*').eq('financial_period', period).range(from, from + size - 1);
    if (error) throw error;
    out.push(...data); if (data.length < size) break;
  }
  return out;
}
async function load() {
  if (S.loading) return; S.loading = true;
  try {
    const prev = shift(S.period, -1);
    const older = [-2, -3].map(n => shift(S.period, n));
    const histP = Promise.all(older.map(async p => { if (!S.hist[p]) S.hist[p] = { rev: await all('fin_revenues', p), exp: await all('fin_expenses', p) }; }));
    const [st, rev, exp, vis, prevRev, prevExp] = await Promise.all([
      sb.from('fin_state').select('*').maybeSingle(),
      all('fin_revenues', S.period), all('fin_expenses', S.period), all('fin_visits', S.period),
      all('fin_revenues', prev), all('fin_expenses', prev),
    ]);
    if (st.error) throw st.error;
    if (!st.data) { showDenied(); return; }
    S.state = st.data; S.meta = st.data.meta || {};
    await histP;
    Object.assign(S, { rev, exp, vis, prevRev, prevExp });
    render();
  } catch (e) { console.error(e); setLive('warn', 'تعذر التحميل — سيُعاد'); }
  finally { S.loading = false; }
}

/* ------------------------------------------------------------ العرض */
function render() {
  const p = S.period, { start, end } = range(p);
  $('#pName').textContent = pName(p) + (p === S.real ? ' ●' : '');
  $('#pRange').textContent = `${pd(start).getDate()} ${MONTHS[pd(start).getMonth()]} – ${pd(end).getDate()} ${MONTHS[pd(end).getMonth()]}`;
  const kinds = (S.meta.analysis || {}).kinds || {};
  const B = FinCalc.breakdown(S.rev, S.exp, kinds);
  const rev = B.rev, exp = sum(S.exp);
  // المقارنة ويا نفس عدد الأيام من الشهر السابق إذا الشهر بعده مفتوح
  const lastDay = S.rev.reduce((m, r) => (r.revenue_date > m ? r.revenue_date : m), '');
  const open = iso() <= end, n = open && lastDay ? Math.round((pd(lastDay) - pd(start)) / 86400000) + 1 : null;
  const pStart = pd(range(shift(p, -1)).start); if (n) pStart.setDate(pStart.getDate() + n - 1);
  const pRev = sum(n ? S.prevRev.filter(r => r.revenue_date <= iso(pStart)) : S.prevRev);
  const margin = B.margin * 100;
  const kNet = $('#kNet'); countUp(kNet, B.surplus); kNet.classList.toggle('neg', B.surplus < 0);
  $('#kNetDelta').textContent = rev ? 'بعد البضاعة والتشغيل، قبل الديون والأرباح' : 'لا توجد إيرادات بعد';
  renderFlow(B); renderBE(B, kinds, start, end);
  const st = $('#stale'), few = p === S.real && B.days < 5;
  st.classList.toggle('hidden', !few);
  if (few) { st.innerHTML = `${B.days ? `بهذا الشهر ${B.days} يوم مسجل فقط` : 'ما مسجل شي بهذا الشهر بعد'} · <button id="goFull">آخر شهر مكتمل</button>`; $('#goFull').onclick = goLastFull; }
  $('#kMargin').textContent = `${margin.toFixed(0)}%`;
  $('#ringFg').style.strokeDashoffset = 263.9 - 263.9 * Math.max(0, Math.min(100, margin)) / 100;
  countUp($('#kRev'), rev); $('#kRevDelta').innerHTML = delta(rev, pRev).replace('عن الشهر السابق', n ? `عن أول ${n} يوم من السابق` : 'عن الشهر السابق');
  countUp($('#kExp'), exp); $('#kRatio').textContent = rev ? `${(exp / rev * 100).toFixed(0)}% من الإيراد` : '';
  const today = iso();
  const todayRev = sum(S.rev.filter(r => r.revenue_date === today));
  countUp($('#kToday'), todayRev);
  $('#kTodaySub').textContent = periodOf(today) === p ? DAYS[new Date().getDay()] : 'خارج الشهر المعروض';
  const docRevs = S.rev.filter(r => r.department_name === DOC());
  countUp($('#kDoc'), sum(docRevs));
  const vis = S.vis.filter(v => v.is_available);
  $('#kVisits').textContent = `${fmt(vis.reduce((s, v) => s + (v.active_visits || 0) + (v.free_visits || 0), 0))} مراجع`;

  // الأقسام
  const by = {};
  S.rev.forEach(r => { const k = r.department_name === DOC() ? 'عيادات الأطباء' : r.department_name; (by[k] = by[k] || { rev: 0, exp: 0 }).rev += Number(r.amount) || 0; });
  S.exp.forEach(e => { let k = e.department || S.meta.general_admin_dept || 'الإدارة العامة'; if (k === DOC() || k === S.meta.doctors_income_dept) k = 'عيادات الأطباء'; (by[k] = by[k] || { rev: 0, exp: 0 }).exp += Number(e.amount) || 0; });
  const list = Object.entries(by).filter(([, v]) => v.rev > 0).sort((a, b) => b[1].rev - a[1].rev);
  const max = Math.max(1, ...list.map(([, v]) => v.rev));
  $('#depts').innerHTML = list.length ? list.map(([n, v]) => `<div class="row">
      <div class="rt"><span>${esc(n)}</span><b class="c-rev">${fmt(v.rev)}</b></div>
      <div class="bar"><i style="width:${(v.rev / max * 100).toFixed(1)}%"></i></div>
      <div class="rs"><span>${rev ? (v.rev / rev * 100).toFixed(0) : 0}% من الإيراد</span><span>${B.days ? `${fmt(v.rev / B.days)} باليوم` : ''}</span></div></div>`).join('')
    : '<div class="empty">لا توجد بيانات لهذا الشهر</div>';

  // الأطباء
  const names = new Set([...(S.meta.doctors || []), ...docRevs.map(r => r.purchase_type).filter(Boolean)]);
  const docs = [...names].map(n => {
    const v = S.vis.filter(x => x.doctor_name === n && x.is_available);
    return { n, total: sum(docRevs.filter(r => r.purchase_type === n)), paid: v.reduce((s, x) => s + (x.active_visits || 0), 0), free: v.reduce((s, x) => s + (x.free_visits || 0), 0) };
  }).filter(d => d.total || d.paid || d.free).sort((a, b) => b.total - a.total || b.paid - a.paid);
  const dmax = Math.max(1, ...docs.map(d => d.total));
  $('#docs').innerHTML = docs.length ? docs.map(d => `<div class="row">
      <div class="rt"><span>${esc(d.n)}</span><b class="c-doc">${fmt(d.total)}</b></div>
      <div class="bar doc"><i style="width:${(d.total / dmax * 100).toFixed(1)}%"></i></div>
      <div class="rs"><span>${fmt(d.paid)} كشف${d.free ? ` · ${fmt(d.free)} مجاني` : ''}</span></div></div>`).join('')
    : '<div class="empty">لا توجد كشوفات</div>';

  // آخر الحركات
  const feed = [
    ...S.rev.map(r => ({ id: r.id, d: r.revenue_date, t: r.department_name === DOC() ? r.purchase_type : r.department_name, s: r.department_name === DOC() ? 'عيادة' : 'إيراد', a: r.amount, k: 'rev' })),
    ...S.exp.map(e => ({ id: e.id, d: e.expense_date, t: e.category + (e.purchase_type ? ` · ${e.purchase_type}` : ''), s: e.department || '', a: e.amount, k: 'exp' })),
  ].sort((a, b) => b.d.localeCompare(a.d) || b.id - a.id).slice(0, 10);
  $('#feed').innerHTML = feed.length ? feed.map(f => `<div class="fi"><i class="k" style="background:var(--${f.k})"></i>
      <div class="t"><b>${esc(f.t)}</b><small>${DAYS[pd(f.d).getDay()]} ${pd(f.d).getDate()}/${pd(f.d).getMonth() + 1} · ${esc(f.s)}</small></div>
      <span class="a c-${f.k}">${f.k === 'exp' ? '−' : '+'}${fmt(f.a)}</span></div>`).join('') : '<div class="empty">لا توجد حركات</div>';

  renderChart(start, end);
  setLive('on', `مباشر · آخر تحديث ${ago(S.state.synced_at)}`);
  $('#syncNote').textContent = `البيانات من حاسبة المجمع · ${ago(S.state.synced_at)}`;
}

const line = (l, v, sub = '', cls = '', bc = '') => `<div class="ln ${cls}"><span>${l}${sub ? `<small>${sub}</small>` : ''}</span><b class="${bc}">${v}</b></div>`;
function renderFlow(B) {
  const el = $('#flow'); if (!B.rev) { el.innerHTML = '<div class="empty">لا توجد بيانات</div>'; return; }
  const share = v => `${(v / B.rev * 100).toFixed(0)}%`;
  const parts = [['goods', 'بضاعة ومستلزمات', 'var(--net)'], ['oper', 'تشغيل', 'var(--warn)'], ['debt', 'ديون وسلف', 'var(--exp)'], ['profit', 'أرباح مسحوبة', 'var(--doc)']];
  const sw = c => `<i class="sw" style="background:${c}"></i>`;
  el.innerHTML = `<div class="stack">${parts.filter(([k]) => B[k] > 0).map(([k, , c]) => `<span style="flex:${B[k]};background:${c}"></span>`).join('')}${B.left > 0 ? `<span style="flex:${B.left};background:var(--rev)"></span>` : ''}</div>`
    + line(sw(parts[0][2]) + parts[0][1], fmt(B.goods), share(B.goods)) + line(sw(parts[1][2]) + parts[1][1], fmt(B.oper), share(B.oper))
    + line('الفائض التشغيلي', fmt(B.surplus), share(B.surplus), 'res', B.surplus < 0 ? 'c-exp' : 'c-rev')
    + line(sw(parts[2][2]) + parts[2][1], fmt(B.debt), share(B.debt)) + line(sw(parts[3][2]) + parts[3][1], fmt(B.profit), share(B.profit))
    + line('المتبقي', fmt(B.left), '', 'res');
}
function renderBE(B, kinds, start, end) {
  // الأساس: الأشهر المكتملة من المحمّل (الحالي والثلاثة قبله)
  const pool = [{ rev: S.rev, exp: S.exp }, { rev: S.prevRev, exp: S.prevExp }, ...[-2, -3].map(n => S.hist[shift(S.period, n)] || { rev: [], exp: [] })]
    .filter(x => new Set(x.rev.map(r => r.revenue_date)).size >= 20).slice(0, 3);
  $('#beCard').classList.toggle('hidden', !pool.length); if (!pool.length) return;
  const base = FinCalc.average(pool.map(x => FinCalc.breakdown(x.rev, x.exp, kinds))), be = FinCalc.breakEven(base);
  const daily = B.days ? B.rev / B.days : base.rev / (base.days || 1), out = [];
  if (be) out.push(line('لازم يدخل باليوم', fmt(be.day), 'حتى تتغطى المصاريف'));
  out.push(line('معدل الدخل باليوم', fmt(daily), '', '', be && daily < be.day ? 'c-exp' : 'c-rev'));
  if (iso() <= end && B.days >= 5) {
    const days = []; for (let d = pd(start); iso(d) <= end; d.setDate(d.getDate() + 1)) days.push(iso(d));
    out.push(line('المتوقع لنهاية الشهر', fmt(FinCalc.forecast(days, S.rev, FinCalc.weekdays(pool.flatMap(x => x.rev))).expected)));
  }
  const target = Number((S.meta.analysis || {}).target) || 0;
  if (target) out.push(line('هدف الشهر', `${(B.rev / target * 100).toFixed(0)}%`, B.rev < target ? `باقي ${fmt(target - B.rev)}` : 'تحقق'));
  $('#be').innerHTML = out.join('');
}
/** يرجع لأقرب شهر بيه 20 يوم مسجل */
async function goLastFull() {
  for (let i = 1; i <= 12; i++) {
    const p = shift(S.real, -i), r = await all('fin_revenues', p);
    if (new Set(r.map(x => x.revenue_date)).size >= 20) { S.period = p; await load(); window.scrollTo(0, 0); return; }
  }
}

function renderChart(start, end) {
  const last = iso() < end ? (iso() < start ? start : iso()) : end;
  const days = []; for (let d = pd(start); iso(d) <= last; d.setDate(d.getDate() + 1)) days.push(iso(d));
  const rb = {}, eb = {};
  S.rev.forEach(r => { rb[r.revenue_date] = (rb[r.revenue_date] || 0) + Number(r.amount); });
  S.exp.forEach(e => { eb[e.expense_date] = (eb[e.expense_date] || 0) + Number(e.amount); });
  if (S.chart) S.chart.destroy();
  Chart.defaults.font.family = 'Janna, Tahoma, sans-serif'; Chart.defaults.color = '#7A8695';
  S.chart = new Chart($('#chart'), {
    type: 'bar',
    data: { labels: days.map(d => pd(d).getDate()), datasets: [
      { label: 'إيراد', data: days.map(d => rb[d] || 0), backgroundColor: '#52C08A', borderRadius: 2, maxBarThickness: 9, categoryPercentage: .75 },
      { label: 'صرف', data: days.map(d => eb[d] || 0), backgroundColor: '#EF6670', borderRadius: 2, maxBarThickness: 9, categoryPercentage: .75 }] },
    options: { responsive: true, maintainAspectRatio: false, animation: { duration: 600 },
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { display: false }, tooltip: { rtl: true, backgroundColor: 'rgba(10,18,32,.95)', borderColor: 'rgba(120,200,255,.24)', borderWidth: 1, callbacks: { title: i => days[i[0].dataIndex], label: c => ` ${c.dataset.label}: ${fmt(c.raw)}` } } },
      scales: { x: { reverse: true, grid: { display: false }, border: { display: false }, ticks: { font: { size: 9 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 10 } },
        y: { position: 'right', border: { display: false }, grid: { color: 'rgba(120,200,255,.08)' }, ticks: { font: { size: 9 }, maxTicksLimit: 5, callback: v => v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}K` : v } } } },
  });
}

function setLive(state, text) { $('#liveDot').className = `dot ${state}`; $('#liveText').lastChild.textContent = text; }
function flash() { const f = $('#flash'); f.classList.add('show'); setTimeout(() => f.classList.remove('show'), 1800); if (navigator.vibrate) navigator.vibrate(20); }
function showDenied() {
  $('#app').classList.add('hidden'); $('#login').classList.remove('hidden');
  const m = $('#loginMsg'); m.textContent = 'هذا الحساب ما عنده صلاحية المؤشرات المالية (للمدير فقط).'; m.classList.remove('hidden');
}

/* ------------------------------------------------------------ التحديث اللحظي */
function subscribe() {
  if (S.channel) sb.removeChannel(S.channel);
  S.channel = sb.channel('fin-state')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'fin_state' }, async () => { await load(); flash(); })
    .subscribe(status => { if (status === 'SUBSCRIBED') setLive('on', S.state ? `مباشر · آخر تحديث ${ago(S.state.synced_at)}` : 'مباشر'); else if (status !== 'SUBSCRIBED' && S.state) setLive('warn', 'إعادة الاتصال…'); });
}

/* ------------------------------------------------------------ التشغيل */
async function enter() {
  $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
  S.real = periodOf(iso()); if (!S.period) S.period = S.real;
  await load(); subscribe();
}
async function boot() {
  const { data: { session } } = await sb.auth.getSession();
  $('#boot').classList.add('done');
  if (session) enter(); else $('#login').classList.remove('hidden');
}

$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const m = $('#loginMsg'); m.classList.add('hidden');
  const u = $('#lUser').value.trim().toLowerCase();
  const { error } = await sb.auth.signInWithPassword({ email: u.includes('@') ? u : `${u}@${C.staffDomain}`, password: $('#lPass').value });
  if (error) { m.textContent = 'اسم المستخدم أو كلمة المرور غير صحيحة'; m.classList.remove('hidden'); return; }
  $('#lPass').value = ''; enter();
});
$('#logout').addEventListener('click', async () => { if (S.channel) sb.removeChannel(S.channel); await sb.auth.signOut(); location.reload(); });
$('#pPrev').addEventListener('click', () => { S.period = shift(S.period, -1); load(); });
$('#pNext').addEventListener('click', () => { S.period = shift(S.period, 1); load(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.state) load(); });
setInterval(() => { if (!document.hidden && S.state) load(); }, 60000);
boot();
