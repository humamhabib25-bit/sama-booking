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
  BAD_PHONE: "رقم الموبايل لازم يكون عراقي ويبدي بـ 07 (11 رقم).",
  PHONE_REQUIRED: "اكتب رقم الموبايل حتى يوصلك الوصل وتگدر نتواصل وياك.",
  AGE_REQUIRED: "اكتب عمر المراجع.",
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

const S = { settings: null, deps: [], docs: [], links: [], today: ymd(new Date()), now: "00:00", sel: { doc: null, date: null }, profile: null, staff: [] };
const PALETTE = ["#DCEAF7", "#F6E1E8", "#E2F1E4", "#FBEBD5", "#E8E2F4", "#D9F0EF", "#F3F0D6", "#FDE2D6", "#E0E7F1", "#EAF3D8", "#F1DDF0", "#D8ECF7"];
const docColor = d => d?.color || PALETTE[Math.max(0, S.docs.indexOf(d)) % PALETTE.length];
const isAdmin = () => S.profile?.role === "admin";
// الأطباء المربوطين بموظف (أكثر من موظف يگدر ينربط بنفس الطبيب)
const linkedUsers = docId => [...new Set([...S.links.filter(l => l.doctor_id === docId).map(l => l.user_id), ...(S.docs.find(d => d.id === docId)?.secretary_id ? [S.docs.find(d => d.id === docId).secretary_id] : [])])];
const myDocs = () => isAdmin() ? S.docs : S.docs.filter(d => linkedUsers(d.id).includes(S.profile?.user_id));
const waNum = p => { const d = String(p || "").replace(/\D/g, ""); return d.startsWith("964") ? d : d.startsWith("0") ? "964" + d.slice(1) : d.length === 10 ? "964" + d : d; };
const SITE_URL = "https://humamhabib25-bit.github.io/sama-booking/";
const WA_DEFAULT = "مجمع سما الدير التخصصي\nوصل حجز موعد ✓\n\nرقم الحجز: {الرقم}\nالاسم: {الاسم}\nالطبيب: {الطبيب}\nاليوم: {اليوم}\nرمز التحقق: {الرمز}\n\nراوي هذا الوصل للاستقبال وقت توصل.\n{الرابط}";
function waText(t) {
  const tpl = S.settings?.wa_template || WA_DEFAULT;
  const map = { "{الرقم}": t.serial, "{الاسم}": t.name, "{الطبيب}": t.doctor, "{اليوم}": dayLabel(String(t.date)), "{الرمز}": t.code, "{الدوام}": t.hours || "", "{الرابط}": SITE_URL };
  return tpl.replace(/\{[^}]+\}/g, k => map[k] ?? k);
}
const depName = id => S.deps.find(d => d.id === id)?.name || "";
const docById = id => S.docs.find(d => d.id === id);
const photo = d => (!d.photo_url || d.photo_url.endsWith("logo.png")) ? "img/logo-mark.svg" : d.photo_url;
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
    sb.from("clinic_doctors").select("id,department_id,name,specialty,details,photo_url,work_days,hours_text,daily_limit,sort,active,color").order("sort")
  ]);
  if (t.data) { S.today = t.data.today; S.now = t.data.time; }
  S.settings = st.data || { booking_open: true, days_ahead: 7, cutoff_weekday: "20:00", cutoff_friday: "12:00" };
  S.deps = dp.data || []; S.docs = dc.data || [];
  if (dc.error) throw dc.error;
  window.dispatchEvent(new CustomEvent("sama:ready", { detail: S.settings }));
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
  if (staffOnly && S.profile && !isAdmin()) docs = docs.filter(d => linkedUsers(d.id).includes(S.profile.user_id));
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
  const phoneReq = !staffMode && S.settings.phone_required, ageReq = !staffMode && S.settings.age_required;
  $("#phoneOpt").innerHTML = phoneReq ? '<span class="req">*</span>' : "(اختياري)";
  $("#ageOpt").innerHTML = ageReq ? '<span class="req">*</span>' : "(اختياري)";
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
  if (!phone && !bookStaffMode && S.settings.phone_required) return msg(m, ERR.PHONE_REQUIRED);
  if (phone && !/^(\+?964|0)?7\d{9}$/.test(phone.replace(/[\s-]/g, ""))) return msg(m, ERR.BAD_PHONE);
  if (age == null && !bookStaffMode && S.settings.age_required) return msg(m, ERR.AGE_REQUIRED);
  btn.disabled = true; btn.textContent = "جاري التثبيت…";
  try {
    const { data, error } = await sb.rpc("book_appointment", { p_doctor: S.sel.doc, p_date: S.sel.date, p_name: name, p_phone: phone || null, p_age: age, p_notes: $("#fNotes").value.trim() || null, p_reserved: bookStaffMode && $("#fResv").checked });
    if (error) throw error;
    if (!data || data.serial == null) throw new Error("NO_TICKET");
    closeModal($("#bookModal"));
    $("#bookForm").reset();
    showTicket(data, bookStaffMode);
    if (bookStaffMode && typeof reloadBookings === "function") reloadBookings();
  } catch (err) { msg(m, err?.message === "NO_TICKET" ? "انحجز الموعد بس ما وصلنا الوصل. احجز مرة ثانية بنفس الاسم والرقم ويطلعلك نفس رقمك." : errText(err)); }
  finally { btn.disabled = false; btn.textContent = "ثبّت الحجز"; }
});

/* ===================== وصل الحجز ===================== */
let lastTicket = null;
const logoImg = new Image(); logoImg.src = "img/logo-badge.png";
const within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
// الوصل يفتح فوراً بالمعلومات، والصورة تترسم بعدين (حتى لو الخط أو الشعار تأخر بالتحميل)
async function showTicket(t, staffMode = false) {
  lastTicket = t;
  $("#tTitle").textContent = t.existing ? "عندك حجز سابق بنفس اليوم" : "تم الحجز ✓";
  msg($("#tMsg"), t.existing ? "هذا رقمك اللي حجزته قبل. ما انضاف حجز جديد." : "", "info");
  $("#tSum").innerHTML = `<span class="big">${esc(t.serial)}</span><div><b>${esc(t.name)}</b></div><div>${esc(t.doctor)}</div><div class="muted">${esc(dayLabel(String(t.date)))} · رمز التحقق ${esc(t.code)}</div>`;
  const wa = $("#tWa"), st = S.settings || {};
  if (staffMode && st.wa_staff !== false && t.phone) { wa.href = `https://wa.me/${waNum(t.phone)}?text=${encodeURIComponent(waText(t))}`; wa.textContent = "إرسال الوصل لواتساب المراجع"; wa.classList.remove("hidden"); }
  else if (!staffMode && st.wa_public !== false) { wa.href = `https://wa.me/${waNum(C.clinicPhone)}?text=${encodeURIComponent(waText(t))}`; wa.textContent = "احفظ الوصل بالواتساب"; wa.classList.remove("hidden"); }
  else wa.classList.add("hidden");
  $("#tFoot").textContent = staffMode ? "إرسال الوصل يفتح محادثة المراجع والوصل مكتوب، بس دوس إرسال." : (st.wa_public !== false ? "«احفظ الوصل بالواتساب» يفتح محادثة المجمع والوصل مكتوب، دوس إرسال حتى يبقى الوصل عندك ونأكدلك الحجز. " : "") + "احتفظ بالوصل وراويه للاستقبال.";
  $("#ticket").classList.add("hidden");
  openModal("#ticketModal");
  if (staffMode && st.wa_auto && t.phone) window.open(wa.href, "_blank");
  try {
    await within(Promise.all([document.fonts.load('700 60px "Janna"'), document.fonts.load('400 30px "Janna"')]), 1500);
    if (!logoImg.complete) await within(new Promise(r => { logoImg.onload = logoImg.onerror = r; }), 1500);
  } catch {}
  try { drawTicket(t); $("#ticket").classList.remove("hidden"); } catch (e) { console.error(e); }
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
  ctx.fillText((S.settings?.ticket_note || C.clinicAddress) + " · " + C.clinicPhone, cx, 1310);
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
  const [dc, lk] = await Promise.all([sb.from("clinic_doctors").select("*").order("sort"), sb.from("doctor_staff").select("doctor_id,user_id")]);
  if (dc.data) S.docs = dc.data; S.links = lk.data || [];
  if (p.role === "admin") { const sp = await sb.from("staff_profiles").select("*").order("created_at"); S.staff = sp.data || []; }
  $("#whoName").textContent = p.full_name; $("#whoRole").textContent = p.role === "admin" ? "· الإدارة" : "· الاستقبال";
  await loadVisitBase().catch(() => {});
  const tabs = p.role === "admin" ? [["b", "الحجوزات"], ["v", "زيارات اليوم"], ["t", "الإحصائيات"], ["d", "الأطباء"], ["s", "الموظفين والربط"], ["p", "الأقسام"], ["c", "الإعدادات"]] : [["b", "الحجوزات"], ["v", "زيارات اليوم"]];
  $("#tabs").innerHTML = tabs.map(([k, t]) => `<button class="tab" data-tab="${k}">${t}</button>`).join("");
  $("#dash").classList.remove("hidden");
  showTab(p.role !== "admin" && !myDocs().length ? "v" : "b");
}
$("#tabs").addEventListener("click", e => { const b = e.target.closest("[data-tab]"); if (b) showTab(b.dataset.tab); });
function showTab(k) {
  $$("#tabs .tab").forEach(b => b.classList.toggle("on", b.dataset.tab === k));
  ({ b: tabBookings, v: tabVisits, t: tabStats, d: tabDoctors, s: tabStaff, p: tabDeps, c: () => { tabSettings(); drawTplAdmin(); } })[k]();
}

