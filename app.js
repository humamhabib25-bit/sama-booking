{
/* ===================== أساسيات ===================== */
const C = window.SAMA_CONFIG;
const sb = window.supabase.createClient(C.url, C.key, { auth: { persistSession: true, autoRefreshToken: true } });
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const DAYN = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const STATUS = { new: "جديد", confirmed: "مؤكد", arrived: "حاضر", done: "تمت المعاينة", cancelled: "ملغي" };
const ERR = {
  BOOKING_CLOSED: "الحجز متوقف حالياً من إدارة المجمع.",
  DOCTOR_NOT_FOUND: "الطبيب غير متاح حالياً.",
  DATE_PAST: "ما يصير تحجز بيوم فات.",
  DATE_TOO_FAR: "هذا اليوم بعده ما مفتوح للحجز.",
  DOCTOR_OFF: "الطبيب ما يداوم بهذا اليوم، اختار يوم ثاني.",
  TODAY_CLOSED: "انتهى دوام اليوم، اختار يوم ثاني.",
  BAD_PHONE: "رقم الموبايل لازم يكون عراقي ويبدي بـ 07 (11 رقم)، أو خليه فارغ.",
  BAD_NAME: "اكتب الاسم الثلاثي للمراجع.",
  BAD_AGE: "العمر مو صحيح.",
  FULL: "الحجوزات لهذا الطبيب بهذا اليوم اكتملت، اختار يوم ثاني.",
  RESERVED_FULL: "الأرقام المحجوزة للاستقبال كلها مستخدمة لهذا اليوم.",
  FORBIDDEN: "ماعندك صلاحية على هذا الطبيب."
};
const errText = e => { const m = String(e?.message || e || ""); for (const k in ERR) if (m.includes(k)) return ERR[k]; return "صار خلل بالاتصال، حاول مرة ثانية."; };
const msg = (el, text, kind = "err") => { el.innerHTML = text ? `<div class="msg ${kind}">${esc(text)}</div>` : ""; };
const pd = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const dayLabel = s => { const d = pd(s); return `${DAYN[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`; };
const toMin = t => { const [h, m] = String(t || "0:0").split(":").map(Number); return h * 60 + m; };

const S = { settings: null, deps: [], docs: [], today: ymd(new Date()), now: "00:00", sel: { doc: null, date: null }, profile: null, staff: [] };
const depName = id => S.deps.find(d => d.id === id)?.name || "";
const docById = id => S.docs.find(d => d.id === id);
const photo = d => d.photo_url || "img/logo.png";
const isLogo = d => !d.photo_url || d.photo_url.endsWith("logo.png");

function openModal(id) { $(id).classList.remove("hidden"); document.body.style.overflow = "hidden"; }
function closeModal(m) { m.classList.add("hidden"); if (!$$(".modal:not(.hidden)").length) document.body.style.overflow = ""; }
document.addEventListener("click", e => { const c = e.target.closest("[data-close]"); if (c) closeModal(c.closest(".modal")); });
$$(".modal").forEach(m => m.addEventListener("click", e => { if (e.target === m) closeModal(m); }));
document.addEventListener("keydown", e => { if (e.key === "Escape") $$(".modal:not(.hidden)").forEach(closeModal); });

async function loadBase() {
  const [t, st, dp, dc] = await Promise.all([
    sb.rpc("server_today"),
    sb.from("clinic_settings").select("*").eq("id", 1).single(),
    sb.from("clinic_departments").select("*").order("sort"),
    sb.from("clinic_doctors").select("id,department_id,name,specialty,details,photo_url,work_days,hours_text,daily_limit,sort,active").order("sort")
  ]);
  if (t.data) { S.today = t.data.today; S.now = t.data.time; }
  S.settings = st.data || { booking_open: true, days_ahead: 7, cutoff_weekday: "20:00", cutoff_friday: "12:00" };
  S.deps = dp.data || []; S.docs = dc.data || [];
  if (dc.error) throw dc.error;
}

/* ===================== الواجهة العامة ===================== */
function renderPublic() {
  const n = $("#notice");
  if (!S.settings.booking_open) { n.textContent = "الحجز الإلكتروني متوقف حالياً. للحجز اتصل على " + C.clinicPhone; n.classList.remove("hidden"); }
  else if (S.settings.notice) { n.textContent = S.settings.notice; n.classList.remove("hidden"); }
  else n.classList.add("hidden");
  const list = S.docs.filter(d => d.active);
  $("#docs").innerHTML = list.length ? list.map(d => `
    <article class="doc">
      <div class="arch ${isLogo(d) ? "logo" : ""}"><img src="${esc(photo(d))}" alt="${esc(d.name)}" loading="lazy"></div>
      <h3>${esc(d.name)}</h3>
      <span class="spec">${esc(d.specialty)}</span>
      ${d.details ? `<p>${esc(d.details)}</p>` : ""}
      ${d.hours_text ? `<div class="hrs">${esc(d.hours_text)}</div>` : ""}
      <button class="btn green" data-book="${d.id}" ${S.settings.booking_open ? "" : "disabled"}>احجز عند ${esc(d.name.startsWith("د.") ? "الدكتور" : "العيادة")}</button>
    </article>`).join("") : `<div class="doc empty">ماكو أطباء مضافين بعد.</div>`;
}
$("#docs").addEventListener("click", e => { const b = e.target.closest("[data-book]"); if (b) openBook(+b.dataset.book); });
$("#openBook").addEventListener("click", () => openBook());
$("#openBook2").addEventListener("click", () => openBook());

function fillDeptSelect(staffOnly) {
  const docs = availableDocs(staffOnly);
  const deps = S.deps.filter(p => p.active && docs.some(d => d.department_id === p.id));
  $("#fDept").innerHTML = `<option value="">كل الأقسام</option>` + deps.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
}
function availableDocs(staffOnly) {
  let docs = S.docs.filter(d => d.active);
  if (staffOnly && S.profile?.role === "secretary") docs = docs.filter(d => d.secretary_id === S.profile.user_id);
  return docs;
}
let bookStaffMode = false;
function fillDocSelect() {
  const dep = +$("#fDept").value || null;
  const docs = availableDocs(bookStaffMode).filter(d => !dep || d.department_id === dep);
  $("#fDoc").innerHTML = `<option value="">اختار الطبيب</option>` + docs.map(d => `<option value="${d.id}">${esc(d.name)} — ${esc(d.specialty)}</option>`).join("");
  if (S.sel.doc && docs.some(d => d.id === S.sel.doc)) $("#fDoc").value = S.sel.doc; else S.sel.doc = null;
  onDocChange();
}
function todayClosed() {
  const fri = pd(S.today).getDay() === 5;
  const cut = fri ? S.settings.cutoff_friday : S.settings.cutoff_weekday;
  return toMin(S.now) >= toMin(cut);
}
function onDocChange() {
  S.sel.doc = +$("#fDoc").value || null;
  const d = docById(S.sel.doc);
  const ch = $("#chosen");
  if (d) {
    ch.innerHTML = `<img src="${esc(photo(d))}" alt=""><div><b>${esc(d.name)}</b><div class="muted">${esc(d.hours_text || d.specialty)}</div></div>`;
    ch.classList.remove("hidden");
    if (!$("#fDept").value) $("#fDept").value = d.department_id;
  } else ch.classList.add("hidden");
  renderDays();
}
function renderDays() {
  const d = docById(S.sel.doc);
  const n = Math.max(0, S.settings.days_ahead | 0);
  let html = "", first = null;
  for (let i = 0; i <= n; i++) {
    const ds = addDays(S.today, i), dow = pd(ds).getDay();
    const off = (d && !d.work_days.includes(dow)) || (i === 0 && todayClosed() && !bookStaffMode);
    if (!off && !first) first = ds;
    const label = i === 0 ? "اليوم" : i === 1 ? "باچر" : DAYN[dow];
    html += `<button type="button" class="day" data-day="${ds}" ${off ? "disabled" : ""}><b>${label}</b><span>${i < 2 ? DAYN[dow] + " " : ""}${pd(ds).getDate()}/${pd(ds).getMonth() + 1}</span></button>`;
  }
  $("#days").innerHTML = html;
  if (!S.sel.date || $(`#days [data-day="${S.sel.date}"]`)?.disabled) S.sel.date = first;
  $$("#days .day").forEach(b => b.classList.toggle("on", b.dataset.day === S.sel.date));
  const note = $("#dayNote");
  if (!S.sel.date) note.textContent = "ماكو أيام متاحة لهذا الطبيب حالياً.";
  else if (S.sel.date !== S.today) note.textContent = (todayClosed() ? "انتهى دوام اليوم. " : d && !d.work_days.includes(pd(S.today).getDay()) ? "الطبيب ما يداوم اليوم. " : "") + "الحجز على: " + dayLabel(S.sel.date);
  else note.textContent = "الحجز على: " + dayLabel(S.sel.date);
}
$("#days").addEventListener("click", e => { const b = e.target.closest(".day"); if (!b || b.disabled) return; S.sel.date = b.dataset.day; renderDays(); });
$("#fDept").addEventListener("change", fillDocSelect);
$("#fDoc").addEventListener("change", onDocChange);

function openBook(docId, staffMode = false) {
  bookStaffMode = staffMode;
  S.sel = { doc: docId || null, date: null };
  $("#bookTitle").textContent = staffMode ? "إضافة حجز (من الاستقبال)" : "حجز موعد";
  const rs = S.settings.reserved_slots ?? 3;
  $("#resvWrap").classList.toggle("hidden", !staffMode || rs < 1);
  $("#resvN").textContent = rs > 1 ? `من 1 إلى ${rs}` : "رقم 1";
  $("#fResv").checked = false;
  fillDeptSelect(staffMode);
  const d = docById(docId); $("#fDept").value = d ? d.department_id : "";
  fillDocSelect();
  msg($("#bookMsg"), "");
  openModal("#bookModal");
  setTimeout(() => (S.sel.doc ? $("#fName") : $("#fDept")).focus(), 60);
}

$("#bookForm").addEventListener("submit", async e => {
  e.preventDefault();
  const m = $("#bookMsg"), btn = $("#bookBtn");
  if (!S.sel.doc) return msg(m, "اختار الطبيب أول.");
  if (!S.sel.date) return msg(m, "اختار يوم الحجز.");
  const name = $("#fName").value.trim(), phone = $("#fPhone").value.trim();
  const age = $("#fAge").value.trim() ? +$("#fAge").value.replace(/[^\d]/g, "") : null;
  if (name.split(/\s+/).length < 2) return msg(m, ERR.BAD_NAME);
  if (phone && !/^(\+?964|0)?7\d{9}$/.test(phone.replace(/[\s-]/g, ""))) return msg(m, ERR.BAD_PHONE);
  btn.disabled = true; btn.textContent = "جاري التثبيت…";
  try {
    const { data, error } = await sb.rpc("book_appointment", { p_doctor: S.sel.doc, p_date: S.sel.date, p_name: name, p_phone: phone || null, p_age: age, p_notes: $("#fNotes").value.trim() || null, p_reserved: bookStaffMode && $("#fResv").checked });
    if (error) throw error;
    closeModal($("#bookModal"));
    $("#bookForm").reset();
    await showTicket(data);
    if (bookStaffMode && typeof reloadBookings === "function") reloadBookings();
  } catch (err) { msg(m, errText(err)); }
  finally { btn.disabled = false; btn.textContent = "ثبّت الحجز"; }
});

/* ===================== وصل الحجز ===================== */
let lastTicket = null;
const logoImg = new Image(); logoImg.src = "img/logo.png";
async function showTicket(t) {
  lastTicket = t;
  try { await Promise.all([document.fonts.load('700 60px "Janna"'), document.fonts.load('400 30px "Janna"')]); } catch {}
  if (!logoImg.complete) await new Promise(r => { logoImg.onload = logoImg.onerror = r; });
  drawTicket(t);
  $("#tTitle").textContent = t.existing ? "عندك حجز سابق بنفس اليوم" : "تم الحجز ✓";
  msg($("#tMsg"), t.existing ? "هذا رقمك اللي حجزته قبل. ما انضاف حجز جديد." : "", "info");
  openModal("#ticketModal");
}
function lattice(ctx, x, y, w, h, u) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 3;
  for (let yy = y; yy < y + h; yy += u) for (let xx = x; xx < x + w; xx += u) {
    ctx.beginPath(); ctx.moveTo(xx + u / 2, yy + 6); ctx.lineTo(xx + u - 6, yy + u / 2); ctx.lineTo(xx + u / 2, yy + u - 6); ctx.lineTo(xx + 6, yy + u / 2); ctx.closePath(); ctx.stroke();
    ctx.strokeRect(xx + u / 2 - 9, yy + u / 2 - 9, 18, 18);
  }
  ctx.restore();
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function drawTicket(t) {
  const cv = $("#ticket"), ctx = cv.getContext("2d"), W = 1080, H = 1350;
  ctx.direction = "rtl"; ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#eef5fc"; ctx.fillRect(0, 0, W, H);
  // header
  const g = ctx.createLinearGradient(0, 0, 0, 300); g.addColorStop(0, "#0d47a1"); g.addColorStop(1, "#1565c0");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 300);
  ctx.fillStyle = "#1f7a43"; ctx.fillRect(W - 150, 0, 150, H); lattice(ctx, W - 150, 0, 150, H, 75);
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(150, 150, 82, 0, Math.PI * 2); ctx.fill();
  try { ctx.drawImage(logoImg, 82, 82, 136, 136); } catch {}
  ctx.textAlign = "right"; ctx.fillStyle = "#fff";
  ctx.font = '700 58px "Janna", Tahoma'; ctx.fillText(C.clinicName, W - 200, 135);
  ctx.font = '400 34px "Janna", Tahoma'; ctx.globalAlpha = .9; ctx.fillText("وصل حجز موعد", W - 200, 195); ctx.globalAlpha = 1;
  // card
  ctx.fillStyle = "#fff"; ctx.shadowColor = "rgba(13,71,161,.18)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14;
  rr(ctx, 70, 250, W - 290, 960, 34); ctx.fill(); ctx.shadowColor = "transparent";
  const cx = 70 + (W - 290) / 2, R = W - 270;
  ctx.textAlign = "center"; ctx.fillStyle = "#5b6e8c"; ctx.font = '700 40px "Janna", Tahoma'; ctx.fillText("رقم الحجز", cx, 345);
  ctx.fillStyle = "#1f7a43"; ctx.font = '700 230px "Janna", Tahoma'; ctx.fillText(String(t.serial), cx, 560);
  ctx.strokeStyle = "#d6e3f3"; ctx.lineWidth = 3; ctx.setLineDash([14, 12]); ctx.beginPath(); ctx.moveTo(120, 620); ctx.lineTo(W - 270, 620); ctx.stroke(); ctx.setLineDash([]);
  const rows = [["اسم المراجع", t.name], ["الطبيب", t.doctor], ["الاختصاص", t.specialty], ["يوم الحجز", dayLabel(String(t.date))], ["الدوام", t.hours || ""]];
  let y = 700;
  ctx.textAlign = "right";
  for (const [k, v] of rows) {
    if (!v) continue;
    ctx.fillStyle = "#5b6e8c"; ctx.font = '400 32px "Janna", Tahoma'; ctx.fillText(k, R, y);
    ctx.fillStyle = "#0b2e63"; ctx.font = (k === "الدوام" ? '700 30px' : '700 42px') + ' "Janna", Tahoma';
    let val = String(v); while (ctx.measureText(val).width > 560 && val.length > 4) val = val.slice(0, -2);
    if (val !== String(v)) val += "…";
    ctx.fillText(val, R - 210, y); y += 92;
  }
  ctx.fillStyle = "#eef5fc"; rr(ctx, 120, 1110, W - 390, 70, 18); ctx.fill();
  ctx.fillStyle = "#0d47a1"; ctx.font = '700 32px "Janna", Tahoma'; ctx.textAlign = "center";
  ctx.fillText("رمز التحقق: " + t.code, cx, 1157);
  ctx.fillStyle = "#0b2e63"; ctx.font = '400 30px "Janna", Tahoma';
  ctx.fillText("راوي هذا الوصل للاستقبال وقت توصل · الأرقام تتجدد كل يوم", cx, 1262);
  ctx.fillStyle = "#5b6e8c"; ctx.font = '400 28px "Janna", Tahoma';
  ctx.fillText(C.clinicAddress + " · " + C.clinicPhone, cx, 1310);
}
const fileBase = () => `حجز-${lastTicket.serial}-${lastTicket.date}`;
function download(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
$("#savePng").addEventListener("click", () => $("#ticket").toBlob(b => download(b, fileBase() + ".png"), "image/png"));
$("#savePdf").addEventListener("click", () => {
  const { jsPDF } = window.jspdf || {};
  if (!jsPDF) return msg($("#tMsg"), "ما تحمّلت أداة PDF، احفظه كصورة.");
  const pdf = new jsPDF({ orientation: "portrait", unit: "px", format: [1080, 1350], hotfixes: ["px_scaling"] });
  pdf.addImage($("#ticket").toDataURL("image/jpeg", .92), "JPEG", 0, 0, 1080, 1350);
  download(pdf.output("blob"), fileBase() + ".pdf");
});
$("#shareT").addEventListener("click", () => $("#ticket").toBlob(async b => {
  const f = new File([b], fileBase() + ".png", { type: "image/png" });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: "وصل الحجز" }); } catch {} }
  else download(b, f.name);
}, "image/png"));

