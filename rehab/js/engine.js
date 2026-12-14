/* محرك الجدولة — نفس منطق التطبيق القديم (توزيع تلقائي، تخطي الأيام الممتلئة والعطل، ترحيل)
   + الجديد: لكل جلسة ساعة محددة، والسعة تنحسب على مستوى اليوم وعلى مستوى الساعة.
   ملف بدون اعتماديات، يشتغل بالمتصفح وبـ node للاختبار. */
(function (root) {
  'use strict';

  var DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
  var PATTERNS = {
    SAT_MON_WED: { label: 'سبت · إثنين · أربعاء', days: [6, 1, 3] },
    SUN_TUE_THU: { label: 'أحد · ثلاثاء · خميس', days: [0, 2, 4] },
    DAILY: { label: 'يومياً (مكثف)', days: [6, 0, 1, 2, 3, 4] },
    CUSTOM: { label: 'أيام أختارها', days: [] }
  };
  var ACTIVE = function (s) { return s.status !== 'CANCELLED'; };

  function pad(n) { return String(n).padStart(2, '0'); }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { return new Date(s + 'T00:00:00'); }
  function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return ymd(d); }
  function dow(s) { return parse(s).getDay(); }
  function hm(t) { return t ? String(t).slice(0, 5) : ''; }
  function toMin(t) { var p = hm(t).split(':'); return (+p[0]) * 60 + (+p[1]); }
  function fromMin(m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
  function today() { return ymd(new Date()); }

  function fmtTime(t) {
    if (!t) return '';
    var m = toMin(t), h = Math.floor(m / 60), mi = m % 60;
    var ap = h < 12 ? 'ص' : 'م';
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ':' + pad(mi) + ' ' + ap;
  }
  function fmtDate(s) { var d = parse(s); return d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear(); }
  function fmtDateLong(s) { var d = parse(s); return DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()]; }

  /* أوقات الجلسات باليوم حسب الإعدادات */
  function slotsOf(st) {
    var out = [], a = toMin(st.day_start), b = toMin(st.day_end), len = +st.slot_minutes || 45;
    var bs = st.break_start ? toMin(st.break_start) : null, be = st.break_end ? toMin(st.break_end) : null;
    for (var t = a; t + len <= b; t += len) {
      if (bs !== null && be !== null && t < be && t + len > bs) { t = be - len; continue; }
      out.push(fromMin(t));
    }
    return out;
  }
  function nearestSlot(st, time) {
    var sl = slotsOf(st); if (!sl.length) return hm(time);
    var m = toMin(time || sl[0]);
    return sl.slice().sort(function (x, y) { return Math.abs(toMin(x) - m) - Math.abs(toMin(y) - m); })[0];
  }

  /* معلومات اليوم: عمل/عطلة، السعة، المحجوز، حالة اللون، والمحجوز بكل ساعة */
  function dayInfo(date, sessions, overrides, st) {
    var o = overrides[date];
    var d = dow(date);
    var working = o && o.is_working !== undefined && o.is_working !== null ? !!o.is_working : (st.work_days || []).indexOf(d) >= 0;
    var max = o && o.max_capacity !== null && o.max_capacity !== undefined ? +o.max_capacity : +st.daily_capacity;
    // السعة اليومية 0 أو فارغة = بدون حد يومي، فالسعة تصير كل أوقات الجلسات × المراجعين بالساعة
    if (!(max > 0) && !(o && o.max_capacity > 0)) max = (o && o.max_capacity === 0) ? 0 : slotsOf(st).length * (+st.slot_capacity || 1);
    var list = sessions.filter(function (s) { return s.session_date === date && ACTIVE(s); });
    var bySlot = {};
    list.forEach(function (s) { var k = hm(s.start_time); bySlot[k] = (bySlot[k] || 0) + 1; });
    var booked = list.length;
    var pct = max > 0 ? Math.round(booked / max * 100) : 100;
    var status = !working ? 'holiday' : booked >= max ? 'full' : booked >= max * 0.8 ? 'near' : 'free';
    return { date: date, day: DAYS[d], dow: d, working: working, max: max, booked: booked, pct: pct, status: status,
      bySlot: bySlot, slotCap: +st.slot_capacity, notes: o && o.notes };
  }

  /* اختيار ساعة باليوم: المفضلة إذا فارغة، وإلا الأقرب لها (إذا مسموح بالمرونة) */
  function pickTime(info, st, pref, flexible) {
    var cap = +st.slot_capacity, sl = slotsOf(st), p = nearestSlot(st, pref);
    if ((info.bySlot[p] || 0) < cap) return { time: p, shifted: false };
    if (!flexible) return null;
    var m = toMin(p);
    var free = sl.filter(function (t) { return (info.bySlot[t] || 0) < cap; })
      .sort(function (x, y) { return Math.abs(toMin(x) - m) - Math.abs(toMin(y) - m) || toMin(x) - toMin(y); });
    return free.length ? { time: free[0], shifted: true } : null;
  }

  /* التوزيع التلقائي — يرجع الجلسات المقترحة والأيام المتخطاة */
  function distribute(opt) {
    var total = +opt.total, days = opt.days || [], st = opt.settings;
    if (!(total > 0)) throw new Error('عدد الجلسات لازم يكون أكثر من صفر');
    if (!days.length) throw new Error('اختار يوم واحد على الأقل');
    if (!slotsOf(st).length) throw new Error('أوقات الدوام بالإعدادات ما بيها ولا جلسة');
    var exclude = opt.excludeIds || [];
    var sim = (opt.sessions || []).filter(function (s) { return exclude.indexOf(s.id) < 0; });
    var items = [], skipped = [], date = opt.startDate, scanned = 0, pref = nearestSlot(st, opt.time);
    var flexible = opt.flexible !== false;
    while (items.length < total && scanned < 240) {
      var d = dow(date);
      if (days.indexOf(d) >= 0) {
        var info = dayInfo(date, sim, opt.overrides || {}, st);
        if (!info.working) {
          skipped.push({ date: date, day: info.day, reason: info.notes ? 'عطلة: ' + info.notes : 'عطلة' });
        } else {
          var dayFull = info.booked >= info.max;
          var pick = dayFull ? null : pickTime(info, st, pref, flexible);
          if (pick) {
            push(date, info, pick.time, pick.shifted, false);
          } else if (opt.allowOverride) {
            push(date, info, pref, false, true);
          } else {
            skipped.push({ date: date, day: info.day, reason: dayFull ? 'اليوم ممتلئ (' + info.booked + '/' + info.max + ')' : 'كل الأوقات محجوزة' });
          }
        }
      }
      date = addDays(date, 1); scanned++;
    }
    if (items.length < total) throw new Error('ما گدرنا نوزع كل الجلسات: توزعت ' + items.length + ' من ' + total + ' خلال 8 أشهر');
    return { items: items, skipped: skipped, endDate: items[items.length - 1].date };

    function push(date, info, time, shifted, override) {
      items.push({ no: items.length + 1, date: date, day: info.day, time: time, shifted: shifted, override: override });
      sim.push({ id: 'sim' + items.length, session_date: date, start_time: time, status: 'SCHEDULED' });
    }
  }

  /* ترحيل باقي الجلسات (Cascade Shift) من جلسة معينة لتاريخ جديد */
  function shiftPlan(opt) {
    var targets = opt.planSessions
      .filter(function (s) { return s.session_no >= opt.fromNo && s.status !== 'COMPLETED' && s.status !== 'CANCELLED'; })
      .sort(function (a, b) { return a.session_no - b.session_no; });
    if (!targets.length) return { moves: [], skipped: [] };
    var r = distribute({
      startDate: opt.startDate, total: targets.length, days: opt.days, time: opt.time,
      sessions: opt.sessions, overrides: opt.overrides, settings: opt.settings,
      allowOverride: opt.allowOverride, excludeIds: targets.map(function (s) { return s.id; })
    });
    return {
      moves: targets.map(function (s, i) {
        var it = r.items[i];
        return { id: s.id, no: s.session_no, oldDate: s.session_date, oldTime: hm(s.start_time), date: it.date, day: it.day, time: it.time, override: it.override, shifted: it.shifted };
      }),
      skipped: r.skipped
    };
  }

  /* فحص موعد واحد (لإعادة جدولة جلسة) */
  function checkSlot(date, time, sessions, overrides, st, excludeId) {
    var list = sessions.filter(function (s) { return s.id !== excludeId; });
    var info = dayInfo(date, list, overrides, st);
    if (!info.working) return { ok: false, reason: 'عطلة', info: info };
    if (slotsOf(st).indexOf(hm(time)) < 0) return { ok: false, reason: 'خارج أوقات الجلسات', info: info };
    if (info.booked >= info.max) return { ok: false, full: true, reason: 'اليوم ممتلئ (' + info.booked + '/' + info.max + ')', info: info };
    if ((info.bySlot[hm(time)] || 0) >= info.slotCap) return { ok: false, full: true, reason: 'هذا الوقت ممتلئ', info: info };
    return { ok: true, info: info };
  }

  var api = { DAYS: DAYS, MONTHS: MONTHS, PATTERNS: PATTERNS, ymd: ymd, parse: parse, addDays: addDays, dow: dow, hm: hm,
    toMin: toMin, fromMin: fromMin, today: today, fmtTime: fmtTime, fmtDate: fmtDate, fmtDateLong: fmtDateLong,
    slotsOf: slotsOf, nearestSlot: nearestSlot, dayInfo: dayInfo, distribute: distribute, shiftPlan: shiftPlan, checkSlot: checkSlot };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(this);
