/* تصدير التقرير المالي PDF من الموبايل — يُبنى من البيانات المتزامنة في السحابة */
'use strict';

const Rep = { mode: 'period' };

async function repFetch(table, dateCol, from, to) {
  const out = []; const size = 1000;
  for (let i = 0; ; i += size) {
    const { data, error } = await sb.from(table).select('*').gte(dateCol, from).lte(dateCol, to).order(dateCol).order('id').range(i, i + size - 1);
    if (error) throw error;
    out.push(...data); if (data.length < size) break;
  }
  return out;
}

function repRangeDates() {
  if (Rep.mode === 'custom') return { from: document.getElementById('repFrom').value, to: document.getElementById('repTo').value };
  const p = Rep.mode === 'prev' ? shift(S.period, -1) : S.period;
  const r = range(p); return { from: r.start, to: r.end, p };
}
function repHint() {
  const { from, to, p } = repRangeDates();
  document.getElementById('repHint').textContent = p ? `${pName(p)} · من ${from} إلى ${to}` : (from && to ? `من ${from} إلى ${to}` : 'اختر التاريخين');
}

function repBuildHTML({ from, to, rev, exp, vis }) {
  const m = S.meta || {}, DOCD = m.doctors_dept || 'الاطباء', DOCI = m.doctors_income_dept || 'دخل الاطباء', ADM = m.general_admin_dept || 'الإدارة العامة', SAL = m.salaries_category || 'الرواتب';
  const normE = d => { d = d || ADM; return (d === DOCD || d === 'عيادات الأطباء') ? DOCI : d; };
  const normR = d => d === DOCD ? DOCI : d;
  const tRev = sum(rev), tExp = sum(exp), net = tRev - tExp;
  const docRevs = rev.filter(r => r.department_name === DOCD), tDoc = sum(docRevs);
  const days = new Set([...rev.map(r => r.revenue_date), ...exp.map(e => e.expense_date)]);
  const nd = days.size || 1;
  const visA = vis.filter(v => v.is_available);
  const tVisits = visA.reduce((s, v) => s + (v.active_visits || 0) + (v.free_visits || 0), 0);
  const sal = sum(exp.filter(e => e.category === SAL));
  const p1 = (a, b) => b ? (a / b * 100).toFixed(1) + '%' : '0.0%';
  const B = FinCalc.breakdown(rev, exp, (m.analysis || {}).kinds || {});
  const box = (t, v, c) => `<div class="box"><h5>${t}</h5><p style="color:${c}">${v}</p></div>`;

  // مقارنة الأقسام
  const depts = {};
  rev.forEach(r => { const k = normR(r.department_name); (depts[k] = depts[k] || { r: 0, e: 0 }).r += +r.amount; });
  exp.forEach(e => { const k = normE(e.department); (depts[k] = depts[k] || { r: 0, e: 0 }).e += +e.amount; });
  const deptRows = Object.entries(depts).sort((a, b) => b[1].r - a[1].r).map(([k, v]) =>
    `<tr><td class="tr b">${esc(k)}</td><td class="pos">${fmt(v.r)}</td><td class="neg">${fmt(v.e)}</td><td class="${v.r - v.e >= 0 ? 'net' : 'neg'}">${fmt(v.r - v.e)}</td><td>${p1(v.r, tRev)}</td></tr>`).join('');

  // الحركة اليومية
  const dayRows = [...days].sort().map(d => {
    const r = sum(rev.filter(x => x.revenue_date === d)), e = sum(exp.filter(x => x.expense_date === d));
    return `<tr><td>${d}</td><td>${DAYS[pd(d).getDay()]}</td><td class="pos">${fmt(r)}</td><td class="neg">${fmt(e)}</td><td class="${r - e >= 0 ? 'net' : 'neg'}">${fmt(r - e)}</td></tr>`;
  }).join('');

  // الأطباء
  const dn = new Set([...docRevs.map(r => r.purchase_type).filter(Boolean), ...vis.map(v => v.doctor_name).filter(Boolean)]);
  let tp = 0, tf = 0;
  const docRows = [...dn].map(n => {
    const v = visA.filter(x => x.doctor_name === n), paid = v.reduce((s, x) => s + (x.active_visits || 0), 0), free = v.reduce((s, x) => s + (x.free_visits || 0), 0);
    const dd = new Set(v.filter(x => (x.active_visits || 0) + (x.free_visits || 0) > 0).map(x => x.visit_date)).size, inc = sum(docRevs.filter(r => r.purchase_type === n));
    tp += paid; tf += free; return { n, paid, free, dd, inc };
  }).sort((a, b) => b.inc - a.inc).map(d => `<tr><td class="tr b">${esc(d.n)}</td><td>${fmt(d.paid)}</td><td>${fmt(d.free)}</td><td>${d.dd}</td><td class="pos">${fmt(d.inc)}</td><td>${fmt(d.paid ? d.inc / d.paid : 0)}</td></tr>`).join('');

  // الصرفيات حسب البنود
  const cats = {};
  exp.forEach(e => (cats[e.category || 'غير مصنف'] = cats[e.category || 'غير مصنف'] || []).push(e));
  const catList = Object.entries(cats).sort((a, b) => sum(b[1]) - sum(a[1]));
  const catSum = catList.map(([c, l]) => `<tr><td class="tr b">${esc(c)}</td><td>${esc(l[0].expense_type || '-')}</td><td>${l.length}</td><td class="neg">${fmt(sum(l))}</td><td>${p1(sum(l), tExp)}</td></tr>`).join('');
  const catDetails = catList.map(([c, l]) => `
    <h4 class="dept-head">${esc(c)} <span>${l.length} عملية · ${fmt(sum(l))} د.ع · ${p1(sum(l), tExp)}</span></h4>
    <table><thead><tr><th>التاريخ</th><th>التفاصيل / الجهة</th><th>القسم</th><th>المبلغ (د.ع)</th></tr></thead><tbody>
    ${l.map(e => `<tr><td>${e.expense_date}</td><td class="tr">${esc(e.purchase_type || (c === SAL ? 'راتب' : '-'))}</td><td>${esc(normE(e.department))}</td><td class="neg">${fmt(e.amount)}</td></tr>`).join('')}
    </tbody><tfoot><tr><td colspan="3">مجموع البند</td><td class="neg">${fmt(sum(l))}</td></tr></tfoot></table>`).join('');

  // إحصائيات الصرف حسب الأقسام
  const ed = {};
  exp.forEach(e => (ed[normE(e.department)] = ed[normE(e.department)] || []).push(e));
  const edRows = Object.entries(ed).sort((a, b) => sum(b[1]) - sum(a[1])).map(([k, l]) => {
    const dr = (depts[k] || {}).r || 0;
    return `<tr><td class="tr b">${esc(k)}</td><td>${l.length}</td><td>${new Set(l.map(e => e.category)).size}</td><td class="neg">${fmt(sum(l))}</td><td>${p1(sum(l), tExp)}</td><td>${p1(sum(l), dr)}</td></tr>`;
  }).join('');

  const issued = new Date().toLocaleString('en-GB', { hour12: false }).replace(',', '');
  return `<div class="rp">${REP_CSS}
  <div class="header"><div><h1>${esc(m.clinic_name || C.clinicName || 'مجمع سما الدير')}</h1><p>التقرير المالي والإداري</p><p>الفترة من ${from} إلى ${to}</p><p>تاريخ الإصدار ${issued}</p></div><div class="logo">S</div></div>
  <div class="grid5">${box('إجمالي الإيرادات', fmt(tRev) + ' د.ع', '#059669')}${box('إجمالي المصروفات', fmt(tExp) + ' د.ع', '#e11d48')}${box('الفائض التشغيلي', fmt(B.surplus) + ' د.ع', '#2563eb')}${box('دخل الأطباء', fmt(tDoc) + ' د.ع', '#7c3aed')}${box('الفائض من الإيراد', p1(B.surplus, tRev), '#0d9488')}</div>
  <div class="grid4">${box('معدل الدخل اليومي', fmt(tRev / nd) + ' د.ع', '#059669')}${box('معدل الصرف اليومي', fmt(tExp / nd) + ' د.ع', '#e11d48')}${box('العائد لكل مراجع', fmt(tVisits ? tRev / tVisits : 0) + ' د.ع', '#2563eb')}${box('نسبة الرواتب من الصرف', p1(sal, tExp), '#d97706')}</div>
  <h3 class="st">وين راح الإيراد</h3>
  <table><thead><tr><th class="tr">البند</th><th>المبلغ</th><th>من الإيراد</th></tr></thead><tbody>
  ${[['الإيراد', B.rev, 'pos'], ['بضاعة ومستلزمات', B.goods, 'neg'], ['تشغيل', B.oper, 'neg'], ['الفائض التشغيلي', B.surplus, 'net'], ['ديون وسلف', B.debt, 'neg'], ['أرباح مسحوبة', B.profit, 'neg']].map(([l, v, c]) => `<tr><td class="tr b">${l}</td><td class="${c}">${fmt(v)}</td><td>${p1(v, tRev)}</td></tr>`).join('')}
  </tbody><tfoot><tr><td class="tr">المتبقي</td><td>${fmt(B.left)}</td><td>${p1(B.left, tRev)}</td></tr></tfoot></table>
  <h3 class="st">إيرادات ومصروفات الأقسام</h3>
  <table><thead><tr><th class="tr">القسم</th><th>الإيراد</th><th>الصرف</th><th>الصافي</th><th>المساهمة</th></tr></thead><tbody>${deptRows}</tbody>
  <tfoot><tr><td class="tr">المجموع</td><td class="pos">${fmt(tRev)}</td><td class="neg">${fmt(tExp)}</td><td>${fmt(net)}</td><td>100%</td></tr></tfoot></table>
  ${dayRows ? `<h3 class="st">الحركة اليومية</h3><table><thead><tr><th>التاريخ</th><th>اليوم</th><th>الإيراد</th><th>الصرف</th><th>الصافي</th></tr></thead><tbody>${dayRows}</tbody></table>` : ''}
  ${docRows ? `<h3 class="st">كشوفات ودخل عيادات الأطباء</h3><table><thead><tr><th class="tr">الطبيب</th><th>كشف مدفوع</th><th>مجاني</th><th>أيام الدوام</th><th>الدخل</th><th>متوسط الكشف</th></tr></thead><tbody>${docRows}</tbody>
  <tfoot><tr><td class="tr">المجموع</td><td>${fmt(tp)}</td><td>${fmt(tf)}</td><td>-</td><td class="pos">${fmt(tDoc)}</td><td>${fmt(tp ? tDoc / tp : 0)}</td></tr></tfoot></table>` : ''}
  ${exp.length ? `<h3 class="st">الصرفيات حسب البنود</h3><table><thead><tr><th class="tr">البند</th><th>النوع</th><th>العمليات</th><th>المبلغ</th><th>النسبة</th></tr></thead><tbody>${catSum}</tbody>
  <tfoot><tr><td class="tr">المجموع</td><td></td><td>${exp.length}</td><td class="neg">${fmt(tExp)}</td><td>100%</td></tr></tfoot></table>${catDetails}
  <h3 class="st">إحصائيات الصرف حسب الأقسام</h3><table><thead><tr><th class="tr">القسم</th><th>العمليات</th><th>البنود</th><th>إجمالي الصرف</th><th>من الصرف الكلي</th><th>من إيراد القسم</th></tr></thead><tbody>${edRows}</tbody></table>` : ''}
  <p class="foot">صادر من لوحة المؤشرات المالية · البيانات متزامنة من حاسبة المجمع</p>
</div>`;
}

