/* ربط الواتساب: رسائل جاهزة تنفتح بمحادثة المراجع مباشرة (wa.me) — بدون أي خدمة مدفوعة */
(function () {
  'use strict';
  var E = window.Engine;

  var DEFAULTS = {
    wa_confirm:
      'هلا {الاسم}،\n' +
      'تم حجز خطة العلاج الطبيعي بـ{المركز} ({عدد} جلسات).\n' +
      'رقم بطاقتك: {البطاقة}\n\n' +
      'مواعيدك:\n{الجدول}\n\n' +
      'نرجو الحضور قبل الموعد بـ 10 دقائق. إذا تحتاج تغيّر موعد، راسلنا على هذا الرقم.\n' +
      '{المجمع} — وجودك ويانا يهمنا',
    wa_reminder:
      'هلا {الاسم}، تذكير بموعد جلسة العلاج الطبيعي رقم {رقم_الجلسة}\n' +
      'يوم {اليوم} {التاريخ} الساعة {الساعة}.\n' +
      'إذا ما تگدر تجي، بلّغنا حتى نحجزلك موعد ثاني.\n{المجمع}',
    wa_change:
      'هلا {الاسم}، تم تعديل موعد جلستك:\n{الجدول}\n' +
      'رقم بطاقتك: {البطاقة}\n{المجمع}',
    wa_noshow:
      'هلا {الاسم}، افتقدناك اليوم بجلسة العلاج الطبيعي ({التاريخ} الساعة {الساعة}).\n' +
      'نتمنى تكون بخير. راسلنا حتى نرتبلك موعد بديل ونكمل خطتك.\n{المجمع}'
  };

  function intl(phone) {
    var p = String(phone || '').replace(/\D/g, '');
    if (/^07\d{9}$/.test(p)) return '964' + p.slice(1);
    if (/^9647\d{9}$/.test(p)) return p;
    if (/^7\d{9}$/.test(p)) return '964' + p;
    return null;
  }
  function validPhone(p) { return /^07\d{9}$/.test(String(p || '').replace(/\s/g, '')); }
  function normPhone(p) {
    var d = String(p || '').replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); }).replace(/\D/g, '');
    if (/^9647\d{9}$/.test(d)) d = '0' + d.slice(3);
    if (/^7\d{9}$/.test(d)) d = '0' + d;
    return d;
  }

  function scheduleLines(sessions) {
    return sessions.slice().sort(function (a, b) { return a.session_no - b.session_no; }).map(function (s) {
      return s.session_no + ') ' + E.DAYS[E.dow(s.session_date)] + ' ' + E.fmtDate(s.session_date) + ' — ' + E.fmtTime(s.start_time);
    }).join('\n');
  }

  function fill(tpl, v) {
    return String(tpl).replace(/\{([^}]+)\}/g, function (m, k) { return v[k] !== undefined && v[k] !== null ? v[k] : m; });
  }

  function build(kind, ctx) {
    var st = ctx.settings || {};
    var tpl = (st[kind] && st[kind].trim()) || DEFAULTS[kind];
    var s = ctx.session;
    return fill(tpl, {
      'الاسم': ctx.patient.full_name.split(' ')[0],
      'الاسم_الكامل': ctx.patient.full_name,
      'البطاقة': ctx.patient.card_no,
      'المركز': st.center_name || 'قسم التأهيل الطبي',
      'المجمع': (window.REHAB_CONFIG || {}).clinicName || '',
      'عدد': ctx.sessions ? ctx.sessions.length : '',
      'الجدول': ctx.sessions ? scheduleLines(ctx.sessions) : '',
      'رقم_الجلسة': s ? s.session_no : '',
      'اليوم': s ? E.DAYS[E.dow(s.session_date)] : '',
      'التاريخ': s ? E.fmtDate(s.session_date) : '',
      'الساعة': s ? E.fmtTime(s.start_time) : ''
    });
  }

  function open(phone, text) {
    var n = intl(phone);
    if (!n) { alert('رقم الهاتف غير صحيح'); return false; }
    window.open('https://wa.me/' + n + (text ? '?text=' + encodeURIComponent(text) : ''), '_blank', 'noopener');
    return true;
  }

  window.WA = { DEFAULTS: DEFAULTS, intl: intl, validPhone: validPhone, normPhone: normPhone, build: build, open: open, scheduleLines: scheduleLines };
})();