/* ===================== الموظفين ===================== */
const fn = async (body, useSession = true) => {
  const { data: { session } } = await sb.auth.getSession();
  const r = await fetch(`${C.url}/functions/v1/staff-admin`, { method: "POST", headers: { "Content-Type": "application/json", apikey: C.key, Authorization: "Bearer " + (useSession && session ? session.access_token : C.key) }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "FAILED");
  return j;
};
const FNERR = { BAD_USERNAME: "اسم المستخدم: حروف إنگليزية صغيرة وأرقام فقط (3 أحرف أو أكثر).", BAD_PASSWORD: "كلمة السر لازم 8 أحرف أو أكثر.", BAD_NAME: "اكتب الاسم.", USERNAME_TAKEN: "اسم المستخدم مستخدم قبل.", BAD_CODE: "رمز التهيئة غلط.", ALREADY_SETUP: "حساب الإدارة موجود. ادخل من صفحة الدخول.", FORBIDDEN: "ماعندك صلاحية.", CANT_DELETE_SELF: "ما تگدر تحذف حسابك." };
const fnErr = e => FNERR[e.message] || "صار خلل، حاول مرة ثانية.";

$("#setupForm").addEventListener("submit", async e => {
  e.preventDefault();
  try {
    await fn({ action: "bootstrap", code: $("#sCode").value, full_name: $("#sName").value, username: $("#sUser").value.trim().toLowerCase(), password: $("#sPass").value }, false);
    msg($("#setupMsg"), "تم إنشاء حساب الإدارة. هسه ادخل بيه.", "ok");
    setTimeout(() => { location.hash = "#staff"; }, 1200);
  } catch (err) { msg($("#setupMsg"), fnErr(err)); }
});
$("#loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  const u = $("#lUser").value.trim().toLowerCase();
  const { error } = await sb.auth.signInWithPassword({ email: `${u}@${C.staffDomain}`, password: $("#lPass").value });
  if (error) return msg($("#loginMsg"), "اسم المستخدم أو كلمة السر غلط.");
  $("#lPass").value = ""; msg($("#loginMsg"), "");
  route();
});
$("#logout").addEventListener("click", async () => { await sb.auth.signOut(); S.profile = null; if (channel) sb.removeChannel(channel); route(); });