const REP_CSS = `<style>
.rp{font-family:'Cairo',Tahoma,sans-serif;direction:rtl;color:#1e293b;background:#fff;padding:28px 30px;width:794px;box-sizing:border-box;line-height:1.5}
.rp .header{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #0d9488;padding-bottom:12px;margin-bottom:14px}
.rp h1{margin:0;color:#0f766e;font-size:22px;font-weight:900}.rp .header p{margin:2px 0 0;font-size:11px;color:#475569}
.rp .logo{width:48px;height:48px;border-radius:13px;background:#0E2A33;color:#3FE0FF;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:900}
.rp .grid5,.rp .grid4{display:grid;gap:8px;margin-bottom:8px}.rp .grid5{grid-template-columns:repeat(5,1fr)}.rp .grid4{grid-template-columns:repeat(4,1fr)}
.rp .box{border:1px solid #e2e8f0;border-radius:9px;padding:7px 9px;text-align:center}.rp .box h5{margin:0;font-size:9.5px;color:#64748b}.rp .box p{margin:2px 0 0;font-size:12.5px;font-weight:900}
.rp h3.st{color:#0f766e;border-right:4px solid #0d9488;padding-right:8px;margin:18px 0 8px;font-size:14px;font-weight:900}
.rp h4.dept-head{margin:12px 0 5px;color:#be123c;font-size:12px;display:flex;justify-content:space-between}.rp h4 span{color:#475569;font-weight:700}
.rp table{width:100%;border-collapse:collapse;font-size:10.5px}.rp th{background:#0f766e;color:#fff;padding:6px;font-weight:800}
.rp td{border-bottom:1px solid #e2e8f0;padding:5px 6px;text-align:center}.rp tfoot td{background:#f1f5f9;font-weight:900}
.rp tr{page-break-inside:avoid}.rp .tr{text-align:right}.rp .b{font-weight:800}
.rp .pos{color:#059669;font-weight:800}.rp .neg{color:#e11d48;font-weight:800}.rp .net{color:#2563eb;font-weight:800}
.rp .foot{text-align:center;font-size:9.5px;color:#94a3b8;margin-top:18px}
</style>`;