/* ----- الحجوزات ----- */
let channel = null, bDate = null, reloadBookings = null, timer = null, bRows = [];
function tabBookings() {
  bDate = bDate || S.today;
  const docs = myDocs();
  const multi = S.settings.staff_multi !== false;
  $("#tabBody").innerHTML = `
    <div class="bar noprint">
      <div><label for="bD">اليوم</label><input type="date" id="bD" value="${bDate}"></div>
      <div><label for="bDoc">الطبيب</label><select id="bDoc"><option value="">الكل</option>${docs.map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join("")}</select></div>
      <div><label for="bSt">الحالة</label><select id="bSt"><option value="">الكل</option><option value="active">غير الملغية</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></div>
      <div><label for="bQ">بحث</label><input id="bQ" placeholder="اسم أو رقم"></div>
      <div style="flex:0 0 auto;display:flex;gap:8px;flex-wrap:wrap"><button class="btn green small" id="bAdd">+ حجز</button>${multi ? `<button class="btn green small" id="bMulti">+ حجز متعدد</button>` : ""}<button class="btn ghost small" id="bPrint">طباعة</button></div>
    </div>
    <div class="muted noprint" id="bDay"></div>
    <div class="stats" id="bStats"></div>
    <div id="bList" class="card">جاري التحميل…</div>`;
  if (!docs.length) $("#bList").innerHTML = `<p class="muted">ماكو أطباء مربوطين بحسابك. راجع الإدارة حتى تربطك بأطبائك.</p>`;
  const prev = new Set();
  const mine = new Set(docs.map(d => d.id));
  reloadBookings = async () => {
    if (!$("#bD")) return;
    bDate = $("#bD").value || S.today;
    $("#bDay").textContent = dayLabel(bDate) + (bDate === S.today ? " (اليوم)" : "");
    const { data, error } = await sb.from("appointments").select("*").eq("appt_date", bDate).order("doctor_id").order("serial");
    if (error) { $("#bList").innerHTML = `<div class="msg err">ما گدرت أجيب الحجوزات.</div>`; return; }
    const rows = data.filter(r => mine.has(r.doctor_id));
    const fresh = new Set(prev.size ? rows.filter(r => !prev.has(r.id)).map(r => r.id) : []);
    rows.forEach(r => prev.add(r.id));
    bRows = rows; draw(fresh);
  };
  const filtered = () => {
    const fd = +$("#bDoc").value || null, fs = $("#bSt").value, q = $("#bQ").value.trim();
    return bRows.filter(r => (!fd || r.doctor_id === fd) && (!fs || (fs === "active" ? r.status !== "cancelled" : r.status === fs)) && (!q || r.patient_name.includes(q) || (r.phone || "").includes(q) || String(r.serial) === q));
  };
  function draw(fresh = new Set()) {
    const fd = +$("#bDoc").value || null, fs = $("#bSt").value, q = $("#bQ").value.trim();
    const list = filtered();
    const act = bRows.filter(r => r.status !== "cancelled" && (!fd || r.doctor_id === fd));
    $("#bStats").innerHTML = `<div class="stat"><b>${act.length}</b><span>حجز فعّال</span></div><div class="stat g"><b>${act.filter(r => r.status === "arrived" || r.status === "done").length}</b><span>حضروا</span></div><div class="stat"><b>${act.filter(r => r.status === "done").length}</b><span>تمت المعاينة</span></div><div class="stat"><b>${bRows.filter(r => r.status === "cancelled").length}</b><span>ملغي</span></div>`;
    if (!docs.length) return;
    const groups = [...new Set(list.map(r => r.doctor_id))];
    $("#bList").innerHTML = groups.length ? groups.map(id => {
      const d = docById(id), rs = list.filter(r => r.doctor_id === id);
      const rsv = S.settings.reserved_slots ?? 3, used = new Set(bRows.filter(r => r.doctor_id === id && r.status !== "cancelled").map(r => r.serial));
      const rhtml = rsv > 0 ? `<div class="resv">أرقام الاستقبال: ${Array.from({ length: rsv }, (_, i) => `<b class="${used.has(i + 1) ? "used" : ""}">${i + 1}</b>`).join("")}</div>` : "";
      return `<div class="docgroup" style="--dc:${esc(docColor(d))}"><h4><span class="swatch" style="background:${esc(docColor(d))}"></span>${esc(d?.name || "طبيب")} <span class="pill">${rs.filter(r => r.status !== "cancelled").length}</span></h4>${rhtml}
      <div class="scroll"><table class="stack"><thead><tr><th>الرقم</th><th>الاسم</th><th>الموبايل</th><th>العمر</th><th>ملاحظة</th><th>وقت الحجز</th><th>الحالة</th></tr></thead><tbody>
      ${rs.map(r => `<tr class="${fresh.has(r.id) ? "new" : ""}"><td class="num" data-l="الرقم">${r.serial}</td><td data-l="الاسم">${esc(r.patient_name)}</td>
      <td data-l="الموبايل">${r.phone ? `<a href="tel:${esc(r.phone)}" dir="ltr">${esc(r.phone)}</a> · <a href="https://wa.me/${waNum(r.phone)}?text=${encodeURIComponent(waText({ serial: r.serial, name: r.patient_name, doctor: d?.name || "", date: r.appt_date, code: r.ticket_code, hours: d?.hours_text }))}" target="_blank" rel="noopener">إرسال الوصل</a>` : '<span class="muted">—</span>'}</td>
      <td data-l="العمر">${r.age ?? ""}</td><td data-l="ملاحظة">${esc(r.notes || "")}</td>
      <td data-l="وقت الحجز">${new Date(r.created_at).toLocaleTimeString("ar-IQ-u-nu-latn", { hour: "numeric", minute: "2-digit" })}</td>
      <td data-l="الحالة"><select class="st" data-st="${r.id}">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${r.status === k ? "selected" : ""}>${v}</option>`).join("")}</select></td></tr>`).join("")}
      </tbody></table></div></div>`;
    }).join("") : `<p class="muted">ماكو حجوزات بهذا اليوم${fd || fs || q ? " حسب الفلتر" : ""}.</p>`;
  }
  $("#bD").addEventListener("change", () => { prev.clear(); reloadBookings(); });
  ["#bDoc", "#bSt"].forEach(s => $(s).addEventListener("change", () => draw()));
  $("#bQ").addEventListener("input", () => draw());
  $("#bPrint").addEventListener("click", () => printBookings(filtered()));
  $("#bAdd").addEventListener("click", () => openBook(+$("#bDoc").value || null, true));
  $("#bMulti")?.addEventListener("click", () => openMulti(+$("#bDoc").value || null));
  $("#bList").addEventListener("change", async e => {
    const s = e.target.closest("[data-st]"); if (!s) return;
    s.disabled = true;
    const { error } = await sb.from("appointments").update({ status: s.value, updated_at: new Date().toISOString() }).eq("id", +s.dataset.st);
    s.disabled = false;
    if (error) { alertBox("ما انحفظ التغيير."); reloadBookings(); return; }
    const r = bRows.find(x => x.id === +s.dataset.st); if (r) r.status = s.value; draw();
  });
  reloadBookings();
  if (channel) sb.removeChannel(channel);
  channel = sb.channel("appts").on("postgres_changes", { event: "*", schema: "public", table: "appointments" }, p => { if ((p.new?.appt_date || p.old?.appt_date) === bDate || p.eventType === "DELETE") reloadBookings(); }).subscribe();
  clearInterval(timer); timer = setInterval(() => { if (!document.hidden && $("#bD")) reloadBookings(); }, 60000);
}
function alertBox(t) { $("#editBody").innerHTML = `<h3>تنبيه</h3><p>${esc(t)}</p><button class="btn blue" data-close>تمام</button>`; openModal("#editModal"); }

/* ----- الطباعة: جدول أعمدة، وكل طبيب بلونه ----- */
function printBookings(list) {
  const fd = +$("#bDoc")?.value || null;
  const groups = [...new Set(list.map(r => r.doctor_id))];
  const total = list.filter(r => r.status !== "cancelled").length;
  $("#printArea").innerHTML = `
    <div class="ph"><div><h2>حجوزات ${esc(dayLabel(bDate))}</h2><div>${fd ? esc(docById(fd)?.name || "") : "كل الأطباء"} · ${total} حجز فعّال</div></div><img src="img/logo-mark.svg" alt=""></div>
    <table class="ptable"><thead><tr><th>الرقم</th><th>اسم المراجع</th><th>الموبايل</th><th>العمر</th><th>ملاحظة</th><th>الحالة</th><th>حضر</th></tr></thead><tbody>
    ${groups.map(id => { const d = docById(id), c = docColor(d), rs = list.filter(r => r.doctor_id === id);
      return `<tr class="dh"><td colspan="7" style="background:${esc(c)}">${esc(d?.name || "طبيب")} — ${esc(d?.specialty || "")} · ${rs.filter(r => r.status !== "cancelled").length} حجز</td></tr>` +
        rs.map(r => `<tr style="background:${esc(c)}66"><td class="n">${r.serial}</td><td>${esc(r.patient_name)}</td><td dir="ltr" style="text-align:right">${esc(r.phone || "")}</td><td>${r.age ?? ""}</td><td>${esc(r.notes || "")}</td><td>${STATUS[r.status] || ""}</td><td></td></tr>`).join("");
    }).join("") || `<tr><td colspan="7">ماكو حجوزات.</td></tr>`}
    </tbody></table>
    <div class="pfoot">${esc(C.clinicName)} · طُبعت ${new Date().toLocaleString("ar-IQ-u-nu-latn")}</div>`;
  setTimeout(() => window.print(), 80);
}

/* ----- حجز متعدد لنفس الطبيب ----- */
function mRow(i) { return `<div class="mrow"><span>${i}</span><input placeholder="اسم المراجع" data-f="n" maxlength="80"><input placeholder="07XXXXXXXXX" data-f="p" inputmode="tel" dir="ltr" maxlength="16"><input placeholder="العمر" data-f="a" inputmode="numeric" maxlength="3" class="ma"><button type="button" data-rm aria-label="حذف السطر">×</button></div>`; }
function openMulti(docId) {
  const docs = myDocs().filter(d => d.active);
  $("#mDoc").innerHTML = docs.map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join("");
  if (docId && docs.some(d => d.id === docId)) $("#mDoc").value = docId;
  $("#mDate").value = bDate || S.today; $("#mDate").min = S.today;
  $("#mRows").innerHTML = [1, 2, 3].map(mRow).join("");
  $("#mResv").checked = false; msg($("#multiMsg"), "");
  $("#multiForm").classList.remove("hidden"); $("#multiOut").classList.add("hidden");
  openModal("#multiModal");
}
$("#mAddRow").addEventListener("click", () => { const n = $$("#mRows .mrow").length + 1; if (n > 30) return; $("#mRows").insertAdjacentHTML("beforeend", mRow(n)); $$("#mRows .mrow").at(-1).querySelector("input").focus(); });
$("#mRows").addEventListener("click", e => { const b = e.target.closest("[data-rm]"); if (!b) return; b.closest(".mrow").remove(); $$("#mRows .mrow > span").forEach((s, i) => s.textContent = i + 1); });
$("#multiForm").addEventListener("submit", async e => {
  e.preventDefault();
  const m = $("#multiMsg"), btn = $("#multiBtn"), doc = +$("#mDoc").value, date = $("#mDate").value;
  const rows = $$("#mRows .mrow").map(r => ({ n: r.querySelector('[data-f="n"]').value.trim(), p: r.querySelector('[data-f="p"]').value.trim(), a: r.querySelector('[data-f="a"]').value.trim() })).filter(r => r.n);
  if (!doc) return msg(m, "اختار الطبيب.");
  if (!date) return msg(m, "اختار اليوم.");
  if (!rows.length) return msg(m, "اكتب اسم مراجع واحد على الأقل.");
  const bad = rows.find(r => r.p && !/^(\+?964|0)?7\d{9}$/.test(r.p.replace(/[\s-]/g, "")));
  if (bad) return msg(m, `رقم ${bad.n} مو صحيح. ` + ERR.BAD_PHONE);
  btn.disabled = true;
  const out = [], d = docById(doc);
  for (const [i, r] of rows.entries()) {
    btn.textContent = `جاري التثبيت ${i + 1} من ${rows.length}…`;
    const { data, error } = await sb.rpc("book_appointment", { p_doctor: doc, p_date: date, p_name: r.n, p_phone: r.p || null, p_age: r.a ? +r.a.replace(/\D/g, "") : null, p_notes: null, p_reserved: $("#mResv").checked });
    out.push(error ? { name: r.n, err: errText(error) } : data);
    if (error && $("#mResv").checked && String(error.message).includes("RESERVED_FULL")) { $("#mResv").checked = false; const again = await sb.rpc("book_appointment", { p_doctor: doc, p_date: date, p_name: r.n, p_phone: r.p || null, p_age: r.a ? +r.a.replace(/\D/g, "") : null, p_notes: null, p_reserved: false }); if (!again.error) out[out.length - 1] = again.data; }
  }
  btn.disabled = false; btn.textContent = "ثبّت كل الحجوزات";
  const ok = out.filter(o => !o.err).length;
  $("#multiForm").classList.add("hidden");
  $("#multiOut").innerHTML = `<div class="msg ${ok === out.length ? "ok" : "info"}">انحجز ${ok} من ${out.length} عند ${esc(d?.name || "")} · ${esc(dayLabel(date))}</div>
    <div class="scroll"><table class="mout"><thead><tr><th>الرقم</th><th>الاسم</th><th>الوصل</th></tr></thead><tbody>
    ${out.map(o => o.err ? `<tr><td>—</td><td>${esc(o.name)}</td><td class="muted">${esc(o.err)}</td></tr>` : `<tr><td class="num">${o.serial}</td><td>${esc(o.name)}${o.existing ? ' <span class="pill">محجوز قبل</span>' : ""}</td><td>${o.phone && S.settings.wa_staff !== false ? `<a class="btn wa-solid small" href="https://wa.me/${waNum(o.phone)}?text=${encodeURIComponent(waText(o))}" target="_blank" rel="noopener">واتساب</a>` : '<span class="muted">بدون رقم</span>'}</td></tr>`).join("")}
    </tbody></table></div>
    <div class="actions"><button class="btn green" id="mAgain">حجز متعدد ثاني</button><button class="btn ghost" data-close>تم</button></div>`;
  $("#multiOut").classList.remove("hidden");
  $("#mAgain").addEventListener("click", () => openMulti(doc));
  if (typeof reloadBookings === "function") reloadBookings();
});

/* ----- الأطباء ----- */
const staffName = id => S.staff.find(s => s.user_id === id)?.full_name;
function tabDoctors() {
  $("#tabBody").innerHTML = `<div class="bar"><div class="muted">تگدر تربط أكثر من موظف بنفس الطبيب، وكلهم يشوفون حجوزاته.</div><div style="flex:0 0 auto"><button class="btn green small" id="addDoc">+ إضافة طبيب</button></div></div>
  <div class="card scroll"><table class="stack"><thead><tr><th></th><th>الاسم</th><th>القسم</th><th>الموظفين</th><th>أيام الدوام</th><th>الحد اليومي</th><th>الحالة</th><th></th></tr></thead><tbody>
  ${S.docs.map(d => `<tr><td data-l=""><img src="${esc(photo(d))}" alt="" style="width:44px;height:50px;object-fit:cover;border-radius:999px 999px 8px 8px"></td><td data-l="الاسم"><b><span class="swatch" style="background:${esc(docColor(d))}"></span> ${esc(d.name)}</b><div class="muted">${esc(d.specialty)}</div></td><td data-l="القسم">${esc(depName(d.department_id))}</td><td data-l="الموظفين">${linkedUsers(d.id).map(staffName).filter(Boolean).map(esc).join("، ") || '<span class="muted">—</span>'}</td><td data-l="أيام الدوام">${d.work_days.length === 7 ? "كل يوم" : [6, 0, 1, 2, 3, 4, 5].filter(x => d.work_days.includes(x)).map(x => DAYN[x]).join("، ")}</td><td data-l="الحد اليومي">${d.daily_limit ?? "مفتوح"}</td><td data-l="الحالة">${d.active ? '<span class="pill done">ظاهر</span>' : '<span class="pill cancelled">مخفي</span>'}</td><td data-l=""><button class="btn ghost small" data-ed="${d.id}">تعديل</button></td></tr>`).join("")}
  </tbody></table></div>`;
  $("#addDoc").addEventListener("click", () => editDoc(null));
  $("#tabBody").addEventListener("click", e => { const b = e.target.closest("[data-ed]"); if (b) editDoc(+b.dataset.ed); });
}
async function setLinks(docId, users) {
  const cur = S.links.filter(l => l.doctor_id === docId).map(l => l.user_id);
  const add = users.filter(u => !cur.includes(u)), del = cur.filter(u => !users.includes(u));
  if (add.length) { const { error } = await sb.from("doctor_staff").insert(add.map(u => ({ doctor_id: docId, user_id: u }))); if (error) throw error; }
  if (del.length) { const { error } = await sb.from("doctor_staff").delete().eq("doctor_id", docId).in("user_id", del); if (error) throw error; }
  S.links = S.links.filter(l => l.doctor_id !== docId).concat(users.map(u => ({ doctor_id: docId, user_id: u })));
  const d = docById(docId);
  if (d && d.secretary_id && !users.includes(d.secretary_id)) { await sb.from("clinic_doctors").update({ secretary_id: null }).eq("id", docId); d.secretary_id = null; }
}
function editDoc(id) {
  const d = docById(id) || { name: "", specialty: "", details: "", hours_text: "السبت – الخميس: 3:30 العصر – 8 بالليل", work_days: [6, 0, 1, 2, 3, 4], daily_limit: null, sort: S.docs.length + 1, active: true, department_id: S.deps[0]?.id, secretary_id: null, photo_url: "", color: PALETTE[S.docs.length % PALETTE.length] };
  const staff = S.staff.filter(s => s.role !== "admin" && s.active), linked = id ? linkedUsers(id) : [];
  const col = docColor(d);
  $("#editBody").innerHTML = `<h3>${id ? "تعديل طبيب" : "إضافة طبيب"}</h3><form id="docForm">
    <label>الاسم</label><input name="name" value="${esc(d.name)}" required maxlength="80">
    <div class="row2"><div><label>القسم</label><select name="department_id">${S.deps.map(p => `<option value="${p.id}" ${p.id === d.department_id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></div>
    <div><label>الاختصاص</label><input name="specialty" value="${esc(d.specialty)}" required maxlength="80"></div></div>
    <label>تفاصيل الاختصاص</label><textarea name="details" maxlength="600">${esc(d.details || "")}</textarea>
    <label>الدوام (نص يظهر للناس)</label><input name="hours_text" value="${esc(d.hours_text || "")}" maxlength="120">
    <label>أيام الحجز</label><div class="checks">${[6, 0, 1, 2, 3, 4, 5].map(x => `<label><input type="checkbox" name="wd" value="${x}" ${d.work_days.includes(x) ? "checked" : ""}>${DAYN[x]}</label>`).join("")}</div>
    <label>الموظفين المسؤولين عن حجوزاته <span class="opt">(تگدر تختار أكثر من واحد)</span></label><div class="checks">${staff.length ? staff.map(s => `<label><input type="checkbox" name="st" value="${s.user_id}" ${linked.includes(s.user_id) ? "checked" : ""}>${esc(s.full_name)}</label>`).join("") : '<span class="muted">ماكو حسابات موظفين بعد.</span>'}</div>
    <label>لون الطبيب بالطباعة</label><div class="colors">${[...new Set([col, ...PALETTE])].map(c => `<label><input type="radio" name="color" value="${c}" ${c === col ? "checked" : ""}><i style="background:${c}"></i></label>`).join("")}</div>
    <div class="row2"><div><label>الحد اليومي <span class="opt">(فارغ = مفتوح)</span></label><input name="daily_limit" inputmode="numeric" value="${d.daily_limit ?? ""}"></div>
    <div><label>الترتيب</label><input name="sort" inputmode="numeric" value="${d.sort}"></div></div>
    <label>الظهور</label><select name="active"><option value="1" ${d.active ? "selected" : ""}>ظاهر للحجز</option><option value="0" ${!d.active ? "selected" : ""}>مخفي</option></select>
    <label>الصورة <span class="opt">(عمودية أفضل)</span></label><input type="file" name="photo" accept="image/*">
    <div id="docMsg"></div>
    <div class="actions"><button class="btn green" type="submit">حفظ</button>${id ? `<button class="btn ghost" type="button" id="delDoc">حذف</button>` : ""}<button class="btn ghost" type="button" data-close>إلغاء</button></div></form>`;
  openModal("#editModal");
  $("#docForm").addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target, m = $("#docMsg"), fdat = new FormData(f);
    const wd = fdat.getAll("wd").map(Number), users = fdat.getAll("st");
    if (!wd.length) return msg(m, "اختار يوم دوام واحد على الأقل.");
    const row = { name: f.name.value.trim(), department_id: +f.department_id.value, specialty: f.specialty.value.trim(), details: f.details.value.trim() || null, hours_text: f.hours_text.value.trim() || null, work_days: wd, daily_limit: f.daily_limit.value.trim() ? Math.max(1, +f.daily_limit.value) : null, sort: +f.sort.value || 0, active: f.active.value === "1", color: fdat.get("color") || null };
    try {
      const file = f.photo.files[0];
      if (file) row.photo_url = await uploadPhoto(file);
      let docId = id;
      if (id) { const { error } = await sb.from("clinic_doctors").update(row).eq("id", id); if (error) throw error; }
      else { const { data, error } = await sb.from("clinic_doctors").insert(row).select("id").single(); if (error) throw error; docId = data.id; }
      const dc = await sb.from("clinic_doctors").select("*").order("sort"); S.docs = dc.data || S.docs;
      await setLinks(docId, users);
      closeModal($("#editModal")); tabDoctors();
    } catch (err) { msg(m, "ما انحفظ: " + (err.message || "")); }
  });
  $("#delDoc")?.addEventListener("click", async () => {
    const { error } = await sb.from("clinic_doctors").delete().eq("id", id);
    if (error) return msg($("#docMsg"), "الطبيب عنده حجوزات مسجلة. خليه «مخفي» بدل الحذف.");
    S.docs = S.docs.filter(x => x.id !== id); S.links = S.links.filter(l => l.doctor_id !== id); closeModal($("#editModal")); tabDoctors();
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
async function tabStaff() {
  if (!V.secs.length) await loadVisitBase();
  $("#tabBody").innerHTML = `<div class="card"><h3>إضافة موظف</h3><form id="stForm"><div class="row2">
    <div><label>الاسم</label><input name="full_name" required maxlength="60"></div>
    <div><label>الصلاحية</label><select name="role"><option value="secretary">استقبال / سكرتارية</option><option value="admin">إدارة</option></select></div></div>
    <div class="row2"><div><label>اسم المستخدم <span class="opt">(إنگليزي)</span></label><input name="username" dir="ltr" required></div>
    <div><label>كلمة السر <span class="opt">(8+)</span></label><input name="password" dir="ltr" required></div></div>
    <div id="stMsg"></div><button class="btn green" style="margin-top:12px" type="submit">إنشاء الحساب</button></form></div>
    <p class="muted">كل موظف يشوف حجوزات الأطباء المربوطين بيه بس. الطبيب الواحد يگدر ينربط بأكثر من موظف. الإدارة تشوف الكل.</p>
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
  $("#stList").innerHTML = S.staff.map(s => `<div class="card"><div class="bar" style="margin:0;align-items:center"><div><b>${esc(s.full_name)}</b> <span class="muted" dir="ltr">@${esc(s.username)}</span> <span class="pill">${s.role === "admin" ? "إدارة" : "استقبال"}</span> ${s.active ? "" : '<span class="pill cancelled">موقوف</span>'}</div>
    <div style="flex:0 0 auto;display:flex;gap:6px;flex-wrap:wrap">${s.user_id === S.profile.user_id ? '<span class="muted">(حسابك)</span>' : `<button class="btn ghost small" data-act="toggle" data-u="${s.user_id}">${s.active ? "إيقاف" : "تفعيل"}</button><button class="btn ghost small" data-act="pass" data-u="${s.user_id}">كلمة سر جديدة</button><button class="btn ghost small" data-act="del" data-u="${s.user_id}">حذف</button>`}</div></div>
    ${s.role !== "admin" ? `<label>أقسام الزيارات اللي يسجلها</label><div class="checks">${V.secs.filter(x => x.active).map(x => `<label><input type="checkbox" data-ssec="${x.id}" data-u="${s.user_id}" ${V.allLinks.some(l => l.user_id === s.user_id && l.section_id === x.id) ? "checked" : ""}>${esc(x.name)}</label>`).join("")}</div>
    <label>أطباؤه</label><div class="checks">${S.docs.map(d => { const others = linkedUsers(d.id).filter(u => u !== s.user_id).map(staffName).filter(Boolean); return `<label><input type="checkbox" data-link="${d.id}" data-u="${s.user_id}" ${linkedUsers(d.id).includes(s.user_id) ? "checked" : ""}>${esc(d.name)}${others.length ? ` <span class="muted">(+ ${esc(others.join("، "))})</span>` : ""}</label>`; }).join("")}</div>` : ""}</div>`).join("");
}
document.addEventListener("change", async e => {
  const k = e.target.closest("[data-ssec]");
  if (k) {
    const sid = +k.dataset.ssec, u = k.dataset.u; k.disabled = true;
    const { error } = k.checked ? await sb.from("staff_sections").insert({ user_id: u, section_id: sid }) : await sb.from("staff_sections").delete().eq("user_id", u).eq("section_id", sid);
    k.disabled = false;
    if (error) { k.checked = !k.checked; alertBox("ما انحفظ الربط."); return; }
    V.allLinks = k.checked ? [...V.allLinks, { user_id: u, section_id: sid }] : V.allLinks.filter(l => !(l.user_id === u && l.section_id === sid));
    return;
  }
  const c = e.target.closest("[data-link]"); if (!c) return;
  const id = +c.dataset.link, u = c.dataset.u;
  const users = linkedUsers(id).filter(x => x !== u).concat(c.checked ? [u] : []);
  c.disabled = true;
  try { await setLinks(id, users); drawStaff(); }
  catch { c.checked = !c.checked; c.disabled = false; alertBox("ما انحفظ الربط."); }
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
    $("#editBody").innerHTML = `<h3>حذف حساب ${esc(s.full_name)}؟</h3><p>الحساب ينحذف نهائياً وينفك ربطه بالأطباء. الحجوزات تبقى.</p><div class="actions"><button class="btn blue" id="yesDel">نعم، احذف</button><button class="btn ghost" data-close>إلغاء</button></div><div id="dm"></div>`;
    openModal("#editModal");
    $("#yesDel").addEventListener("click", async () => {
      try { await fn({ action: "delete", user_id: u }); S.staff = S.staff.filter(x => x.user_id !== u); S.links = S.links.filter(l => l.user_id !== u); S.docs.forEach(d => { if (d.secretary_id === u) d.secretary_id = null; }); closeModal($("#editModal")); drawStaff(); }
      catch (err) { msg($("#dm"), fnErr(err)); }
    });
  }
});

/* ----- الأقسام ----- */
async function tabDeps() {
  if (!V.secs.length) await loadVisitBase();
  $("#tabBody").innerHTML = `<h3>أقسام الحجز (العيادات)</h3><div class="card"><h3>إضافة قسم</h3><form id="dpForm" class="bar" style="margin:0"><div><input name="n" placeholder="اسم القسم" required maxlength="60"></div><div style="flex:0 0 auto"><button class="btn green small">إضافة</button></div></form><div id="dpMsg"></div></div>
  <div class="card scroll"><table><thead><tr><th>القسم</th><th>الترتيب</th><th>الظهور</th><th></th></tr></thead><tbody>
  ${S.deps.map(p => `<tr><td><input data-dn="${p.id}" value="${esc(p.name)}" maxlength="60"></td><td style="width:90px"><input data-ds="${p.id}" value="${p.sort}" inputmode="numeric"></td><td><select data-da="${p.id}"><option value="1" ${p.active ? "selected" : ""}>ظاهر</option><option value="0" ${!p.active ? "selected" : ""}>مخفي</option></select></td><td><button class="btn ghost small" data-dsave="${p.id}">حفظ</button></td></tr>`).join("")}
  </tbody></table></div>
  <h3 style="margin-top:22px">أقسام الزيارات</h3><p class="muted">الأقسام اللي تنسجل بيها زيارات اليوم (العيادات والمختبر والصيدلية وغيرها). كل موظف تربطه بأقسامه من «الموظفين والربط».</p>
  <div class="card"><form id="vsForm" class="bar" style="margin:0"><div><input name="n" placeholder="اسم قسم زيارات جديد" required maxlength="60"></div><div style="flex:0 0 auto"><button class="btn green small">إضافة</button></div></form><div id="vsMsg"></div></div>
  <div class="card scroll"><table><thead><tr><th>القسم</th><th>الترتيب</th><th>الظهور</th><th></th></tr></thead><tbody>
  ${V.secs.map(x => `<tr><td><input data-vn="${x.id}" value="${esc(x.name)}" maxlength="60"></td><td style="width:90px"><input data-vo="${x.id}" value="${x.sort}" inputmode="numeric"></td><td><select data-va="${x.id}"><option value="1" ${x.active ? "selected" : ""}>ظاهر</option><option value="0" ${!x.active ? "selected" : ""}>مخفي</option></select></td><td><button class="btn ghost small" data-vsave="${x.id}">حفظ</button></td></tr>`).join("")}
  </tbody></table></div>`;
  $("#vsForm").addEventListener("submit", async e => {
    e.preventDefault();
    const { error } = await sb.from("visit_sections").insert({ name: e.target.n.value.trim(), sort: V.secs.length + 30 });
    if (error) return msg($("#vsMsg"), "ما انضاف (يمكن الاسم موجود).");
    V.secs = []; await loadVisitBase(); tabDeps();
  });
  $("#tabBody").addEventListener("click", async e => {
    const b = e.target.closest("[data-vsave]"); if (!b) return; const id = +b.dataset.vsave;
    const row = { name: $(`[data-vn="${id}"]`).value.trim(), sort: +$(`[data-vo="${id}"]`).value || 0, active: $(`[data-va="${id}"]`).value === "1" };
    const { error } = await sb.from("visit_sections").update(row).eq("id", id);
    b.textContent = error ? "ما انحفظ" : "انحفظ ✓"; if (!error) Object.assign(V.secs.find(x => x.id === id), row);
    setTimeout(() => { b.textContent = "حفظ"; }, 1500);
  });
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

/* ----- الإحصائيات (الإدارة) ----- */
const WEEKN = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const SRCN = { wa: "واتساب", ig: "انستگرام", fb: "فيسبوك", google: "گوگل", tt: "تيك توك", direct: "مباشر", other: "مواقع ثانية" };
let stRange = "month";
function stDates(k) {
  const t = S.today, d = pd(t);
  if (k === "today") return [t, t];
  if (k === "week") { const back = (d.getDay() + 1) % 7; return [addDays(t, -back), t]; }
  if (k === "month") return [t.slice(0, 8) + "01", t];
  if (k === "30") return [addDays(t, -29), t];
  if (k === "90") return [addDays(t, -89), t];
  return [$("#stF")?.value || addDays(t, -29), $("#stT")?.value || t];
}
const fmt = n => Number(n || 0).toLocaleString("en-US");
const pct = (a, b) => b ? Math.round(a * 100 / b) + "%" : "—";
const bars = (rows, label, val, color, extra = () => "") => { const mx = Math.max(1, ...rows.map(val)); return rows.map(r => `<div class="sbar"><span class="sl">${label(r)}</span><span class="st2"><i style="width:${Math.max(2, val(r) * 100 / mx)}%;background:${color(r)}"></i></span><b>${fmt(val(r))}</b>${extra(r)}</div>`).join(""); };
function tabStats() {
  const [f, t] = stDates(stRange);
  $("#tabBody").innerHTML = `
    <div class="kpis" id="stCards"><div class="card">جاري التحميل…</div></div>
    <div class="card"><div class="bar" style="margin:0;align-items:end">
      <div style="flex:3 1 320px"><label>الفترة</label><div class="seg" id="stSeg">${[["today", "اليوم"], ["week", "هذا الأسبوع"], ["month", "هذا الشهر"], ["30", "آخر 30 يوم"], ["90", "آخر 3 أشهر"], ["custom", "فترة مخصصة"]].map(([k, l]) => `<button type="button" data-r="${k}" class="${k === stRange ? "on" : ""}">${l}</button>`).join("")}</div></div>
      <div class="${stRange === "custom" ? "" : "hidden"}" id="stCustom" style="flex:2 1 260px;display:flex;gap:8px"><div><label>من</label><input type="date" id="stF" value="${f}"></div><div><label>إلى</label><input type="date" id="stT" value="${t}"></div></div>
    </div></div>
    <div id="stBody"></div>`;
  $("#stSeg").addEventListener("click", e => { const b = e.target.closest("[data-r]"); if (!b) return; stRange = b.dataset.r; tabStats(); });
  ["#stF", "#stT"].forEach(s => $(s).addEventListener("change", loadStats));
  loadStats();
}
async function loadStats() {
  const [f, t] = stDates(stRange);
  $("#stBody").innerHTML = `<div class="card muted">جاري الحساب…</div>`;
  const { data: s, error } = await sb.rpc("admin_stats", { p_from: f, p_to: t });
  if (error || !s) { $("#stBody").innerHTML = `<div class="msg err">ما گدرت أجيب الإحصائيات.</div>`; return; }
  const c = s.cards, T = s.totals;
  $("#stCards").innerHTML = [["حجوزات اليوم", c.b_today, `${fmt(c.new_today)} انحجزت اليوم`], ["حجوزات هذا الأسبوع", c.b_week, "من السبت"], ["حجوزات هذا الشهر", c.b_month, ""], ["زيارات اليوم", c.v_today, ""], ["زيارات الأسبوع", c.v_week, ""], ["زيارات الشهر", c.v_month, ""]]
    .map(([l, n, h], i) => `<div class="kpi ${i > 2 ? "v" : ""}"><span>${l}</span><b>${fmt(n)}</b>${h ? `<small>${h}</small>` : ""}</div>`).join("");
  const days = s.by_day || [], many = days.length > 1;
  const wk = (s.by_weekday || []);
  const srcKnown = T.online + T.staff;
  $("#stBody").innerHTML = `
    <div class="kpis small">
      <div class="kpi"><span>الحجوزات</span><b>${fmt(T.bookings)}</b><small>${fmt(T.patients)} مراجع مختلف</small></div>
      <div class="kpi g"><span>حضروا</span><b>${fmt(T.arrived)}</b><small>${pct(T.arrived, T.bookings)} من الحجوزات</small></div>
      <div class="kpi r"><span>ملغي</span><b>${fmt(T.cancelled)}</b><small>${pct(T.cancelled, T.bookings + T.cancelled)}</small></div>
      <div class="kpi v"><span>زيارات الموقع</span><b>${fmt(T.visits)}</b><small>${fmt(T.visitors)} زائر</small></div>
      <div class="kpi"><span>حجز من الموقع</span><b>${fmt(T.online)}</b><small>${srcKnown ? "الاستقبال " + fmt(T.staff) : "يبدي يتسجل من اليوم"}</small></div>
      <div class="kpi"><span>نسبة التحويل</span><b>${T.visitors ? pct(T.online, T.visitors) : "—"}</b><small>زائر ← حجز</small></div>
    </div>
    ${many ? `<div class="card"><h3>الحجوزات والزيارات يوم بيوم</h3><div class="trend">${(() => { const mx = Math.max(1, ...days.map(d => Math.max(d.b, d.v))); return days.map(d => `<div class="tcol" title="${esc(dayLabel(d.d))}: ${d.b} حجز · ${d.v} زيارة"><div class="tb"><i class="b" style="height:${d.b * 100 / mx}%"></i><i class="v" style="height:${d.v * 100 / mx}%"></i></div><span>${pd(d.d).getDate()}</span></div>`).join(""); })()}</div><div class="legend"><span><i class="b"></i>حجوزات</span><span><i class="v"></i>زيارات</span></div></div>` : ""}
    <div class="setgrid">
      <div class="card"><h3>الحجوزات حسب الطبيب</h3>${s.by_doctor.length ? bars(s.by_doctor, r => `<span class="swatch" style="background:${esc(r.color || "#DCEAF7")}"></span> ${esc(r.name)}`, r => r.b, () => "#1565c0", r => `<small class="muted">${r.arr ? "حضر " + fmt(r.arr) : ""}${r.canc ? " · ملغي " + fmt(r.canc) : ""}</small>`) : '<p class="muted">ماكو حجوزات.</p>'}</div>
      <div class="card"><h3>ترتيب أيام الأسبوع</h3>${wk.length ? bars(wk, r => WEEKN[r.w], r => r.b, (r) => r === wk[0] ? "#1f8a4c" : "#85CED1") : '<p class="muted">ماكو حجوزات.</p>'}</div>
      <div class="card"><h3>أكثر الأيام حجوزات</h3>${s.top_dates.length ? `<ol class="rank">${s.top_dates.map(r => `<li><span>${esc(dayLabel(r.d))}</span><b>${fmt(r.b)}</b></li>`).join("")}</ol>` : '<p class="muted">ماكو حجوزات.</p>'}</div>
      <div class="card"><h3>ساعات الحجز</h3><p class="muted">بأي ساعة الناس يحجزون (وقت تسجيل الحجز).</p>${s.by_hour.length ? bars(s.by_hour, r => `${r.h % 12 || 12} ${r.h < 12 ? "ص" : "م"}`, r => r.b, () => "#1565c0") : '<p class="muted">ماكو بيانات.</p>'}</div>
      <div class="card"><h3>منين إجوا الزوار</h3>${s.visit_src.length ? bars(s.visit_src, r => SRCN[r.s] || esc(r.s), r => r.n, () => "#0b7f86") : '<p class="muted">العداد يبدي يحسب من اليوم.</p>'}
        ${s.visit_dev.length ? `<p class="muted" style="margin-top:10px">${s.visit_dev.map(r => `${r.s === "mobile" ? "موبايل" : r.s === "desktop" ? "حاسبة" : esc(r.s)}: ${fmt(r.n)}`).join(" · ")}</p>` : ""}</div>
      <div class="card"><h3>أرقام المراجعين</h3><p>${fmt(T.with_phone)} من ${fmt(T.bookings)} حجز بيها رقم موبايل (${pct(T.with_phone, T.bookings)}).</p><p class="muted">تگدر تنزلها من «الإعدادات ← أرقام المراجعين».</p></div>
    </div>
    <p class="muted">الفترة: ${esc(dayLabel(s.from))} إلى ${esc(dayLabel(s.to))}. الحجوزات تنحسب حسب يوم الموعد، والملغية ما تنحسب.</p>`;
}

/* ===================== زيارات اليوم والرسائل ===================== */
const V = { secs: [], mySecs: [], allLinks: [], tpls: [], rows: [], sel: new Set(), range: "today", queue: [] };
const CATS = ["اطمئنان", "تذكير", "عروض", "مناسبات", "تقييم", "عام"];
async function loadVisitBase() {
  const [vs, ss, mt] = await Promise.all([
    sb.from("visit_sections").select("*").order("sort"),
    sb.from("staff_sections").select("user_id,section_id"),
    sb.from("msg_templates").select("*").order("sort")]);
  V.secs = vs.data || []; V.allLinks = ss.data || []; V.tpls = mt.data || [];
  V.mySecs = isAdmin() ? V.secs.filter(s => s.active).map(s => s.id) : V.allLinks.filter(l => l.user_id === S.profile.user_id).map(l => l.section_id);
}
const secName = id => V.secs.find(s => s.id === id)?.name || "—";
const firstName = n => String(n || "").trim().split(/\s+/)[0] || "";
const canSend = () => isAdmin() || S.settings.visits_staff_send !== false;
function vDates(k) {
  const t = S.today;
  if (k === "today") return [t, t];
  if (k === "yest") return [addDays(t, -1), addDays(t, -1)];
  if (k === "7") return [addDays(t, -6), t];
  if (k === "month") return [t.slice(0, 8) + "01", t];
  if (k === "next") return [addDays(t, 1), addDays(t, 1)];
  if (k === "follow") { const d = addDays(t, -(S.settings.visits_followup_days ?? 3)); return [d, d]; }
  return [$("#vF")?.value || addDays(t, -29), $("#vT")?.value || t];
}
function fillMsg(body, v) {
  const map = { "{الاسم}": firstName(v.full_name), "{الاسم_الكامل}": v.full_name, "{القسم}": secName(v.section_id), "{الطبيب}": docById(v.doctor_id)?.name || "", "{اليوم}": dayLabel(v.visit_date), "{الموعد}": v.next_visit ? dayLabel(v.next_visit) : "", "{الرابط}": SITE_URL + "?r=wa" };
  return body.replace(/\{[^}]+\}/g, k => map[k] ?? k);
}

async function tabVisits() {
  if (!V.secs.length) await loadVisitBase();
  const my = V.secs.filter(s => V.mySecs.includes(s.id) && s.active);
  const st = S.settings, phoneReq = st.visits_phone_required !== false, ageReq = st.visits_age_required !== false;
  const docs = myDocs().filter(d => d.active);
  $("#tabBody").innerHTML = `
    ${vFormHtml()}
    <div class="card">
      <div class="bar" style="margin:0 0 8px;align-items:end">
        <div style="flex:3 1 330px"><label>الفترة</label><div class="seg" id="vSeg">${[["today", "اليوم"], ["yest", "أمس"], ["7", "آخر 7 أيام"], ["month", "هذا الشهر"], ["follow", `تحتاج اطمئنان (قبل ${st.visits_followup_days ?? 3} أيام)`], ["next", "موعدهم باچر"], ["custom", "مخصص"]].map(([k, l]) => `<button type="button" data-r="${k}" class="${V.range === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
        <div class="${V.range === "custom" ? "" : "hidden"}" style="flex:2 1 260px;display:flex;gap:8px"><div><label>من</label><input type="date" id="vF" value="${vDates("custom")[0]}"></div><div><label>إلى</label><input type="date" id="vT" value="${vDates("custom")[1]}"></div></div>
        <div><label for="vFS">القسم</label><select id="vFS"><option value="">كل أقسامي</option>${V.secs.filter(s => V.mySecs.includes(s.id)).map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select></div>
        <div><label for="vQ">بحث</label><input id="vQ" placeholder="اسم، رقم أو حالة"></div>
      </div>
      <div class="vsum" id="vSum"></div>
      <div class="selbar hidden" id="vSelBar"><b id="vSelN"></b>${canSend() ? `<button class="btn green small" id="vSend">إرسال رسالة</button>` : ""}<button class="btn ghost small" id="vCopy">نسخ الأرقام</button><button class="btn ghost small" id="vCsv">ملف جهات اتصال</button><button class="btn ghost small" id="vClear">إلغاء التحديد</button></div>
      <div id="vList">جاري التحميل…</div>
    </div>`;
  if ($("#vForm")) wireVisitForm();
  $("#vSeg").addEventListener("click", e => { const b = e.target.closest("[data-r]"); if (!b) return; V.range = b.dataset.r; V.sel.clear(); tabVisits(); });
  ["#vF", "#vT"].forEach(s => $(s)?.addEventListener("change", loadVisits));
  $("#vFS").addEventListener("change", drawVisits); $("#vQ").addEventListener("input", drawVisits);
  $("#vSum").addEventListener("click", e => { if (!e.target.closest("#vAllBtn")) return; const list = visibleVisits(), on = list.every(v => V.sel.has(v.id)); list.forEach(v => on ? V.sel.delete(v.id) : V.sel.add(v.id)); drawVisits(); });
  $("#vList").addEventListener("change", e => {
    const c = e.target.closest("[data-vs]"); if (c) { c.checked ? V.sel.add(+c.dataset.vs) : V.sel.delete(+c.dataset.vs); syncSel(); return; }
    const a = e.target.closest("#vAll"); if (a) { visibleVisits().forEach(v => a.checked ? V.sel.add(v.id) : V.sel.delete(v.id)); drawVisits(); }
  });
  $("#vList").addEventListener("click", e => { const b = e.target.closest("[data-ve]"); if (b) editVisit(+b.dataset.ve); });
  $("#vSend")?.addEventListener("click", openSend);
  $("#vCopy").addEventListener("click", async () => { const ph = [...new Set(selVisits().map(v => v.phone).filter(Boolean))]; try { await navigator.clipboard.writeText(ph.join("\n")); alertBox(`انتسخ ${ph.length} رقم.`); } catch { alertBox(ph.join("، ")); } });
  $("#vCsv").addEventListener("click", () => {
    const seen = new Map(); selVisits().forEach(v => { if (v.phone && !seen.has(v.phone)) seen.set(v.phone, v); });
    const q = x => `"${String(x).replace(/"/g, '""')}"`;
    const csv = "\ufeffName,Phone 1 - Type,Phone 1 - Value,Notes\n" + [...seen.values()].map(v => [q("مراجع - " + v.phone), "Mobile", q("+964" + v.phone.slice(1)), q(v.full_name + " · " + secName(v.section_id))].join(",")).join("\n");
    download(new Blob([csv], { type: "text/csv;charset=utf-8" }), `مراجعين-${S.today}.csv`);
  });
  $("#vClear").addEventListener("click", () => { V.sel.clear(); drawVisits(); });
  loadVisits();
}
/* فورم الزيارات السريع: اختيار الطبيب/القسم مرة وحدة، و10 سطور قابلة للزيادة، وحفظ الكل بضغطة */
function vTargets() {
  const my = V.secs.filter(s => V.mySecs.includes(s.id) && s.active);
  const secOfDoc = d => V.secs.find(s => s.name === depName(d.department_id) && V.mySecs.includes(s.id));
  const docs = myDocs().filter(d => d.active).map(d => ({ v: "d" + d.id, label: d.name, sec: secOfDoc(d)?.id, doc: d.id })).filter(x => x.sec);
  const used = new Set(docs.map(x => x.sec));
  const others = my.filter(s => !used.has(s.id)).map(s => ({ v: "s" + s.id, label: s.name, sec: s.id, doc: null }));
  return [...docs, ...others];
}
function vRow(i) {
  return `<div class="vrow" data-i="${i}"><span class="vn0">${i}</span>
    <input data-f="n" placeholder="الاسم الثلاثي" maxlength="80" autocomplete="off">
    <input data-f="a" placeholder="العمر" inputmode="numeric" maxlength="3">
    <input data-f="p" placeholder="07XXXXXXXXX" inputmode="tel" dir="ltr" maxlength="16">
    <input data-f="c" placeholder="الحالة (اختياري)" maxlength="200" list="vCondList" autocomplete="off">
    <label class="vnx"><span>الموعد القادم</span><input type="date" data-f="x" min="${S.today}"></label>
    <label class="vok" title="يقبل رسائل"><input type="checkbox" data-f="m" checked><span>رسائل</span></label>
    <small class="vh"></small></div>`;
}
function vFormHtml() {
  const t = vTargets(); if (!t.length) return `<div class="msg info">حسابك مو مربوط بأي قسم زيارات. الإدارة تربطه من «الموظفين والربط».</div>`;
  const st = S.settings, last = (() => { try { return localStorage.getItem("sama_vt"); } catch { return null; } })();
  return `<div class="card vform"><form id="vForm" novalidate>
    <div class="vtop">
      <div><label for="vTgt">الطبيب أو القسم</label><select id="vTgt">${t.map(x => `<option value="${x.v}" ${x.v === last ? "selected" : ""}>${esc(x.label)}</option>`).join("")}</select></div>
      <div><label for="vDay">اليوم</label><input type="date" id="vDay" value="${S.today}" max="${S.today}"></div>
      <p class="muted">${st.visits_phone_required !== false ? "الموبايل" : ""}${st.visits_phone_required !== false && st.visits_age_required !== false ? " والعمر" : st.visits_age_required !== false ? "العمر" : ""}${st.visits_phone_required !== false || st.visits_age_required !== false ? " إجباري. " : ""}السطور الفارغة ما تنحفظ.</p>
    </div>
    <div class="vrow vhead" aria-hidden="true"><span></span><span>الاسم الثلاثي</span><span>العمر</span><span>الموبايل</span><span>الحالة</span><span>الموعد القادم</span><span>رسائل</span></div>
    <div class="vrows" id="vRows">${Array.from({ length: 10 }, (_, i) => vRow(i + 1)).join("")}</div>
    <datalist id="vCondList"></datalist>
    <div class="vfoot"><button type="button" class="btn ghost small" id="vMore">+ 5 سطور</button><span id="vCount" class="muted"></span><button class="btn green" id="vSave" type="submit">احفظ الزيارات</button></div>
    <div id="vMsg"></div></form></div>`;
}
function wireVisitForm() {
  sb.from("daily_visits").select("condition").not("condition", "is", null).order("id", { ascending: false }).limit(300).then(({ data }) => {
    const c = {}; (data || []).forEach(r => { const k = r.condition.trim(); c[k] = (c[k] || 0) + 1; });
    if ($("#vCondList")) $("#vCondList").innerHTML = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k]) => `<option value="${esc(k)}">`).join("");
  });
  const rows = $("#vRows");
  const count = () => { const n = $$("#vRows .vrow").filter(r => r.querySelector('[data-f="n"]').value.trim()).length; $("#vCount").textContent = n ? `${n} زيارة جاهزة للحفظ` : ""; };
  $("#vTgt").addEventListener("change", () => { try { localStorage.setItem("sama_vt", $("#vTgt").value); } catch {} });
  $("#vMore").addEventListener("click", () => { const n = $$("#vRows .vrow").length; if (n >= 60) return; rows.insertAdjacentHTML("beforeend", Array.from({ length: 5 }, (_, i) => vRow(n + i + 1)).join("")); rows.querySelector(`.vrow[data-i="${n + 1}"] [data-f="n"]`).focus(); });
  rows.addEventListener("input", e => { const r = e.target.closest(".vrow"); if (r?.classList.contains("bad") || e.target.dataset.f === "p") { r.classList.remove("bad"); r.querySelector(".vh").textContent = ""; } count(); });
  // Enter ينقل للخانة اللي بعدها بدل ما يحفظ
  rows.addEventListener("keydown", e => {
    if (e.key !== "Enter" || e.target.tagName !== "INPUT") return;
    e.preventDefault(); const all = $$("#vRows input:not([type=checkbox])"); const i = all.indexOf(e.target); all[i + 1]?.focus();
  });
  // رقم مسجل قبل: يعبّي الاسم والعمر
  rows.addEventListener("focusout", async e => {
    const inp = e.target; if (inp.dataset.f !== "p") return;
    const r = inp.closest(".vrow"), h = r.querySelector(".vh"), p = normPhone(inp.value);
    if (!p || h.dataset.p === p) return; h.dataset.p = p;
    const { data } = await sb.from("daily_visits").select("full_name,age,visit_date").eq("phone", p).order("visit_date", { ascending: false }).limit(20);
    if (!data?.length) return;
    h.textContent = `زار قبل ${data.length} مرة، آخرها ${dayLabel(data[0].visit_date)}`;
    const n = r.querySelector('[data-f="n"]'), a = r.querySelector('[data-f="a"]');
    if (!n.value.trim()) n.value = data[0].full_name;
    if (!a.value.trim() && data[0].age != null) a.value = data[0].age;
    count();
  });
  $("#vForm").addEventListener("submit", async e => {
    e.preventDefault();
    const m = $("#vMsg"), st = S.settings, tg = vTargets().find(x => x.v === $("#vTgt").value);
    if (!tg) return msg(m, "اختار الطبيب أو القسم.");
    const day = $("#vDay").value || S.today;
    const out = [], bad = [];
    $$("#vRows .vrow").forEach(r => {
      const g = f => r.querySelector(`[data-f="${f}"]`);
      const name = g("n").value.trim().replace(/\s+/g, " "), ageS = g("a").value.replace(/\D/g, ""), phRaw = g("p").value.trim();
      if (!name && !ageS && !phRaw && !g("c").value.trim() && !g("x").value) return;
      const ph = phRaw ? normPhone(phRaw) : null;
      let err = "";
      if (name.split(" ").length < 3) err = "الاسم لازم يكون ثلاثي";
      else if (!ageS && st.visits_age_required !== false) err = "العمر ناقص";
      else if (ageS && +ageS > 120) err = "العمر غلط";
      else if (!phRaw && st.visits_phone_required !== false) err = "الموبايل ناقص";
      else if (phRaw && !ph) err = "الموبايل غلط";
      else if (g("x").value && g("x").value < day) err = "الموعد القادم لازم يكون بعد يوم الزيارة";
      r.classList.toggle("bad", !!err); if (err) { bad.push(`سطر ${r.dataset.i}: ${err}`); r.querySelector(".vh").textContent = err; return; }
      out.push({ r, row: { visit_date: day, full_name: name, age: ageS ? +ageS : null, phone: ph, section_id: tg.sec, doctor_id: tg.doc, condition: g("c").value.trim() || null, next_visit: g("x").value || null, allow_msgs: g("m").checked } });
    });
    if (bad.length) return msg(m, bad.join(" · "));
    if (!out.length) return msg(m, "اكتب زيارة وحدة على الأقل.");
    const btn = $("#vSave"); btn.disabled = true; btn.textContent = "جاري الحفظ…";
    const { error } = await sb.from("daily_visits").insert(out.map(x => x.row));
    btn.disabled = false; btn.textContent = "احفظ الزيارات";
    if (error) return msg(m, "ما انحفظت: " + error.message);
    msg(m, `انحفظت ${out.length} زيارة عند ${tg.label}.`, "ok");
    rows.innerHTML = Array.from({ length: 10 }, (_, i) => vRow(i + 1)).join(""); count();
    rows.querySelector('[data-f="n"]').focus();
    if (V.range === "today" || V.range === "7" || V.range === "month") loadVisits();
  });
}

function normPhone(s) {
  let d = String(s || "").replace(/\D/g, "");
  if (d.startsWith("964")) d = "0" + d.slice(3);
  if (d.length === 10 && d.startsWith("7")) d = "0" + d;
  return /^07\d{9}$/.test(d) ? d : null;
}
async function loadVisits() {
  if (!$("#vList")) return;
  const [f, t] = vDates(V.range);
  let q = V.range === "next"
    ? sb.from("daily_visits").select("*").eq("next_visit", f).order("id", { ascending: false }).limit(2000)
    : sb.from("daily_visits").select("*").gte("visit_date", f).lte("visit_date", t).order("visit_date", { ascending: false }).order("id", { ascending: false }).limit(2000);
  const { data, error } = await q;
  if (error) { $("#vList").innerHTML = `<div class="msg err">ما گدرت أجيب الزيارات.</div>`; return; }
  V.rows = data || [];
  if (V.range === "follow") {
    const ids = V.rows.map(v => v.id);
    if (ids.length) { const { data: ms } = await sb.from("visit_messages").select("visit_id").in("visit_id", ids).eq("category", "اطمئنان"); const done = new Set((ms || []).map(x => x.visit_id)); V.rows = V.rows.filter(v => !done.has(v.id)); }
  }
  V.sel = new Set([...V.sel].filter(id => V.rows.some(v => v.id === id)));
  drawVisits();
}
function visibleVisits() {
  const fs = +$("#vFS")?.value || null, q = ($("#vQ")?.value || "").trim();
  return V.rows.filter(v => (!fs || v.section_id === fs) && (!q || v.full_name.includes(q) || (v.phone || "").includes(q) || (v.condition || "").includes(q)));
}
const selVisits = () => V.rows.filter(v => V.sel.has(v.id));
function syncSel() {
  const n = V.sel.size; $("#vSelBar").classList.toggle("hidden", !n);
  $("#vSelN").textContent = `${n} محدد`;
  const all = visibleVisits(); const a = $("#vAll"); if (a) a.checked = all.length && all.every(v => V.sel.has(v.id));
  const ab = $("#vAllBtn"); if (ab) ab.textContent = all.length && all.every(v => V.sel.has(v.id)) ? "إلغاء تحديد الكل" : "تحديد الكل";
}
function drawVisits() {
  const list = visibleVisits();
  const multiDay = new Set(list.map(v => v.visit_date)).size > 1;
  const allOn = list.length && list.every(v => V.sel.has(v.id));
  $("#vSum").innerHTML = `${list.length ? `<button type="button" class="btn ghost small" id="vAllBtn">${allOn ? "إلغاء تحديد الكل" : "تحديد الكل"}</button>` : ""}<span><b>${list.length}</b> زيارة</span><span><b>${list.filter(v => v.phone).length}</b> بيها رقم</span><span><b>${new Set(list.map(v => v.phone || v.full_name)).size}</b> مراجع</span>${V.range === "next" ? `<span class="muted">مراجعين موعدهم القادم باچر ${esc(dayLabel(addDays(S.today, 1)))}، حدّدهم وابعثلهم تذكير</span>` : ""}${V.range === "follow" ? `<span class="muted">زيارات قبل ${S.settings.visits_followup_days ?? 3} أيام وما انرسلتلهم رسالة اطمئنان</span>` : ""}`;
  $("#vList").innerHTML = list.length ? `<div class="scroll"><table class="stack vtable"><thead><tr><th class="cb"><input type="checkbox" id="vAll" aria-label="تحديد الكل"></th><th>الاسم</th><th>العمر</th><th>الموبايل</th><th>القسم</th><th>الحالة</th>${multiDay ? "<th>اليوم</th>" : ""}<th>الموعد القادم</th><th>آخر رسالة</th><th></th></tr></thead><tbody>
    ${list.map(v => `<tr class="${V.sel.has(v.id) ? "picked" : ""}"><td class="cb" data-l=""><input type="checkbox" data-vs="${v.id}" ${V.sel.has(v.id) ? "checked" : ""} aria-label="تحديد ${esc(v.full_name)}"></td>
      <td class="vn" data-l="الاسم"><b>${esc(v.full_name)}</b>${v.appointment_id ? ' <span class="pill">من الحجز</span>' : ""}${v.allow_msgs ? "" : ' <span class="pill">ما يريد رسائل</span>'}</td><td class="vi" data-l="العمر">${v.age != null ? `<span class="mob">العمر </span>${v.age}` : ""}</td>
      <td class="vi" data-l="الموبايل">${v.phone ? `<a href="tel:${esc(v.phone)}" dir="ltr">${esc(v.phone)}</a>` : '<span class="muted">—</span>'}</td>
      <td class="vi" data-l="القسم">${esc(secName(v.section_id))}${v.doctor_id ? `<div class="muted">${esc(docById(v.doctor_id)?.name || "")}</div>` : ""}</td>
      <td class="vi vc" data-l="الحالة">${esc(v.condition || "")}</td>${multiDay ? `<td class="vi" data-l="اليوم">${esc(dayLabel(v.visit_date))}</td>` : ""}
      <td class="vi vx" data-l="الموعد القادم">${v.next_visit ? `<span class="mob">الموعد </span>${esc(dayLabel(v.next_visit))}` : '<span class="muted">—</span>'}</td>
      <td class="vi vm" data-l="آخر رسالة">${v.last_msg_at ? `<span class="mob">آخر رسالة </span>${new Date(v.last_msg_at).toLocaleDateString("ar-IQ-u-nu-latn")}` : '<span class="muted">—</span>'}</td>
      <td class="ve" data-l=""><button class="btn ghost small" data-ve="${v.id}">تعديل</button></td></tr>`).join("")}
    </tbody></table></div>` : `<p class="muted">ماكو زيارات${V.range === "today" ? " مسجلة اليوم بعد" : " بهالفترة"}.</p>`;
  syncSel();
}
function editVisit(id) {
  const v = V.rows.find(x => x.id === id); if (!v) return;
  const secs = V.secs.filter(s => V.mySecs.includes(s.id) || s.id === v.section_id);
  $("#editBody").innerHTML = `<h3>تعديل زيارة</h3><form id="veForm">
    <label>الاسم الثلاثي</label><input name="n" value="${esc(v.full_name)}" maxlength="80" required>
    <div class="row2"><div><label>العمر</label><input name="a" inputmode="numeric" value="${v.age ?? ""}"></div><div><label>الموبايل</label><input name="p" dir="ltr" value="${esc(v.phone || "")}"></div></div>
    <div class="row2"><div><label>القسم</label><select name="s">${secs.map(s => `<option value="${s.id}" ${s.id === v.section_id ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select></div><div><label>اليوم</label><input type="date" name="d" value="${v.visit_date}"></div></div>
    <div class="row2"><div><label>الحالة المرضية</label><input name="c" maxlength="200" value="${esc(v.condition || "")}"></div><div><label>الموعد القادم</label><input type="date" name="x" value="${v.next_visit || ""}"></div></div>
    <label class="chk0"><input type="checkbox" name="m" ${v.allow_msgs ? "checked" : ""}> يقبل رسائل</label>
    <div id="veMsg"></div><div class="actions"><button class="btn green">حفظ</button><button type="button" class="btn ghost" id="veDel">حذف</button><button type="button" class="btn ghost" data-close>إلغاء</button></div></form>`;
  openModal("#editModal");
  $("#veForm").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target;
    const ph = f.p.value.trim() ? normPhone(f.p.value) : null;
    if (f.p.value.trim() && !ph) return msg($("#veMsg"), ERR.BAD_PHONE);
    if (f.n.value.trim().split(/\s+/).length < 3) return msg($("#veMsg"), "اكتب الاسم الثلاثي.");
    const row = { full_name: f.n.value.trim().replace(/\s+/g, " "), age: f.a.value.trim() ? Math.min(120, +f.a.value.replace(/\D/g, "")) : null, phone: ph, section_id: +f.s.value, visit_date: f.d.value || v.visit_date, condition: f.c.value.trim() || null, next_visit: f.x.value || null, allow_msgs: f.m.checked };
    const { error } = await sb.from("daily_visits").update(row).eq("id", id);
    if (error) return msg($("#veMsg"), "ما انحفظ: " + error.message);
    Object.assign(v, row); closeModal($("#editModal")); drawVisits();
  });
  $("#veDel").addEventListener("click", async () => {
    const { error } = await sb.from("daily_visits").delete().eq("id", id);
    if (error) return msg($("#veMsg"), "ما انحذفت. الموظف يگدر يحذف زيارات اليوم اللي سجلها هو بس.");
    V.rows = V.rows.filter(x => x.id !== id); V.sel.delete(id); closeModal($("#editModal")); drawVisits();
  });
}

/* ----- إرسال الرسائل للمحددين ----- */
function openSend() {
  const sel = selVisits();
  const seen = new Set(), rec = [], skip = { nophone: 0, optout: 0, dup: 0 };
  sel.forEach(v => { if (!v.phone) skip.nophone++; else if (!v.allow_msgs) skip.optout++; else if (seen.has(v.phone)) skip.dup++; else { seen.add(v.phone); rec.push(v); } });
  V.queue = rec.map(v => ({ v, done: false }));
  const cat = V.range === "follow" ? "اطمئنان" : V.range === "next" ? "تذكير" : CATS[0];
  $("#sendBody").innerHTML = `
    <h3>رسالة لـ ${rec.length} مراجع</h3>
    ${skip.nophone || skip.optout || skip.dup ? `<div class="msg info">ما راح ترسل لـ: ${[skip.nophone && skip.nophone + " بدون رقم", skip.optout && skip.optout + " ما يريدون رسائل", skip.dup && skip.dup + " رقم مكرر"].filter(Boolean).join("، ")}.</div>` : ""}
    <div class="seg" id="sCats">${CATS.filter(c => c === "عام" || V.tpls.some(t => t.active && t.category === c)).map(c => `<button type="button" data-c="${c}" class="${c === cat ? "on" : ""}">${c}</button>`).join("")}</div>
    <div class="tpls" id="sTpls"></div>
    <label for="sText">نص الرسالة <span class="opt">({الاسم} {الاسم_الكامل} {القسم} {الطبيب} {اليوم} {الموعد} {الرابط})</span></label>
    <textarea id="sText" rows="6" maxlength="1000"></textarea>
    <div class="preview"><span class="muted">معاينة لأول مراجع:</span><div id="sPrev"></div></div>
    ${isAdmin() ? `<button type="button" class="btn ghost small" id="sSaveTpl">حفظ النص كقالب جديد</button>` : ""}
    <div id="sMsg"></div>
    <button class="btn green" style="width:100%;margin-top:12px" id="sGo" ${rec.length ? "" : "disabled"}>ابدأ الإرسال</button>
    <div id="sQueue" class="hidden"></div>`;
  let curCat = cat, curTpl = null;
  const drawTpls = () => {
    $$("#sCats button").forEach(b => b.classList.toggle("on", b.dataset.c === curCat));
    const ts = V.tpls.filter(t => t.active && t.category === curCat);
    $("#sTpls").innerHTML = ts.map(t => `<button type="button" data-t="${t.id}" class="${t.id === curTpl ? "on" : ""}">${esc(t.title)}</button>`).join("") || '<span class="muted">اكتب رسالتك بنفسك.</span>';
  };
  const prev = () => { $("#sPrev").textContent = rec[0] ? fillMsg($("#sText").value, rec[0]) : ""; };
  const pick = id => { curTpl = id; const t = V.tpls.find(x => x.id === id); if (t) $("#sText").value = t.body; drawTpls(); prev(); };
  $("#sCats").addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (!b) return; curCat = b.dataset.c; const first = V.tpls.find(t => t.active && t.category === curCat); first ? pick(first.id) : (curTpl = null, $("#sText").value = "", drawTpls(), prev()); });
  $("#sTpls").addEventListener("click", e => { const b = e.target.closest("[data-t]"); if (b) pick(+b.dataset.t); });
  $("#sText").addEventListener("input", prev);
  const first = (V.range === "next" && V.tpls.find(t => t.active && t.title === "موعد مراجعة")) || V.tpls.find(t => t.active && t.category === cat); first ? pick(first.id) : drawTpls();
  $("#sSaveTpl")?.addEventListener("click", async () => {
    const body = $("#sText").value.trim(); if (!body) return;
    const title = (body.split(/[.،\n]/)[0] || "قالب").slice(0, 40);
    const { data, error } = await sb.from("msg_templates").insert({ category: curCat, title, body, sort: 99 }).select().single();
    if (error) return msg($("#sMsg"), "ما انحفظ القالب.");
    V.tpls.push(data); curTpl = data.id; drawTpls(); msg($("#sMsg"), "انحفظ القالب.", "ok");
  });
  $("#sGo").addEventListener("click", () => {
    const body = $("#sText").value.trim(); if (!body) return msg($("#sMsg"), "اكتب نص الرسالة.");
    if (/\[[^\]]+\]/.test(body)) return msg($("#sMsg"), "بالنص أكو فراغ بين قوسين [ ] لازم تملاه قبل الإرسال.");
    $("#sGo").classList.add("hidden");
    drawQueue(body, curCat, curTpl);
  });
  openModal("#sendModal");
}
function drawQueue(body, cat, tplId) {
  const box = $("#sQueue"); box.classList.remove("hidden");
  const render = () => {
    const left = V.queue.filter(x => !x.done).length;
    box.innerHTML = `<div class="qhead"><b>${V.queue.length - left} من ${V.queue.length} انفتحت</b>${left ? `<button class="btn wa-solid" id="qNext">افتح التالي بالواتساب</button>` : '<span class="pill done">خلصت القائمة ✓</span>'}</div>
      <p class="muted">كل ضغطة تفتح محادثة المراجع والرسالة مكتوبة، تدوس إرسال بالواتساب وترجع هنا للي بعده.</p>
      <ol class="queue">${V.queue.map((x, i) => `<li class="${x.done ? "done" : ""}"><span>${esc(x.v.full_name)} <small dir="ltr">${esc(x.v.phone)}</small></span><a class="btn ${x.done ? "ghost" : "green"} small" data-q="${i}" href="https://wa.me/${waNum(x.v.phone)}?text=${encodeURIComponent(fillMsg(body, x.v))}" target="_blank" rel="noopener">${x.done ? "انفتحت ✓" : "إرسال"}</a></li>`).join("")}</ol>`;
    $("#qNext")?.addEventListener("click", () => { const i = V.queue.findIndex(x => !x.done); if (i >= 0) { const a = box.querySelector(`[data-q="${i}"]`); window.open(a.href, "_blank"); mark(i); } });
  };
  const mark = async i => {
    const x = V.queue[i]; if (x.done) return; x.done = true; render();
    const now = new Date().toISOString();
    await sb.from("visit_messages").insert({ visit_id: x.v.id, phone: x.v.phone, template_id: tplId, category: cat, body: fillMsg(body, x.v) });
    await sb.from("daily_visits").update({ last_msg_at: now }).eq("id", x.v.id); x.v.last_msg_at = now;
  };
  box.onclick = e => { const a = e.target.closest("[data-q]"); if (a) mark(+a.dataset.q); };
  render();
}

/* ----- قوالب الرسائل (الإدارة) ----- */
async function drawTplAdmin() {
  if (!V.secs.length) await loadVisitBase();
  const el = $("#tplAdmin"); if (!el) return;
  el.innerHTML = `${V.tpls.map(t => `<div class="tplrow ${t.active ? "" : "off"}"><div><span class="pill">${esc(t.category)}</span> <b>${esc(t.title)}</b><p class="muted">${esc(t.body)}</p></div><button class="btn ghost small" data-te="${t.id}">تعديل</button></div>`).join("")}<button class="btn green small" data-te="0">+ قالب جديد</button>`;
  el.onclick = e => { const b = e.target.closest("[data-te]"); if (b) editTpl(+b.dataset.te); };
}
function editTpl(id) {
  const t = V.tpls.find(x => x.id === id) || { category: "اطمئنان", title: "", body: "", active: true, sort: 99 };
  $("#editBody").innerHTML = `<h3>${id ? "تعديل قالب" : "قالب جديد"}</h3><form id="tf">
    <div class="row2"><div><label>النوع</label><select name="c">${CATS.map(c => `<option ${c === t.category ? "selected" : ""}>${c}</option>`).join("")}</select></div><div><label>العنوان</label><input name="t" maxlength="40" value="${esc(t.title)}" required></div></div>
    <label>النص <span class="opt">({الاسم} {الاسم_الكامل} {القسم} {الطبيب} {اليوم} {الموعد} {الرابط}، والفراغات بين [ ] تنملى وقت الإرسال)</span></label><textarea name="b" rows="6" maxlength="1000" required>${esc(t.body)}</textarea>
    <label class="chk0"><input type="checkbox" name="a" ${t.active ? "checked" : ""}> ظاهر للموظفين</label>
    <div id="tm"></div><div class="actions"><button class="btn green">حفظ</button>${id ? '<button type="button" class="btn ghost" id="tDel">حذف</button>' : ""}<button type="button" class="btn ghost" data-close>إلغاء</button></div></form>`;
  openModal("#editModal");
  $("#tf").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target, row = { category: f.c.value, title: f.t.value.trim(), body: f.b.value.trim(), active: f.a.checked };
    const r = id ? await sb.from("msg_templates").update(row).eq("id", id).select().single() : await sb.from("msg_templates").insert({ ...row, sort: 99 }).select().single();
    if (r.error) return msg($("#tm"), "ما انحفظ.");
    V.tpls = id ? V.tpls.map(x => x.id === id ? r.data : x) : [...V.tpls, r.data];
    closeModal($("#editModal")); drawTplAdmin();
  });
  $("#tDel")?.addEventListener("click", async () => { const { error } = await sb.from("msg_templates").delete().eq("id", id); if (error) return msg($("#tm"), "ما انحذف."); V.tpls = V.tpls.filter(x => x.id !== id); closeModal($("#editModal")); drawTplAdmin(); });
}

/* ----- الإعدادات ----- */
const SECTIONS = [["services", "الخدمات"], ["prices", "الأسعار"], ["about", "عن المجمع والدوام"], ["tips", "النصائح الصحية"], ["gallery", "الصور"], ["contact", "التواصل"]];
const tg = (name, title, hint, on) => `<label class="tg"><span><b>${title}</b>${hint ? `<small>${hint}</small>` : ""}</span><input type="checkbox" name="${name}" ${on ? "checked" : ""}></label>`;
function tabSettings() {
  const s = S.settings, site = s.site || {};
  $("#tabBody").innerHTML = `<form id="cfForm"><div class="setgrid">
    <div class="card"><h3>الحجز</h3>
      ${tg("open", "الحجز الإلكتروني مفتوح", "إذا تطفيه، الناس ما يگدرون يحجزون من الموقع، والاستقبال يبقى يگدر.", s.booking_open)}
      <div class="row2"><div><label>كم يوم قدّام يگدر الشخص يحجز</label><input name="days" inputmode="numeric" value="${s.days_ahead}"></div>
      <div><label>أرقام محجوزة للاستقبال</label><input name="rs" inputmode="numeric" value="${s.reserved_slots ?? 3}"></div></div>
      <p class="muted">حجز الناس يبدي من الرقم اللي بعد الأرقام المحجوزة.</p>
      <div class="row2"><div><label>آخر وقت لحجز نفس اليوم</label><input type="time" name="cw" value="${String(s.cutoff_weekday).slice(0, 5)}"></div>
      <div><label>آخر وقت يوم الجمعة</label><input type="time" name="cf" value="${String(s.cutoff_friday).slice(0, 5)}"></div></div>
      <label>تنبيه يظهر بأعلى الصفحة <span class="opt">(اختياري)</span></label><input name="notice" maxlength="300" value="${esc(s.notice || "")}">
    </div>
    <div class="card"><h3>فورم الحجز</h3>
      ${tg("phone_required", "رقم الموبايل إجباري للناس", "حتى تنخزن أرقام المراجعين ويوصلهم الوصل. الاستقبال يگدر يحجز بدون رقم.", s.phone_required)}
      ${tg("age_required", "العمر إجباري للناس", "", s.age_required)}
      ${tg("block_duplicate", "منع تكرار الحجز", "نفس الرقم (أو نفس الاسم بدون رقم) لنفس الطبيب ونفس اليوم يرجعله رقمه القديم بدل حجز جديد.", s.block_duplicate)}
      ${tg("staff_multi", "الحجز المتعدد للموظفين", "زر «+ حجز متعدد» يثبّت أكثر من مراجع لنفس الطبيب مرة وحدة.", s.staff_multi)}
    </div>
    <div class="card"><h3>الوصل والواتساب</h3>
      ${tg("wa_staff", "زر إرسال الوصل لواتساب المراجع", "بعد حجز الاستقبال يطلع زر يفتح محادثة المراجع والوصل مكتوب، بس دوس إرسال.", s.wa_staff)}
      ${tg("wa_auto", "افتح الواتساب تلقائياً بعد حجز الاستقبال", "بعض المتصفحات تمنع الفتح التلقائي، وقتها يبقى الزر.", s.wa_auto)}
      ${tg("wa_public", "زر «احفظ الوصل بالواتساب» للناس", "يفتح محادثة المجمع والوصل مكتوب. لما يرسله، الوصل يبقى عنده ورقمه يوصلكم.", s.wa_public)}
      <label>نص رسالة الوصل <span class="opt">({الرقم} {الاسم} {الطبيب} {اليوم} {الرمز} {الدوام} {الرابط})</span></label>
      <textarea name="wa_template" rows="7" maxlength="900">${esc(s.wa_template || WA_DEFAULT)}</textarea>
      <label>سطر أسفل الوصل <span class="opt">(فارغ = العنوان)</span></label><input name="ticket_note" maxlength="120" value="${esc(s.ticket_note || "")}">
    </div>
    <div class="card"><h3>زيارات اليوم والرسائل</h3>
      ${tg("visits_phone_required", "رقم الموبايل إجباري بالزيارة", "", s.visits_phone_required !== false)}
      ${tg("visits_age_required", "العمر إجباري بالزيارة", "", s.visits_age_required !== false)}
      ${tg("visits_staff_send", "الموظفين يگدرون يرسلون رسائل", "إذا تطفيه، الإرسال للإدارة بس.", s.visits_staff_send !== false)}
      <label>رسالة الاطمئنان بعد كم يوم من الزيارة</label><input name="visits_followup_days" inputmode="numeric" value="${s.visits_followup_days ?? 3}">
    </div>
    <div class="card"><h3>أقسام الموقع</h3>
      ${SECTIONS.map(([k, t]) => tg("sec_" + k, t, "", site[k] !== false)).join("")}
      ${tg("show_lab_prices", "أسعار تحاليل المختبر", "تظهر بقسم الأسعار حسب التصنيف.", s.show_lab_prices)}
    </div>
  </div>
  <div id="cfMsg"></div><button class="btn green" style="margin-top:14px;min-width:200px">حفظ الإعدادات</button></form>
  <div class="setgrid" style="margin-top:16px">
    <div class="card"><h3>أرقام المراجعين</h3><p class="muted">نزّل أرقام اللي حجزوا كملف جهات اتصال (Google Contacts) باسم «مراجع - الرقم».</p>
      <div class="row2"><div><label>من</label><input type="date" id="exFrom" value="${addDays(S.today, -30)}"></div><div><label>إلى</label><input type="date" id="exTo" value="${S.today}"></div></div>
      <div id="exMsg"></div><button class="btn blue" style="margin-top:12px" id="exBtn">تنزيل الأرقام CSV</button></div>
    <div class="card" style="grid-column:1/-1"><h3>قوالب الرسائل الجاهزة</h3><p class="muted">تظهر للموظفين وقت إرسال رسالة للمراجعين. الأسماء تنملى تلقائياً.</p><div id="tplAdmin"></div></div>
    <div class="card"><h3>الروابط</h3><p class="muted">صفحة الحجز للناس:<br><span dir="ltr">${esc(location.origin + location.pathname)}</span><br><br>دخول الموظفين:<br><span dir="ltr">${esc(location.origin + location.pathname)}#staff</span></p></div>
  </div>`;
  $("#cfForm").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target;
    const site = Object.fromEntries(SECTIONS.map(([k]) => [k, f["sec_" + k].checked]));
    const tpl = f.wa_template.value.trim();
    const row = { booking_open: f.open.checked, days_ahead: Math.min(60, Math.max(0, +f.days.value || 0)), cutoff_weekday: f.cw.value, cutoff_friday: f.cf.value, notice: f.notice.value.trim() || null, reserved_slots: Math.min(20, Math.max(0, +f.rs.value || 0)),
      phone_required: f.phone_required.checked, age_required: f.age_required.checked, block_duplicate: f.block_duplicate.checked, staff_multi: f.staff_multi.checked,
      wa_staff: f.wa_staff.checked, wa_auto: f.wa_auto.checked, wa_public: f.wa_public.checked, wa_template: tpl && tpl !== WA_DEFAULT ? tpl : null, ticket_note: f.ticket_note.value.trim() || null,
      show_lab_prices: f.show_lab_prices.checked, site,
      visits_phone_required: f.visits_phone_required.checked, visits_age_required: f.visits_age_required.checked, visits_staff_send: f.visits_staff_send.checked, visits_followup_days: Math.min(60, Math.max(1, +f.visits_followup_days.value || 3)) };
    const { error } = await sb.from("clinic_settings").update(row).eq("id", 1);
    if (error) return msg($("#cfMsg"), "ما انحفظ: " + error.message);
    Object.assign(S.settings, row); msg($("#cfMsg"), "انحفظت الإعدادات.", "ok");
  });
  $("#exBtn").addEventListener("click", async () => {
    const { data, error } = await sb.from("appointments").select("patient_name,phone,appt_date").gte("appt_date", $("#exFrom").value).lte("appt_date", $("#exTo").value).not("phone", "is", null).order("appt_date");
    if (error) return msg($("#exMsg"), "ما گدرت أجيب الأرقام.");
    const seen = new Map(); data.forEach(r => { if (!seen.has(r.phone)) seen.set(r.phone, r); });
    if (!seen.size) return msg($("#exMsg"), "ماكو أرقام بهالفترة.", "info");
    const q = v => `"${String(v).replace(/"/g, '""')}"`;
    const csv = "﻿Name,Phone 1 - Type,Phone 1 - Value,Notes\n" + [...seen.values()].map(r => [q("مراجع - " + r.phone), "Mobile", q("+964" + r.phone.slice(1)), q(r.patient_name + " · أول حجز " + r.appt_date)].join(",")).join("\n");
    download(new Blob([csv], { type: "text/csv;charset=utf-8" }), `ارقام-المراجعين-${$("#exFrom").value}-${$("#exTo").value}.csv`);
    msg($("#exMsg"), `انزل ${seen.size} رقم.`, "ok");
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
window.SAMA_APP = { openBook: id => openBook(id || null), docs: () => S.docs, ready: () => !!S.settings, settings: () => S.settings };
}