async function enterStaff() {
  $("#loginBox").classList.add("hidden"); $("#setupBox").classList.add("hidden"); $("#dash").classList.add("hidden");
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { $("#loginBox").classList.remove("hidden"); return; }
  const { data: p } = await sb.from("staff_profiles").select("*").eq("user_id", session.user.id).maybeSingle();
  if (!p || !p.active) { await sb.auth.signOut(); $("#loginBox").classList.remove("hidden"); msg($("#loginMsg"), "الحساب موقوف أو غير موجود. راجع الإدارة."); return; }
  S.profile = p;
  const dc = await sb.from("clinic_doctors").select("*").order("sort"); if (dc.data) S.docs = dc.data;
  if (p.role === "admin") { const sp = await sb.from("staff_profiles").select("*").order("created_at"); S.staff = sp.data || []; }
  $("#whoName").textContent = p.full_name; $("#whoRole").textContent = p.role === "admin" ? "· الإدارة" : "· سكرتارية";
  const tabs = p.role === "admin" ? [["b", "الحجوزات"], ["d", "الأطباء"], ["s", "الموظفين والربط"], ["p", "الأقسام"], ["c", "الإعدادات"]] : [["b", "الحجوزات"]];
  $("#tabs").innerHTML = tabs.map(([k, t]) => `<button class="tab" data-tab="${k}">${t}</button>`).join("");
  $("#dash").classList.remove("hidden");
  showTab("b");
}
$("#tabs").addEventListener("click", e => { const b = e.target.closest("[data-tab]"); if (b) showTab(b.dataset.tab); });
function showTab(k) {
  $$("#tabs .tab").forEach(b => b.classList.toggle("on", b.dataset.tab === k));
  ({ b: tabBookings, d: tabDoctors, s: tabStaff, p: tabDeps, c: tabSettings })[k]();
}