async function repExport() {
  const btn = document.getElementById('repGo'), msg = document.getElementById('repMsg');
  msg.classList.add('hidden');
  const { from, to } = repRangeDates();
  if (!from || !to || from > to) { msg.textContent = 'اختر فترة صحيحة'; msg.classList.remove('hidden'); return; }
  if (typeof html2pdf === 'undefined') { msg.textContent = 'تعذر تحميل أداة PDF — تأكد من الإنترنت'; msg.classList.remove('hidden'); return; }
  btn.disabled = true; btn.textContent = 'جاري تجهيز التقرير…';
  try {
    const [rev, exp, vis] = await Promise.all([
      repFetch('fin_revenues', 'revenue_date', from, to), repFetch('fin_expenses', 'expense_date', from, to), repFetch('fin_visits', 'visit_date', from, to)]);
    const stage = document.getElementById('repStage');
    stage.innerHTML = repBuildHTML({ from, to, rev, exp, vis });
    repSplitWords(stage.querySelector('.rp'));
    await document.fonts.ready;
    const sy = window.scrollY; window.scrollTo(0, 0);
    const name = `تقرير-سما-الدير-${from}_${to}.pdf`;
    const blob = await html2pdf().set({
      margin: [8, 0, 10, 0], filename: name,
      image: { type: 'jpeg', quality: 0.92 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', windowWidth: 794, scrollX: 0, scrollY: 0, x: 0, y: 0 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['css', 'legacy'], avoid: ['tr', 'h3', 'h4', '.box'] },
    }).from(stage.querySelector('.rp')).outputPdf('blob');
    stage.innerHTML = ''; window.scrollTo(0, sy);
    const file = new File([blob], name, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'التقرير المالي' }); } catch (e) { if (e.name !== 'AbortError') repDownload(blob, name); }
    } else repDownload(blob, name);
    document.getElementById('repSheet').classList.add('hidden');
  } catch (e) {
    console.error(e); msg.textContent = 'تعذر تجهيز التقرير، حاول مرة ثانية'; msg.classList.remove('hidden');
  } finally { btn.disabled = false; btn.textContent = 'تحميل PDF'; }
}
/* أداة التحويل لـ PDF تلزق الكلمات العربية ببعض أحياناً؛ نلف كل كلمة بعنصر مستقل حتى تبقى المسافات */
function repSplitWords(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => (n.parentNode.nodeName !== 'STYLE' && /\S\s+\S/.test(n.nodeValue)) ? 1 : 3 });
  const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  nodes.forEach(n => {
    const f = document.createDocumentFragment();
    n.nodeValue.split(/(\s+)/).forEach(part => {
      if (!part) return;
      if (/^\s+$/.test(part)) f.appendChild(document.createTextNode(' '));
      else { const s = document.createElement('span'); s.style.display = 'inline-block'; s.textContent = part; f.appendChild(s); }
    });
    n.parentNode.replaceChild(f, n);
  });
}
function repDownload(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

document.addEventListener('DOMContentLoaded', () => {
  const sheet = document.getElementById('repSheet');
  document.getElementById('openReport').addEventListener('click', () => {
    const r = range(S.period); document.getElementById('repFrom').value = r.start; document.getElementById('repTo').value = r.end;
    repHint(); sheet.classList.remove('hidden');
  });
  document.getElementById('repClose').addEventListener('click', () => sheet.classList.add('hidden'));
  sheet.addEventListener('click', e => { if (e.target === sheet) sheet.classList.add('hidden'); });
  document.getElementById('repRange').addEventListener('click', e => {
    const b = e.target.closest('[data-r]'); if (!b) return;
    Rep.mode = b.dataset.r;
    document.querySelectorAll('#repRange button').forEach(x => x.classList.toggle('on', x === b));
    document.getElementById('repDates').classList.toggle('hidden', Rep.mode !== 'custom');
    repHint();
  });
  ['repFrom', 'repTo'].forEach(id => document.getElementById(id).addEventListener('change', repHint));
  document.getElementById('repGo').addEventListener('click', repExport);
});
