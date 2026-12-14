/* نظام التأهيل الطبي — مجمع سما الدير التخصصي
   الواجهة كلها هنا: الدخول، اليوم، التقويم، المراجعين، الخطط، التقارير، الإعدادات.
   البيانات على Supabase وتتحدث لحالها بين أجهزة الموظفين. */
(function () {
  'use strict';
  var C = window.REHAB_CONFIG, E = window.Engine, WA = window.WA;
  var sb = window.supabase.createClient(C.url, C.key, { auth: { persistSession: true, storageKey: 'sama-rehab-auth' } });

  var S = {
    user: null, me: null, role: null,
    settings: null, overrides: {}, therapists: [], patients: [], plans: [], sessions: [], payments: [],
    view: 'today', day: E.today(), calMonth: E.today().slice(0, 7), calSel: E.today(),
    pq: '', planFilter: 'ACTIVE', planQ: '', repMonth: E.today().slice(0, 7), live: false
  };
  var byId = { p: {}, plan: {}, t: {} };

  /* ================= أدوات ================= */
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) { return (Math.round(+n || 0)).toLocaleString('en-US') + ' د.ع'; }
  function initial(n) { return esc(String(n || '؟').trim().charAt(0)); }
  function isMgr() { return S.role === 'admin' || S.role === 'manager'; }
  function canBook() { return S.role && S.role !== 'therapist'; }
  var ROLE_AR = { admin: 'إدارة المجمع', manager: 'مدير القسم', reception: 'استقبال', therapist: 'أخصائي' };
  var STATUS = {
    SCHEDULED: ['مجدولة', 'blue'], COMPLETED: ['حضر', 'green'], NO_SHOW: ['غياب', 'red'],
    RESCHEDULED: ['معدّلة', 'amber'], CANCELLED: ['ملغاة', '']
  };
  var PSTATUS = { ACTIVE: ['نشطة', 'green'], COMPLETED: ['مكتملة', 'blue'], SUSPENDED: ['معلّقة', 'amber'], CANCELLED: ['ملغاة', 'red'] };
  function chip(map, k) { var v = map[k] || [k, '']; return '<span class="chip ' + v[1] + '">' + v[0] + '</span>'; }

  var ICONS = {
    today: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.6c2 .7 3.2 2.5 3.5 5.4"/>',
    plan: '<path d="M8 4h8M9 2.5h6v3H9z"/><rect x="4.5" y="4" width="15" height="17.5" rx="2.5"/><path d="M8.5 11h7M8.5 15h5"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    move: '<path d="M4 12h13M13 7l5 5-5 5"/>',
    wa: '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.3-1.3-2-1-1 .8c-1-.4-1.9-1.3-2.3-2.3l.8-1-1-2z"/>',
    card: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="8.5" cy="11" r="2"/><path d="M5.8 16c.5-1.3 1.6-2 2.7-2s2.2.7 2.7 2M14 10h4M14 13.5h3"/>',
    money: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
    print: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
    img: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 9"/>',
    share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.5M8.2 13.2l7.6 4.5"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    out: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
    left: '<path d="M15 6l-6 6 6 6"/>', right: '<path d="M9 6l6 6-6 6"/>',
    bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'
  };
  function ic(n, cls) { return '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24">' + (ICONS[n] || '') + '</svg>'; }

  var toastT;
  function toast(msg, err) {
    var t = $('#toast'); t.className = 'toast' + (err ? ' err' : ''); t.innerHTML = (err ? ic('x') : ic('check')) + '<span>' + esc(msg) + '</span>';
    t.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.add('hidden'); }, 3600);
  }
  function errMsg(e) {
    var m = (e && (e.message || e.error_description)) || String(e);
    if (/rehab_patients_phone|phone_check/.test(m)) return 'رقم الهاتف لازم يكون 11 رقم ويبدي بـ 07';
    if (/JWT|session/i.test(m)) return 'انتهت الجلسة، سجّل دخول مرة ثانية';
    return m;
  }

  /* نوافذ */
  var modalStack = [];
  function openModal(html, opts) {
    opts = opts || {};
    var w = document.createElement('div'); w.className = 'modal';
    w.innerHTML = '<div class="dialog ' + (opts.wide ? 'wide' : '') + '"><div class="dialog-h"><h3>' + opts.title + '</h3><button class="x" data-close>' + ic('x') + '</button></div>' +
      '<div class="dialog-b">' + html + '</div>' + (opts.foot ? '<div class="dialog-f">' + opts.foot + '</div>' : '') + '</div>';
    w.addEventListener('mousedown', function (e) { if (e.target === w) closeModal(w); });
    w.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) closeModal(w); });
    document.body.appendChild(w); modalStack.push(w);
    var f = w.querySelector('input:not([type=checkbox]):not([type=date]),textarea'); if (f && !opts.nofocus) setTimeout(function () { f.focus(); }, 60);
    return w;
  }
  function closeModal(w) { w = w || modalStack[modalStack.length - 1]; if (!w) return; w.remove(); modalStack = modalStack.filter(function (x) { return x !== w; }); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (modalStack.length) closeModal(); else closeDrawer(); } });

  /* ================= الدخول ================= */
  function showLogin(msg) {
    $('#loading').classList.add('hidden'); $('#app').classList.add('hidden'); $('#login').classList.remove('hidden');
    $('#loginErr').classList.toggle('hidden', !msg); $('#loginErr').textContent = msg || '';
  }
  $('#loginForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var u = $('#lu').value.trim().toLowerCase(), p = $('#lp').value, b = $('#loginBtn');
    if (!u || !p) return;
    b.disabled = true; b.textContent = 'جاري الدخول...';
    var email = u.indexOf('@') > 0 ? u : u + '@' + C.staffDomain;
    var r = await sb.auth.signInWithPassword({ email: email, password: p });
    b.disabled = false; b.textContent = 'دخول';
    if (r.error) return showLogin('اسم المستخدم أو كلمة المرور غلط');
    boot();
  });

  async function boot() {
    var s = await sb.auth.getSession();
    if (!s.data.session) return showLogin();
    S.user = s.data.session.user;
    var r = await sb.rpc('rehab_role');
    S.role = r.data || null;
    var prof = await sb.from('staff_profiles').select('full_name,username,role').eq('user_id', S.user.id).maybeSingle();
    S.me = prof.data || { full_name: S.user.email };
    if (!S.role) { await sb.auth.signOut(); return showLogin('حسابك ما عنده صلاحية على قسم التأهيل. اطلب من الإدارة تضيفك من الإعدادات.'); }
    $('#login').classList.add('hidden');
    try { await loadAll(); } catch (e) { toast(errMsg(e), true); }
    $('#loading').classList.add('hidden'); $('#app').classList.remove('hidden');
    subscribe(); render();
  }

  async function fetchAll(table, sel, order) {
    var out = [], from = 0, step = 1000;
    for (;;) {
      var q = sb.from(table).select(sel || '*').range(from, from + step - 1);
      if (order) q = q.order(order, { ascending: true });
      var r = await q; if (r.error) throw r.error;
      out = out.concat(r.data); if (r.data.length < step) break; from += step;
    }
    return out;
  }
  async function loadAll() {
    var res = await Promise.all([
      sb.from('rehab_settings').select('*').eq('id', 1).maybeSingle(),
      fetchAll('rehab_day_overrides', '*', 'day'),
      fetchAll('rehab_therapists', '*', 'sort'),
      fetchAll('rehab_patients', '*', 'id'),
      fetchAll('rehab_plans', '*', 'id'),
      fetchAll('rehab_sessions', '*', 'id'),
      fetchAll('rehab_payments', '*', 'id')
    ]);
    if (res[0].error) throw res[0].error;
    S.settings = res[0].data;
    S.settings.work_days = (S.settings.work_days || []).map(Number);
    S.overrides = {}; res[1].forEach(function (o) { S.overrides[o.day] = o; });
    S.therapists = res[2]; S.patients = res[3].reverse(); S.plans = res[4].reverse(); S.payments = res[6];
    S.sessions = res[5].map(function (s) { s.start_time = E.hm(s.start_time); return s; });
    byId = { p: {}, plan: {}, t: {} };
    S.patients.forEach(function (p) { byId.p[p.id] = p; });
    S.plans.forEach(function (p) { byId.plan[p.id] = p; });
    S.therapists.forEach(function (t) { byId.t[t.id] = t; });
  }
  async function refresh() { try { await loadAll(); render(); } catch (e) { toast(errMsg(e), true); } }

  var rt, chan;
  function subscribe() {
    if (chan) return;
    chan = sb.channel('rehab-live');
    ['rehab_sessions', 'rehab_plans', 'rehab_patients', 'rehab_day_overrides'].forEach(function (t) {
      chan.on('postgres_changes', { event: '*', schema: 'public', table: t }, function () { clearTimeout(rt); rt = setTimeout(refresh, 700); });
    });
    chan.subscribe(function (st) { S.live = st === 'SUBSCRIBED'; var l = $('#liveDot'); if (l) l.className = 'live' + (S.live ? '' : ' off'); });
  }

  /* ================= الهيكل والتنقل ================= */
  var VIEWS = [
    ['today', 'اليوم', 'today'], ['calendar', 'التقويم والسعة', 'cal'], ['patients', 'المراجعين', 'users'],
    ['plans', 'الخطط والجلسات', 'plan'], ['reports', 'التقارير', 'chart'], ['settings', 'الإعدادات', 'gear']
  ];
  function render() {
    var vis = VIEWS.filter(function (v) { return v[0] !== 'settings' || isMgr(); });
    var todayCount = S.sessions.filter(function (s) { return s.session_date === E.today() && s.status !== 'CANCELLED'; }).length;
    $('#nav').innerHTML = vis.map(function (v) {
      return '<button data-act="nav" data-v="' + v[0] + '" class="' + (S.view === v[0] ? 'on' : '') + '">' + ic(v[2]) + '<span>' + v[1] + '</span>' +
        (v[0] === 'today' && todayCount ? '<span class="badge">' + todayCount + '</span>' : '') + '</button>';
    }).join('');
    $('#mnav').innerHTML = vis.map(function (v) {
      return '<button data-act="nav" data-v="' + v[0] + '" class="' + (S.view === v[0] ? 'on' : '') + '">' + ic(v[2]) + '<span>' + v[1].split(' ')[0] + '</span></button>';
    }).join('');
    $('#me').innerHTML = '<b>' + esc(S.me.full_name) + '</b><span>' + ROLE_AR[S.role] + '</span><button class="btn light sm" data-act="logout">' + ic('out', 's') + ' خروج</button>';
    $('#centerName').textContent = S.settings.center_name;
    var fn = { today: vToday, calendar: vCalendar, patients: vPatients, plans: vPlans, reports: vReports, settings: vSettings }[S.view] || vToday;
    $('#view').innerHTML = fn();
    if (S.view === 'settings') loadStaff();
  }
  function topbar(title, sub, extra) {
    return '<div class="topbar"><div><h1>' + title + '</h1><div class="sub">' + (sub || '') + '</div></div><div class="grow"></div>' +
      '<span id="liveDot" class="live' + (S.live ? '' : ' off') + '">مباشر</span>' + (extra || '') +
      (canBook() ? '<button class="btn green" data-act="new-plan">' + ic('plus') + ' حجز خطة</button>' : '') +
      '<button class="btn ghost icon monly" data-act="logout" title="خروج">' + ic('out') + '</button></div>';
  }

  /* ================= مساعدات البيانات ================= */
  function planSessions(pid) { return S.sessions.filter(function (s) { return s.plan_id === pid; }).sort(function (a, b) { return a.session_no - b.session_no; }); }
  function patientPlans(pid) { return S.plans.filter(function (p) { return p.patient_id === pid; }); }
  function doneCount(pid) { return planSessions(pid).filter(function (s) { return s.status === 'COMPLETED'; }).length; }
  function nextSession(pid) {
    var t = E.today();
    return planSessions(pid).filter(function (s) { return (s.status === 'SCHEDULED' || s.status === 'RESCHEDULED') && s.session_date >= t; })
      .sort(function (a, b) { return (a.session_date + a.start_time).localeCompare(b.session_date + b.start_time); })[0];
  }
  function dayList(date) {
    return S.sessions.filter(function (s) { return s.session_date === date; })
      .sort(function (a, b) { return a.start_time.localeCompare(b.start_time) || a.id - b.id; });
  }
  function therapistName(id) { return id && byId.t[id] ? byId.t[id].name : ''; }
  function info(date) { return E.dayInfo(date, S.sessions, S.overrides, S.settings); }

  /* ================= اليوم ================= */
  function vToday() {
    var d = S.day, list = dayList(d), inf = info(d), now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
    var done = list.filter(function (s) { return s.status === 'COMPLETED'; }).length;
    var ns = list.filter(function (s) { return s.status === 'NO_SHOW'; }).length;
    var left = list.filter(function (s) { return s.status === 'SCHEDULED' || s.status === 'RESCHEDULED'; }).length;
    var slots = E.slotsOf(S.settings);
    list.forEach(function (s) { if (slots.indexOf(s.start_time) < 0) slots.push(s.start_time); });
    slots.sort();
    var len = +S.settings.slot_minutes;
    var tl = !inf.working && !list.length ? '<div class="empty">' + ic('cal') + '<br>هذا اليوم عطلة' + (inf.notes ? ': ' + esc(inf.notes) : '') + '</div>' :
      slots.map(function (t) {
        var ss = list.filter(function (s) { return s.start_time === t && s.status !== 'CANCELLED'; });
        var isNow = d === E.today() && nowMin >= E.toMin(t) && nowMin < E.toMin(t) + len;
        return '<div class="slot' + (isNow ? ' now' : '') + '"><div class="t">' + E.fmtTime(t) + '<small>' + ss.length + ' / ' + S.settings.slot_capacity + '</small></div><div class="list">' +
          (ss.length ? ss.map(sessRow).join('') : '<div class="free">متاح' + (canBook() ? '' : '') + '</div>') + '</div></div>';
      }).join('');

    var tom = E.addDays(d, 1), tomList = dayList(tom).filter(function (s) { return s.status === 'SCHEDULED' || s.status === 'RESCHEDULED'; });
    var rem = tomList.length ? tomList.map(function (s) {
      var p = byId.p[s.patient_id] || {};
      return '<div class="pv"><span class="no">' + s.session_no + '</span><div class="grow"><b>' + esc(p.full_name) + '</b><div class="small muted">' + E.fmtTime(s.start_time) + '</div></div>' +
        (s.reminded_at ? '<span class="chip green">' + ic('check', 's') + ' انرسل</span>' : '') +
        '<button class="btn wa sm" data-act="wa-remind" data-id="' + s.id + '">' + ic('wa', 's') + ' تذكير</button></div>';
    }).join('') : '<div class="empty small">ما كو جلسات باليوم اللي بعده</div>';

    var debts = S.plans.filter(function (p) { return p.status !== 'CANCELLED' && p.total_price > p.paid_amount; })
      .sort(function (a, b) { return (b.total_price - b.paid_amount) - (a.total_price - a.paid_amount); }).slice(0, 6);

    return topbar('جدول ' + (d === E.today() ? 'اليوم' : E.fmtDateLong(d)), E.fmtDateLong(d) + ' · ' + E.fmtDate(d),
      '<div class="row"><button class="btn ghost icon" data-act="day-shift" data-n="-1" title="اليوم السابق">' + ic('right') + '</button>' +
      '<input type="date" class="in" style="width:auto" value="' + d + '" data-change="day-pick">' +
      '<button class="btn ghost icon" data-act="day-shift" data-n="1" title="اليوم التالي">' + ic('left') + '</button>' +
      (d !== E.today() ? '<button class="btn ghost sm" data-act="day-today">اليوم</button>' : '') + '</div>') +
      '<div class="kpis">' +
      kpi(list.filter(function (s) { return s.status !== 'CANCELLED'; }).length, 'جلسات اليوم', 'var(--blue)') +
      kpi(done, 'حضروا', 'var(--green)') + kpi(ns, 'غياب', 'var(--red)') + kpi(left, 'باقي', 'var(--teal)') +
      kpi(inf.working ? inf.pct + '%' : 'عطلة', 'الإشغال (' + inf.booked + '/' + inf.max + ')', 'var(--amber)') + '</div>' +
      '<div class="split"><div class="card"><h3>' + ic('clock') + ' المواعيد حسب الساعة</h3><div class="timeline">' + tl + '</div></div>' +
      '<div class="grid"><div class="card"><h3>' + ic('bell') + ' تذكير مواعيد ' + E.fmtDateLong(tom) + '</h3>' +
      (tomList.length > 1 ? '<div class="small muted" style="margin-bottom:6px">كل زر يفتح محادثة المراجع برسالة جاهزة</div>' : '') + rem + '</div>' +
      '<div class="card"><h3>' + ic('money') + ' مبالغ باقية</h3>' + (debts.length ? debts.map(function (p) {
        var pt = byId.p[p.patient_id] || {};
        return '<div class="pv"><div class="grow"><b data-act="patient" data-id="' + pt.id + '" style="cursor:pointer">' + esc(pt.full_name) + '</b><div class="small muted">' + esc(pt.card_no) + '</div></div><b class="num" style="color:var(--red)">' + money(p.total_price - p.paid_amount) + '</b>' +
          (canBook() ? '<button class="btn ghost sm" data-act="plan-pay" data-id="' + p.id + '">دفعة</button>' : '') + '</div>';
      }).join('') : '<div class="empty small">كل الخطط مسددة</div>') + '</div></div></div>';
  }
  function kpi(v, l, c) { return '<div class="kpi" style="--c:' + c + '"><b>' + v + '</b><span>' + l + '</span></div>'; }
  function sessRow(s) {
    var p = byId.p[s.patient_id] || {}, plan = byId.plan[s.plan_id] || {};
    var th = therapistName(s.therapist_id);
    var acts = '';
    if (s.status === 'SCHEDULED' || s.status === 'RESCHEDULED') {
      acts = '<button class="btn green sm" data-act="st" data-id="' + s.id + '" data-s="COMPLETED">' + ic('check', 's') + ' حضر</button>' +
        '<button class="btn red sm" data-act="st" data-id="' + s.id + '" data-s="NO_SHOW">غياب</button>';
    } else {
      acts = chip(STATUS, s.status);
    }
    acts += '<button class="btn ghost sm icon" title="خيارات" data-act="sess" data-id="' + s.id + '">' + ic('edit', 's') + '</button>' +
      '<button class="btn ghost sm icon" title="واتساب" data-act="wa-chat" data-id="' + p.id + '">' + ic('wa', 's') + '</button>';
    return '<div class="sess ' + s.status + '"><div class="av">' + initial(p.full_name) + '</div><div class="who"><b data-act="patient" data-id="' + p.id + '">' + esc(p.full_name) + '</b>' +
      '<small>جلسة ' + s.session_no + ' من ' + (plan.total_sessions || '?') + ' · ' + esc(p.card_no) + (th ? ' · ' + esc(th) : '') + (s.is_override ? ' · مقعد إضافي' : '') + '</small></div><div class="acts">' + acts + '</div></div>';
  }

  /* ================= التقويم ================= */
  function vCalendar() {
    var ym = S.calMonth.split('-'), y = +ym[0], m = +ym[1] - 1;
    var first = new Date(y, m, 1), startDow = (first.getDay() + 1) % 7; // الأسبوع يبدي سبت
    var cells = [], start = E.addDays(E.ymd(first), -startDow);
    for (var i = 0; i < 42; i++) cells.push(E.addDays(start, i));
    if (E.parse(cells[35]).getMonth() !== m) cells = cells.slice(0, 35);
    var head = ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'].map(function (d) { return '<div class="dn">' + d + '</div>'; }).join('');
    var grid = cells.map(function (d) {
      var inf = info(d), out = E.parse(d).getMonth() !== m;
      return '<button class="d ' + inf.status + (out ? ' out' : '') + (d === S.calSel ? ' sel' : '') + (d === E.today() ? ' today' : '') + '" data-act="cal-day" data-d="' + d + '">' +
        '<span class="n">' + E.parse(d).getDate() + '</span><span class="c">' + (inf.working ? inf.booked + '/' + inf.max : 'عطلة') + '</span></button>';
    }).join('');
    return topbar('التقويم والسعة', 'اضغط على أي يوم حتى تشوف مواعيده بالساعة') +
      '<div class="split"><div class="card"><div class="cal-head"><button class="btn ghost icon" data-act="cal-m" data-n="-1">' + ic('right') + '</button>' +
      '<h3>' + E.MONTHS[m] + ' ' + y + '</h3><button class="btn ghost sm" data-act="cal-m" data-n="0">هذا الشهر</button><button class="btn ghost icon" data-act="cal-m" data-n="1">' + ic('left') + '</button></div>' +
      '<div class="cal">' + head + grid + '</div><div class="legend"><span><i style="background:#fff;border:1.5px solid var(--line)"></i>متاح</span><span><i style="background:var(--amberbg)"></i>قارب يمتلي (80%)</span><span><i style="background:var(--redbg)"></i>ممتلئ</span><span><i style="background:#e9eef4"></i>عطلة</span></div></div>' +
      dayPanel(S.calSel) + '</div>';
  }
  function dayPanel(d) {
    var inf = info(d), list = dayList(d).filter(function (s) { return s.status !== 'CANCELLED'; }), cap = +S.settings.slot_capacity;
    var slots = E.slotsOf(S.settings);
    var ctrl = isMgr() ? '<div class="row" style="margin:10px 0">' +
      '<button class="btn ' + (inf.working ? 'ghost' : 'blue') + ' sm" data-act="day-work" data-d="' + d + '">' + (inf.working ? 'تعيين عطلة' : 'تفعيل كيوم عمل') + '</button>' +
      (inf.working ? '<span class="small muted">السعة:</span><button class="btn ghost sm icon" data-act="day-cap" data-d="' + d + '" data-n="-1">−</button><b class="num">' + inf.max + '</b><button class="btn ghost sm icon" data-act="day-cap" data-d="' + d + '" data-n="1">+</button>' : '') +
      (S.overrides[d] ? '<button class="btn ghost sm" data-act="day-reset" data-d="' + d + '">رجوع للافتراضي</button>' : '') + '</div>' : '';
    var sg = inf.working ? '<div class="slotgrid">' + slots.map(function (t) {
      var n = inf.bySlot[t] || 0;
      return '<button class="' + (n >= cap ? 'full' : n ? 'part' : '') + '" data-act="cal-slot" data-t="' + t + '"><b>' + E.fmtTime(t) + '</b>' + n + ' / ' + cap + '</button>';
    }).join('') + '</div>' : '';
    return '<div class="card"><h3>' + ic('cal') + ' ' + E.fmtDateLong(d) + '</h3>' +
      '<div class="row"><span class="chip ' + ({ free: 'green', near: 'amber', full: 'red', holiday: '' })[inf.status] + '">' + ({ free: 'متاح', near: 'قارب يمتلي', full: 'ممتلئ', holiday: 'عطلة' })[inf.status] + '</span>' +
      '<span class="small muted">محجوز ' + inf.booked + ' من ' + inf.max + '</span>' + (inf.notes ? '<span class="chip aqua">' + esc(inf.notes) + '</span>' : '') + '</div>' +
      (inf.working ? '<div class="bar" style="margin:10px 0"><i style="width:' + Math.min(100, inf.pct) + '%"></i></div>' : '') + ctrl + sg +
      '<div style="margin-top:14px" class="list-rows">' + (list.length ? list.map(function (s) {
        var p = byId.p[s.patient_id] || {};
        return '<div class="pv"><span class="chip navy">' + E.fmtTime(s.start_time) + '</span><div class="grow"><b data-act="patient" data-id="' + p.id + '" style="cursor:pointer">' + esc(p.full_name) + '</b><div class="small muted">جلسة ' + s.session_no + ' · ' + esc(p.phone) + '</div></div>' + chip(STATUS, s.status) +
          '<button class="btn ghost sm icon" data-act="sess" data-id="' + s.id + '">' + ic('edit', 's') + '</button></div>';
      }).join('') : '<div class="empty small">ما كو مواعيد بهذا اليوم</div>') + '</div>' +
      (S.view === 'calendar' ? '<button class="btn ghost block" style="margin-top:12px" data-act="goto-day" data-d="' + d + '">فتح جدول هذا اليوم</button>' : '') + '</div>';
  }

  /* ================= المراجعين ================= */
  function matchPatient(p, q) {
    if (!q) return true; q = q.trim().toLowerCase();
    var qd = WA.normPhone(q);
    return p.full_name.toLowerCase().indexOf(q) >= 0 || (p.card_no || '').toLowerCase().indexOf(q) >= 0 ||
      (qd.length >= 4 && (p.phone || '').indexOf(qd.replace(/^0/, '')) >= 0) || (p.diagnosis || '').toLowerCase().indexOf(q) >= 0;
  }
  function vPatients() {
    var list = S.patients.filter(function (p) { return matchPatient(p, S.pq); });
    return topbar('المراجعين', S.patients.length + ' مراجع مسجّل', canBook() ? '<button class="btn blue" data-act="new-patient">' + ic('plus') + ' مراجع جديد</button>' : '') +
      '<div class="card" style="margin-bottom:14px"><div class="row"><div style="position:relative;flex:1"><input class="in" id="pq" placeholder="ابحث بالاسم أو رقم الهاتف أو رقم البطاقة أو التشخيص" value="' + esc(S.pq) + '" data-input="pq"></div></div></div>' +
      '<div class="list-rows" id="plist">' + patientRows(list) + '</div>';
  }
  function patientRows(list) {
    if (!list.length) return '<div class="card empty">' + (S.pq ? 'ما كو نتيجة للبحث' : 'ما كو مراجعين بعد. سجّل أول مراجع من زر «مراجع جديد».') + '</div>';
    return list.slice(0, 200).map(function (p) {
      var act = patientPlans(p.id).filter(function (x) { return x.status === 'ACTIVE'; })[0];
      var nx = act ? nextSession(act.id) : null;
      var prog = act ? '<div style="width:140px"><div class="small muted">' + doneCount(act.id) + ' / ' + act.total_sessions + ' جلسة</div><div class="bar"><i style="width:' + Math.round(doneCount(act.id) / act.total_sessions * 100) + '%"></i></div></div>' : '<span class="chip">بدون خطة نشطة</span>';
      return '<div class="prow" data-act="patient" data-id="' + p.id + '"><div class="av">' + initial(p.full_name) + '</div><div class="who"><b>' + esc(p.full_name) + '</b>' +
        '<span class="small muted"><span class="num">' + esc(p.card_no) + '</span> · <span class="num">' + esc(p.phone) + '</span>' + (p.diagnosis ? ' · ' + esc(p.diagnosis) : '') + '</span>' +
        (nx ? '<div class="small" style="color:var(--green)">الموعد الجاي: ' + E.fmtDateLong(nx.session_date) + ' ' + E.fmtTime(nx.start_time) + '</div>' : '') + '</div>' + prog + '</div>';
    }).join('');
  }

  function patientForm(p) {
    p = p || {};
    return '<form id="pform"><label class="f"><span>الاسم الكامل <i>*</i></span><input class="in" name="full_name" required minlength="3" maxlength="80" value="' + esc(p.full_name) + '" placeholder="الاسم الثلاثي"></label>' +
      '<div class="grid g2" style="gap:0 12px"><label class="f"><span>رقم الهاتف (واتساب) <i>*</i></span><input class="in num" style="width:100%;text-align:right" name="phone" inputmode="tel" required value="' + esc(p.phone) + '" placeholder="07XXXXXXXXX"><div class="hint" id="phHint">إجباري — عليه تنرسل المواعيد بالواتساب</div></label>' +
      '<label class="f"><span>رقم ثاني (اختياري)</span><input class="in num" style="width:100%;text-align:right" name="phone2" inputmode="tel" value="' + esc(p.phone2) + '" placeholder="07XXXXXXXXX"></label>' +
      '<label class="f"><span>العمر</span><input class="in" name="age" type="number" min="0" max="120" value="' + esc(p.age) + '"></label>' +
      '<label class="f"><span>الجنس</span><select class="in" name="gender"><option value="">—</option><option value="m"' + (p.gender === 'm' ? ' selected' : '') + '>ذكر</option><option value="f"' + (p.gender === 'f' ? ' selected' : '') + '>أنثى</option></select></label></div>' +
      '<label class="f"><span>التشخيص / سبب التأهيل</span><input class="in" name="diagnosis" maxlength="200" value="' + esc(p.diagnosis) + '" placeholder="مثال: خشونة ركبة، ما بعد كسر، ديسك قطني"></label>' +
      '<label class="f"><span>الطبيب المحوِّل</span><input class="in" name="referred_by" maxlength="80" value="' + esc(p.referred_by) + '" placeholder="مثال: د. أحمد شهاب"></label>' +
      '<label class="f"><span>ملاحظات</span><textarea class="in" name="notes" maxlength="500">' + esc(p.notes) + '</textarea></label></form>';
  }
  function openPatientForm(p, after) {
    var w = openModal(patientForm(p), { title: p ? 'تعديل بيانات المراجع' : 'مراجع جديد', foot: '<button class="btn ghost" data-close>إلغاء</button><button class="btn green" id="psave">' + ic('check') + ' حفظ</button>' });
    var ph = w.querySelector('[name=phone]'), hint = w.querySelector('#phHint');
    ph.addEventListener('input', function () {
      var n = WA.normPhone(ph.value), dup = S.patients.filter(function (x) { return x.phone === n && (!p || x.id !== p.id); })[0];
      ph.classList.toggle('bad', ph.value && !WA.validPhone(n));
      hint.className = 'hint' + (dup ? ' bad' : '');
      hint.innerHTML = dup ? 'هذا الرقم مسجّل باسم: <b>' + esc(dup.full_name) + '</b> (' + esc(dup.card_no) + ')' : (ph.value && !WA.validPhone(n) ? 'لازم 11 رقم ويبدي بـ 07' : 'إجباري — عليه تنرسل المواعيد بالواتساب');
    });
    w.querySelector('#psave').onclick = async function () {
      var f = w.querySelector('#pform'), fd = new FormData(f), o = {};
      fd.forEach(function (v, k) { o[k] = String(v).trim() || null; });
      o.phone = WA.normPhone(o.phone); o.phone2 = o.phone2 ? WA.normPhone(o.phone2) : null;
      o.age = o.age ? +o.age : null;
      if (!o.full_name || o.full_name.length < 3) return toast('اكتب اسم المراجع', true);
      if (!WA.validPhone(o.phone)) { ph.classList.add('bad'); ph.focus(); return toast('رقم الهاتف إجباري (11 رقم يبدي بـ 07)', true); }
      if (o.phone2 && !WA.validPhone(o.phone2)) return toast('الرقم الثاني غير صحيح', true);
      this.disabled = true;
      var r = p ? await sb.from('rehab_patients').update(o).eq('id', p.id).select().single() : await sb.from('rehab_patients').insert(o).select().single();
      this.disabled = false;
      if (r.error) return toast(errMsg(r.error), true);
      closeModal(w); toast(p ? 'تم الحفظ' : 'تم تسجيل المراجع — رقم البطاقة ' + r.data.card_no);
      await loadAll(); render();
      if (after) after(r.data); else if (!p) openPatient(r.data.id);
      else if ($('#drawer')) openPatient(p.id);
    };
  }

  function closeDrawer() { var d = $('#drawer'); if (d) d.remove(); }
  function openPatient(id) {
    var p = byId.p[id]; if (!p) return;
    closeDrawer();
    var plans = patientPlans(id);
    var d = document.createElement('div'); d.className = 'drawer'; d.id = 'drawer';
    d.innerHTML = '<div class="drawer-p"><div class="dhead"><button class="btn light icon x" data-act="close-drawer">' + ic('x') + '</button>' +
      '<div class="row" style="gap:14px"><div class="av">' + initial(p.full_name) + '</div><div><h2 style="font-size:21px">' + esc(p.full_name) + '</h2>' +
      '<div class="row" style="margin-top:4px"><span class="chip" style="background:var(--yellow);color:#111">' + esc(p.card_no) + '</span><span class="num" style="opacity:.9">' + esc(p.phone) + '</span></div></div></div>' +
      '<div class="row" style="margin-top:14px">' + (canBook() ? '<button class="btn green sm" data-act="new-plan" data-pid="' + id + '">' + ic('plus', 's') + ' خطة جديدة</button>' : '') +
      '<button class="btn light sm" data-act="card" data-pid="' + id + '">' + ic('card', 's') + ' البطاقة</button>' +
      '<button class="btn light sm" data-act="wa-chat" data-id="' + id + '">' + ic('wa', 's') + ' واتساب</button>' +
      '<a class="btn light sm" href="tel:' + esc(p.phone) + '">' + ic('phone', 's') + ' اتصال</a>' +
      (canBook() ? '<button class="btn light sm" data-act="edit-patient" data-id="' + id + '">' + ic('edit', 's') + ' تعديل</button>' : '') + '</div></div>' +
      '<div style="padding:16px" class="grid"><div class="card"><div class="grid g2" style="gap:6px 14px;font-size:14px">' +
      field('العمر', p.age) + field('الجنس', p.gender === 'm' ? 'ذكر' : p.gender === 'f' ? 'أنثى' : '') + field('التشخيص', p.diagnosis) + field('الطبيب المحوِّل', p.referred_by) +
      field('رقم ثاني', p.phone2) + field('تاريخ التسجيل', E.fmtDate(p.created_at.slice(0, 10))) + '</div>' + (p.notes ? '<div class="alert blue" style="margin-top:10px">' + esc(p.notes) + '</div>' : '') + '</div>' +
      (plans.length ? plans.map(planCard).join('') : '<div class="card empty">ما عنده خطط بعد</div>') + '</div></div>';
    d.addEventListener('mousedown', function (e) { if (e.target === d) closeDrawer(); });
    document.body.appendChild(d);
  }
  function field(l, v) { return '<div><div class="small muted">' + l + '</div><b>' + (v ? esc(v) : '—') + '</b></div>'; }

  /* ================= الخطط ================= */
  function planCard(pl) {
    var p = byId.p[pl.patient_id] || {}, ss = planSessions(pl.id), done = ss.filter(function (s) { return s.status === 'COMPLETED'; }).length;
    var nx = nextSession(pl.id), pct = Math.round(done / pl.total_sessions * 100), rest = pl.total_price - pl.paid_amount;
    var th = therapistName(pl.therapist_id);
    return '<div class="plan"><div class="plan-h"><div class="who"><b data-act="patient" data-id="' + p.id + '">' + esc(p.full_name) + '</b>' +
      '<div class="small muted"><span class="num">' + esc(p.card_no) + '</span> · ' + esc(pl.title || p.diagnosis || 'خطة تأهيل') + (th ? ' · ' + esc(th) : '') + '</div>' +
      '<div class="row" style="margin-top:6px">' + chip(PSTATUS, pl.status) + '<span class="chip aqua">' + E.PATTERNS[pl.pattern].label.replace('أيام أختارها', pl.days.map(function (x) { return E.DAYS[x]; }).join(' · ')) + '</span><span class="chip">الساعة ' + E.fmtTime(pl.pref_time) + '</span></div></div>' +
      '<div style="min-width:170px"><div class="row between small"><span>الإنجاز</span><b>' + done + ' / ' + pl.total_sessions + '</b></div><div class="bar"><i style="width:' + pct + '%"></i></div>' +
      '<div class="row between small" style="margin-top:6px"><span>المدفوع</span><b class="num">' + money(pl.paid_amount) + '</b></div>' +
      (rest > 0 ? '<div class="row between small" style="color:var(--red)"><span>الباقي</span><b class="num">' + money(rest) + '</b></div>' : (pl.total_price ? '<div class="small" style="color:var(--green)">مسددة بالكامل</div>' : '')) + '</div></div>' +
      '<div class="plan-b">' + (nx ? '<div class="small">الجلسة الجاية: <b>' + E.fmtDateLong(nx.session_date) + ' — ' + E.fmtTime(nx.start_time) + '</b></div>' : '') +
      '<div class="sessmini">' + ss.map(function (s) {
        return '<div class="sm ' + s.status + (nx && nx.id === s.id ? ' next' : '') + '" data-act="sess" data-id="' + s.id + '"><span class="no">' + s.session_no + '</span><b>' + E.DAYS[E.dow(s.session_date)] + ' ' + E.fmtDate(s.session_date) + '</b>' +
          '<span class="t">' + E.fmtTime(s.start_time) + '</span> ' + (s.status !== 'SCHEDULED' ? '<span class="small">· ' + STATUS[s.status][0] + '</span>' : '') + '</div>';
      }).join('') + '</div>' + (pl.notes ? '<div class="small muted" style="margin-top:8px">' + esc(pl.notes) + '</div>' : '') + '</div>' +
      '<div class="plan-f"><button class="btn ghost sm" data-act="card" data-pid="' + p.id + '" data-plan="' + pl.id + '">' + ic('card', 's') + ' البطاقة</button>' +
      '<button class="btn wa sm" data-act="wa-plan" data-id="' + pl.id + '">' + ic('wa', 's') + ' إرسال المواعيد</button>' +
      (canBook() && pl.status === 'ACTIVE' && nx ? '<button class="btn ghost sm" data-act="shift" data-id="' + pl.id + '" data-n="' + nx.session_no + '">' + ic('move', 's') + ' ترحيل الباقي</button>' : '') +
      (canBook() && rest > 0 ? '<button class="btn ghost sm" data-act="plan-pay" data-id="' + pl.id + '">' + ic('money', 's') + ' دفعة</button>' : '') +
      (canBook() ? '<button class="btn ghost sm" data-act="plan-more" data-id="' + pl.id + '">المزيد</button>' : '') + '</div></div>';
  }
  function vPlans() {
    var f = S.planFilter, q = S.planQ;
    var list = S.plans.filter(function (pl) {
      if (f !== 'ALL' && (f === 'OTHER' ? ['SUSPENDED', 'CANCELLED'].indexOf(pl.status) < 0 : pl.status !== f)) return false;
      return matchPatient(byId.p[pl.patient_id] || { full_name: '' }, q) || (pl.title || '').indexOf(q) >= 0;
    });
    var cnt = function (k) { return S.plans.filter(function (p) { return k === 'ALL' || (k === 'OTHER' ? ['SUSPENDED', 'CANCELLED'].indexOf(p.status) >= 0 : p.status === k); }).length; };
    return topbar('الخطط والجلسات', 'كل خطة بجلساتها: التاريخ واليوم والساعة') +
      '<div class="card" style="margin-bottom:14px"><div class="row"><div class="seg">' +
      [['ACTIVE', 'نشطة'], ['COMPLETED', 'مكتملة'], ['OTHER', 'معلّقة / ملغاة'], ['ALL', 'الكل']].map(function (x) {
        return '<button class="' + (f === x[0] ? 'on' : '') + '" data-act="plan-filter" data-f="' + x[0] + '">' + x[1] + ' (' + cnt(x[0]) + ')</button>';
      }).join('') + '</div><input class="in" style="flex:1;min-width:200px" placeholder="بحث بالاسم أو الرقم أو البطاقة" value="' + esc(q) + '" data-input="planq"></div></div>' +
      '<div class="grid" id="planList">' + (list.length ? list.slice(0, 80).map(planCard).join('') : '<div class="card empty">ما كو خطط هنا</div>') + '</div>';
  }

  /* ---------- نافذة حجز خطة ---------- */
  function openPlanModal(pid) {
    var st = S.settings, slots = E.slotsOf(st);
    var pm = { pid: pid || null, total: 10, pattern: 'SAT_MON_WED', custom: [6, 1, 3], start: E.today(), time: slots[Math.floor(slots.length / 2)] || slots[0],
      therapist: '', price: st.default_price, totalPrice: null, payMode: 'none', paid: 0, override: false, title: '', notes: '', q: '' };
    var w = openModal('<div class="pm-grid"><div id="pmForm"></div><div id="pmPrev"></div></div>',
      { title: 'حجز خطة علاج طبيعي', wide: true, nofocus: true, foot: '<button class="btn ghost" data-close>إلغاء</button><button class="btn green" id="pmOk">' + ic('check') + ' تأكيد وحجز الجلسات</button>' });
    var result = null;

    function days() { return pm.pattern === 'CUSTOM' ? pm.custom : E.PATTERNS[pm.pattern].days; }
    function total() { return pm.totalPrice != null ? pm.totalPrice : pm.price * pm.total; }
    function form() {
      var p = pm.pid ? byId.p[pm.pid] : null;
      var pick = p ? '<div class="pv" style="background:var(--aquabg);border-radius:14px;padding:10px 12px;border:0"><div class="grow"><b>' + esc(p.full_name) + '</b><div class="small muted">' + esc(p.card_no) + ' · ' + esc(p.phone) + '</div></div><button class="btn ghost sm" data-pm="unpick">تغيير</button></div>' :
        '<div class="row"><input class="in" style="flex:1" id="pmq" placeholder="ابحث عن المراجع بالاسم أو الرقم" value="' + esc(pm.q) + '"><button class="btn blue sm" data-pm="newp">' + ic('plus', 's') + ' مراجع جديد</button></div><div id="pmRes" class="list-rows" style="margin-top:6px"></div>';
      return '<label class="f"><span>المراجع <i>*</i></span>' + pick + '</label>' +
        '<label class="f"><span>عنوان الخطة / الحالة</span><input class="in" id="pmTitle" maxlength="120" value="' + esc(pm.title) + '" placeholder="مثال: تأهيل ركبة بعد عملية"></label>' +
        '<label class="f"><span>عدد الجلسات</span><div class="row"><div class="seg">' + [6, 10, 12, 15, 20].map(function (n) { return '<button class="' + (pm.total === n ? 'on' : '') + '" data-pm="total" data-v="' + n + '">' + n + '</button>'; }).join('') + '</div>' +
        '<input class="in" type="number" min="1" max="100" style="width:90px" id="pmTotal" value="' + pm.total + '"></div></label>' +
        '<label class="f"><span>أيام الجلسات</span><div class="seg">' + Object.keys(E.PATTERNS).map(function (k) { return '<button class="' + (pm.pattern === k ? 'on' : '') + '" data-pm="pattern" data-v="' + k + '">' + E.PATTERNS[k].label + '</button>'; }).join('') + '</div>' +
        (pm.pattern === 'CUSTOM' ? '<div class="seg" style="margin-top:8px">' + [6, 0, 1, 2, 3, 4, 5].map(function (d) { var off = st.work_days.indexOf(d) < 0; return '<button class="' + (pm.custom.indexOf(d) >= 0 ? 'on' : '') + '" data-pm="day" data-v="' + d + '"' + (off ? ' title="يوم عطلة"' : '') + '>' + E.DAYS[d] + '</button>'; }).join('') + '</div>' : '') + '</label>' +
        '<div class="grid g2" style="gap:0 12px"><label class="f"><span>تاريخ أول جلسة</span><input class="in" type="date" id="pmStart" value="' + pm.start + '"></label>' +
        '<label class="f"><span>الأخصائي</span><select class="in" id="pmTher"><option value="">— بدون تحديد —</option>' + S.therapists.filter(function (t) { return t.active; }).map(function (t) { return '<option value="' + t.id + '"' + (String(pm.therapist) === String(t.id) ? ' selected' : '') + '>' + esc(t.name) + '</option>'; }).join('') + '</select></label></div>' +
        '<label class="f"><span>الساعة المفضلة للمراجع</span><div class="slotgrid">' + slots.map(function (t) { return '<button class="' + (pm.time === t ? 'on' : '') + '" data-pm="time" data-v="' + t + '"><b>' + E.fmtTime(t) + '</b></button>'; }).join('') + '</div>' +
        '<div class="hint">إذا الساعة ممتلئة بيوم معين، يختار النظام أقرب ساعة فارغة بنفس اليوم ويأشرها بالمعاينة.</div></label>' +
        '<div class="card" style="background:#f8fbfe;box-shadow:none;margin-bottom:12px"><h3 style="font-size:15px">' + ic('money') + ' الحساب</h3><div class="grid g2" style="gap:0 12px">' +
        '<label class="f"><span>سعر الجلسة (د.ع)</span><input class="in" type="number" min="0" step="1000" id="pmPrice" value="' + pm.price + '" inputmode="numeric"></label>' +
        '<label class="f"><span>إجمالي الخطة (د.ع)</span><input class="in" type="number" min="0" step="1000" id="pmTotalPrice" value="' + total() + '" inputmode="numeric"><div class="hint">يتحسب تلقائياً، وتگدر تعدله إذا أكو خصم للباقة</div></label></div>' +
        '<div class="seg">' + [['none', 'آجل (بدون دفع)'], ['part', 'عربون / دفعة'], ['full', 'دفع كامل']].map(function (x) { return '<button class="' + (pm.payMode === x[0] ? 'on' : '') + '" data-pm="pay" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        (pm.payMode === 'part' ? '<label class="f" style="margin-top:10px"><span>المبلغ المدفوع</span><input class="in" type="number" min="0" step="1000" id="pmPaid" value="' + pm.paid + '"></label>' : '') + '</div>' +
        '<label class="f"><span>ملاحظات / البروتوكول</span><textarea class="in" id="pmNotes" maxlength="500">' + esc(pm.notes) + '</textarea></label>' +
        (isMgr() ? '<label class="switch"><input type="checkbox" id="pmOv"' + (pm.override ? ' checked' : '') + '> صلاحية المشرف: فتح مقعد إضافي بالأيام الممتلئة بدل ما يتخطاها</label>' : '');
    }
    function preview() {
      var html;
      try {
        if (!days().length) throw new Error('اختار يوم واحد على الأقل');
        result = E.distribute({ startDate: pm.start, total: pm.total, days: days(), time: pm.time, sessions: S.sessions, overrides: S.overrides, settings: st, allowOverride: pm.override });
        html = '<div class="row between" style="margin-bottom:8px"><b>معاينة المواعيد</b><span class="chip green">ينتهي ' + E.fmtDate(result.endDate) + '</span></div><div class="preview">' +
          result.items.map(function (it) {
            return '<div class="pv"><span class="no">' + it.no + '</span><div class="grow"><b>' + it.day + '</b> <span class="small muted num">' + E.fmtDate(it.date) + '</span></div>' +
              '<b style="color:var(--navy)">' + E.fmtTime(it.time) + '</b>' + (it.shifted ? '<span class="chip amber">ساعة بديلة</span>' : '') + (it.override ? '<span class="chip red">مقعد إضافي</span>' : '') + '</div>';
          }).join('') + '</div>' +
          (result.skipped.length ? '<div class="skip"><b>أيام تخطاها النظام (' + result.skipped.length + '):</b><br>' + result.skipped.slice(0, 8).map(function (s) { return s.day + ' ' + E.fmtDate(s.date) + ' — ' + esc(s.reason); }).join('<br>') + (result.skipped.length > 8 ? '<br>...' : '') + '</div>' : '') +
          '<div class="alert blue" style="margin-top:10px">الإجمالي <b class="num">' + money(total()) + '</b> · المدفوع <b class="num">' + money(paid()) + '</b></div>';
      } catch (e) { result = null; html = '<div class="alert red">' + esc(e.message) + '</div>'; }
      w.querySelector('#pmPrev').innerHTML = html;
    }
    function paid() { return pm.payMode === 'full' ? total() : pm.payMode === 'part' ? Math.min(+pm.paid || 0, total()) : 0; }
    function search() {
      var box = w.querySelector('#pmRes'); if (!box) return;
      var res = pm.q.trim() ? S.patients.filter(function (p) { return matchPatient(p, pm.q); }).slice(0, 6) : S.patients.slice(0, 5);
      box.innerHTML = res.map(function (p) { return '<div class="prow" style="padding:8px 10px" data-pm="pick" data-v="' + p.id + '"><div class="who"><b>' + esc(p.full_name) + '</b><div class="small muted">' + esc(p.card_no) + ' · ' + esc(p.phone) + '</div></div></div>'; }).join('') || '<div class="small muted">ما كو نتيجة — سجّله كمراجع جديد</div>';
    }
    function draw() { w.querySelector('#pmForm').innerHTML = form(); search(); preview(); }
    draw();

    w.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pm]'); if (!b) return; e.preventDefault();
      var k = b.dataset.pm, v = b.dataset.v;
      if (k === 'total') pm.total = +v;
      else if (k === 'pattern') pm.pattern = v;
      else if (k === 'day') { v = +v; var i = pm.custom.indexOf(v); if (i >= 0) pm.custom.splice(i, 1); else pm.custom.push(v); }
      else if (k === 'time') pm.time = v;
      else if (k === 'pay') pm.payMode = v;
      else if (k === 'pick') { pm.pid = +v; if (!pm.title) pm.title = (byId.p[pm.pid] || {}).diagnosis || ''; }
      else if (k === 'unpick') pm.pid = null;
      else if (k === 'newp') return openPatientForm(null, function (p) { pm.pid = p.id; pm.title = p.diagnosis || ''; draw(); });
      draw();
    });
    w.addEventListener('input', function (e) {
      var id = e.target.id, v = e.target.value;
      if (id === 'pmq') { pm.q = v; return search(); }
      if (id === 'pmTitle') pm.title = v; if (id === 'pmNotes') pm.notes = v;
      if (id === 'pmTotal') { pm.total = Math.max(1, Math.min(100, +v || 1)); w.querySelectorAll('[data-pm=total]').forEach(function (x) { x.classList.toggle('on', +x.dataset.v === pm.total); }); if (pm.totalPrice == null) w.querySelector('#pmTotalPrice').value = total(); }
      if (id === 'pmPrice') { pm.price = +v || 0; pm.totalPrice = null; w.querySelector('#pmTotalPrice').value = total(); }
      if (id === 'pmTotalPrice') pm.totalPrice = +v || 0;
      if (id === 'pmPaid') pm.paid = +v || 0;
      if (['pmTotal', 'pmPrice', 'pmTotalPrice', 'pmPaid'].indexOf(id) >= 0) preview();
    });
    w.addEventListener('change', function (e) {
      var id = e.target.id;
      if (id === 'pmStart') { pm.start = e.target.value || E.today(); preview(); }
      if (id === 'pmTher') pm.therapist = e.target.value;
      if (id === 'pmOv') { pm.override = e.target.checked; preview(); }
    });
    w.querySelector('#pmOk').onclick = async function () {
      if (!pm.pid) return toast('اختار المراجع أولاً', true);
      if (!result) return toast('صحّح الأخطاء بالمعاينة', true);
      var btn = this; btn.disabled = true;
      var r = await sb.rpc('rehab_create_plan', {
        p_patient: pm.pid, p_title: pm.title, p_pattern: pm.pattern, p_days: days(), p_time: pm.time,
        p_therapist: pm.therapist ? +pm.therapist : null, p_price_per_session: pm.price, p_total_price: total(), p_paid: paid(),
        p_notes: pm.notes, p_sessions: result.items.map(function (it) { return { date: it.date, time: it.time }; }), p_override: pm.override
      });
      btn.disabled = false;
      if (r.error) { toast(errMsg(r.error), true); await loadAll(); preview(); return; }
      closeModal(w); await loadAll(); render();
      planDone(r.data);
    };
  }
  function planDone(planId) {
    var pl = byId.plan[planId], p = byId.p[pl.patient_id];
    var w = openModal('<div style="text-align:center;padding:8px 0"><div style="width:64px;height:64px;border-radius:50%;background:var(--greenbg);color:var(--green);display:grid;place-items:center;margin:0 auto 10px">' + ic('check') + '</div>' +
      '<h3 style="font-size:20px">تم حجز ' + pl.total_sessions + ' جلسات لـ ' + esc(p.full_name) + '</h3><p class="muted">أول جلسة: ' + E.fmtDateLong(planSessions(planId)[0].session_date) + ' — ' + E.fmtTime(planSessions(planId)[0].start_time) + '</p>' +
      '<div class="row" style="justify-content:center;margin-top:12px"><button class="btn blue" data-act="card" data-pid="' + p.id + '" data-plan="' + planId + '">' + ic('card') + ' إصدار البطاقة</button>' +
      '<button class="btn wa" data-act="wa-plan" data-id="' + planId + '">' + ic('wa') + ' إرسال المواعيد بالواتساب</button></div></div>', { title: 'تم الحجز', nofocus: true });
    w.addEventListener('click', function (e) { if (e.target.closest('[data-act]')) setTimeout(function () { closeModal(w); }, 50); });
  }

  /* ---------- خيارات الجلسة ---------- */
  function openSession(id) {
    var s = S.sessions.filter(function (x) { return x.id === id; })[0]; if (!s) return;
    var p = byId.p[s.patient_id], pl = byId.plan[s.plan_id];
    var b = function (st, label, cls) { return '<button class="btn ' + cls + ' sm" data-ss="' + st + '"' + (s.status === st ? ' disabled' : '') + '>' + label + '</button>'; };
    var w = openModal('<div class="row between"><div><b style="font-size:17px">' + esc(p.full_name) + '</b><div class="small muted">جلسة ' + s.session_no + ' من ' + pl.total_sessions + ' · ' + esc(p.card_no) + '</div></div>' + chip(STATUS, s.status) + '</div>' +
      '<div class="alert blue" style="margin:12px 0"><b>' + E.fmtDateLong(s.session_date) + '</b> — الساعة <b>' + E.fmtTime(s.start_time) + '</b>' +
      (s.moved_from_date ? '<div class="small">كانت: ' + E.fmtDate(s.moved_from_date) + ' ' + E.fmtTime(s.moved_from_time) + '</div>' : '') + '</div>' +
      '<div class="small muted" style="margin-bottom:6px">الحالة</div><div class="row">' + b('COMPLETED', 'حضر', 'green') + b('NO_SHOW', 'غياب', 'red') + b('SCHEDULED', 'مجدولة', 'ghost') + (canBook() ? b('CANCELLED', 'إلغاء الجلسة', 'ghost') : '') + '</div>' +
      '<label class="f" style="margin-top:12px"><span>ملاحظة الجلسة</span><textarea class="in" id="ssNote" maxlength="300">' + esc(s.notes) + '</textarea></label>' +
      '<div class="row">' + (canBook() && s.status !== 'COMPLETED' ? '<button class="btn blue sm" data-ss2="resched">' + ic('clock', 's') + ' تغيير الموعد</button><button class="btn ghost sm" data-ss2="shift">' + ic('move', 's') + ' ترحيل من هذه الجلسة</button>' : '') +
      '<button class="btn wa sm" data-ss2="remind">' + ic('wa', 's') + ' تذكير واتساب</button>' + (s.status === 'NO_SHOW' ? '<button class="btn wa sm" data-ss2="noshow">رسالة غياب</button>' : '') + '</div>',
      { title: 'الجلسة', nofocus: true, foot: '<button class="btn ghost" data-close>إغلاق</button><button class="btn green" id="ssSave">حفظ الملاحظة</button>' });
    w.addEventListener('click', async function (e) {
      var x = e.target.closest('[data-ss]'), y = e.target.closest('[data-ss2]');
      if (x) { closeModal(w); return setStatus(id, x.dataset.ss); }
      if (!y) return;
      var a = y.dataset.ss2; closeModal(w);
      if (a === 'resched') openResched(id);
      if (a === 'shift') openShift(s.plan_id, s.session_no);
      if (a === 'remind') sendReminder(id);
      if (a === 'noshow') WA.open(p.phone, WA.build('wa_noshow', { settings: S.settings, patient: p, session: s }));
    });
    w.querySelector('#ssSave').onclick = async function () {
      var r = await sb.from('rehab_sessions').update({ notes: w.querySelector('#ssNote').value.trim() || null }).eq('id', id);
      if (r.error) return toast(errMsg(r.error), true);
      closeModal(w); toast('تم الحفظ'); refresh();
    };
  }
  async function setStatus(id, st) {
    var r = await sb.from('rehab_sessions').update({ status: st }).eq('id', id);
    if (r.error) return toast(errMsg(r.error), true);
    var s = S.sessions.filter(function (x) { return x.id === id; })[0]; s.status = st;
    toast(st === 'COMPLETED' ? 'تم تسجيل الحضور' : st === 'NO_SHOW' ? 'تم تسجيل الغياب' : 'تم التحديث');
    await refresh();
    if (st === 'NO_SHOW' && canBook()) {
      var p = byId.p[s.patient_id];
      var w = openModal('<p>انسجل غياب <b>' + esc(p.full_name) + '</b>. شتريد تسوي؟</p><div class="row"><button class="btn wa" data-x="wa">' + ic('wa') + ' رسالة غياب</button><button class="btn blue" data-x="re">' + ic('clock') + ' موعد بديل</button><button class="btn ghost" data-x="sh">' + ic('move') + ' ترحيل باقي الخطة</button></div>', { title: 'غياب', nofocus: true });
      w.addEventListener('click', function (e) {
        var b = e.target.closest('[data-x]'); if (!b) return; closeModal(w);
        if (b.dataset.x === 'wa') WA.open(p.phone, WA.build('wa_noshow', { settings: S.settings, patient: p, session: s }));
        if (b.dataset.x === 're') openResched(id);
        if (b.dataset.x === 'sh') openShift(s.plan_id, s.session_no + 1);
      });
    }
  }

  /* ---------- إعادة جدولة جلسة ---------- */
  function openResched(id) {
    var s = S.sessions.filter(function (x) { return x.id === id; })[0], p = byId.p[s.patient_id], st = S.settings;
    var date = s.session_date < E.today() ? E.today() : s.session_date, time = s.start_time, ov = false;
    var w = openModal('<div class="alert blue">الموعد الحالي: <b>' + E.fmtDateLong(s.session_date) + ' — ' + E.fmtTime(s.start_time) + '</b></div>' +
      '<label class="f"><span>التاريخ الجديد</span><input class="in" type="date" id="rsD" value="' + date + '"></label><div id="rsBody"></div>' +
      (isMgr() ? '<label class="switch" style="margin-top:10px"><input type="checkbox" id="rsOv"> صلاحية المشرف: مقعد إضافي إذا ممتلئ</label>' : ''),
      { title: 'تغيير موعد جلسة ' + s.session_no + ' — ' + esc(p.full_name), nofocus: true, foot: '<button class="btn ghost" data-close>إلغاء</button><button class="btn green" id="rsOk">' + ic('check') + ' تأكيد الموعد الجديد</button>' });
    function draw() {
      var inf = E.dayInfo(date, S.sessions.filter(function (x) { return x.id !== id; }), S.overrides, st);
      var body;
      if (!inf.working) body = '<div class="alert red">هذا اليوم عطلة</div>';
      else body = '<div class="small muted" style="margin-bottom:6px">' + inf.day + ' · محجوز ' + inf.booked + ' من ' + inf.max + '</div><div class="slotgrid">' + E.slotsOf(st).map(function (t) {
        var n = inf.bySlot[t] || 0;
        return '<button class="' + (t === time ? 'on' : n >= inf.slotCap ? 'full' : n ? 'part' : '') + '" data-t="' + t + '"><b>' + E.fmtTime(t) + '</b>' + n + ' / ' + inf.slotCap + '</button>';
      }).join('') + '</div>';
      var chk = E.checkSlot(date, time, S.sessions, S.overrides, st, id);
      body += chk.ok ? '<div class="alert green">الموعد متاح</div>' : '<div class="alert red">' + esc(chk.reason) + (chk.full && isMgr() ? ' — فعّل صلاحية المشرف إذا تريد تجاوز' : '') + '</div>';
      w.querySelector('#rsBody').innerHTML = body;
    }
    draw();
    w.querySelector('#rsD').onchange = function () { date = this.value; draw(); };
    w.querySelector('#rsBody').addEventListener('click', function (e) { var b = e.target.closest('[data-t]'); if (b) { time = b.dataset.t; draw(); } });
    var ovEl = w.querySelector('#rsOv'); if (ovEl) ovEl.onchange = function () { ov = this.checked; };
    w.querySelector('#rsOk').onclick = async function () {
      var chk = E.checkSlot(date, time, S.sessions, S.overrides, st, id);
      if (!chk.ok && !(chk.full && ov)) return toast(chk.reason, true);
      this.disabled = true;
      var r = await sb.rpc('rehab_move_sessions', { p_moves: [{ id: id, date: date, time: time }], p_override: ov });
      this.disabled = false;
      if (r.error) return toast(errMsg(r.error), true);
      closeModal(w); await refresh(); toast('تم تغيير الموعد');
      askSendChange(p, [S.sessions.filter(function (x) { return x.id === id; })[0]]);
    };
  }
  function askSendChange(p, list) {
    var w = openModal('<p>تريد تبلّغ <b>' + esc(p.full_name) + '</b> بالموعد الجديد؟</p><div class="preview small" style="white-space:pre-line">' + esc(WA.scheduleLines(list)) + '</div>',
      { title: 'إبلاغ المراجع', nofocus: true, foot: '<button class="btn ghost" data-close>لا</button><button class="btn wa" id="acOk">' + ic('wa') + ' إرسال بالواتساب</button>' });
    w.querySelector('#acOk').onclick = function () { WA.open(p.phone, WA.build('wa_change', { settings: S.settings, patient: p, sessions: list })); closeModal(w); };
  }

  /* ---------- ترحيل باقي الجلسات ---------- */
  function openShift(planId, fromNo) {
    var pl = byId.plan[planId], p = byId.p[pl.patient_id], ss = planSessions(planId), st = S.settings;
    var o = { from: fromNo, start: E.today(), time: E.hm(pl.pref_time), days: pl.days.map(Number), ov: false }, res = null;
    var nos = ss.filter(function (s) { return s.status !== 'COMPLETED' && s.status !== 'CANCELLED'; }).map(function (s) { return s.session_no; });
    if (!nos.length) return toast('ما كو جلسات باقية للترحيل', true);
    if (nos.indexOf(o.from) < 0) o.from = nos[0];
    var w = openModal('<div class="grid g2" style="gap:0 12px"><label class="f"><span>ابدأ الترحيل من الجلسة</span><select class="in" id="shFrom">' + nos.map(function (n) { return '<option' + (n === o.from ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><span>من تاريخ</span><input class="in" type="date" id="shStart" value="' + o.start + '"></label></div>' +
      '<label class="f"><span>الأيام</span><div class="seg" id="shDays"></div></label><label class="f"><span>الساعة</span><div class="slotgrid" id="shTimes"></div></label>' +
      (isMgr() ? '<label class="switch"><input type="checkbox" id="shOv"> صلاحية المشرف: مقعد إضافي بالأيام الممتلئة</label>' : '') + '<div id="shPrev" style="margin-top:12px"></div>',
      { title: 'ترحيل جلسات ' + esc(p.full_name), wide: false, nofocus: true, foot: '<button class="btn ghost" data-close>إلغاء</button><button class="btn green" id="shOk">' + ic('move') + ' تأكيد الترحيل</button>' });
    function draw() {
      w.querySelector('#shDays').innerHTML = [6, 0, 1, 2, 3, 4, 5].map(function (d) { return '<button class="' + (o.days.indexOf(d) >= 0 ? 'on' : '') + '" data-d="' + d + '">' + E.DAYS[d] + '</button>'; }).join('');
      w.querySelector('#shTimes').innerHTML = E.slotsOf(st).map(function (t) { return '<button class="' + (o.time === t ? 'on' : '') + '" data-t="' + t + '"><b>' + E.fmtTime(t) + '</b></button>'; }).join('');
      var box = w.querySelector('#shPrev');
      try {
        res = E.shiftPlan({ planSessions: ss, fromNo: o.from, startDate: o.start, days: o.days, time: o.time, sessions: S.sessions, overrides: S.overrides, settings: st, allowOverride: o.ov });
        box.innerHTML = '<div class="preview">' + res.moves.map(function (m) {
          return '<div class="pv"><span class="no">' + m.no + '</span><div class="grow small"><span class="muted" style="text-decoration:line-through">' + E.fmtDate(m.oldDate) + ' ' + E.fmtTime(m.oldTime) + '</span><br><b>' + m.day + ' ' + E.fmtDate(m.date) + '</b></div><b class="t">' + E.fmtTime(m.time) + '</b>' + (m.override ? '<span class="chip red">إضافي</span>' : '') + '</div>';
        }).join('') + '</div>' + (res.skipped.length ? '<div class="skip">تخطى ' + res.skipped.length + ' يوم (عطل أو ممتلئة)</div>' : '');
      } catch (e) { res = null; box.innerHTML = '<div class="alert red">' + esc(e.message) + '</div>'; }
    }
    draw();
    w.addEventListener('click', function (e) {
      var d = e.target.closest('[data-d]'), t = e.target.closest('[data-t]');
      if (d) { var v = +d.dataset.d, i = o.days.indexOf(v); if (i >= 0) o.days.splice(i, 1); else o.days.push(v); draw(); }
      if (t) { o.time = t.dataset.t; draw(); }
    });
    w.addEventListener('change', function (e) {
      if (e.target.id === 'shFrom') o.from = +e.target.value;
      if (e.target.id === 'shStart') o.start = e.target.value || E.today();
      if (e.target.id === 'shOv') o.ov = e.target.checked;
      draw();
    });
    w.querySelector('#shOk').onclick = async function () {
      if (!res || !res.moves.length) return toast('ما كو شي للترحيل', true);
      this.disabled = true;
      var r = await sb.rpc('rehab_move_sessions', { p_moves: res.moves.map(function (m) { return { id: m.id, date: m.date, time: m.time }; }), p_override: o.ov });
      this.disabled = false;
      if (r.error) return toast(errMsg(r.error), true);
      closeModal(w); await refresh(); toast('تم ترحيل ' + res.moves.length + ' جلسة');
      askSendChange(p, planSessions(planId).filter(function (s) { return s.session_no >= o.from; }));
    };
  }

  /* ---------- الدفع وخيارات الخطة ---------- */
  function openPay(planId) {
    var pl = byId.plan[planId], p = byId.p[pl.patient_id], rest = pl.total_price - pl.paid_amount;
    var pays = S.payments.filter(function (x) { return x.plan_id === planId; });
    var w = openModal('<div class="alert blue">الإجمالي <b class="num">' + money(pl.total_price) + '</b> · المدفوع <b class="num">' + money(pl.paid_amount) + '</b> · الباقي <b class="num">' + money(rest) + '</b></div>' +
      '<label class="f"><span>مبلغ الدفعة</span><input class="in" type="number" min="1" step="1000" id="payA" value="' + rest + '"></label>' +
      '<label class="f"><span>ملاحظة</span><input class="in" id="payN" maxlength="120" placeholder="نقداً / تحويل"></label>' +
      (pays.length ? '<div class="small muted">الدفعات السابقة</div><table class="table">' + pays.map(function (x) { return '<tr><td class="num">' + E.fmtDate(x.created_at.slice(0, 10)) + '</td><td class="num">' + money(x.amount) + '</td><td>' + esc(x.note || '') + '</td></tr>'; }).join('') + '</table>' : ''),
      { title: 'دفعة — ' + esc(p.full_name), foot: '<button class="btn ghost" data-close>إلغاء</button><button class="btn green" id="payOk">' + ic('check') + ' تسجيل</button>' });
    w.querySelector('#payOk').onclick = async function () {
      var a = +w.querySelector('#payA').value; if (!(a > 0)) return toast('اكتب المبلغ', true);
      this.disabled = true;
      var r = await sb.rpc('rehab_add_payment', { p_plan: planId, p_amount: Math.round(a), p_note: w.querySelector('#payN').value });
      this.disabled = false;
      if (r.error) return toast(errMsg(r.error), true);
      closeModal(w); toast('تم تسجيل الدفعة'); refresh();
    };
  }
  function openPlanMore(planId) {
    var pl = byId.plan[planId];
    var w = openModal('<div class="small muted" style="margin-bottom:6px">حالة الخطة</div><div class="row">' +
      [['ACTIVE', 'نشطة', 'green'], ['SUSPENDED', 'تعليق', 'ghost'], ['CANCELLED', 'إلغاء الخطة', 'red']].map(function (x) { return '<button class="btn ' + x[2] + ' sm" data-ps="' + x[0] + '"' + (pl.status === x[0] ? ' disabled' : '') + '>' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="small muted" style="margin-top:10px">إلغاء الخطة يلغي جلساتها الجاية ويفرّغ أماكنها بالجدول.</div>' +
      '<div class="grid g2" style="gap:0 12px;margin-top:12px"><label class="f"><span>سعر الجلسة (د.ع)</span><input class="in" type="number" min="0" inputmode="numeric" id="pmPPS" value="' + pl.price_per_session + '"></label>' +
      '<label class="f"><span>إجمالي الخطة (د.ع)</span><input class="in" type="number" min="0" inputmode="numeric" id="pmTP" value="' + pl.total_price + '"><div class="hint">المدفوع لحد الآن ' + money(pl.paid_amount) + '</div></label></div>' +
      '<label class="f"><span>ملاحظات الخطة</span><textarea class="in" id="pmN" maxlength="500">' + esc(pl.notes) + '</textarea></label>' +
      (isMgr() ? '<button class="btn red sm" data-ps="DELETE">حذف الخطة نهائياً</button>' : ''),
      { title: 'خيارات الخطة', nofocus: true, foot: '<button class="btn ghost" data-close>إغلاق</button><button class="btn green" id="pmSave">حفظ السعر والملاحظات</button>' });
    w.querySelector('#pmPPS').addEventListener('input', function () { w.querySelector('#pmTP').value = (+this.value || 0) * pl.total_sessions; });
    w.addEventListener('click', async function (e) {
      var b = e.target.closest('[data-ps]'); if (!b) return;
      var st = b.dataset.ps, r;
      if (st === 'DELETE') {
        if (!confirm('حذف الخطة وكل جلساتها ودفعاتها نهائياً؟ ما تگدر ترجعها.')) return;
        r = await sb.from('rehab_plans').delete().eq('id', planId);
      } else {
        if (st === 'CANCELLED' && !confirm('إلغاء الخطة؟ الجلسات الجاية راح تنلغي.')) return;
        r = await sb.from('rehab_plans').update({ status: st }).eq('id', planId);
        if (!r.error && st === 'CANCELLED') {
          r = await sb.from('rehab_sessions').update({ status: 'CANCELLED' }).eq('plan_id', planId).in('status', ['SCHEDULED', 'RESCHEDULED']);
        }
      }
      if (r.error) return toast(errMsg(r.error), true);
      closeModal(w); toast('تم'); closeDrawer(); refresh();
    });
    w.querySelector('#pmSave').onclick = async function () {
      var pps = Math.max(0, Math.round(+w.querySelector('#pmPPS').value || 0)), tp = Math.max(0, Math.round(+w.querySelector('#pmTP').value || 0));
      if (tp < pl.paid_amount) return toast('الإجمالي ما يصير أقل من المدفوع (' + money(pl.paid_amount) + ')', true);
      var r = await sb.from('rehab_plans').update({ notes: w.querySelector('#pmN').value.trim() || null, price_per_session: pps, total_price: tp }).eq('id', planId);
      if (r.error) return toast(errMsg(r.error), true); closeModal(w); toast('تم الحفظ'); refresh();
    };
  }

  /* ================= بطاقة المراجع ================= */
  function openCard(pid, planId) {
    var p = byId.p[pid], st = S.settings;
    var pl = planId ? byId.plan[planId] : patientPlans(pid).filter(function (x) { return x.status === 'ACTIVE'; })[0] || patientPlans(pid)[0];
    var ss = pl ? planSessions(pl.id).filter(function (s) { return s.status !== 'CANCELLED'; }) : [];
    var th = pl ? therapistName(pl.therapist_id) : '';
    var card = '<div class="card-stage" id="printArea"><div class="idcard" id="idcard"><div class="strip"><div class="lg"><img src="img/logo-mark.svg" alt=""></div><div class="qr" id="qrBox"></div></div>' +
      '<div class="body"><div class="org">' + esc(C.clinicName) + '</div><div class="ttl">' + esc(st.center_name) + '</div>' +
      '<div class="nm">' + esc(p.full_name) + '</div><div><span class="no">' + esc(p.card_no) + '</span></div>' +
      '<div class="meta"><span>الهاتف</span><b class="num">' + esc(p.phone) + '</b>' + (pl ? '<span>الخطة</span><b>' + pl.total_sessions + ' جلسات · ' + E.fmtTime(pl.pref_time) + '</b>' : '') + (th ? '<span>الأخصائي</span><b>' + esc(th) + '</b>' : '') + '</div>' +
      '<div class="foot">' + esc(C.clinicAddress) + ' · واتساب <span class="num">' + esc(st.center_phone) + '</span></div></div></div>' +
      (ss.length ? '<div class="sheet" id="sheet"><div class="sh"><img src="img/logo-mark.svg" alt=""><div><b>جدول جلسات ' + esc(p.full_name) + '</b><div class="small" style="opacity:.85">بطاقة <span class="num">' + esc(p.card_no) + '</span>' + (pl.title ? ' · ' + esc(pl.title) : '') + '</div></div></div>' +
        '<div class="sb"><table><thead><tr><th>#</th><th>اليوم</th><th>التاريخ</th><th>الساعة</th><th>ختم الحضور</th></tr></thead><tbody>' +
        ss.map(function (s) { return '<tr><td>' + s.session_no + '</td><td>' + E.DAYS[E.dow(s.session_date)] + '</td><td class="num">' + E.fmtDate(s.session_date) + '</td><td class="t">' + E.fmtTime(s.start_time) + '</td><td class="box">' + (s.status === 'COMPLETED' ? '<b style="color:var(--green)">حضر</b>' : '<i></i>') + '</td></tr>'; }).join('') +
        '</tbody></table>' + (st.card_note ? '<div class="note">' + esc(st.card_note) + '</div>' : '') + '</div></div>' : '') + '</div>';
    var w = openModal(card, { title: 'بطاقة المراجع', wide: true, nofocus: true,
      foot: '<button class="btn ghost" data-close>إغلاق</button><button class="btn ghost" id="cdImg">' + ic('img') + ' حفظ صورة</button>' +
        (navigator.share ? '<button class="btn ghost" id="cdShare">' + ic('share') + ' مشاركة</button>' : '') +
        '<button class="btn wa" id="cdWa">' + ic('wa') + ' إرسال بالواتساب</button><button class="btn blue" id="cdPrint">' + ic('print') + ' طباعة</button>' });
    try {
      new window.QRCode(w.querySelector('#qrBox'), { text: 'https://wa.me/' + WA.intl(st.center_phone) + '?text=' + encodeURIComponent('بطاقة تأهيل ' + p.card_no + ' - ' + p.full_name), width: 156, height: 156, colorDark: '#0b2e63', colorLight: '#ffffff', correctLevel: window.QRCode.CorrectLevel.M });
    } catch (e) { /* QR اختياري */ }
    w.querySelector('#cdPrint').onclick = function () { window.print(); };
    w.querySelector('#cdWa').onclick = function () { WA.open(p.phone, WA.build('wa_confirm', { settings: st, patient: p, sessions: ss })); };
    async function snap() {
      if (!window.html2canvas) { toast('مكتبة الصور ما تحمّلت، تأكد من الإنترنت', true); return null; }
      var area = w.querySelector('#printArea'), tr = area.style.transform; area.style.transform = 'none';
      var c = await window.html2canvas(area, { scale: 2, backgroundColor: '#f3f7fb', useCORS: true });
      area.style.transform = tr; return c;
    }
    w.querySelector('#cdImg').onclick = async function () {
      var c = await snap(); if (!c) return;
      var a = document.createElement('a'); a.download = 'بطاقة-' + p.card_no + '.png'; a.href = c.toDataURL('image/png'); a.click();
    };
    var sh = w.querySelector('#cdShare');
    if (sh) sh.onclick = async function () {
      var c = await snap(); if (!c) return;
      c.toBlob(async function (b) {
        var f = new File([b], 'card-' + p.card_no + '.png', { type: 'image/png' });
        try {
          if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], text: WA.build('wa_confirm', { settings: st, patient: p, sessions: ss }) });
          else toast('جهازك ما يدعم مشاركة الصور، استخدم «حفظ صورة»', true);
        } catch (e) { /* ألغى المشاركة */ }
      });
    };
  }

  /* ================= واتساب ================= */
  async function sendReminder(id) {
    var s = S.sessions.filter(function (x) { return x.id === id; })[0], p = byId.p[s.patient_id];
    if (!WA.open(p.phone, WA.build('wa_reminder', { settings: S.settings, patient: p, session: s }))) return;
    await sb.from('rehab_sessions').update({ reminded_at: new Date().toISOString() }).eq('id', id);
    s.reminded_at = new Date().toISOString(); render();
  }

  /* ================= التقارير ================= */
  function vReports() {
    var ym = S.repMonth, inMonth = function (d) { return d && d.slice(0, 7) === ym; };
    var ss = S.sessions.filter(function (s) { return inMonth(s.session_date) && s.status !== 'CANCELLED'; });
    var done = ss.filter(function (s) { return s.status === 'COMPLETED'; }).length, ns = ss.filter(function (s) { return s.status === 'NO_SHOW'; }).length;
    var att = done + ns ? Math.round(done / (done + ns) * 100) : 0;
    var income = S.payments.filter(function (x) { return inMonth(x.created_at.slice(0, 10)); }).reduce(function (a, x) { return a + x.amount; }, 0);
    var due = S.plans.filter(function (p) { return p.status !== 'CANCELLED'; }).reduce(function (a, p) { return a + Math.max(0, p.total_price - p.paid_amount); }, 0);
    var newP = S.patients.filter(function (p) { return inMonth(p.created_at.slice(0, 10)); }).length;
    var newPlans = S.plans.filter(function (p) { return inMonth(p.created_at.slice(0, 10)); }).length;
    function bars(groups, cls) {
      var max = Math.max.apply(null, groups.map(function (g) { return g[1]; }).concat([1]));
      return groups.map(function (g) { return '<div class="hbar"><span>' + g[0] + '</span><div class="bar"><i class="' + cls + '" style="width:' + Math.round(g[1] / max * 100) + '%"></i></div><b class="num">' + g[1] + '</b></div>'; }).join('') || '<div class="empty small">ما كو بيانات</div>';
    }
    var wd = [6, 0, 1, 2, 3, 4, 5].map(function (d) { return [E.DAYS[d], ss.filter(function (s) { return E.dow(s.session_date) === d; }).length]; });
    var hrs = {}; ss.forEach(function (s) { hrs[s.start_time] = (hrs[s.start_time] || 0) + 1; });
    var hr = Object.keys(hrs).sort().map(function (t) { return [E.fmtTime(t), hrs[t]]; });
    var thr = {}; ss.forEach(function (s) { var n = therapistName(s.therapist_id) || 'بدون تحديد'; thr[n] = (thr[n] || 0) + (s.status === 'COMPLETED' ? 1 : 0); });
    var dx = {}; S.plans.filter(function (p) { return inMonth(p.created_at.slice(0, 10)); }).forEach(function (p) { var k = (p.title || (byId.p[p.patient_id] || {}).diagnosis || 'غير محدد').trim(); dx[k] = (dx[k] || 0) + 1; });
    var y = +ym.slice(0, 4), m = +ym.slice(5) - 1;
    return topbar('التقارير', E.MONTHS[m] + ' ' + y, '<input type="month" class="in" style="width:auto" value="' + ym + '" data-change="rep-month">') +
      '<div class="kpis">' + kpi(ss.length, 'جلسات الشهر', 'var(--blue)') + kpi(att + '%', 'نسبة الالتزام بالحضور', 'var(--green)') + kpi(ns, 'غياب', 'var(--red)') +
      kpi('<span class="num" style="font-size:22px">' + income.toLocaleString('en-US') + '</span>', 'المحصّل هذا الشهر (د.ع)', 'var(--teal)') +
      kpi('<span class="num" style="font-size:22px">' + due.toLocaleString('en-US') + '</span>', 'مبالغ باقية بذمة المراجعين', 'var(--amber)') + '</div>' +
      '<div class="grid g2"><div class="card"><h3>' + ic('cal') + ' ضغط أيام الأسبوع</h3>' + bars(wd, 'b') + '</div>' +
      '<div class="card"><h3>' + ic('clock') + ' الساعات الأكثر طلباً</h3>' + bars(hr, 'a') + '</div>' +
      '<div class="card"><h3>' + ic('users') + ' الجلسات المنجزة حسب الأخصائي</h3>' + bars(Object.keys(thr).map(function (k) { return [k, thr[k]]; }), 'g') + '</div>' +
      '<div class="card"><h3>' + ic('plan') + ' الحالات الجديدة (' + newPlans + ' خطة · ' + newP + ' مراجع جديد)</h3>' + bars(Object.keys(dx).map(function (k) { return [esc(k).slice(0, 18), dx[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8), 'b') + '</div></div>';
  }

  /* ================= الإعدادات ================= */
  function vSettings() {
    var st = S.settings;
    var tv = function (k) { return esc(E.hm(st[k])); };
    var slots = E.slotsOf(st);
    return topbar('الإعدادات', 'الدوام والسعة والموظفين ورسائل الواتساب') +
      '<div class="grid g2"><div class="card"><h3>' + ic('clock') + ' الدوام والسعة</h3><form id="stForm">' +
      '<label class="f"><span>اسم القسم</span><input class="in" name="center_name" value="' + esc(st.center_name) + '"></label>' +
      '<label class="f"><span>واتساب القسم (يطلع بالبطاقة)</span><input class="in num" style="width:100%;text-align:right" name="center_phone" value="' + esc(st.center_phone) + '"></label>' +
      '<div class="grid g2" style="gap:0 12px"><label class="f"><span>بداية الدوام</span><input class="in" type="time" name="day_start" value="' + tv('day_start') + '"></label>' +
      '<label class="f"><span>نهاية الدوام</span><input class="in" type="time" name="day_end" value="' + tv('day_end') + '"></label>' +
      '<label class="f"><span>استراحة من (اختياري)</span><input class="in" type="time" name="break_start" value="' + tv('break_start') + '"></label>' +
      '<label class="f"><span>إلى</span><input class="in" type="time" name="break_end" value="' + tv('break_end') + '"></label>' +
      '<label class="f"><span>مدة الجلسة (دقيقة)</span><input class="in" type="number" min="10" max="240" name="slot_minutes" value="' + st.slot_minutes + '"></label>' +
      '<label class="f"><span>مراجعين بنفس الساعة</span><input class="in" type="number" min="1" max="50" name="slot_capacity" value="' + st.slot_capacity + '"><div class="hint">عدد الأسرّة / الأخصائيين بنفس الوقت</div></label>' +
      '<label class="f"><span>السعة اليومية</span><input class="in" type="number" min="0" max="500" name="daily_capacity" value="' + st.daily_capacity + '"><div class="hint">0 = بدون حد يومي (السعة حسب أوقات الجلسات)</div></label>' +
      '<label class="f"><span>سعر الجلسة الافتراضي</span><input class="in" type="number" min="0" step="1000" name="default_price" value="' + st.default_price + '"></label></div>' +
      '<label class="f"><span>أيام الدوام</span><div class="seg" id="wdSeg">' + [6, 0, 1, 2, 3, 4, 5].map(function (d) { return '<button type="button" class="' + (st.work_days.indexOf(d) >= 0 ? 'on' : '') + '" data-wd="' + d + '">' + E.DAYS[d] + '</button>'; }).join('') + '</div></label>' +
      '<div class="small muted">أوقات الجلسات الحالية (' + slots.length + '): ' + slots.map(E.fmtTime).join(' · ') + '</div>' +
      '<label class="f" style="margin-top:12px"><span>ملاحظة أسفل جدول البطاقة</span><input class="in" name="card_note" maxlength="200" value="' + esc(st.card_note) + '"></label>' +
      '<button class="btn green" type="submit">' + ic('check') + ' حفظ الإعدادات</button></form></div>' +

      '<div class="grid"><div class="card"><h3>' + ic('users') + ' الأخصائيين</h3><div class="list-rows">' + (S.therapists.map(function (t) {
        return '<div class="pv"><div class="grow"><b>' + esc(t.name) + '</b> <span class="small muted num">' + esc(t.phone || '') + '</span></div>' + (t.active ? '<span class="chip green">فعّال</span>' : '<span class="chip">موقوف</span>') +
          '<button class="btn ghost sm" data-act="ther-toggle" data-id="' + t.id + '">' + (t.active ? 'إيقاف' : 'تفعيل') + '</button></div>';
      }).join('') || '<div class="small muted">ما كو أخصائيين بعد</div>') + '</div>' +
      '<div class="row" style="margin-top:10px"><input class="in" style="flex:1" id="thName" placeholder="اسم الأخصائي"><input class="in num" style="width:140px;text-align:right" id="thPhone" placeholder="07XXXXXXXXX"><button class="btn blue" data-act="ther-add">' + ic('plus') + ' إضافة</button></div></div>' +

      '<div class="card"><h3>' + ic('users') + ' الموظفين وصلاحياتهم</h3><div class="small muted" style="margin-bottom:8px">نفس حسابات موقع الحجز. اختار لكل موظف صلاحيته بالتأهيل.</div><div id="staffBox"><div class="spin" style="margin:10px auto"></div></div>' +
      (S.role === 'admin' ? '<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:700">إنشاء حساب موظف جديد</summary><div class="grid g2" style="gap:0 12px;margin-top:10px">' +
        '<label class="f"><span>الاسم</span><input class="in" id="nsName"></label><label class="f"><span>اسم المستخدم (إنگليزي)</span><input class="in" id="nsUser" dir="ltr" placeholder="ali.rehab"></label>' +
        '<label class="f"><span>كلمة المرور (8 أحرف أو أكثر)</span><input class="in" id="nsPass" dir="ltr"></label><label class="f"><span>الصلاحية</span><select class="in" id="nsRole"><option value="reception">استقبال</option><option value="therapist">أخصائي</option><option value="manager">مدير القسم</option></select></label></div>' +
        '<button class="btn green" data-act="staff-create">' + ic('plus') + ' إنشاء الحساب</button></details>' : '') + '</div></div></div>' +

      '<div class="card" style="margin-top:16px"><h3>' + ic('wa') + ' رسائل الواتساب الجاهزة</h3><div class="small muted" style="margin-bottom:10px">الكلمات بين { } تتبدل تلقائياً: {الاسم} {الاسم_الكامل} {البطاقة} {الجدول} {عدد} {رقم_الجلسة} {اليوم} {التاريخ} {الساعة} {المركز} {المجمع}</div>' +
      '<div class="grid g2">' + [['wa_confirm', 'تأكيد الحجز وإرسال المواعيد'], ['wa_reminder', 'تذكير قبل الجلسة'], ['wa_change', 'تغيير موعد'], ['wa_noshow', 'بعد الغياب']].map(function (x) {
        return '<label class="f"><span>' + x[1] + '</span><textarea class="in" style="min-height:150px" data-wa="' + x[0] + '">' + esc(st[x[0]] || WA.DEFAULTS[x[0]]) + '</textarea></label>';
      }).join('') + '</div><button class="btn green" data-act="wa-save">' + ic('check') + ' حفظ الرسائل</button> <button class="btn ghost" data-act="wa-reset">رجوع للرسائل الأصلية</button></div>';
  }
  async function loadStaff() {
    var box = $('#staffBox'); if (!box) return;
    var r = await sb.rpc('rehab_staff_list');
    if (r.error) { box.innerHTML = '<div class="alert red">' + esc(errMsg(r.error)) + '</div>'; return; }
    box.innerHTML = '<table class="table">' + r.data.map(function (u) {
      var fixed = u.site_role === 'admin';
      return '<tr><td><b>' + esc(u.full_name) + '</b><div class="small muted" dir="ltr" style="text-align:right">' + esc(u.username) + '</div></td><td>' +
        (fixed ? '<span class="chip navy">إدارة المجمع (كل الصلاحيات)</span>' :
          '<select class="in" style="min-height:36px" data-staff="' + u.user_id + '"><option value="">بدون صلاحية</option>' +
          ['reception', 'therapist', 'manager'].map(function (k) { return '<option value="' + k + '"' + (u.rehab_role === k && u.rehab_active ? ' selected' : '') + '>' + ROLE_AR[k] + '</option>'; }).join('') + '</select>') + '</td></tr>';
    }).join('') + '</table>';
  }

  /* ================= الأحداث ================= */
  var A = {
    nav: function (d) { S.view = d.v; closeDrawer(); render(); window.scrollTo(0, 0); },
    logout: async function () { await sb.auth.signOut(); location.reload(); },
    'new-plan': function (d) { closeDrawer(); openPlanModal(d.pid ? +d.pid : null); },
    'new-patient': function () { openPatientForm(null); },
    'edit-patient': function (d) { openPatientForm(byId.p[+d.id]); },
    patient: function (d) { openPatient(+d.id); },
    'close-drawer': closeDrawer,
    st: function (d) { setStatus(+d.id, d.s); },
    sess: function (d) { openSession(+d.id); },
    shift: function (d) { openShift(+d.id, +d.n); },
    'plan-pay': function (d) { openPay(+d.id); },
    'plan-more': function (d) { openPlanMore(+d.id); },
    card: function (d) { openCard(+d.pid, d.plan ? +d.plan : null); },
    'wa-chat': function (d) { var p = byId.p[+d.id]; WA.open(p.phone, ''); },
    'wa-remind': function (d) { sendReminder(+d.id); },
    'wa-plan': function (d) { var pl = byId.plan[+d.id], p = byId.p[pl.patient_id]; WA.open(p.phone, WA.build('wa_confirm', { settings: S.settings, patient: p, sessions: planSessions(pl.id).filter(function (s) { return s.status !== 'CANCELLED'; }) })); },
    'day-shift': function (d) { S.day = E.addDays(S.day, +d.n); render(); },
    'day-today': function () { S.day = E.today(); render(); },
    'goto-day': function (d) { S.day = d.d; S.view = 'today'; render(); },
    'cal-m': function (d) {
      if (+d.n === 0) S.calMonth = E.today().slice(0, 7);
      else { var x = E.parse(S.calMonth + '-01'); x.setMonth(x.getMonth() + (+d.n)); S.calMonth = E.ymd(x).slice(0, 7); }
      render();
    },
    'cal-day': function (d) { S.calSel = d.d; if (d.d.slice(0, 7) !== S.calMonth) S.calMonth = d.d.slice(0, 7); render(); },
    'cal-slot': function () { },
    'day-work': async function (d) { var inf = info(d.d), o = S.overrides[d.d] || {}; await saveOverride(d.d, { is_working: !inf.working, max_capacity: o.max_capacity == null ? null : o.max_capacity, notes: !inf.working ? null : (prompt('سبب العطلة (اختياري)', '') || null) }); },
    'day-cap': async function (d) { var inf = info(d.d), o = S.overrides[d.d] || {}; await saveOverride(d.d, { is_working: inf.working, max_capacity: Math.max(0, inf.max + (+d.n)), notes: o.notes || null }); },
    'day-reset': async function (d) { var r = await sb.from('rehab_day_overrides').delete().eq('day', d.d); if (r.error) return toast(errMsg(r.error), true); refresh(); },
    'plan-filter': function (d) { S.planFilter = d.f; render(); },
    'ther-add': async function () {
      var n = $('#thName').value.trim(), ph = WA.normPhone($('#thPhone').value);
      if (n.length < 2) return toast('اكتب اسم الأخصائي', true);
      if (ph && !WA.validPhone(ph)) return toast('رقم الأخصائي غير صحيح', true);
      var r = await sb.from('rehab_therapists').insert({ name: n, phone: ph || null, sort: S.therapists.length });
      if (r.error) return toast(errMsg(r.error), true); toast('تمت الإضافة'); refresh();
    },
    'ther-toggle': async function (d) { var t = byId.t[+d.id]; var r = await sb.from('rehab_therapists').update({ active: !t.active }).eq('id', t.id); if (r.error) return toast(errMsg(r.error), true); refresh(); },
    'wa-save': async function () {
      var o = {}; document.querySelectorAll('[data-wa]').forEach(function (t) { o[t.dataset.wa] = t.value.trim() || null; });
      var r = await sb.from('rehab_settings').update(o).eq('id', 1); if (r.error) return toast(errMsg(r.error), true); toast('تم حفظ الرسائل'); refresh();
    },
    'wa-reset': function () { document.querySelectorAll('[data-wa]').forEach(function (t) { t.value = WA.DEFAULTS[t.dataset.wa]; }); toast('رجعت الرسائل الأصلية — اضغط حفظ'); },
    'staff-create': async function () {
      var body = { action: 'create', full_name: $('#nsName').value.trim(), username: $('#nsUser').value.trim().toLowerCase(), password: $('#nsPass').value, role: 'secretary' };
      var role = $('#nsRole').value;
      if (!/^[a-z0-9_.]{3,30}$/.test(body.username)) return toast('اسم المستخدم: حروف إنگليزية صغيرة وأرقام فقط', true);
      if (body.password.length < 8) return toast('كلمة المرور 8 أحرف على الأقل', true);
      var tok = (await sb.auth.getSession()).data.session.access_token;
      var res = await fetch(C.url + '/functions/v1/staff-admin', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok, apikey: C.key }, body: JSON.stringify(body) });
      var j = await res.json().catch(function () { return {}; });
      if (!res.ok) return toast({ USERNAME_TAKEN: 'اسم المستخدم مستخدم', BAD_NAME: 'اكتب الاسم' }[j.error] || ('فشل: ' + (j.error || res.status)), true);
      var r = await sb.from('rehab_access').upsert({ user_id: j.user_id, role: role, active: true });
      if (r.error) return toast(errMsg(r.error), true);
      toast('تم إنشاء الحساب: ' + body.username); render();
    }
  };
  async function saveOverride(day, o) {
    o.day = day;
    var r = await sb.from('rehab_day_overrides').upsert(o); if (r.error) return toast(errMsg(r.error), true);
    refresh();
  }

  document.addEventListener('click', function (e) {
    var wd = e.target.closest('[data-wd]');
    if (wd) { wd.classList.toggle('on'); return; }
    var el = e.target.closest('[data-act]'); if (!el) return;
    var f = A[el.dataset.act]; if (!f) return;
    e.preventDefault(); e.stopPropagation(); f(el.dataset, el);
  });
  document.addEventListener('input', function (e) {
    var k = e.target.dataset && e.target.dataset.input; if (!k) return;
    if (k === 'pq') { S.pq = e.target.value; $('#plist').innerHTML = patientRows(S.patients.filter(function (p) { return matchPatient(p, S.pq); })); }
    if (k === 'planq') { S.planQ = e.target.value; var pos = e.target.selectionStart; render(); var i = $('[data-input=planq]'); i.focus(); i.setSelectionRange(pos, pos); }
  });
  document.addEventListener('change', async function (e) {
    var k = e.target.dataset && e.target.dataset.change;
    if (k === 'day-pick' && e.target.value) { S.day = e.target.value; render(); }
    if (k === 'rep-month' && e.target.value) { S.repMonth = e.target.value; render(); }
    var su = e.target.dataset && e.target.dataset.staff;
    if (su) {
      var v = e.target.value, r = v ? await sb.from('rehab_access').upsert({ user_id: su, role: v, active: true }) : await sb.from('rehab_access').delete().eq('user_id', su);
      if (r.error) toast(errMsg(r.error), true); else toast('تم تحديث الصلاحية');
    }
  });
  document.addEventListener('submit', async function (e) {
    if (e.target.id !== 'stForm') return; e.preventDefault();
    var fd = new FormData(e.target), o = {};
    fd.forEach(function (v, k) { o[k] = String(v).trim(); });
    ['slot_minutes', 'slot_capacity', 'daily_capacity', 'default_price'].forEach(function (k) { o[k] = Math.max(0, Math.round(+o[k] || 0)); });
    if (o.slot_capacity < 1) o.slot_capacity = 1; if (o.slot_minutes < 10) o.slot_minutes = 45;
    o.break_start = o.break_start || null; o.break_end = o.break_end || null;
    if ((o.break_start && !o.break_end) || (!o.break_start && o.break_end)) return toast('حدد بداية ونهاية الاستراحة سوية', true);
    o.center_phone = WA.normPhone(o.center_phone);
    if (!WA.validPhone(o.center_phone)) return toast('رقم واتساب القسم غير صحيح', true);
    if (o.day_start >= o.day_end) return toast('نهاية الدوام لازم بعد بدايته', true);
    o.work_days = Array.prototype.map.call(document.querySelectorAll('#wdSeg .on'), function (b) { return +b.dataset.wd; });
    o.updated_at = new Date().toISOString();
    if (!E.slotsOf(o).length) return toast('بهذه الإعدادات ما كو ولا وقت جلسة', true);
    var r = await sb.from('rehab_settings').update(o).eq('id', 1);
    if (r.error) return toast(errMsg(r.error), true);
    toast('تم حفظ الإعدادات'); refresh();
  });

  sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT') showLogin(); });
  boot();
})();