/* ----- الحجوزات ----- */
let channel = null, bDate = null, reloadBookings = null, timer = null;
function tabBookings() {
  bDate = bDate || S.today;
  const myDocs = S.profile.role === "admin" ? S.docs : S.docs.filter(d => d.secretary_id === S.profile.user_id);
  $("#tabBody").innerHTML = `
    <div class="bar noprint">
      <div><label for="bD">اليوم</label><input type="date" id="bD" value="${bDate}"></div>
      <div><label for="bDoc">الطبيب</label><select id="bDoc"><option value="">الكل</option>${myDocs.map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join("")}</select></div>
      <div><label for="bSt">الحالة</label><select id="bSt"><option value="">الكل</option><option value="active">غير الملغية</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></div>
      <div><label for="bQ">بحث</label><input id="bQ" placeholder="اسم أو رقم"></div>
      <div style="flex:0 0 auto;display:flex;gap:8px"><button class="btn green small" id="bAdd">+ حجز</button><button class="btn ghost small" id="bPrint">طباعة</button></div>
    </div>
    <div class="muted noprint" id="bDay"></div>
    <div class="stats" id="bStats"></div>
    <div id="bList" class="card">جاري التحميل…</div>`;
  if (!myDocs.length) $("#bList").innerHTML = `<p class="muted">ماكو أطباء مربوطين بحسابك. راجع الإدارة حتى تربطك بأطبائك.</p>`;
  const prev = new Set();
  let rows = [];
  reloadBookings = async () => {
    bDate = $("#bD").value || S.today;
    $("#bDay").textContent = dayLabel(bDate) + (bDate === S.today ? " (اليوم)" : "");
    const { data, error } = await sb.from("appointments").select("*").eq("appt_date", bDate).order("doctor_id").order("serial");
    if (error) { $("#bList").innerHTML = `<div class="msg err">ما گدرت أجيب الحجوزات.</div>`; return; }
    const fresh = new Set(prev.size ? data.filter(r => !prev.has(r.id)).map(r => r.id) : []);
    data.forEach(r => prev.add(r.id));
    rows = data; draw(fresh);
  };
  function draw(fresh = new Set()) {
    const fd = +$("#bDoc").value || null, fs = $("#bSt").value, q = $("#bQ").value.trim();
    let list = rows.filter(r => (!fd || r.doctor_id === fd) && (!fs || (fs === "active" ? r.status !== "cancelled" : r.status === fs)) && (!q || r.patient_name.includes(q) || (r.phone || "").includes(q) || String(r.serial) === q));
    const act = rows.filter(r => r.status !== "cancelled" && (!fd || r.doctor_id === fd));
    $("#bStats").innerHTML = `<div class="stat"><b>${act.length}</b><span>حجز فعّال</span></div><div class="stat g"><b>${act.filter(r => r.status === "arrived" || r.status === "done").length}</b><span>حضروا</span></div><div class="stat"><b>${act.filter(r => r.status === "done").length}</b><span>تمت المعاينة</span></div><div class="stat"><b>${rows.filter(r => r.status === "cancelled").length}</b><span>ملغي</span></div>`;
    if (!myDocs.length) return;
    const groups = [...new Set(list.map(r => r.doctor_id))];
    $("#bList").innerHTML = groups.length ? groups.map(id => {
      const d = docById(id), rs = list.filter(r => r.doctor_id === id);
      const rsv = S.settings.reserved_slots ?? 3, used = new Set(rows.filter(r => r.doctor_id === id && r.status !== "cancelled").map(r => r.serial));
      const rhtml = rsv > 0 ? `<div class="resv">أرقام الاستقبال: ${Array.from({ length: rsv }, (_, i) => `<b class="${used.has(i + 1) ? "used" : ""}">${i + 1}</b>`).join("")}</div>` : "";
      return `<div class="docgroup"><h4>${esc(d?.name || "طبيب")} <span class="pill">${rs.filter(r => r.status !== "cancelled").length}</span></h4>${rhtml}
      <div class="scroll"><table class="stack"><thead><tr><th>الرقم</th><th>الاسم</th><th>الموبايل</th><th>العمر</th><th>ملاحظة</th><th>وقت الحجز</th><th>الحالة</th></tr></thead><tbody>
      ${rs.map(r => `<tr class="${fresh.has(r.id) ? "new" : ""}"><td class="num" data-l="الرقم">${r.serial}</td><td data-l="الاسم">${esc(r.patient_name)}</td>
      <td data-l="الموبايل">${r.phone ? `<a href="tel:${esc(r.phone)}" dir="ltr">${esc(r.phone)}</a> · <a href="https://wa.me/964${esc(r.phone.slice(1))}" target="_blank" rel="noopener">واتساب</a>` : '<span class="muted">—</span>'}</td>
      <td data-l="العمر">${r.age ?? ""}</td><td data-l="ملاحظة">${esc(r.notes || "")}</td>
      <td data-l="وقت الحجز">${new Date(r.created_at).toLocaleTimeString("ar-IQ-u-nu-latn", { hour: "numeric", minute: "2-digit" })}</td>
      <td data-l="الحالة"><select class="st" data-st="${r.id}">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${r.status === k ? "selected" : ""}>${v}</option>`).join("")}</select></td></tr>`).join("")}
      </tbody></table></div></div>`;
    }).join("") : `<p class="muted">ماكو حجوزات بهذا اليوم${fd || fs || q ? " حسب الفلتر" : ""}.</p>`;
  }
  $("#bD").addEventListener("change", () => { prev.clear(); reloadBookings(); });
  ["#bDoc", "#bSt"].forEach(s => $(s).addEventListener("change", () => draw()));
  $("#bQ").addEventListener("input", () => draw());
  $("#bPrint").addEventListener("click", () => window.print());
  $("#bAdd").addEventListener("click", () => openBook(+$("#bDoc").value || null, true));
  $("#bList").addEventListener("change", async e => {
    const s = e.target.closest("[data-st]"); if (!s) return;
    s.disabled = true;
    const { error } = await sb.from("appointments").update({ status: s.value, updated_at: new Date().toISOString() }).eq("id", +s.dataset.st);
    s.disabled = false;
    if (error) { alertBox("ما انحفظ التغيير."); reloadBookings(); return; }
    const r = rows.find(x => x.id === +s.dataset.st); if (r) r.status = s.value; draw();
  });
  reloadBookings();
  if (channel) sb.removeChannel(channel);
  channel = sb.channel("appts").on("postgres_changes", { event: "*", schema: "public", table: "appointments" }, p => { if ((p.new?.appt_date || p.old?.appt_date) === bDate || p.eventType === "DELETE") reloadBookings(); }).subscribe();
  clearInterval(timer); timer = setInterval(() => { if (!document.hidden && $("#bD")) reloadBookings(); }, 60000);
}
function alertBox(t) { $("#editBody").innerHTML = `<h3>تنبيه</h3><p>${esc(t)}</p><button class="btn blue" data-close>تمام</button>`; openModal("#editModal"); }

/* ----- الأطباء ----- */
function tabDoctors() {
  const secName = id => S.staff.find(s => s.user_id === id)?.full_name || "—";
  $("#tabBody").innerHTML = `<div class="bar"><div class="muted">الطبيب المربوط بسكرتيرة، حجوزاته تنزل بحسابها.</div><div style="flex:0 0 auto"><button class="btn green small" id="addDoc">+ إضافة طبيب</button></div></div>
  <div class="card scroll"><table class="stack"><thead><tr><th></th><th>الاسم</th><th>القسم</th><th>السكرتيرة</th><th>أيام الدوام</th><th>الحد اليومي</th><th>الحالة</th><th></th></tr></thead><tbody>
  ${S.docs.map(d => `<tr><td data-l=""><img src="${esc(photo(d))}" alt="" style="width:44px;height:50px;object-fit:cover;border-radius:999px 999px 8px 8px"></td><td data-l="الاسم"><b>${esc(d.name)}</b><div class="muted">${esc(d.specialty)}</div></td><td data-l="القسم">${esc(depName(d.department_id))}</td><td data-l="السكرتيرة">${esc(secName(d.secretary_id))}</td><td data-l="أيام الدوام">${d.work_days.length === 7 ? "كل يوم" : [6, 0, 1, 2, 3, 4, 5].filter(x => d.work_days.includes(x)).map(x => DAYN[x]).join("، ")}</td><td data-l="الحد اليومي">${d.daily_limit ?? "مفتوح"}</td><td data-l="الحالة">${d.active ? '<span class="pill done">ظاهر</span>' : '<span class="pill cancelled">مخفي</span>'}</td><td data-l=""><button class="btn ghost small" data-ed="${d.id}">تعديل</button></td></tr>`).join("")}
  </tbody></table></div>`;
  $("#addDoc").addEventListener("click", () => editDoc(null));
  $("#tabBody").addEventListener("click", e => { const b = e.target.closest("[data-ed]"); if (b) editDoc(+b.dataset.ed); });
}
function editDoc(id) {
  const d = docById(id) || { name: "", specialty: "", details: "", hours_text: "السبت – الخميس: 3:30 العصر – 8 بالليل", work_days: [6, 0, 1, 2, 3, 4], daily_limit: null, sort: S.docs.length + 1, active: true, department_id: S.deps[0]?.id, secretary_id: null, photo_url: "" };
  const secs = S.staff.filter(s => s.role === "secretary");
  $("#editBody").innerHTML = `<h3>${id ? "تعديل طبيب" : "إضافة طبيب"}</h3><form id="docForm">
    <label>الاسم</label><input name="name" value="${esc(d.name)}" required maxlength="80">
    <div class="row2"><div><label>القسم</label><select name="department_id">${S.deps.map(p => `<option value="${p.id}" ${p.id === d.department_id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></div>
    <div><label>الاختصاص</label><input name="specialty" value="${esc(d.specialty)}" required maxlength="80"></div></div>
    <label>تفاصيل الاختصاص</label><textarea name="details" maxlength="600">${esc(d.details || "")}</textarea>
    <label>الدوام (نص يظهر للناس)</label><input name="hours_text" value="${esc(d.hours_text || "")}" maxlength="120">
    <label>أيام الحجز</label><div class="checks">${[6, 0, 1, 2, 3, 4, 5].map(x => `<label><input type="checkbox" name="wd" value="${x}" ${d.work_days.includes(x) ? "checked" : ""}>${DAYN[x]}</label>`).join("")}</div>
    <div class="row2"><div><label>السكرتيرة المسؤولة</label><select name="secretary_id"><option value="">بدون</option>${secs.map(s => `<option value="${s.user_id}" ${s.user_id === d.secretary_id ? "selected" : ""}>${esc(s.full_name)}</option>`).join("")}</select></div>
    <div><label>الحد اليومي <span class="opt">(فارغ = مفتوح)</span></label><input name="daily_limit" inputmode="numeric" value="${d.daily_limit ?? ""}"></div></div>
    <div class="row2"><div><label>الترتيب</label><input name="sort" inputmode="numeric" value="${d.sort}"></div>
    <div><label>الظهور</label><select name="active"><option value="1" ${d.active ? "selected" : ""}>ظاهر للحجز</option><option value="0" ${!d.active ? "selected" : ""}>مخفي</option></select></div></div>
    <label>الصورة <span class="opt">(عمودية أفضل)</span></label><input type="file" name="photo" accept="image/*">
    <div id="docMsg"></div>
    <div class="actions"><button class="btn green" type="submit">حفظ</button>${id ? `<button class="btn ghost" type="button" id="delDoc">حذف</button>` : ""}<button class="btn ghost" type="button" data-close>إلغاء</button></div></form>`;
  openModal("#editModal");
  $("#docForm").addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target, m = $("#docMsg"), fdat = new FormData(f);
    const wd = fdat.getAll("wd").map(Number);
    if (!wd.length) return msg(m, "اختار يوم دوام واحد على الأقل.");
    const row = { name: f.name.value.trim(), department_id: +f.department_id.value, specialty: f.specialty.value.trim(), details: f.details.value.trim() || null, hours_text: f.hours_text.value.trim() || null, work_days: wd, secretary_id: f.secretary_id.value || null, daily_limit: f.daily_limit.value.trim() ? Math.max(1, +f.daily_limit.value) : null, sort: +f.sort.value || 0, active: f.active.value === "1" };
    try {
      const file = f.photo.files[0];
      if (file) row.photo_url = await uploadPhoto(file);
      const q = id ? sb.from("clinic_doctors").update(row).eq("id", id) : sb.from("clinic_doctors").insert(row);
      const { error } = await q; if (error) throw error;
      const dc = await sb.from("clinic_doctors").select("*").order("sort"); S.docs = dc.data || S.docs;
      closeModal($("#editModal")); tabDoctors();
    } catch (err) { msg(m, "ما انحفظ: " + (err.message || "")); }
  });
  $("#delDoc")?.addEventListener("click", async () => {
    const { error } = await sb.from("clinic_doctors").delete().eq("id", id);
    if (error) return msg($("#docMsg"), "الطبيب عنده حجوزات مسجلة. خليه «مخفي» بدل الحذف.");
    S.docs = S.docs.filter(x => x.id !== id); closeModal($("#editModal")); tabDoctors();
  });
}
async function uploadPhoto(file) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  const sc = Math.min(1, 720 / img.width), cv = document.createElement("canvas");
  cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
  cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
  const blob = await new Promise(r => cv.toBlob(r, "image/jpeg", .85));
  const path = `${crypto.randomUUID()}.jpg`;
  const { error } = await sb.storage.from("doctor-photos").upload(path, blob, { contentType: "image/jpeg" });
  if (error) throw error;
  return sb.storage.from("doctor-photos").getPublicUrl(path).data.publicUrl;
}

/* ----- الموظفين والربط ----- */
function tabStaff() {
  $("#tabBody").innerHTML = `<div class="card"><h3>إضافة موظف</h3><form id="stForm"><div class="row2">
    <div><label>الاسم</label><input name="full_name" required maxlength="60"></div>
    <div><label>الصلاحية</label><select name="role"><option value="secretary">سكرتيرة</option><option value="admin">إدارة</option></select></div></div>
    <div class="row2"><div><label>اسم المستخدم <span class="opt">(إنگليزي)</span></label><input name="username" dir="ltr" required></div>
    <div><label>كلمة السر <span class="opt">(8+)</span></label><input name="password" dir="ltr" required></div></div>
    <div id="stMsg"></div><button class="btn green" style="margin-top:12px" type="submit">إنشاء الحساب</button></form></div>
    <div id="stList"></div>`;
  drawStaff();
  $("#stForm").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target;
    try {
      await fn({ action: "create", full_name: f.full_name.value, role: f.role.value, username: f.username.value.trim().toLowerCase(), password: f.password.value });
      msg($("#stMsg"), `انضاف الحساب. اسم المستخدم: ${f.username.value.trim().toLowerCase()}`, "ok"); f.reset();
      const sp = await sb.from("staff_profiles").select("*").order("created_at"); S.staff = sp.data || S.staff; drawStaff();
    } catch (err) { msg($("#stMsg"), fnErr(err)); }
  });
}
function drawStaff() {
  $("#stList").innerHTML = S.staff.map(s => `<div class="card"><div class="bar" style="margin:0;align-items:center"><div><b>${esc(s.full_name)}</b> <span class="muted" dir="ltr">@${esc(s.username)}</span> <span class="pill">${s.role === "admin" ? "إدارة" : "سكرتيرة"}</span> ${s.active ? "" : '<span class="pill cancelled">موقوف</span>'}</div>
    <div style="flex:0 0 auto;display:flex;gap:6px;flex-wrap:wrap">${s.user_id === S.profile.user_id ? '<span class="muted">(حسابك)</span>' : `<button class="btn ghost small" data-act="toggle" data-u="${s.user_id}">${s.active ? "إيقاف" : "تفعيل"}</button><button class="btn ghost small" data-act="pass" data-u="${s.user_id}">كلمة سر جديدة</button><button class="btn ghost small" data-act="del" data-u="${s.user_id}">حذف</button>`}</div></div>
    ${s.role === "secretary" ? `<label>أطبائها</label><div class="checks">${S.docs.map(d => `<label><input type="checkbox" data-link="${d.id}" data-u="${s.user_id}" ${d.secretary_id === s.user_id ? "checked" : ""}>${esc(d.name)}${d.secretary_id && d.secretary_id !== s.user_id ? ` <span class="muted">(${esc(S.staff.find(x => x.user_id === d.secretary_id)?.full_name || "")})</span>` : ""}</label>`).join("")}</div>` : ""}</div>`).join("");
}
document.addEventListener("change", async e => {
  const c = e.target.closest("[data-link]"); if (!c) return;
  const id = +c.dataset.link, sec = c.checked ? c.dataset.u : null;
  const { error } = await sb.from("clinic_doctors").update({ secretary_id: sec }).eq("id", id);
  if (error) { c.checked = !c.checked; return alertBox("ما انحفظ الربط."); }
  const d = docById(id); if (d) d.secretary_id = sec; drawStaff();
});
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const u = b.dataset.u, s = S.staff.find(x => x.user_id === u);
  if (b.dataset.act === "toggle") {
    const { error } = await sb.from("staff_profiles").update({ active: !s.active }).eq("user_id", u);
    if (!error) { s.active = !s.active; drawStaff(); } else alertBox("ما انحفظ.");
  } else if (b.dataset.act === "pass") {
    $("#editBody").innerHTML = `<h3>كلمة سر جديدة لـ ${esc(s.full_name)}</h3><form id="pf"><input name="p" dir="ltr" minlength="8" required><div id="pm"></div><div class="actions"><button class="btn green">حفظ</button><button class="btn ghost" type="button" data-close>إلغاء</button></div></form>`;
    openModal("#editModal");
    $("#pf").addEventListener("submit", async ev => { ev.preventDefault(); try { await fn({ action: "reset_password", user_id: u, password: ev.target.p.value }); msg($("#pm"), "تم التغيير.", "ok"); } catch (err) { msg($("#pm"), fnErr(err)); } });
  } else if (b.dataset.act === "del") {
    $("#editBody").innerHTML = `<h3>حذف حساب ${esc(s.full_name)}؟</h3><p>الحساب ينحذف نهائياً وأطباؤه يصيرون بدون سكرتيرة. الحجوزات تبقى.</p><div class="actions"><button class="btn blue" id="yesDel">نعم، احذف</button><button class="btn ghost" data-close>إلغاء</button></div><div id="dm"></div>`;
    openModal("#editModal");
    $("#yesDel").addEventListener("click", async () => {
      try { await fn({ action: "delete", user_id: u }); S.staff = S.staff.filter(x => x.user_id !== u); S.docs.forEach(d => { if (d.secretary_id === u) d.secretary_id = null; }); closeModal($("#editModal")); drawStaff(); }
      catch (err) { msg($("#dm"), fnErr(err)); }
    });
  }
});

/* ----- الأقسام ----- */
function tabDeps() {
  $("#tabBody").innerHTML = `<div class="card"><h3>إضافة قسم</h3><form id="dpForm" class="bar" style="margin:0"><div><input name="n" placeholder="اسم القسم" required maxlength="60"></div><div style="flex:0 0 auto"><button class="btn green small">إضافة</button></div></form><div id="dpMsg"></div></div>
  <div class="card scroll"><table><thead><tr><th>القسم</th><th>الترتيب</th><th>الظهور</th><th></th></tr></thead><tbody>
  ${S.deps.map(p => `<tr><td><input data-dn="${p.id}" value="${esc(p.name)}" maxlength="60"></td><td style="width:90px"><input data-ds="${p.id}" value="${p.sort}" inputmode="numeric"></td><td><select data-da="${p.id}"><option value="1" ${p.active ? "selected" : ""}>ظاهر</option><option value="0" ${!p.active ? "selected" : ""}>مخفي</option></select></td><td><button class="btn ghost small" data-dsave="${p.id}">حفظ</button></td></tr>`).join("")}
  </tbody></table></div>`;
  $("#dpForm").addEventListener("submit", async e => {
    e.preventDefault();
    const { error } = await sb.from("clinic_departments").insert({ name: e.target.n.value.trim(), sort: S.deps.length + 1 });
    if (error) return msg($("#dpMsg"), "ما انضاف (يمكن الاسم موجود).");
    const r = await sb.from("clinic_departments").select("*").order("sort"); S.deps = r.data || S.deps; tabDeps();
  });
  $("#tabBody").addEventListener("click", async e => {
    const b = e.target.closest("[data-dsave]"); if (!b) return; const id = +b.dataset.dsave;
    const row = { name: $(`[data-dn="${id}"]`).value.trim(), sort: +$(`[data-ds="${id}"]`).value || 0, active: $(`[data-da="${id}"]`).value === "1" };
    const { error } = await sb.from("clinic_departments").update(row).eq("id", id);
    b.textContent = error ? "ما انحفظ" : "انحفظ ✓"; if (!error) Object.assign(S.deps.find(p => p.id === id), row);
    setTimeout(() => { b.textContent = "حفظ"; }, 1500);
  });
}

/* ----- الإعدادات ----- */
function tabSettings() {
  const s = S.settings;
  $("#tabBody").innerHTML = `<div class="card"><h3>إعدادات الحجز</h3><form id="cfForm">
    <label>الحجز الإلكتروني</label><select name="open"><option value="1" ${s.booking_open ? "selected" : ""}>مفتوح</option><option value="0" ${!s.booking_open ? "selected" : ""}>متوقف</option></select>
    <div class="row2"><div><label>كم يوم قدّام يگدر الشخص يحجز</label><input name="days" inputmode="numeric" value="${s.days_ahead}"></div>
    <div><label>أرقام محجوزة للاستقبال</label><input name="rs" inputmode="numeric" value="${s.reserved_slots ?? 3}"></div></div>
    <p class="muted">حجز الناس من الموقع يبدي من الرقم اللي بعدها. الأرقام المحجوزة تنطيها السكرتيرة من «+ حجز».</p>
    <div class="row2"><div><label>آخر وقت لحجز نفس اليوم</label><input type="time" name="cw" value="${String(s.cutoff_weekday).slice(0, 5)}"></div>
    <div><label>آخر وقت يوم الجمعة</label><input type="time" name="cf" value="${String(s.cutoff_friday).slice(0, 5)}"></div></div>
    <label>تنبيه يظهر بأعلى صفحة الحجز <span class="opt">(اختياري)</span></label><input name="notice" maxlength="300" value="${esc(s.notice || "")}">
    <div id="cfMsg"></div><button class="btn green" style="margin-top:12px">حفظ</button></form>
    <p class="muted">رابط صفحة الحجز للناس: <span dir="ltr">${esc(location.origin + location.pathname)}</span><br>رابط دخول الموظفين: <span dir="ltr">${esc(location.origin + location.pathname)}#staff</span></p></div>`;
  $("#cfForm").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target;
    const row = { booking_open: f.open.value === "1", days_ahead: Math.min(60, Math.max(0, +f.days.value || 0)), cutoff_weekday: f.cw.value, cutoff_friday: f.cf.value, notice: f.notice.value.trim() || null, reserved_slots: Math.min(20, Math.max(0, +f.rs.value || 0)) };
    const { error } = await sb.from("clinic_settings").update(row).eq("id", 1);
    if (error) return msg($("#cfMsg"), "ما انحفظ.");
    Object.assign(S.settings, row); msg($("#cfMsg"), "انحفظت الإعدادات.", "ok");
  });
}

/* ===================== التنقل ===================== */
async function route() {
  const h = location.hash;
  $$(".modal:not(.hidden)").forEach(closeModal);
  const staff = h === "#staff" || h === "#setup";
  $("#publicView").classList.toggle("hidden", staff);
  $("#staffView").classList.toggle("hidden", !staff);
  $("#staffLink").classList.toggle("hidden", staff);
  $("#mbar").classList.toggle("hidden", staff);
  if (h === "#setup") { $("#loginBox").classList.add("hidden"); $("#dash").classList.add("hidden"); $("#setupBox").classList.remove("hidden"); return; }
  if (staff) return enterStaff();
  if (channel) { sb.removeChannel(channel); channel = null; }
  clearInterval(timer);
  renderPublic();
}
window.addEventListener("hashchange", route);
(async () => {
  try { await loadBase(); }
  catch { $("#docs").innerHTML = `<div class="doc empty">ما گدرنا نحمّل الأطباء. تأكد من الإنترنت وحدّث الصفحة.</div>`; }
  route();
})();
/* واجهة صغيرة لملف site.js (أقسام موقع المجمع) */
window.SAMA_APP = { openBook: id => openBook(id || null), docs: () => S.docs, ready: () => !!S.settings };
}
