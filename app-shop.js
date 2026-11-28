"use strict";
/* ============================================================
   FF Panels — boutique et compte (chargé APRÈS app.js, dont il utilise les aides :
   $, $$, esc, ic, api, act, toast, openModal, closeModal, modalHead, confirmBox, S, VIEWS, NAV, ACTIONS…)

   - connexion / inscription (onglets), mot de passe affichable
   - bouton du profil -> menu déroulant (forfait, pages du compte, thème, mode allégé, back-office, sortie)
   - feuille « เมนู » de la barre du bas (mobile)
   - vues : profile, store (forfaits payés directement : choisir, payer, recevoir ; commandes),
     backoffice (ภาพรวม, สมาชิก, แพ็กเกจ, คำสั่งซื้อ, ตั้งค่าระบบ)
   - mode allégé : aucun mouvement décoratif sur un appareil lent (détection + choix manuel)
   ============================================================ */

const FF = window.FF = {};
const fmtBaht = v => `${fmtN(v)} บาท`;
const hoursText = h => !h ? "—" : h % 24 === 0 ? (h === 24 ? "24 ชม." : `${h / 24} วัน`) : `${h} ชม.`;
const parallelText = n => n === 1 ? "เล่นทีละ 1 แมตช์ต่อแอค" : n === 0 ? "เล่นหลายแมตช์พร้อมกัน ไม่จำกัด" : `เล่นพร้อมกันสูงสุด ${n} แมตช์ต่อแอค`;
const parallelShort = n => n === 1 ? "ทีละ 1 แมตช์ / แอค" : n === 0 ? "ไม่จำกัดแมตช์ / แอค" : `สูงสุด ${n} แมตช์ / แอค`;
/** Premium ปั้มเสี่ยง : le membre choisit ses parties par compte (comme playChips : rien à choisir à 1 ou 2). */
const parallelOwn = n => S.site?.play_parallel_enabled !== false && (n === 0 || n > 2);
const longLeft = s => {
    s = Math.max(0, Math.floor(s));
    const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
    return d ? `${d} วัน ${h} ชม.` : h ? `${h} ชม. ${m} นาที` : `${m} นาที`;
};
const KIND_LABEL = { new: "ซื้อแพ็กเกจใหม่", renew: "ต่ออายุ", upgrade: "อัปเกรดแพ็กเกจ", accounts: "เพิ่มจำนวนแอค", codes: "ซื้อโค้ดตัวแทน", extend: "ต่ออายุ",
    agent: "สมัครตัวแทน", agent_renew: "ต่ออายุยศตัวแทน" };
const ptsName = () => S.site?.points_name || "พ้อย";
/** Bouton « i » à côté du nom d'un champ : courte explication (survol, focus ou toucher), dans une bulle unique gardée
 *  dans l'écran (une bulle en position absolue serait coupée au bord d'une fenêtre étroite). */
const itip = text => `<button type="button" class="itip" data-tip="${esc(text)}" aria-label="${esc(`คำอธิบาย: ${text}`)}">i</button>`;
(() => {
    let bubble = null, owner = null;
    const hide = () => { bubble?.remove(); bubble = owner = null; };
    const show = el => {
        if (owner === el) return;
        hide();
        owner = el;
        bubble = document.createElement("div");
        bubble.className = "itip-bubble";
        bubble.setAttribute("role", "tooltip");
        bubble.textContent = el.dataset.tip;
        document.body.appendChild(bubble);
        const r = el.getBoundingClientRect(), b = bubble.getBoundingClientRect(), pad = 8;
        const below = r.bottom + 6 + b.height <= innerHeight - pad;
        bubble.style.left = `${Math.min(Math.max(pad, r.left + r.width / 2 - b.width / 2), innerWidth - b.width - pad)}px`;
        bubble.style.top = `${below ? r.bottom + 6 : r.top - 6 - b.height}px`;
    };
    // toucher : la bulle reste jusqu'au toucher suivant ailleurs ; souris : le temps du survol
    document.addEventListener("click", e => { const t = e.target.closest?.(".itip"); if (t) { e.preventDefault(); show(t); } else hide(); });
    document.addEventListener("mouseover", e => { const t = e.target.closest?.(".itip"); if (t) show(t); });
    document.addEventListener("mouseout", e => { if (owner && e.target === owner && !owner.contains(e.relatedTarget)) hide(); });
    document.addEventListener("focusin", e => { if (e.target.classList?.contains("itip")) show(e.target); });
    document.addEventListener("focusout", e => { if (e.target === owner) hide(); });
    addEventListener("scroll", hide, true);
    addEventListener("resize", hide);
})();
/** Achat de โค้ดตัวแทน (codes à revendre) plutôt que d'un forfait. */
const isCodesOrder = o => o?.order?.kind === "codes";
/** Commande du rang de ตัวแทน (« agent », « agent_renew ») plutôt que d'un forfait. */
const isAgentOrder = o => String(o?.order?.kind || "").startsWith("agent");
/** Pastille « ตัวแทน » (rang en cours) : profil, menu, liste des membres. */
const agentBadge = a => a?.active ? `<span class="pill amber no-dot agent-pill" title="ยศตัวแทน ใช้ได้ถึง ${esc(fmtFull(a.expires_at))}">${ic("crown")}ตัวแทน</span>` : "";
/** Rang de ตัวแทน proposé au membre : vente ouverte, ou rang déjà acheté (il garde de quoi le voir). */
const agentShown = () => !!(S.site?.agent_enabled || S.me?.agent);
/** « หรือกำหนดเอง » quand le client peut aussi taper son niveau d'arrêt (réglage custom_level_enabled de หลังบ้าน). */
const customLevelText = () => S.site?.custom_level_enabled !== false ? " หรือกำหนดเอง" : "";
/** Niveaux d'arrêt proposés en Normal (หลังบ้าน) : « 10 / 15 / 20 / 30 หรือกำหนดเอง ». */
const normalLevelsText = () => (S.site?.normal_levels?.length ? S.site.normal_levels : [10, 15, 20, 30]).join(" / ") + customLevelText();
/** Niveaux d'arrêt proposés en Premium (หลังบ้าน), « ไม่จำกัด » compris : « 14 / 20 / 30 / ไม่จำกัด หรือกำหนดเอง ». */
const premiumLevelsText = () => [...(S.site?.premium_levels?.length ? S.site.premium_levels : [14, 20, 30]),
    ...(S.site?.premium_unlimited !== false ? ["ไม่จำกัด"] : [])].join(" / ") + customLevelText();
/** Points forts d'un forfait : ceux écrits par l'administrateur, sinon générés d'après le forfait. */
const pkgFeatures = p => Array.isArray(p.features) ? p.features : [
    `ใช้ได้ ${hoursText(p.period_hours)} ต่อรอบ`, `ซื้อได้ ${fmtN(p.min_accounts)}–${fmtN(p.max_accounts)} แอค`,
    "ต่ออายุได้ทุกเมื่อ เลือกจำนวนแอคใหม่ได้",
    `โหมด Normal (Safe) หยุดที่เลเวล ${normalLevelsText()}`,
    ...(p.premium ? [`โหมด Premium เลือกหยุดที่เลเวล ${premiumLevelsText()} · แมพ Ranked หรือ Classic`,
        `ปั้มเสี่ยง: ${parallelText(p.max_parallel)}${parallelOwn(p.max_parallel) ? " · ตั้งจำนวนแมตช์เองได้" : ""}`] : [])];
/** Tous les points forts des forfaits affichés, dans l'ordre (le même texte = le même point) : chaque carte les montre
 *  tous, barrés quand son forfait ne les a pas. */
const featureUnion = pkgs => [...new Set(pkgs.flatMap(pkgFeatures))];
/** Panel nommé d'après son forfait (« เลเวลทีละแมตช์ », « เลเวลทีละแมตช์ 2 ») : inutile de répéter le nom du forfait. */
const samePlanName = (panel, plan) => !!plan && (panel === plan || String(panel || "").replace(/ \d+$/, "") === plan);
const kindText = k => String(k || "").split("+").map(x => KIND_LABEL[x] || x).join(" + ");
/** Libellé d'une commande : ต่ออายุ avec des comptes en plus tout de suite (raise_from) ou sans prolonger (periods 0). */
const orderKindText = o => kindText(o?.kind !== "renew" ? o?.kind : !Number(o.periods) ? "accounts" : o.raise_from != null ? "renew+accounts" : "renew");
// statut d'une commande (et des anciennes recharges de points)
const TOPUP_STATE = { pending: ["รอตรวจสลิป", "amber"], approved: ["สำเร็จ", "green"], rejected: ["ไม่ผ่าน", "red"], cancelled: ["ยกเลิก", ""],
    expired: ["หมดเวลา", ""], paid_error: ["ชำระแล้ว · รอแอดมิน", "red"], resolved: ["แอดมินจัดการแล้ว", "blue"] };
// portefeuille TrueMoney : deux moyens présentés séparément (virement TrueMoney avec message, QR พร้อมเพย์)
const WALLET_METHODS = ["truemoney", "promptpay"];
const WALLET_LABEL = { truemoney: "TrueMoney", promptpay: "พร้อมเพย์" };
const isWallet = t => WALLET_METHODS.includes(t.method);
/** Libellé du statut d'une commande (portefeuille en attente : on attend le virement, pas une vérification). */
const topupState = t => isWallet(t) && t.status === "pending" ? ["รอชำระ", "amber"] : TOPUP_STATE[t.status] || [t.status, ""];
/** Montant d'un virement « 100.00 » -> « 100 », « 1000.01 » -> « 1,000.01 » ; group = false : sans séparateur (copie). */
const payText = (s, group = true) => {
    const satang = Math.round(Number(s || 0) * 100), dec = satang % 100 !== 0, v = satang / 100;
    return group ? v.toLocaleString("th-TH", { minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: 2 }) : (dec ? v.toFixed(2) : String(v));
};
const fmtPhone = p => /^0\d{9}$/.test(p || "") ? `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}` : (p || "");
const fmtClock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const fmtSatang = v => `฿${(Number(v || 0) / 100).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const isLite = () => document.documentElement.classList.contains("lite");

// ============================================================
// Mode allégé (appareil lent) : réglage « auto » | « on » | « off »
// ============================================================
function applyLite(mode) {
    lsSet("ffp.lite", mode);
    const n = navigator, c = n.connection || {};
    const slow = (n.deviceMemory && n.deviceMemory <= 2) || (n.hardwareConcurrency && n.hardwareConcurrency <= 2) || c.saveData
        || matchMedia("(prefers-reduced-motion: reduce)").matches || S.slowFrames;
    document.documentElement.classList.toggle("lite", mode === "on" || (mode === "auto" && !!slow));
}
/** Mode « auto » : 60 images mesurées une fois l'interface affichée ; plus d'un tiers au-delà de 40 ms -> allégé. */
function probeFrames() {
    if (lsGet("ffp.lite", "auto") !== "auto" || isLite() || document.hidden) return;
    let n = 0, slow = 0, last = performance.now();
    const frame = t => {
        if (t - last > 40) slow++;
        last = t;
        if (++n < 60) requestAnimationFrame(frame);
        else if (slow > 20) { S.slowFrames = true; applyLite("auto"); }
    };
    requestAnimationFrame(frame);
}

// ============================================================
// « ยืนยันว่าไม่ใช่หุ่นยนต์ » : widget Cloudflare Turnstile (vérifié par le serveur, ffbot.captcha)
// ============================================================
let turnstileLoad = null;
function loadTurnstile() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    turnstileLoad = turnstileLoad || new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        s.async = true;
        s.onload = () => resolve(window.turnstile);
        s.onerror = () => { turnstileLoad = null; reject(new Error("โหลดช่องยืนยันไม่สำเร็จ ลองรีเฟรชหน้า")); };
        document.head.appendChild(s);
    });
    return turnstileLoad;
}
const turnstileTheme = () => document.documentElement.dataset.theme === "light" ? "light" : "dark";
/** Widget dans `box` avec la clé `siteKey` (remplace celui qui y était) ; `opts` : rappels de Turnstile. */
async function renderTurnstile(box, siteKey, opts = {}) {
    const ts = await loadTurnstile();
    if (box._wid != null) ts.remove(box._wid);
    box.innerHTML = "";
    box._wid = ts.render(box, { sitekey: siteKey, theme: turnstileTheme(), language: "th", size: "flexible", ...opts });
    box._key = siteKey;
    return box._wid;
}
/** Formulaire affiché (login / register) : son widget si le serveur en demande un ; un jeton déjà utilisé est renouvelé. */
/** Bouton « เข้าสู่ระบบ » / « สมัครสมาชิก » grisé tant que la vérification n'est pas validée. */
function lockSubmit(form, locked) {
    const btn = $(`#${form}-form .auth-submit`);
    if (!btn) return;
    btn.disabled = locked;
    btn.title = locked ? "ยืนยันว่าไม่ใช่หุ่นยนต์ก่อน" : "";
}
async function mountCaptcha(form) {
    const box = $(`#${form}-captcha`), key = publicConfig?.captcha_site_key || "";
    if (!box) return;
    box.hidden = !key;
    lockSubmit(form, !!key);
    if (!key) {
        if (box._wid != null) window.turnstile?.remove(box._wid);
        box._wid = null;
        box.innerHTML = "";
        return;
    }
    if (box._wid != null && box._key === key) { window.turnstile.reset(box._wid); return; }
    try {
        await renderTurnstile(box, key, {
            callback: () => lockSubmit(form, false),
            "expired-callback": () => lockSubmit(form, true),
            "timeout-callback": () => lockSubmit(form, true),
            "error-callback": () => lockSubmit(form, true),
        });
    } catch (e) { box.textContent = e.message; }
}
/** Jeton du formulaire : null = pas de vérification demandée, "" = pas encore validé. */
FF.captchaToken = form => {
    const box = $(`#${form}-captcha`);
    return box && box._wid != null ? (window.turnstile?.getResponse(box._wid) || "") : null;
};
/** Après un envoi (réussi ou non) : le jeton est à usage unique. */
FF.captchaReset = form => {
    const box = $(`#${form}-captcha`);
    if (box && box._wid != null) { lockSubmit(form, true); window.turnstile?.reset(box._wid); }
};

// ============================================================
// Connexion / inscription
// ============================================================
let publicConfig = null;
function setAuthTab(tab) {
    const closed = publicConfig?.reg_mode === "closed";
    if (tab === "register" && closed) tab = "login";
    $$("[data-auth-tab][role=tab]").forEach(b => b.setAttribute("aria-selected", String(b.dataset.authTab === tab)));
    $("#login-form").hidden = tab !== "login";
    $("#register-form").hidden = tab !== "register";
    mountCaptcha(tab);
    const first = $(tab === "login" ? "#login-form input[name=username]" : "#register-form input[name=username]");
    if (first && !("ontouchstart" in window)) first.focus();
}
FF.onLogin = async function () {
    FF._locked = undefined;      // le prochain utilisateur repart de son propre état de forfait (FF.onApp)
    $$("#login-view [data-ic]").forEach(el => { el.innerHTML = ic(el.dataset.ic); });
    $$("[data-pw-toggle]").forEach(b => { if (!b.innerHTML) b.innerHTML = ic("eye"); });
    try { publicConfig = await api("GET", "/api/public/config"); } catch { publicConfig = publicConfig || {}; }
    const c = publicConfig || {};
    if (c.site_name) { $$(".site-name").forEach(el => { el.textContent = c.site_name; }); document.title = c.site_name; }
    if (c.tagline) $("#auth-tagline").textContent = c.tagline;
    const sup = $("#auth-support");
    // lien seulement en http(s) : jamais « javascript: » (le serveur le refuse aussi à l'enregistrement)
    const safeUrl = /^https?:\/\//i.test(c.support_url || "") ? c.support_url : "";
    sup.innerHTML = c.support_text ? (safeUrl ? `<a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer">${esc(c.support_text)}</a>` : esc(c.support_text)) : "";
    // « ปิดอัพเดทระบบ » : l'avis au-dessus du formulaire, pas d'inscription ; la connexion reste ouverte (l'équipe entre,
    // un membre arrive sur la page de fermeture)
    clearInterval(maintTimer);
    S.maint = false;
    $("#app-view").classList.remove("maint");
    const maint = $("#auth-maint");
    maint.hidden = !c.maint_enabled;
    setHTML(maint, c.maint_enabled ? `${ic("tool")}<div><b>${esc(c.maint_title || "ปิดปรับปรุงระบบชั่วคราว")}</b>${c.maint_text
        ? `<span>${esc(c.maint_text)}</span>` : ""}<small>ผู้ดูแลระบบเข้าสู่ระบบได้ตามปกติ</small></div>` : "");
    const closed = c.reg_mode === "closed" || !!c.maint_enabled;
    $(".auth-tabs").classList.toggle("single", closed);
    $("#tab-register").hidden = closed;
    $$("#login-form .auth-switch").forEach(el => { el.hidden = closed; });
    $("#register-note").hidden = c.reg_mode !== "approval";
    $("#register-note").textContent = c.reg_mode === "approval" ? "สมัครแล้วต้องรอแอดมินอนุมัติก่อนเข้าใช้งาน" : "";
    setAuthTab(location.hash === "#register" && !closed ? "register" : "login");
};
document.addEventListener("click", e => {
    const tab = e.target.closest("[data-auth-tab]");
    if (tab) { e.preventDefault(); setAuthTab(tab.dataset.authTab); return; }
    const eye = e.target.closest("[data-pw-toggle]");
    if (eye) {
        const input = eye.parentElement.querySelector("input");
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        eye.innerHTML = ic(show ? "eyeoff" : "eye");
        eye.setAttribute("aria-label", show ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน");
    }
});
$("#register-form").onsubmit = async e => {
    e.preventDefault();
    const f = e.target, err = $("#register-error");
    err.textContent = "";
    const username = f.username.value.trim(), password = f.password.value;
    const fail = (msg, field) => { err.textContent = msg; field?.focus(); };
    if (!/^[A-Za-z0-9_.-]{3,32}$/.test(username)) return fail("ชื่อผู้ใช้ต้องมี 3–32 ตัว ใช้ได้เฉพาะ a–z, 0–9, จุด ขีดล่าง หรือขีดกลาง", f.username);
    if (password.length < 8) return fail("รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร", f.password);
    if (password !== f.confirm.value) return fail("ยืนยันรหัสผ่านไม่ตรงกัน", f.confirm);
    const captcha = FF.captchaToken("register");
    if (captcha === "") return fail("กรุณายืนยันว่าไม่ใช่หุ่นยนต์");
    f.classList.add("busy");
    try {
        const r = await api("POST", "/api/auth/register", { username, password, contact: f.contact.value.trim(), ...(captcha ? { captcha } : {}) });
        FF.captchaReset("register");
        f.reset();
        if (r.pending) {
            setAuthTab("login");
            $("#login-form").username.value = username;
            $("#login-error").textContent = "";
            toast("สมัครสำเร็จ! รอแอดมินอนุมัติแล้วจึงเข้าสู่ระบบได้");
            return;
        }
        showApp(await api("GET", "/api/bootstrap"));
        toast(`ยินดีต้อนรับ ${username}! เลือกแพ็กเกจเพื่อเริ่มเลเวลบัญชีของคุณ`);
    } catch (x) { err.textContent = x.message; FF.captchaReset("register"); }
    finally { f.classList.remove("busy"); }
};

// ============================================================
// En-tête : bouton du profil, menu déroulant, feuille « เมนู »
// ============================================================
FF.onApp = function () {
    const site = S.site || {};
    if (site.site_name) { $$(".site-name").forEach(el => { el.textContent = site.site_name; }); document.title = site.site_name; }
    renderProfileButton();
    renderMaintBar();
    FF._locked = needsPlan();
    if (isAdmin() && !S.maint) loadAdminBadges();
    clearTimeout(FF._probe);
    FF._probe = setTimeout(probeFrames, 1500);
    // hauteur réelle de l'en-tête (elle change quand les actions passent sur une 2e ligne) -> décalage des blocs collants
    if (!FF._topObs && "ResizeObserver" in window) {
        const bar = $(".topbar");
        FF._topObs = new ResizeObserver(() => document.documentElement.style.setProperty("--top-h", `${bar.offsetHeight}px`));
        FF._topObs.observe(bar);
    }
};
// ============================================================
// « ปิดอัพเดทระบบ » : page de fermeture des membres (barre de profil gardée), bandeau de l'équipe, fenêtres de หลังบ้าน
// ============================================================
let maintTimer = 0;
/** Contenu de la page de fermeture (aussi l'aperçu de l'administrateur, preview = sans bouton ni rappel). */
function maintPageHTML(c, preview = false) {
    const safeUrl = /^https?:\/\//i.test(c.support_url || "") ? c.support_url : "";
    return `<div class="maint-card">
        <div class="maint-ic">${ic("tool")}</div>
        <h2 class="maint-title">${esc(c.maint_title || "ปิดปรับปรุงระบบชั่วคราว")}</h2>
        ${c.maint_text ? `<p class="maint-text">${esc(c.maint_text)}</p>` : ""}
        ${c.rent_frozen ? `<p class="maint-note">${ic("clock")}<span>ระหว่างปิดปรับปรุง เวลาเช่าของคุณหยุดนับ ไม่เสียวันใช้งาน</span></p>` : ""}
        <div class="maint-actions">
            ${safeUrl ? `<a class="btn primary" href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer">${ic("message")}${esc(c.support_text || "ติดต่อแอดมิน")}</a>`
                : c.support_text ? `<span class="maint-contact">${ic("message")}${esc(c.support_text)}</span>` : ""}
            ${preview ? "" : `<button type="button" class="btn" data-act="maint-check">${ic("refresh")}ตรวจสอบอีกครั้ง</button>`}
        </div>
        ${preview ? "" : `<p class="maint-foot">หน้านี้ตรวจสอบเองทุก 30 วินาที และพากลับเข้าระบบอัตโนมัติเมื่อเปิดระบบ</p>`}
    </div>`;
}
/** Membre pendant « ปิดอัพเดทระบบ » : l'application est remplacée par la page de fermeture ; l'en-tête reste (nom du
 *  site, thème, profil avec « ออกจากระบบ »). Revient tout seul (rechargement) quand le site rouvre. */
FF.showMaintenance = function () {
    if (!S.me || !isClient()) return;
    const first = !S.maint;
    S.maint = true;
    if (S.ws) { S.ws.onclose = null; S.ws.close(); S.ws = null; }
    clearTimeout(S.wsRetry);
    if (first) {
        $("#modal-root").innerHTML = "";
        FF.closeMenus();
        $("#login-view").hidden = true;
        $("#app-view").hidden = false;
        $("#app-view").classList.add("maint");
        hideBoot();
        FF.onApp();
        $("#page-title").textContent = "ปิดปรับปรุงระบบ";
        $("#top-actions").innerHTML = "";
        $("#scopebar").hidden = true;
        $$("#main .view").forEach(sec => { sec.hidden = true; sec.innerHTML = ""; });
        $("#maint-view").hidden = false;
        window.scrollTo(0, 0);
    }
    setHTML($("#maint-view"), maintPageHTML(S.site || {}));
    clearInterval(maintTimer);
    maintTimer = setInterval(() => checkReopen(false), 30000);
    if (first) checkReopen(false);        // texte à jour (la page a pu basculer par le temps réel)
};
async function checkReopen(manual) {
    const c = await api("GET", "/api/public/config").catch(() => null);
    if (!S.maint) return;
    if (!c) { if (manual) toast("ตรวจสอบไม่สำเร็จ ลองใหม่อีกครั้ง", true); return; }
    if (!c.maint_enabled) { clearInterval(maintTimer); location.reload(); return; }
    S.site = { ...(S.site || {}), ...c };
    setHTML($("#maint-view"), maintPageHTML(S.site));
    if (manual) toast("ยังปิดปรับปรุงอยู่ กรุณารอสักครู่");
}
/** Équipe pendant « ปิดอัพเดทระบบ » : bandeau en haut de chaque page (les membres voient la page de fermeture). */
function renderMaintBar() {
    const bar = $("#maint-bar");
    if (!bar) return;
    const on = !!(S.me && !isClient() && !S.maint && S.site?.maint_enabled);
    bar.hidden = !on;
    setHTML(bar, on ? `${ic("tool")}<span><b>ปิดอัพเดทระบบอยู่</b> · ลูกค้าเห็นหน้าปิดปรับปรุง แอดมินใช้งานได้ตามปกติ</span><span class="spacer"></span>
        ${isAdmin() ? `<button type="button" class="btn sm" data-act="maint-preview">${ic("eye")}ดูหน้าลูกค้า</button>
            <button type="button" class="btn sm primary" data-act="bo-maint-off">${ic("play")}เปิดระบบ</button>` : ""}` : "");
}
/** Après un changement d'état : réglages de la page, bandeau, carte de ภาพรวม. */
function maintChanged(r) {
    if (S.site && r) Object.assign(S.site, { maint_enabled: r.enabled, maint_title: r.title, maint_text: r.text, rent_frozen: !!r.rent?.frozen });
    renderMaintBar();
    const bo = VIEWS.backoffice;
    if (S.view === "backoffice" && bo.tab === "home") bo.freezeCard($("#bo-freeze"));
}
function maintOnModal() {
    const st = VIEWS.backoffice.maint || {}, s = S.site || {}, frozen = !!st.rent?.frozen;
    const m = openModal(`${modalHead("ปิดอัพเดทระบบ")}
        <p class="muted" style="margin-top:0">ลูกค้าจะเห็นหน้านี้แทนเว็บทันที คนที่เปิดเว็บค้างไว้ก็ถูกพามาหน้านี้เอง · แอดมินเข้าหลังบ้านและใช้งานได้ตามปกติ · เงินที่โอนเข้ามาระหว่างนี้ยังเข้าระบบอัตโนมัติ</p>
        <form class="bo-form"><div class="bo-fields">
            <label class="wide">หัวข้อ<input name="maint_title" maxlength="80" required value="${esc(st.title || s.maint_title || "")}"></label>
            <label class="wide">ข้อความถึงลูกค้า<textarea name="maint_text" maxlength="1000" rows="4">${esc(st.text ?? s.maint_text ?? "")}</textarea>
                <span class="hint">ขึ้นบรรทัดใหม่ได้ · ปุ่มติดต่อแอดมินบนหน้านี้ใช้ช่องทางติดต่อจาก ตั้งค่าระบบ → เว็บไซต์</span></label>
            <label class="check wide maint-freeze"><input type="checkbox" name="freeze"${frozen ? " checked disabled" : " checked"}>
                <span><b>หยุดเวลาเช่าของลูกค้าด้วย (แนะนำ)</b><small class="hint">${frozen ? "หยุดเวลาเช่าอยู่แล้ว"
                    : "วันหมดอายุเลื่อนออกไปเท่าเวลาที่ปิด · Panel ลูกค้าที่ทำงานอยู่จะหยุด (แมตช์ที่เล่นอยู่ถูกหยุด) และเริ่มเองเมื่อเปิดระบบ"}</small></span></label></div>
            <div class="modal-foot"><button type="button" class="btn" data-act="maint-preview">${ic("eye")}ดูตัวอย่าง</button><span class="spacer"></span>
                <button type="button" class="btn" data-act="modal-close">ยกเลิก</button>
                <button class="btn danger solid" type="submit">${ic("tool")}ปิดอัพเดทระบบ</button></div></form>`);
    const f = $("form", m);
    f.onsubmit = async e => {
        e.preventDefault();
        const freeze = f.freeze.checked && !frozen;
        const r = await withSpinner(f.querySelector("[type=submit]"), () => act(() => api("POST", "/api/admin/maintenance",
            { enabled: true, freeze, maint_title: f.maint_title.value, maint_text: f.maint_text.value }),
            `ปิดอัพเดทระบบแล้ว · ลูกค้าเห็นหน้าปิดปรับปรุง${freeze ? " · หยุดเวลาเช่าแล้ว" : ""}`));
        if (!r) return;
        closeModal();
        VIEWS.backoffice.maint = r;
        maintChanged(r);
    };
}
async function maintOffModal() {
    const st = await act(() => api("GET", "/api/admin/maintenance"));
    if (!st) return;
    const rent = st.rent || {};
    const m = openModal(`${modalHead("เปิดระบบ")}
        <p class="muted" style="margin-top:0">ลูกค้ากลับมาใช้งานเว็บได้ตามปกติทันที หน้าที่เปิดค้างไว้จะกลับเข้าระบบเองภายใน 30 วินาที</p>
        ${rent.frozen ? `<label class="check maint-freeze"><input type="checkbox" id="mo-resume" checked>
            <span><b>เดินเวลาเช่าต่อ</b><small class="hint">วันหมดอายุของลูกค้าเลื่อนออกไป ${esc(fmtDur(rent.elapsed_s))} (เท่าเวลาที่หยุด)${rent.panels
                ? ` · Panel ลูกค้า ${fmtN(rent.panels)} Panel ที่หยุดไว้เริ่มทำงานอีกครั้ง` : ""}</small></span></label>` : ""}
        <div class="modal-foot"><button type="button" class="btn" data-act="modal-close">ยกเลิก</button>
            <button type="button" class="btn primary" id="mo-go">${ic("play")}เปิดระบบ</button></div>`);
    const go = $("#mo-go", m);
    go.onclick = async () => {
        const resume = !!$("#mo-resume", m)?.checked;
        const r = await withSpinner(go, () => act(() => api("POST", "/api/admin/maintenance", { enabled: false, resume }),
            `เปิดระบบแล้ว · ลูกค้าใช้งานได้ตามปกติ${resume ? " · เดินเวลาเช่าต่อแล้ว" : ""}`));
        if (!r) return;
        closeModal();
        VIEWS.backoffice.maint = r;
        maintChanged(r);
    };
}
/** Aperçu de la page de fermeture : texte du formulaire ouvert (fenêtre « ปิดอัพเดทระบบ » ou ตั้งค่าระบบ) sinon l'enregistré. */
function maintPreview(el) {
    const f = el?.closest("form"), st = VIEWS.backoffice.maint || {}, s = S.site || {};
    const v = k => f?.elements[k] ? f.elements[k].value : undefined;
    const c = { ...s, maint_title: v("maint_title") ?? st.title ?? s.maint_title, maint_text: v("maint_text") ?? st.text ?? s.maint_text,
        rent_frozen: f?.elements.freeze ? f.elements.freeze.checked : !!(st.rent?.frozen ?? s.rent_frozen) };
    openModal(`${modalHead("ตัวอย่างหน้าที่ลูกค้าเห็น")}<div class="maint-preview">${maintPageHTML(c, true)}</div>
        <div class="modal-foot"><button type="button" class="btn" data-act="modal-close">ปิด</button></div>`, { wide: true });
}

function renderProfileButton() {
    const me = S.me;
    if (!me) return;
    const av = $("#pf-avatar");
    av.textContent = initials(me.username);
    av.style.setProperty("--h", hue(me.id));
    $("#pf-name").innerHTML = `${esc(me.username)}${me.agent?.active ? ic("crown", "pf-crown") : ""}`;
    $("#pf-chev").innerHTML = ic("chevron");
    $("#pf-btn").title = `${me.username} · ${L.role[me.role] || me.role}${me.agent?.active ? " · ตัวแทน" : ""}`;
    $("#pf-btn").classList.toggle("dot", isAdmin() && (S.adminBadges?.pending_topups || S.adminBadges?.pending_users) > 0);
}
async function loadAdminBadges() {
    const r = await api("GET", "/api/admin/billing/summary").catch(() => null);
    if (!r) return;
    S.adminBadges = r;
    renderProfileButton();
    if (S.navArea === "admin") VIEWS.backoffice.renderTabs();
    clearTimeout(FF._badges);
    FF._badges = setTimeout(() => { if (S.me && isAdmin()) loadAdminBadges(); }, 60000);
}
/** Forfait acheté, attribué, expiré ou retiré : le menu « Panel » et les Panels du tableau de bord apparaissent ou
 *  disparaissent aussitôt (sans recharger la page). Appelée à chaque mise à jour du forfait : ne fait rien s'il n'a pas
 *  changé d'état. */
FF.syncPlanLock = function () {
    if (FF._locked === undefined) return;         // pas encore dans l'application : FF.onApp fixe l'état de départ
    const locked = needsPlan();
    if (FF._locked === locked) return;
    FF._locked = locked;
    buildNav();
    const here = NAV.find(n => n[0] === S.view);
    if (!here || !navAllowed(here)) { switchView(homeView()); return; }   // page plus permise : vers « แพ็กเกจ »
    $$("#nav [data-view], #bottom-nav [data-view]").forEach(b => b.classList.toggle("active", b.dataset.view === S.view));
    $("#bottom-nav [data-more]")?.classList.toggle("active", (S.moreItems || []).some(n => n[0] === S.view));
};
/** Forfait poussé par le temps réel (commande payée ou validée, forfait attribué par un administrateur…). */
const _applyOverview = applyOverview;
applyOverview = function (ov) {
    _applyOverview(ov);
    if (ov.wallet && S.me && isClient()) {
        // remaining_s change à chaque seconde : on ne compare que ce qui change vraiment (sinon la page serait redessinée sans cesse)
        const planKey = p => p ? [p.package_id, p.accounts, p.parallel, p.expires_at, p.active, p.count, p.latest_expires_at].join("|") : "";
        const agKey = a => a ? [a.active, a.expires_at, a.points].join("|") : "";
        const agChanged = "agent" in ov.wallet && agKey(ov.wallet.agent) !== agKey(S.me.agent);
        const changed = planKey(ov.wallet.plan) !== planKey(S.me.plan) || ov.wallet.points !== S.me.points || agChanged;
        S.me.plan = ov.wallet.plan;
        S.me.points = ov.wallet.points;
        S.me.plan_managed = ov.wallet.plan_managed;
        if ("agent" in ov.wallet) S.me.agent = ov.wallet.agent;
        if (agChanged) renderProfileButton();      // couronne du rang de ตัวแทน à côté du nom
        FF.syncPlanLock();
        if (changed && ["store", "profile"].includes(S.view)) VIEWS[S.view].refresh?.();
    }
};
FF.refreshMe = async function () {
    const r = await api("GET", "/api/me").catch(() => null);
    if (!r) return null;
    S.me = { ...S.me, ...r.user };
    S.usage = r.usage;
    renderProfileButton();
    FF.syncPlanLock();
    return r;
};

function planMini(plan) {
    if (!plan) return `<div class="pf-plan off">${ic("package")}<span>ยังไม่มีแพ็กเกจ</span></div>`;
    if (!plan.active) return `<div class="pf-plan off">${ic("clock")}<span>แพ็กเกจ <b>${esc(plan.name)}</b> หมดอายุแล้ว</span></div>`;
    const many = plan.count > 1;
    return `<div class="pf-plan on">${ic("check")}<span><b>${many ? `${fmtN(plan.count)} แพ็กเกจ` : esc(plan.name)}</b> · ${fmtN(plan.accounts)} แอค · ${many ? "ใกล้หมดสุด " : ""}เหลือ ${left(plan.expires_at)}</span></div>`;
}
function menuItem(act, icon, label, extra = "", cls = "") {
    return `<button type="button" class="pf-item ${cls}" role="menuitem" data-pf="${act}">${ic(icon)}<span>${label}</span>${extra ? `<span class="pf-aside">${extra}</span>` : ""}</button>`;
}
function renderMenu() {
    const me = S.me, client = isClient() && me.plan_managed, locked = needsPlan();   // sans forfait : la page des forfaits seulement
    const liteMode = lsGet("ffp.lite", "auto");
    const badges = S.adminBadges || {};
    const pending = (badges.pending_topups || 0) + (badges.pending_users || 0);
    const head = `<div class="pf-head">${avatar(me.id, me.username)}<div style="min-width:0"><b>${esc(me.username)}</b>
            <small>${esc(L.role[me.role] || me.role)}${me.agent?.active ? " · ตัวแทน" : ""}${me.created_at ? ` · สมาชิกตั้งแต่ ${new Date(me.created_at * 1000).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" })}` : ""}</small></div></div>`;
    // page de fermeture (« ปิดอัพเดทระบบ ») : rien d'autre à ouvrir, seulement l'animation et la déconnexion
    if (S.maint) return `${head}<div class="pf-sep"></div>
        ${menuItem("lite", "cpu", "ลดแอนิเมชัน", `${liteMode === "auto" ? "อัตโนมัติ" : ""}<span class="switch ${isLite() ? "on" : ""}" aria-hidden="true"></span>`)}
        <div class="pf-sep"></div>${menuItem("logout", "logout", "ออกจากระบบ", "", "danger")}`;
    return `
        ${head}
        ${client ? planMini(me.plan) : ""}
        <div class="pf-sep"></div>
        ${locked || inAdminArea() ? "" : menuItem("profile", "user", "โปรไฟล์ของฉัน")}
        ${client ? menuItem("store", "package", me.plan?.active ? "ต่ออายุ / ซื้อแพ็กเกจ" : "เลือกแพ็กเกจ", me.points ? `${fmtN(me.points)} ${esc(ptsName())}` : "") : ""}
        ${isClient() && S.site?.agent_enabled ? menuItem("agent", "crown", me.agent?.active ? "ต่ออายุยศตัวแทน" : "สมัครตัวแทน",
            me.agent?.active ? `เหลือ ${left(me.agent.expires_at)}` : "") : ""}
        ${menuItem("password", "lock", "เปลี่ยนรหัสผ่าน")}
        <div class="pf-sep"></div>
        ${menuItem("lite", "cpu", "ลดแอนิเมชัน", `${liteMode === "auto" ? "อัตโนมัติ" : ""}<span class="switch ${isLite() ? "on" : ""}" aria-hidden="true"></span>`)}
        ${isAdmin() ? `<div class="pf-sep"></div>${inAdminArea() ? menuItem("dashboard", "grid", "กลับหน้าบ้าน")
            : menuItem("backoffice", "settings", "หลังบ้าน · ตั้งค่าระบบ", pending ? `<span class="pill red">${fmtN(pending)}</span>` : "", "admin")}` : ""}
        <div class="pf-sep"></div>
        ${menuItem("logout", "logout", "ออกจากระบบ", "", "danger")}`;
}
function placeMenu() {
    const menu = $("#pf-menu"), btn = $("#pf-btn");
    const r = btn.getBoundingClientRect();
    menu.style.top = `${Math.round(r.bottom + 8)}px`;
    menu.style.right = `${Math.max(10, Math.round(window.innerWidth - r.right))}px`;
}
function openMenu() {
    const menu = $("#pf-menu");
    setHTML(menu, renderMenu());
    menu.hidden = false;
    placeMenu();
    updateTimers(menu);
    $("#pf-btn").setAttribute("aria-expanded", "true");
    $(".pf-item", menu)?.focus({ preventScroll: true });
    if (isAdmin()) loadAdminBadges().then(() => { if (!menu.hidden) { setHTML(menu, renderMenu()); updateTimers(menu); } });
}
function closeMenu() {
    const menu = $("#pf-menu");
    if (menu.hidden) return;
    menu.hidden = true;
    $("#pf-btn").setAttribute("aria-expanded", "false");
}
/** Feuille « เมนู » (barre du bas, Flowbite « List group ») : pages qui ne tiennent pas dans la barre, puis le compte. */
FF.openMore = function () {
    const sheet = $("#more-sheet");
    const items = S.moreItems || [];
    const row = (attrs, icon, label, cls = "") => `<button type="button" class="more-item ${cls}" ${attrs}>${ic(icon)}<span>${label}</span>${ic("chevron", "more-chev")}</button>`;
    const cur = ([v, , , , , , tab]) => S.view === v && (!tab || VIEWS.backoffice.tab === tab);
    const pages = items.map(n => row(`data-view="${n[0]}"${n[6] ? ` data-bo-tab="${n[6]}"` : ""}${cur(n) ? ` aria-current="page"` : ""}`, n[3], n[1], cur(n) ? "active" : "")).join("");
    const account = (needsPlan() ? "" : row(`data-pf="profile"${S.view === "profile" ? ` aria-current="page"` : ""}`, "user", "โปรไฟล์ของฉัน", S.view === "profile" ? "active" : ""))
        + (isClient() && S.site?.agent_enabled ? row(`data-pf="agent"`, "crown", S.me.agent?.active ? "ต่ออายุยศตัวแทน" : "สมัครตัวแทน") : "")
        + (isAdmin() ? (inAdminArea() ? row(`data-pf="dashboard"`, "grid", "กลับหน้าบ้าน") : row(`data-pf="backoffice"`, "settings", "หลังบ้าน · ตั้งค่าระบบ")) : "")
        + row(`data-pf="logout"`, "logout", "ออกจากระบบ", "danger");
    sheet.innerHTML = `<div class="more-panel" role="dialog" aria-modal="true" aria-label="เมนูเพิ่มเติม"><div class="more-grab"></div>
        ${pages ? `<div class="more-list">${pages}</div>` : ""}<div class="more-list">${account}</div></div>`;
    sheet.hidden = false;
    $(".more-item", sheet)?.focus({ preventScroll: true });
};
function closeMore() { $("#more-sheet").hidden = true; }
FF.closeMenus = function () { closeMenu(); closeMore(); setDrawer(false); closeDrop(); };

// ============================================================
// หลังบ้าน sur téléphone : tiroir de menu (groupes repliables, comme une « Sidebar » Flowbite à sous-menus) à la place
// de la barre du bas de หน้าบ้าน (rien de หน้าบ้าน dans หลังบ้าน, sauf กลับหน้าบ้าน). Le speed dial (bouton +) a été retiré
// le 20/10 à la demande de l'administrateur : le tiroir suffit.
// ============================================================
const DRAWER_GROUP_IC = { general: "sliders", money: "wallet", cpanel: "layers", system: "cpu" };
/** Groupes du tiroir : [clé, titre, icône, entrées [attributs, icône, libellé, compteur]] ; « ตั้งค่าระบบ » : ses
 *  rubriques, rangées comme sur la page (ทั่วไป, การเงิน, Panel ของลูกค้า, ระบบ). */
function drawerGroups() {
    const tabs = BO_TABS.filter(([k]) => k !== "settings").map(([k, label, icon]) => [`data-bo-tab="${k}"`, icon, label, `bo-${k}`]);
    const sets = SET_GROUPS.map(([g, label]) => [`set-${g}`, `ตั้งค่า · ${label}`, DRAWER_GROUP_IC[g] || "settings",
        SET_CATS.filter(c => c.group === g).map(c => [`data-set-cat="${c.key}"`, c.icon, setTitle(c)])]);
    const staff = ADMIN_AREA.filter(v => v !== "backoffice").map(v => NAV.find(n => n[0] === v)).filter(n => n && navAllowed(n))
        .map(([v, label, , icon]) => [`data-view="${v}"`, icon, label]);
    return [["bo", "หลังบ้าน", "grid", tabs], ...sets, ["staff", "ผู้ดูแลระบบ", "shield", staff]];
}
function drawerHTML() {
    const shut = lsGet("ffp.drawer", {}) || {};          // groupes repliés par l'administrateur (ouverts par défaut)
    const item = ([attrs, icon, label, count]) => `<button type="button" class="drw-item" ${attrs}>${ic(icon)}<span>${esc(label)}</span>${count
        ? `<span class="drw-count" data-count="${count}"></span>` : ""}</button>`;
    return `${drawerGroups().filter(g => g[3].length).map(([key, title, icon, items]) => {
        const open = !shut[key];
        return `<div class="drw-group"><button type="button" class="drw-head" data-drw-group="${key}" aria-expanded="${open}" aria-controls="drw-${key}">
                ${ic(icon)}<span>${esc(title)}</span>${ic("chevron", "drw-chev")}</button>
            <div class="drw-items" id="drw-${key}"${open ? "" : " hidden"}>${items.map(item).join("")}</div></div>`;
    }).join("")}
        <div class="drw-foot">${item([`data-view="dashboard"`, "grid", "กลับหน้าบ้าน"])}
            <button type="button" class="drw-item danger" data-drw-logout>${ic("logout")}<span>ออกจากระบบ</span></button></div>`;
}
/** Construit (ou vide) le tiroir selon l'espace : appelé par buildNav à chaque changement d'espace. */
FF.adminNav = function (admin) {
    setDrawer(false);
    $("#drawer-btn").innerHTML = ic("menu");
    $("#bo-drawer .bo-drawer").innerHTML = admin ? drawerHTML() : "";
    if (!admin) return;
    if (typeof VIEWS.backoffice?.renderTabs === "function") VIEWS.backoffice.renderTabs();     // compteurs, onglet allumé
    syncAdminNav();
};
/** Entrées allumées du tiroir : onglet de หลังบ้าน (renderTabs), rubrique de ตั้งค่าระบบ ouverte, page de l'équipe ;
 *  point rouge sur ☰ quand une commande ou un membre attend l'administrateur. */
function syncAdminNav() {
    const bo = VIEWS.backoffice || {}, here = S.view === "backoffice";
    $$("#bo-drawer [data-set-cat]").forEach(b => {
        const on = here && bo.tab === "settings" && !!bo.setOpen && bo.setCat === b.dataset.setCat;
        b.classList.toggle("active", on);
        if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    $$("#bo-drawer [data-view]").forEach(b => b.classList.toggle("active", S.view === b.dataset.view));
    const badges = S.adminBadges || {};
    $("#drawer-btn")?.classList.toggle("dot", (badges.pending_topups || 0) + (badges.pending_users || 0) > 0);
}
FF.syncAdminNav = syncAdminNav;
function setDrawer(open) {
    const wrap = $("#bo-drawer"), btn = $("#drawer-btn");
    if (!wrap || wrap.hidden === !open) return;
    wrap.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    btn.innerHTML = ic(open ? "x" : "menu");
    document.documentElement.classList.toggle("drawer-open", open);
    if (open) {
        closeDrop();
        syncAdminNav();
        ($(".drw-item.active", wrap) || $(".drw-head", wrap))?.focus({ preventScroll: true });
        $(".drw-item.active", wrap)?.scrollIntoView({ block: "nearest" });
    }
}
$("#drawer-btn").addEventListener("click", () => setDrawer($("#bo-drawer").hidden));
$("#bo-drawer").addEventListener("click", e => {
    if (e.target.closest("[data-drawer-close]")) return setDrawer(false);
    const head = e.target.closest("[data-drw-group]");
    if (head) {
        const open = head.getAttribute("aria-expanded") !== "true", shut = lsGet("ffp.drawer", {}) || {};
        head.setAttribute("aria-expanded", String(open));
        $(`#${head.getAttribute("aria-controls")}`).hidden = !open;
        if (open) delete shut[head.dataset.drwGroup]; else shut[head.dataset.drwGroup] = 1;
        lsSet("ffp.drawer", shut);
        return;
    }
    const b = e.target.closest(".drw-item");
    if (!b) return;
    setDrawer(false);
    if (b.dataset.drwLogout !== undefined) return logout();
    if (b.dataset.boTab) return openBackofficeTab(b.dataset.boTab);
    if (b.dataset.setCat) {
        // ตั้งค่าระบบ déjà ouvert : la rubrique est choisie dans le formulaire (rien de ce qui n'est pas enregistré n'est perdu)
        const item = S.view === "backoffice" && VIEWS.backoffice.tab === "settings" && $(`#bo-settings .bo-set-item[data-set="${b.dataset.setCat}"]`);
        return item ? item.click() : openSettingsCat(b.dataset.setCat);
    }
    if (b.dataset.view) switchView(b.dataset.view);
});

// ============================================================
// Menu déroulant (« Dropdown » de Flowbite) : les actions d'une ligne en mots plutôt qu'en icônes. Un bouton
// data-dd="<menu>" data-id="…" l'ouvre ; ses entrées portent data-act (ACTIONS, comme les autres boutons).
// ============================================================
const DD_MENUS = {
    /** หลังบ้าน → สมาชิก : tout ce qu'on peut faire pour un membre (ou un ผู้ดูแลระบบ), comme dans sa fiche */
    member: id => {
        const m = findMember(id);
        if (!m) return "";
        const item = (act, label, extra = "", cls = "") => `<button type="button" class="dd-item${cls}" role="menuitem" data-act="${act}"
            data-id="${m.id}" data-name="${esc(m.username)}"${extra}>${label}</button>`;
        const sep = `<div class="dd-sep" role="separator"></div>`;
        if (isStaffRow(m)) return `<div class="dd-head">${esc(m.username)}</div>
            ${item("member-open", "ดูข้อมูลทั้งหมด")}
            ${item("bo-points", `เพิ่ม / หัก${esc(ptsName())}`)}
            ${item("user-pass", "เปลี่ยนรหัสผ่าน")}
            ${m.id === S.me.id ? "" : sep + item("user-make-user", "เปลี่ยนเป็นผู้ใช้ทั่วไป")
                + item("user-toggle", m.disabled ? "เปิดใช้งาน" : "ปิดใช้งาน", ` data-disabled="${m.disabled ? 1 : 0}"`)
                + item("user-delete", "ลบผู้ใช้", "", " danger")}`;
        return `<div class="dd-head">${esc(m.username)}</div>
            ${item("member-open", "ดูข้อมูลทั้งหมด")}
            ${m.pending ? item("bo-approve", "อนุมัติสมาชิก") : ""}
            ${m.plan_managed ? item("bo-plan", "แพ็กเกจ / ต่ออายุ") : item("client-extend", m.expires_at ? "ต่ออายุสิทธิ์" : "ตั้งวันหมดอายุ")}
            ${item("bo-agent", "ยศตัวแทน")}
            ${item("bo-points", `เพิ่ม / หัก${esc(ptsName())}`)}
            ${item("client-panels", "จำนวน Panel")}
            ${item("client-view", "ดูพื้นที่ของผู้ใช้")}
            ${sep}
            ${item("client-pass", "รหัสผ่านใหม่")}
            ${item("user-make-admin", "เปลี่ยนเป็นผู้ดูแลระบบ")}
            ${m.pending ? "" : item("client-toggle", m.disabled ? "เปิดใช้งาน" : "ปิดใช้งาน")}
            ${item("client-delete", "ลบผู้ใช้", "", " danger")}`;
    },
    /** หลังบ้าน → สมาชิก sur téléphone : filtre en menu déroulant (comme la แดชบอร์ด) */
    "member-filter": () => {
        const all = memberRows(), cur = VIEWS.backoffice.mf;
        return memberFilters(all, cur).map(([k, label, test]) => {
            const on = cur === k;
            return `<button type="button" class="dd-item dd-opt${on ? " sel" : ""}" role="menuitemradio" aria-checked="${on}" data-act="member-filter" data-f="${k}">
                <span class="dd-check">${on ? ic("check") : ""}</span><span>${label}</span><span class="n">${fmtN(all.filter(test).length)}</span></button>`;
        }).join("");
    },
    /** แดชบอร์ด sur téléphone : filtre des Panels (à la place de la bande des filtres à faire défiler) */
    "dash-filter": () => {
        const panels = S.ov?.panels || [];
        return PANEL_FILTERS.map(([k, label]) => {
            const on = S.panelFilter === k;
            return `<button type="button" class="dd-item dd-opt${on ? " sel" : ""}" role="menuitemradio" aria-checked="${on}" data-act="panel-filter" data-f="${k}">
                <span class="dd-check">${on ? ic("check") : ""}</span><span>${label}</span><span class="n">${fmtN(panels.filter(p => panelMatchesFilter(p, k)).length)}</span></button>`;
        }).join("");
    },
};
let ddBtn = null;
function closeDrop(refocus = false) {
    const menu = $("#dd-menu");
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    ddBtn?.setAttribute("aria-expanded", "false");
    if (refocus) ddBtn?.focus({ preventScroll: true });
    ddBtn = null;
}
function openDrop(btn) {
    const menu = $("#dd-menu"), html = DD_MENUS[btn.dataset.dd]?.(btn.dataset.id);
    if (!html) return;
    closeDrop();
    setHTML(menu, html);
    menu.hidden = false;
    ddBtn = btn;
    btn.setAttribute("aria-expanded", "true");
    // sous le bouton, aligné sur son bord droit (data-dd-align="start" : sur son bord gauche) ; au-dessus s'il n'y a pas
    // la place en bas
    const r = btn.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
    const below = r.bottom + 6 + h <= innerHeight - 8 || r.top - 6 - h < 8;
    const x = btn.dataset.ddAlign === "start" ? r.left : r.right - w;
    menu.style.left = `${Math.round(Math.max(8, Math.min(innerWidth - w - 8, x)))}px`;
    menu.style.top = `${Math.round(below ? r.bottom + 6 : r.top - 6 - h)}px`;
    ($(".dd-item.sel", menu) || $(".dd-item", menu))?.focus({ preventScroll: true });
}
document.addEventListener("click", e => {
    const btn = e.target.closest("[data-dd]");
    if (btn) { if (ddBtn === btn) closeDrop(); else openDrop(btn); return; }
    if (!e.target.closest("#dd-menu") || e.target.closest(".dd-item")) closeDrop();     // entrée choisie : ACTIONS s'en charge
});
$("#dd-menu").addEventListener("keydown", e => {
    const items = $$(".dd-item", $("#dd-menu")), i = items.indexOf(document.activeElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
    } else if (e.key === "Escape") { e.stopPropagation(); closeDrop(true); }
    else if (e.key === "Tab") closeDrop();
});
window.addEventListener("resize", () => closeDrop());
window.addEventListener("scroll", () => closeDrop(), true);
/** Avant de démarrer un Panel (« เริ่ม », « เริ่มทำงาน ») : avertissement écrit par l'administrateur (ตั้งค่าระบบ →
 *  คำเตือนก่อนเริ่ม), à confirmer. Résout true = on démarre. `preview` : textes du formulaire, montrés quoi qu'il arrive
 *  (bouton « ดูตัวอย่าง » de ตั้งค่าระบบ). */
FF.confirmStart = function (preview = null) {
    const s = { ...(S.site || {}), ...(preview || {}) };
    if (!preview && (!s.start_confirm_enabled || (!isClient() && !s.start_confirm_staff))) return Promise.resolve(true);
    return new Promise(resolve => {
        const text = String(s.start_confirm_text || "").trim();
        const m = openModal(`${modalHead(esc(s.start_confirm_title || "ยืนยันการเริ่มทำงาน"))}
            ${text ? `<div class="start-warn">${ic("alert")}<p>${esc(text)}</p></div>` : ""}
            <div class="modal-foot"><button type="button" class="btn" data-x="no">ยกเลิก</button>
                <button type="button" class="btn primary" data-x="yes">${ic("play")}${esc(s.start_confirm_button || "ยืนยัน")}</button></div>`,
            { onClose: () => resolve(false) });
        const back = m.parentElement;
        m.querySelector('[data-x="yes"]').onclick = () => { back._onClose = null; back.remove(); resolve(true); };
        m.querySelector('[data-x="no"]').onclick = () => closeModal(back);
        m.querySelector('[data-x="yes"]').focus({ preventScroll: true });
    });
};
/** สมัครตัวแทน / ต่ออายุยศ : la page des forfaits, ouverte sur l'achat du rang. */
FF.openAgent = function () {
    if (S.view === "store" && VIEWS.store.data) return VIEWS.store.pickAgent();
    VIEWS.store.wantAgent = true;
    switchView("store");
};

$("#pf-btn").addEventListener("click", e => { e.stopPropagation(); $("#pf-menu").hidden ? openMenu() : closeMenu(); });
$("#pf-menu").addEventListener("click", async e => {
    const b = e.target.closest("[data-pf]");
    if (!b) return;
    const a = b.dataset.pf;
    if (a === "lite") {
        const now = lsGet("ffp.lite", "auto");
        applyLite(isLite() ? "off" : "on");
        if (now === "auto" && !isLite()) lsSet("ffp.lite", "off");
        setHTML($("#pf-menu"), renderMenu());
        toast(isLite() ? "เปิดโหมดลดแอนิเมชันแล้ว" : "ปิดโหมดลดแอนิเมชันแล้ว");
        return;
    }
    closeMenu();
    if (a === "password") return passwordModal();
    if (a === "logout") return logout();
    if (a === "agent") return FF.openAgent();
    switchView(a);
});
$("#pf-menu").addEventListener("keydown", e => {
    const items = $$(".pf-item", $("#pf-menu"));
    const i = items.indexOf(document.activeElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
    } else if (e.key === "Escape") { closeMenu(); $("#pf-btn").focus(); }
    else if (e.key === "Tab") closeMenu();
});
$("#more-sheet").addEventListener("click", e => {
    const b = e.target.closest("[data-view]");
    if (b) { closeMore(); if (b.dataset.boTab) openBackofficeTab(b.dataset.boTab); else switchView(b.dataset.view); return; }
    const pf = e.target.closest("[data-pf]");
    if (pf) { closeMore(); if (pf.dataset.pf === "logout") logout(); else if (pf.dataset.pf === "agent") FF.openAgent(); else switchView(pf.dataset.pf); return; }
    if (e.target === e.currentTarget) closeMore();
});
document.addEventListener("click", e => {
    if (!$("#pf-menu").hidden && !e.target.closest("#pf-menu, #pf-btn")) closeMenu();
});
document.addEventListener("keydown", e => { if (e.key === "Escape") FF.closeMenus(); });
window.addEventListener("resize", debounce(() => { if (!$("#pf-menu").hidden) placeMenu(); }, 80));

// ============================================================
// Tableau de bord : annonce + forfait (clients inscrits)
// ============================================================
function announceHTML() {
    const a = (S.site?.announcement || "").trim();
    return a ? `<div class="announce">${ic("megaphone")}<div>${esc(a)}</div></div>` : "";
}
function planStrip(compact = false) {
    const plan = S.me.plan;
    if (!plan || !plan.active) {
        const expired = plan && !plan.active;
        return `<div class="plan-strip none">
            <div class="ps-cta">${ic(expired ? "clock" : "package")}<div><b>${expired ? `แพ็กเกจ ${esc(plan.name)} หมดอายุแล้ว` : "ยังไม่มีแพ็กเกจ"}</b>
                <span>${compact ? (expired ? "เลือกแพ็กเกจด้านล่าง ชำระเงินแล้วบัญชีกลับมาเลเวลต่อได้ทันที" : "เลือกแพ็กเกจและจำนวนแอคด้านล่าง ชำระเงินแล้วเริ่มเลเวลได้ทันที")
                    : expired ? "ต่ออายุเพื่อให้บัญชีกลับมาเลเวลต่อ" : "เลือกแพ็กเกจและจำนวนแอค ชำระเงินแล้วเริ่มเลเวลได้ทันที"}</span></div></div>
            ${compact ? "" : `<div class="ps-actions" style="flex-direction:row">${expired && plan.panel_id
                ? `<button class="btn primary" data-act="plan-renew" data-id="${plan.panel_id}">${ic("restart")}ต่ออายุ</button>`
                : `<button class="btn primary" data-act="goto" data-to="store">${ic(expired ? "restart" : "package")}${expired ? "ต่ออายุ" : "ดูแพ็กเกจ"}</button>`}</div>`}
        </div>`;
    }
    const playing = S.ov?.totals?.active_accounts || 0;
    const ratio = plan.accounts ? Math.min(1, playing / plan.accounts) : 0;
    const total = (plan.period_hours || 24) * 3600, remain = Math.max(0, plan.expires_at - serverNow());
    const tRatio = Math.min(1, remain / Math.max(total, remain || 1));
    const many = plan.count > 1;
    return `<div class="plan-strip">
        <div class="ps-plan"><small>แพ็กเกจ</small><span class="stat-v" style="font-size:19px" title="${esc(plan.name)}">${many ? `${fmtN(plan.count)} แพ็กเกจ` : esc(plan.name)}</span>
            <span class="sub" title="${esc(many ? plan.name : parallelText(plan.parallel))}">${esc(many ? plan.name : parallelShort(plan.parallel))}</span></div>
        <div><small>แอคที่เล่นอยู่</small><span class="stat-v">${fmtN(playing)}<span class="unit">/ ${fmtN(plan.accounts)}</span></span>
            <div class="meter ok"><span style="transform:scaleX(${ratio})"></span></div></div>
        <div><small>${many ? "ใกล้หมดสุด" : "เหลือเวลา"}</small><span class="stat-v">${left(plan.expires_at)}</span>
            <div class="meter ${remain < 3 * 3600 ? "warn" : ""}"><span style="transform:scaleX(${tRatio})"></span></div></div>
        ${compact ? "" : `<div class="ps-actions">${!many && plan.panel_id
            ? `<button class="btn primary" data-act="plan-renew" data-id="${plan.panel_id}">${ic("restart")}ต่ออายุ</button>
               <button class="btn" data-act="goto" data-to="store">${ic("plus")}ซื้อเพิ่ม</button>`
            : `<button class="btn primary" data-act="goto" data-to="store">${ic("restart")}ต่ออายุ / ซื้อเพิ่ม</button>`}</div>`}
    </div>`;
}
FF.dashboardBanner = function () {
    if (!S.me) return null;
    if (isClient() && !S.me.plan_managed) return null;     // ancien client : bandeau d'accès d'avant
    return `${announceHTML()}${isClient() ? planStrip() : ""}`;
};

// ============================================================
// Vue : profil
// ============================================================
// onglets du profil : [clé, icône, titre] ; ชำระเงิน et คำสั่งซื้อ seulement pour un membre à forfait et l'administrateur
const PF_TABS = [["info", "user", "ข้อมูลส่วนตัว"], ["pay", "wallet", "ชำระเงิน"], ["orders", "receipt", "คำสั่งซื้อล่าสุด"]];
VIEWS.profile = {
    tab: lsGet("ffp.pftab", "info"),
    mount(el) {
        el.innerHTML = `<div id="pf-body"><div class="skeleton"></div></div>`;
        this.refresh();
    },
    update() { updateTimers($("#pf-body") || document); },
    async refresh() {
        const r = await FF.refreshMe();
        if (!r || !$("#pf-body")) return;
        const shop = (isClient() && S.me.plan_managed) || isAdmin();
        const [orders, pts] = shop ? await Promise.all([api("GET", "/api/store/orders?limit=200").catch(() => null),
            api("GET", "/api/me/points").catch(() => null)]) : [null, null];
        this.d = { r, orders: orders || [], pts };
        this.render();
    },
    /** En-tête (nom, mot de passe), barre d'onglets, puis la partie choisie (gardée pour la prochaine visite). */
    render() {
        const box = $("#pf-body"), me = S.me;
        if (!box || !this.d) return;
        const tabs = (isClient() && me.plan_managed) || isAdmin() ? PF_TABS : PF_TABS.slice(0, 1);
        if (!tabs.some(t => t[0] === this.tab)) this.tab = "info";
        const count = { pay: this.d.orders.filter(o => o.status === "pending").length, orders: this.d.orders.length };
        const pane = { info: () => this.paneInfo(), pay: () => this.panePay(), orders: () => this.paneOrders() }[this.tab];
        setHTML(box, `
            <div class="card"><div class="prof-head">${avatar(me.id, me.username)}
                <div style="min-width:0"><h2>${esc(me.username)}</h2>
                    <div class="sub">${pill(L.role[me.role] || me.role, isAdmin() ? "blue" : "green")}${agentBadge(me.agent)}
                        ${me.created_at ? `<span>สมาชิกตั้งแต่ ${esc(fmtFull(me.created_at))}</span>` : ""}</div></div>
                <span class="spacer"></span>
                <button class="btn" data-act="pf-password">${ic("lock")}เปลี่ยนรหัสผ่าน</button></div></div>
            ${tabs.length > 1 ? `<div class="seg pf-tabs" role="tablist" aria-label="ส่วนของโปรไฟล์">${tabs.map(([k, i, l]) =>
                `<button type="button" role="tab" data-pf-tab="${k}" aria-selected="${k === this.tab}" class="${k === this.tab ? "active" : ""}">${ic(i)}${l}${count[k]
                    ? `<span class="n${k === "pay" ? " alert" : ""}" title="${k === "pay" ? "คำสั่งซื้อรอชำระ" : "คำสั่งซื้อทั้งหมด"}">${fmtN(count[k])}</span>` : ""}</button>`).join("")}</div>` : ""}
            <div class="pf-pane" role="tabpanel">${pane()}</div>`);
        $$("[data-pf-tab]", box).forEach(b => b.onclick = () => { this.tab = b.dataset.pfTab; lsSet("ffp.pftab", this.tab); this.render(); });
        updateTimers(box);
        const form = $("#pf-contact", box);
        if (form) form.onsubmit = async e => {
            e.preventDefault();
            const r2 = await act(() => api("PATCH", "/api/me", { contact: e.target.contact.value }), "บันทึกช่องทางติดต่อแล้ว");
            if (r2) S.me.contact = r2.contact;
        };
    },
    /** ข้อมูลส่วนตัว : forfait(s), compte, contact. */
    paneInfo() {
        const me = S.me, r = this.d.r, u = r.usage || {}, client = isClient() && me.plan_managed, ag = me.agent;
        return `${client ? planStrip(false) : ""}
            ${isClient() && agentShown() ? agentCardHTML(ag, null, S.site?.agent_enabled ? `data-act="agent-open"` : "") : ""}
            <div class="card pf-card"><div class="card-head"><h3>${ic("user")}ข้อมูลบัญชี</h3></div>
                <div class="prof-kv">
                    <div><small>ชื่อผู้ใช้</small><b>${esc(me.username)}</b></div>
                    <div><small>บทบาท</small><b>${esc(L.role[me.role] || me.role)}</b></div>
                    ${isClient() ? `<div><small>ยศ</small><b>${ag?.active ? `ตัวแทน · ถึง ${esc(fmtFull(ag.expires_at))}` : ag ? "สมาชิก (ยศตัวแทนหมดอายุแล้ว)" : "สมาชิก"}</b></div>` : ""}
                    <div><small>เข้าสู่ระบบล่าสุด</small><b>${esc(fmtFull(me.last_login_at))}</b></div>
                    ${client ? `<div><small>Panel ของคุณ</small><b>${fmtN(r.panels || 0)} Panel</b></div>
                    <div><small>บัญชีเกมในระบบ</small><b>${fmtN(u.accounts || 0)} บัญชี · รอคิว ${fmtN(u.queued || 0)}</b></div>` : ""}
                </div>
                <form id="pf-contact" class="btn-row" style="margin-top:16px;align-items:flex-end">
                    <label style="flex:1 1 240px">ช่องทางติดต่อ (LINE / เบอร์โทร)<input name="contact" maxlength="80" value="${esc(me.contact || "")}" placeholder="ให้แอดมินติดต่อกลับได้"></label>
                    <button class="btn" type="submit">${ic("check")}บันทึก</button>
                </form>
            </div>`;
    },
    /** ชำระเงิน : commande en attente de paiement (lien vers la page แพ็กเกจ), solde et mouvements de พ้อย. */
    panePay() {
        const me = S.me, pts = this.d.pts, name = esc(ptsName()), wait = this.d.orders.filter(o => o.status === "pending");
        const ag = pts ? pts.agent : me.agent;
        return `${wait.length ? `<div class="notice pf-wait">${ic("clock")}<span>มีคำสั่งซื้อรอชำระ${wait.length > 1 ? ` ${fmtN(wait.length)} รายการ` : ""}: <b>${esc(orderName(wait[0]))}</b> ยอด <b>${fmtBaht(wait[0].amount)}</b></span>
                <button class="btn sm primary" data-act="goto" data-to="store">${ic("wallet")}ไปชำระเงิน</button></div>` : ""}
            <div class="card pf-card"><div class="card-head"><h3>${ic("coin")}${name}ของฉัน</h3><span class="spacer"></span>
                    <b class="pts-bal">${fmtN(pts?.balance ?? me.points ?? 0)}</b>${isAdmin() ? `<button class="btn sm" data-act="bo-points" data-id="${me.id}" data-name="${esc(me.username)}">${ic("plus")}เพิ่ม / หัก</button>` : ""}</div>
                <p class="hint" style="margin-top:0">${isAdmin() ? `แอดมินเพิ่มหรือหัก${name}ของตัวเองได้ · จ่ายด้วย${name}ในหน้าแพ็กเกจได้ (ทดสอบ: หัก${name}จริง แพ็กเกจไม่เปลี่ยน)`
                    : `ใช้จ่ายค่าแพ็กเกจแทนเงินได้ (1 ${name} = 1 บาท) · ${name}ได้จากการสมัครตัวแทน หรือจากแอดมิน`}</p>
                ${ag?.active && ag.points > 0 ? `<p class="notice ag-note">${ic("crown")}<span>ในนี้เป็น${name}ตัวแทน <b>${fmtN(ag.points)}</b> หมดอายุพร้อมยศ ${esc(fmtFull(ag.expires_at))} · จ่ายค่าแพ็กเกจจะใช้${name}ตัวแทนก่อนเสมอ</span></p>` : ""}
                ${pointsList(pts?.items || [], false, 10)}</div>`;
    },
    /** คำสั่งซื้อล่าสุด : 10 dernières, les autres derrière « แสดงทั้งหมด ». */
    paneOrders() {
        const orders = this.d.orders;
        return `<div class="card pf-card"><div class="card-head"><h3>${ic("receipt")}${isAdmin() ? "คำสั่งซื้อของฉัน (ทดสอบ)" : "คำสั่งซื้อล่าสุด"}</h3>
                ${orders.length ? `<span class="pill no-dot">${fmtN(orders.length)} รายการ</span>` : ""}<span class="spacer"></span>
                <button class="btn sm" data-act="goto" data-to="store">${ic("package")}ไปหน้าแพ็กเกจ</button></div>
            <p class="hint" style="margin-top:0">ล่าสุดอยู่บนสุด · แสดง 10 รายการล่าสุด กด “แสดงทั้งหมด” เพื่อดูรายการเก่า</p>
            ${ordersMini(orders, 10)}</div>`;
    },
};

// ============================================================
// Commandes : historique, carte de paiement, barre de l'administrateur
// ============================================================
/** Moyens de paiement d'une commande : [icône, explication courte]. */
const PAY_UI = {
    points: ["coin", "ใช้พ้อยในบัญชี ได้แพ็กเกจทันที"],
    truemoney: ["wallet", "โอนผ่านแอป TrueMoney ใส่รหัสคำสั่งซื้อเป็นข้อความ ได้แพ็กเกจทันที"],
    promptpay: ["qr", "สแกน QR ด้วยแอปธนาคารใดก็ได้ ได้แพ็กเกจทันที"],
    manual: ["bank", "โอนเข้าบัญชีแล้วแนบสลิป ได้แพ็กเกจเมื่อแอดมินตรวจแล้ว"],
};
/** … et pour l'achat du rang de ตัวแทน (payé en baht seulement). */
const payAgentNote = id => ({ truemoney: "โอนผ่านแอป TrueMoney ใส่รหัสคำสั่งซื้อเป็นข้อความ", promptpay: "สแกน QR ด้วยแอปธนาคารใดก็ได้",
    manual: "โอนเข้าบัญชีแล้วแนบสลิป" }[id] || "") + ` ได้ยศและ${ptsName()}${id === "manual" ? "เมื่อแอดมินตรวจแล้ว" : "ทันที"}`;
/** Bandeau du rang de ตัวแทน : promotion (pas encore ตัวแทน), rang en cours ou fini. `ag` : conditions de vente (page
 *  des forfaits) ou null (profil : le rang seul) ; `btn` : attributs du bouton (vide = pas de bouton). */
/** Texte de l'administrateur (ตั้งค่าระบบ → ยศตัวแทน) avec ses mots-clés remplacés par les valeurs en service :
 *  {ขั้นต่ำ} {ต่ออายุ} {วัน} {พ้อย}. `v` : valeurs à utiliser (page des forfaits : celles du serveur ; aperçu : le formulaire). */
const AGENT_WORDS = /\{(ขั้นต่ำ|ต่ออายุ|วัน|พ้อย)\}/g;
function agentWords(text, v = {}) {
    const s = S.site || {};
    const val = { "ขั้นต่ำ": fmtN(v.min ?? s.agent_min ?? 500), "ต่ออายุ": fmtN(v.renew_min ?? s.agent_renew_min ?? 200),
        "วัน": fmtN(v.days ?? s.agent_days ?? 30), "พ้อย": v.points_name || ptsName() };
    return String(text ?? "").replace(AGENT_WORDS, (_, k) => val[k]);
}
/** Bandeau du rang de ตัวแทน : promotion (pas encore ตัวแทน : titre, texte et bouton écrits par l'administrateur),
 *  rang en cours ou fini. `ag` : conditions de vente (page des forfaits) ou null (profil) ; `btn` : attributs du bouton
 *  (vide = pas de bouton) ; `words` : {title, text, button, …valeurs} à la place des réglages (aperçu de ตั้งค่าระบบ). */
function agentCardHTML(status, ag, btn, sel = false, words = null) {
    const on = !!status?.active, pts = esc(ptsName()), s = S.site || {}, w = words || {};
    const v = { min: ag?.min, renew_min: ag?.renew_min, days: ag?.days, ...w };
    const title = on ? "คุณเป็นตัวแทน" : status ? "ยศตัวแทนหมดอายุแล้ว" : esc(w.title ?? s.agent_card_title ?? "สมัครเป็นตัวแทน");
    const sub = on ? `${pts}ตัวแทน <b>${fmtN(status.points)}</b> · ยศและ${pts}ตัวแทนใช้ได้ถึง ${esc(fmtFull(status.expires_at))} (เหลือ ${left(status.expires_at)})`
        : status ? `หมดเมื่อ ${esc(fmtFull(status.expires_at))} · สมัครใหม่เพื่อรับยศและ${pts}อีกครั้ง`
        : esc(agentWords(w.text ?? s.agent_card_text ?? "", v));
    const label = sel ? "เลือกแล้ว" : on ? `ต่ออายุยศ${ag ? ` (ขั้นต่ำ ฿${fmtN(ag.renew_min)})` : ""}` : status ? "สมัครใหม่"
        : esc(w.button ?? s.agent_card_button ?? "สมัครตัวแทน");
    return `<div class="card agent-card${on ? " on" : ""}${sel ? " sel" : ""}"><span class="ag-ic">${ic("crown")}</span>
        <div class="ag-main"><b>${title}</b><small>${sub}</small></div>
        ${btn ? `<button type="button" class="btn${sel || on ? "" : " primary"}" ${btn} aria-pressed="${sel}">${ic(sel ? "check" : on ? "restart" : "crown")}${label}</button>` : ""}</div>`;
}
const payVia = o => o.method === "free" ? "ไม่มีค่าใช้จ่าย" : o.method === "points" ? ptsName()
    : WALLET_LABEL[o.method] || (o.method === "manual" ? "โอนแนบสลิป" : o.method || "—");
/** « แพ็กเกจ X · 3 แอค », « ยศตัวแทน · 500 พ้อย » ; ancienne recharge de points (avant les commandes) : libellé simple. */
const orderName = o => isAgentOrder(o) ? `ยศตัวแทน · ${fmtN(o.order.points)} ${ptsName()}`
    : isCodesOrder(o) ? `โค้ด ${o.order.product_name} × ${fmtN(o.order.qty)}`
    : o.order ? `${o.order.package_name} · ${fmtN(o.order.accounts)} แอค${o.order.panel_name && o.order.panel_name !== o.order.package_name ? ` · ${o.order.panel_name}` : ""}`
    : "เติมแต้ม (ระบบเดิม)";
/** Liste longue (profil) : `cap` premiers éléments visibles, les autres cachés (classe cap-hide) jusqu'au bouton. */
const capBtn = (n, cap) => cap && n > cap ? `<button type="button" class="btn sm ghost block cap-btn" data-act="cap-toggle" data-n="${n}">${ic("down")}แสดงทั้งหมด (${fmtN(n)} รายการ)</button>` : "";
/** Mouvements de พ้อย (profil du membre, fenêtre de l'administrateur). */
function pointsList(items, admin = false, cap = 0) {
    if (!items.length) return empty("coin", `ยังไม่มีรายการ${ptsName()}`);
    return `<div class="tx-list cap-list">${items.map((t, i) => {
        const plus = t.amount > 0;
        return `<div class="tx${cap && i >= cap ? " cap-hide" : ""}"><div class="tx-ic ${plus ? "plus" : "minus"}">${ic(plus ? "plus" : "minus")}</div>
            <div style="min-width:0"><b>${esc(t.label || t.kind)}</b><small>${esc(fmtFull(t.ts))}${t.note ? ` · ${esc(t.note)}` : ""}${admin && t.by ? ` · โดย ${esc(t.by)}` : ""}</small></div>
            <div class="tx-amt">${plus ? "+" : ""}${fmtN(t.amount)}<small>คงเหลือ ${fmtN(t.balance)}</small></div></div>`;
    }).join("")}</div>${capBtn(items.length, cap)}`;
}
/** Historique des commandes (profil seulement) : liste courte, la plus récente en haut. */
function ordersMini(items, cap = 0) {
    if (!items.length) return empty("receipt", "ยังไม่มีคำสั่งซื้อ");
    return `<div class="tx-list cap-list">${items.map((o, i) => {
        const [label, color] = topupState(o), ok = o.status === "approved";
        const sub = [o.order ? orderKindText(o.order) : "", fmtFull(o.created_at), payVia(o)].filter(Boolean).map(esc).join(" · ");
        return `<div class="tx${cap && i >= cap ? " cap-hide" : ""}"><div class="tx-ic ${ok ? "plus" : "minus"}">${ic(ok ? "check" : "package")}</div>
            <div style="min-width:0"><b>${esc(orderName(o))}</b><small>${sub}</small>${o.admin_note && !ok ? `<small class="tx-note">${esc(o.admin_note)}</small>` : ""}</div>
            <div class="tx-amt">${fmtBaht(o.amount)}<small>${pill(label, color)}</small></div></div>`;
    }).join("")}</div>${capBtn(items.length, cap)}`;
}
/** Carte d'une commande en attente : quoi, combien, comment payer (TrueMoney : code en message ; พร้อมเพย์ : QR au
 *  montant exact ; virement : en attente de l'administrateur). */
function orderPayHTML(o, pay) {
    const w = pay.wallet || {}, tmn = o.method === "truemoney", pp = o.method === "promptpay", agent = isAgentOrder(o);
    const gets = agent ? `ได้ยศตัวแทนและ${esc(ptsName())}` : isCodesOrder(o) ? "ได้โค้ด" : "แพ็กเกจจะเปิดใช้";
    const left = Math.max(0, Math.floor((o.expires_at || 0) - serverNow()));
    const amount = payText(o.pay_amount || o.amount), raw = payText(o.pay_amount || o.amount, false), dec = /\.\d\d$/.test(raw);
    // copyValue null : pas de bouton « คัดลอก » (montant TrueMoney : le QR / le lien le remplit déjà ; พร้อมเพย์ : montant
    // et numéro à copier, le téléphone qui affiche le QR ne peut pas le scanner lui-même)
    const field = (label, value, copyValue, cls = "") => `<div class="tmn-field ${cls}"><small>${label}</small>
        <div class="tmn-amount"><b>${value}</b>${copyValue == null ? "" : `<button type="button" class="btn sm" data-act="copy" data-copy="${esc(copyValue)}">${ic("copy")}คัดลอก</button>`}</div></div>`;
    const head = `<div class="card-head"><h3>${tmn ? "โอนผ่าน TrueMoney" : pp ? "สแกนจ่ายพร้อมเพย์" : "รอแอดมินตรวจสลิป"}</h3><span class="spacer"></span>
        ${pill(tmn || pp ? "รอชำระ" : "รอตรวจสลิป", "amber", "live-dot")}</div>`;
    const what = o.order ? `<div class="order-what">${ic(agent ? "crown" : isCodesOrder(o) ? "gift" : "package")}<div style="min-width:0"><b>${esc(orderName(o))}</b>
        <small>${esc(orderKindText(o.order))}${o.order.plan_expires_at ? ` · ใช้ได้ถึง ${esc(fmtFull(o.order.plan_expires_at))}` : ""}</small></div></div>` : "";
    const cancel = `<button type="button" class="btn danger solid sm" data-act="order-cancel" data-id="${o.id}" data-wallet="${tmn || pp ? 1 : ""}">${ic("x")}ยกเลิกคำสั่งซื้อ</button>`;
    if (!tmn && !pp) return `${head}${what}<div class="tmn-info">
            ${field("ยอดที่โอน", `<span class="money">฿${fmtN(o.amount)}</span>`, null)}
            <p class="hint">ส่งคำสั่งซื้อแล้ว ${gets}ทันทีที่แอดมินตรวจสลิปและอนุมัติ หน้านี้อัปเดตเอง</p>
            <div class="tmn-meta">${o.has_slip ? `<button type="button" class="btn sm" data-act="slip-view" data-id="${o.id}">${ic("image")}ดูสลิป</button>` : `<span>ไม่ได้แนบสลิป</span>`}${cancel}</div></div>`;
    const foot = `<div class="tmn-meta"><span>เหลือเวลา <b id="tmn-left">${fmtClock(left)}</b></span>${cancel}</div>`;
    const wait = `<p class="tmn-wait" aria-live="polite">${ic("refresh", "spin")}กำลังรอการชำระเงิน… ${gets}เองภายในไม่กี่วินาทีหลังโอนสำเร็จ</p>`;
    if (tmn) return `${head}${what}<div class="tmn-info" id="tmn-pay">
            ${o.link_qr ? `<figure class="tmn-qr"><img src="${esc(o.link_qr)}" alt="QR เปิดแอป TrueMoney ยอด ${esc(raw)} บาท" width="216" height="216">
                <figcaption>สแกนด้วยกล้องมือถือ เปิดแอป TrueMoney ยอดและข้อความถูกกรอกให้แล้ว</figcaption></figure>` : ""}
            ${field("ยอดที่ต้องโอน", `<span class="money">฿${amount}</span>`, null)}
            ${field(o.link ? "ข้อความ (กรอกให้อัตโนมัติ)" : "ข้อความ (ต้องใส่ตอนโอน)", esc(o.ref), o.ref, "tmn-code")}
            ${w.phone ? field("เบอร์วอลเล็ทที่รับเงิน", esc(fmtPhone(w.phone)), w.phone) : ""}
            ${o.link ? `<a class="btn primary lg block" href="${esc(o.link)}" target="_blank" rel="noopener noreferrer">${ic("wallet")}เปิดแอป TrueMoney จ่ายเลย</a>
                <p class="hint">ยอดและข้อความถูกกรอกให้แล้ว กดโอนได้เลย</p>`
                // sans lien (clé de l'API absente) : le client vire à la main, le code en message reste indispensable
                : `<p class="notice tmn-warn">${ic("alert")}<span>ต้องใส่ข้อความ <b>${esc(o.ref)}</b> ทุกครั้งที่โอน ระบบใช้ข้อความนี้ระบุว่าเงินเป็นของคุณ แล้ว${agent ? `ให้ยศตัวแทนและ${esc(ptsName())}` : "เปิดใช้แพ็กเกจให้"}อัตโนมัติ</span></p>`}
            ${foot}</div>${wait}`;
    return `${head}${what}<div class="tmn-info" id="tmn-pay">
            ${o.qr ? `<figure class="tmn-qr"><img src="${esc(o.qr)}" alt="QR พร้อมเพย์ ยอด ${esc(raw)} บาท" width="216" height="216">
                <figcaption>สแกนด้วยแอปธนาคารใดก็ได้ ยอดถูกใส่ให้แล้ว</figcaption></figure>` : ""}
            ${field("ยอดที่ต้องโอน", `<span class="money">฿${amount}</span>`, raw)}
            ${o.qr_id ? field(`พร้อมเพย์ที่รับเงิน (${o.qr_id.length === 15 ? "e-Wallet ID" : o.qr_id.length === 13 ? "เลขประจำตัว" : "เบอร์โทร"})`, esc(o.qr_id), o.qr_id, "tmn-code") : ""}
            <p class="hint">${dec ? `โอนให้ตรงทุกสตางค์ <b>฿${amount}</b> · มีเศษเพราะมีคนรอจ่ายยอดเดียวกันอยู่ ระบบใช้เศษนี้แยกว่าเป็นของคุณ` : "โอนยอดนี้พอดี"}</p>
            ${o.qr_id ? `<p class="hint">จ่ายจากมือถือเครื่องนี้ (สแกนไม่ได้): คัดลอกเลขพร้อมเพย์และยอด ไปโอนพร้อมเพย์ในแอปธนาคาร${o.qr_id.length === 15 ? " เลือกโอนไป e-Wallet ID" : ""}</p>` : ""}
            ${foot}</div>${wait}`;
}
// ============================================================
// Vue : forfaits (achat, montée en gamme, prolongation) payés directement — choisir, payer, recevoir
// ============================================================
VIEWS.store = {
    // choix en cours : nouveau forfait (= nouveau Panel), prolongation (ต่ออายุ) du forfait d'un Panel, ou rang de ตัวแทน
    st: null,                                               // { mode: "new" | "renew", pkg, panel, accounts, periods } | { mode: "agent", amount }
    pay: { method: "", slip: null, slipUrl: "", note: "" },  // moyen choisi, justificatif d'un virement
    watchId: null,          // commande suivie jusqu'à sa fin (message à la fin)
    firstBuy: false,        // premier forfait : direction le tableau de bord une fois payé
    mount(el) {
        el.innerHTML = `<div id="st-body"><div class="skeleton"></div></div>`;
        this.st = null;
        this.refresh();
    },
    update() { updateTimers($("#st-body") || document); },
    async refresh() {
        const r = await act(() => api("GET", "/api/store"));
        const box = $("#st-body");
        if (!r || !box) return;
        this.data = r;
        if (isClient()) {
            S.me.plan = r.plan;
            S.me.points = r.points;
            S.me.agent = r.agent?.status ?? null;
            FF.syncPlanLock();
        }
        if (this.noteDone(r.orders)) return;
        const st = this.st;
        const ok = st && (st.mode === "agent" ? !!r.agent?.enabled : st.mode === "renew" ? !!this.renewTarget(st.panel)
            : st.mode === "codes" ? !!r.agent_codes?.products.some(p => p._id === st.product)
            : r.packages.some(p => p._id === st.pkg));
        if (!ok) {
            const pkg = r.packages[0];
            this.st = pkg ? { mode: "new", pkg: pkg._id, panel: null, accounts: pkg.min_accounts, periods: 1 } : null;
        }
        const want = this.wantRenew;
        this.wantRenew = null;
        const x = want && !this.pending() ? this.renewTarget(want) : null, wp = x && this.pkgOf(x.plan.package_id);
        if (wp) this.st = { mode: "renew", panel: want, pkg: wp._id, periods: 1,
            accounts: Math.min(wp.max_accounts, Math.max(wp.min_accounts, x.plan.accounts || wp.min_accounts)) };
        // menu « สมัครตัวแทน / ยศตัวแทน » : la page s'ouvre sur l'achat du rang
        const wa = this.wantAgent && !this.pending() && !!r.agent?.enabled && r.can_buy;
        this.wantAgent = false;
        if (wa) this.st = this.agentState();
        this.fixMethod();
        this.render();
        if (wp || wa) requestAnimationFrame(() => $("#st-buy")?.scrollIntoView({ behavior: isLite() ? "auto" : "smooth", block: "start" }));
    },
    /** Moyens de paiement montrés : ouverts et prêts ; พ้อย seulement pour un membre (l'administrateur essaie les vrais),
     *  jamais pour le rang de ตัวแทน (il se paie en baht et donne des พ้อย). */
    methods() {
        const pay = this.data?.pay, agent = this.st?.mode === "agent";
        return pay ? pay.methods.filter(m => m.enabled && m.ready && (m.id !== "points" || (!agent && (isClient() || isAdmin())))) : [];
    },
    /** Moyen choisi encore ouvert pour ce qu'on achète, sinon : พ้อย s'il en a, puis le premier autre. */
    fixMethod() {
        const open = this.methods();
        if (!open.some(m => m.id === this.pay.method))
            this.pay.method = (this.data.points > 0 && open.find(m => m.id === "points")?.id) || open.find(m => m.id !== "points")?.id || open[0]?.id || "";
    },
    /** สมัครตัวแทน / ต่ออายุยศ : montant de départ = le minimum (prolongation si le rang court encore). */
    agentState() {
        const ag = this.data.agent;
        return { mode: "agent", amount: ag.status?.active ? ag.renew_min : ag.min };
    },
    pickAgent() {
        if (this.busy()) return;
        if (this.st?.mode !== "agent") {
            this.st = this.agentState();
            this.fixMethod();
            this.render();
        }
        requestAnimationFrame(() => $("#st-buy")?.scrollIntoView({ behavior: isLite() ? "auto" : "smooth", block: "start" }));
    },
    /** Bandeau « ตัวแทน » en haut de la page (acheteurs : membres, et l'administrateur pour essayer). */
    agentHTML() {
        const ag = this.data.agent;
        if (!ag || !this.data.can_buy || (!ag.enabled && !ag.status)) return "";
        return agentCardHTML(ag.status, ag, ag.enabled ? "data-agent-pick" : "", this.st?.mode === "agent");
    },
    pkgOf(id) { return this.data.packages.find(p => p._id === id) || (this.data.renew_packages || []).find(p => p._id === id); },
    /** Panel dont on prolonge le forfait (avec son forfait encore en vente ou pas). */
    renewTarget(panelId) {
        const x = (this.data.plans || []).find(y => y.panel_id === panelId);
        return x && x.plan && this.pkgOf(x.plan.package_id) ? x : null;
    },
    pending() { return (this.data?.orders || []).find(o => o.status === "pending"); },
    /** Commande suivie terminée : message ; premier forfait payé : direction le tableau de bord. true = la page change. */
    noteDone(orders) {
        const id = this.watchId;
        const o = id && (orders || []).find(x => x.id === id);
        if (!o || o.status === "pending") return false;
        this.watchId = null;
        const agent = isAgentOrder(o), codes = isCodesOrder(o);
        if (o.status === "approved") {
            const what = agent ? `${o.order.kind === "agent_renew" ? "ต่ออายุยศตัวแทนแล้ว" : "คุณเป็นตัวแทนแล้ว"} ได้รับ ${fmtN(o.order.points)} ${ptsName()}`
                : codes ? `ได้รับโค้ด ${fmtN((o.order.codes || []).length || o.order.qty)} โค้ดแล้ว ดูและคัดลอกได้ที่ “โค้ดของฉัน”`
                : o.order?.kind === "renew" ? `${Number(o.order.periods) ? "ต่ออายุ" : `เพิ่มเป็น ${fmtN(o.order.accounts)} แอค`} ${o.order.panel_name || "Panel"} แล้ว`
                : o.order ? `ได้รับ ${o.order.package_name} ${fmtN(o.order.accounts)} แอค${o.order.panel_name ? ` (${o.order.panel_name})` : ""}แล้ว` : "";
            toast(!isClient() ? `ทดสอบชำระเงินสำเร็จ เงินเข้าแล้ว (${agent ? "ยศ" : "แพ็กเกจ"}ของแอดมินไม่เปลี่ยน)` : what ? `ชำระเงินสำเร็จ! ${what}` : "สำเร็จ");
            // rang acheté : retour aux forfaits, payés avec les พ้อย reçues (moyen choisi à nouveau : พ้อย d'abord)
            if (agent) { this.st = null; this.pay.method = ""; }
            refreshOverview();
            if (this.firstBuy && isClient() && !needsPlan()) { this.firstBuy = false; switchView("dashboard"); return true; }
        } else if (o.status === "paid_error") toast(`ได้รับเงินแล้ว แต่${agent ? "ให้ยศตัวแทน" : codes ? "สร้างโค้ด" : "เปิดใช้แพ็กเกจ"}อัตโนมัติไม่ได้ แอดมินจะตรวจสอบให้`, true);
        else if (o.status === "expired") toast(`คำสั่งซื้อหมดเวลาแล้ว (ถ้าโอนไปแล้ว ${agent ? "จะได้ยศตัวแทนเอง" : "แพ็กเกจจะเปิดใช้เอง"}เมื่อเงินเข้า)`, true);
        else if (o.status === "rejected") toast(`คำสั่งซื้อไม่ผ่าน${o.admin_note ? `: ${o.admin_note}` : ""}`, true);
        return false;
    },
    render() {
        const r = this.data, box = $("#st-body");
        if (!box) return;
        const typed = $("#st-code input", box)?.value || "";      // code en cours de saisie : gardé si la page se redessine
        queueMicrotask(() => { const el = $("#st-code input", box); if (el && typed && !el.value) el.value = typed; });
        const head = `${needsPlan() ? announceHTML() : ""}${isClient() && S.me.plan_managed ? planStrip(true) : ""}${this.agentHTML()}`;
        const history = "";     // historique des commandes : dans le profil seulement (โปรไฟล์ → ประวัติการสั่งซื้อ)
        const mine = isClient() ? this.plansHTML() + this.agentCodesHTML() + this.codeHTML() : isAdmin() ? this.agentCodesHTML() + this.codeHTML() : "";
        if (!this.st) {
            box.innerHTML = `${head}${mine}<div class="card">${empty("package", "ยังไม่มีแพ็กเกจเปิดขาย")}</div>${history}`;
            this.bindPlans(box);
            return;
        }
        const has = (r.plans || []).some(x => x.plan);
        // ต่ออายุ, ยศตัวแทน : seulement la carte d'achat, au milieu (les forfaits reviennent avec « ซื้อแพ็กเกจใหม่แทน »)
        box.innerHTML = `${head}${mine}
            ${!r.can_buy ? `<div class="notice">${ic("info")}<span>หน้านี้แสดงแพ็กเกจที่เปิดขาย การซื้อทำได้จากบัญชีผู้ใช้เท่านั้น</span></div>` : ""}
            ${this.st.mode !== "new" ? `<div class="buy-renew"><div class="card buy" id="st-buy"></div></div>` : `<div class="ff-cols">
                <div>
                    <div class="section-title"><h2>${has ? "ซื้อแพ็กเกจใหม่ (ได้ Panel เพิ่ม)" : "เลือกแพ็กเกจ"}</h2><span class="hint">ราคาต่อ 1 แอค ต่อรอบเวลา</span></div>
                    <div class="pkg-grid" id="st-pkgs"></div>
                </div>
                <div class="card buy" id="st-buy"></div>
            </div>`}
            ${history}`;
        this.renderPkgs();
        this.bindPlans(box);
        this.renderBuy(true);
        updateTimers(box);
    },
    /** « แพ็กเกจของคุณ » : le forfait de chaque Panel (tranches à venir comprises) et son bouton ต่ออายุ. */
    plansHTML() {
        const rows = this.data.plans || [];
        const title = (x, p) => esc(x.panel_name) + (samePlanName(x.panel_name, p.name) ? "" : ` · ${esc(p.name)}`);
        if (!rows.some(x => x.plan)) return "";
        return `<div class="card my-plans"><div class="card-head"><h3>${ic("layers")}แพ็กเกจของคุณ</h3><span class="spacer"></span>
                <span class="hint">ต่ออายุได้ทุกเมื่อ เวลาที่ซื้อเพิ่มจะต่อจากเวลาที่เหลือ · <b>หมดอายุแล้ว แพ็กเกจและแอคในแพ็กเกจจะถูกลบทันที</b> ต่ออายุก่อนหมดเวลา</span></div>
            <div class="mp-list">${rows.map(x => {
                const p = x.plan, sel = this.st?.mode === "renew" && this.st.panel === x.panel_id;
                if (!p) return `<div class="mp-row off"><div class="mp-main"><b>${esc(x.panel_name)}</b>
                    <small>ยังไม่มีแพ็กเกจ · ซื้อแพ็กเกจใหม่แล้วจะใช้ Panel นี้</small></div></div>`;
                return `<div class="mp-row${sel ? " sel" : ""}${p.active ? "" : " off"}">
                    <div class="mp-main"><b>${title(x, p)}</b>
                        <small>${p.active ? `${fmtN(p.accounts)} แอค · ${esc(parallelShort(p.parallel))}` : "หมดอายุแล้ว กำลังหยุดและลบแพ็กเกจ"}</small></div>
                    <div class="mp-time"><small>${p.active ? "หมดอายุ" : "หมดเมื่อ"}</small><b>${esc(fmtFull(p.expires_at))}</b>${p.active ? `<small>เหลือ ${left(p.expires_at)}</small>` : ""}</div>
                    <button type="button" class="btn sm${sel ? "" : " primary"}" data-renew="${x.panel_id}" aria-pressed="${sel}">${ic(sel ? "check" : "restart")}${sel ? "เลือกต่ออายุแล้ว" : "ต่ออายุ"}</button></div>`;
            }).join("")}</div></div>`;
    },
    /** โค้ดตัวแทน (27/10) : produits en vente (« ซื้อโค้ด » ouvre la carte d'achat, mode "codes") et codes déjà achetés,
     *  à revendre (état, membre qui l'a utilisé). ตัวแทน en cours et administrateur (essai) seulement. */
    agentCodesHTML() {
        const ac = this.data?.agent_codes;
        if (!ac || (!ac.products.length && !ac.mine.length)) return "";
        const sel = this.st?.mode === "codes" ? this.st.product : null;
        const prods = ac.products.map(p => `<div class="mp-row${sel === p._id ? " sel" : ""}">
                <div class="mp-main"><b>${esc(p.name)}</b><small>${p.premium ? "Premium" : "Normal"} · ${esc(p.package_name)} · ${fmtN(p.accounts)} แอค · ${esc(hoursText(p.hours))}</small></div>
                <div class="mp-time"><small>ราคาต่อโค้ด</small><b>฿${fmtN(p.price)}</b></div>
                <button type="button" class="btn sm${sel === p._id ? "" : " primary"}" data-codes-pick="${p._id}" aria-pressed="${sel === p._id}">${ic(sel === p._id ? "check" : "gift")}${sel === p._id ? "เลือกแล้ว" : "ซื้อโค้ด"}</button></div>`).join("");
        const mine = ac.mine, unused = mine.filter(c => c.status === "active"), cap = 10;
        const state = c => c.status === "active" ? pill("ยังไม่ใช้", "green") : c.used_by.length
            ? `${pill("ใช้แล้ว", "blue")}<small class="hint">${esc(c.used_by.map(u => u.username).join(", "))} · ${esc(fmtFull(c.used_by[0].at))}</small>`
            : pill((CODE_STATUS[c.status] || [c.status])[0], (CODE_STATUS[c.status] || [, ""])[1]);
        const rows = mine.map((c, i) => `<tr${i >= cap ? ` class="cap-hide"` : ""}>
                <td data-label="โค้ด" class="cell-main"><div class="code-cell"><code class="code-v">${esc(c.code)}</code>
                    <button type="button" class="btn icon sm ghost" data-act="copy" data-copy="${esc(c.code)}" title="คัดลอกโค้ด" aria-label="คัดลอกโค้ด ${esc(c.code)}">${ic("copy")}</button></div></td>
                <td data-label="ได้">${esc(c.product_name || c.package_name)}<small class="hint">${fmtN(c.accounts)} แอค · ${esc(hoursText(c.hours))}</small></td>
                <td data-label="ซื้อเมื่อ">${esc(fmtFull(c.created_at))}</td>
                <td data-label="สถานะ"><div class="ag-code-state">${state(c)}</div></td></tr>`).join("");
        return `<div class="card my-plans ag-codes"><div class="card-head"><h3>${ic("gift")}โค้ดสำหรับตัวแทน</h3><span class="spacer"></span>
                <span class="hint">ซื้อโค้ดแพ็กเกจไปขายต่อ · 1 โค้ดใช้ได้ลูกค้า 1 คน · โค้ดใช้ได้ตลอดที่ยศตัวแทนยังไม่หมดอายุ · ลูกค้าใส่โค้ดที่หน้า “แพ็กเกจ” ช่อง “มีโค้ด?”${isClient() ? "" : " · แอดมิน: ทดสอบซื้อได้ (ไม่สร้างโค้ด)"}</span></div>
            ${!ac.active ? `<div class="notice">${ic("alert")}<span>ยศตัวแทนของคุณหมดอายุแล้ว โค้ดที่ยังไม่ได้ใช้จะใช้ไม่ได้จนกว่าจะต่ออายุยศ · ต่ออายุยศแล้วซื้อโค้ดเพิ่มได้อีก</span></div>`
                : prods ? `<div class="mp-list">${prods}</div>` : `<p class="hint" style="margin:0">ยังไม่มีโค้ดเปิดขาย</p>`}
            ${mine.length ? `<div class="ag-mine"><div class="ag-mine-head"><b>โค้ดของฉัน</b><span class="hint">ยังไม่ใช้ ${fmtN(unused.length)} จาก ${fmtN(mine.length)} โค้ด</span>
                    <span class="spacer"></span>${unused.length ? `<button type="button" class="btn sm" data-act="copy" data-copy="${esc(unused.map(c => c.code).join("\n"))}">${ic("copy")}คัดลอกโค้ดที่ยังไม่ใช้ (${fmtN(unused.length)})</button>` : ""}</div>
                <div class="table-wrap cap-list"><table class="rtable code-table ag-code-table"><thead><tr><th>โค้ด</th><th>ได้</th><th>ซื้อเมื่อ</th><th>สถานะ</th></tr></thead>
                    <tbody>${rows}</tbody></table></div>${capBtn(mine.length, cap)}</div>` : ""}
        </div>`;
    },
    /** « ซื้อโค้ด » : carte d'achat des codes d'un produit (1 code de départ). */
    pickCodes(id) {
        if (this.busy()) return;
        if (this.st?.mode !== "codes" || this.st.product !== id) {
            this.st = { mode: "codes", product: id, qty: 1 };
            this.fixMethod();
            this.render();
        }
        requestAnimationFrame(() => $("#st-buy")?.scrollIntoView({ behavior: isLite() ? "auto" : "smooth", block: "start" }));
    },
    bindPlans(box) {
        $$("[data-renew]", box).forEach(b => b.onclick = () => this.pickRenew(b.dataset.renew));
        $$("[data-codes-pick]", box).forEach(b => b.onclick = () => this.pickCodes(b.dataset.codesPick));
        $$("[data-agent-pick]", box).forEach(b => b.onclick = () => this.pickAgent());
        const code = $("#st-code", box);
        if (code) code.onsubmit = e => { e.preventDefault(); this.redeem(code); };
    },
    /** « มีโค้ด? » (22/10) : code donné par l'administrateur (หลังบ้าน → โค้ด) -> forfait sur un nouveau Panel. Un seul
     *  code par membre : la case disparaît une fois qu'il en a utilisé un. Administrateur : la même case, en essai (le
     *  code est vérifié, rien n'est servi ni compté). */
    codeHTML() {
        const used = this.data?.code_used;
        if (used && !this.data?.resale_open) return "";
        const admin = !isClient();
        return `<form class="card code-redeem" id="st-code" autocomplete="off">
            <div class="code-redeem-text"><b>${ic("gift")}มีโค้ด?</b><small>${used ? "ใช้โค้ดจากแอดมินไปแล้ว · ยังใส่โค้ดที่ซื้อจากตัวแทนได้ รับแพ็กเกจตามโค้ดทันที" : admin
                ? "แอดมิน: ลูกค้าเห็นช่องนี้ในหน้าแพ็กเกจ · กดเพื่อทดสอบโค้ด (ไม่นับสิทธิ์ ไม่ได้แพ็กเกจ)"
                : "ใส่โค้ดที่ได้รับจากแอดมิน รับแพ็กเกจตามโค้ดทันที ได้ Panel ใหม่ไม่ต้องชำระเงิน"}</small></div>
            <div class="input-btn"><input name="code" placeholder="เช่น ABCD-EFGH-JKLM" aria-label="โค้ด" maxlength="40" autocapitalize="characters" spellcheck="false" required>
                <button class="btn primary" type="submit">${ic("check")}${admin ? "ทดสอบโค้ด" : "ใช้โค้ด"}</button></div></form>`;
    },
    async redeem(form) {
        const input = form.code, btn = $("button[type=submit]", form);
        if (!input.value.trim()) { input.focus(); return; }
        const first = needsPlan();
        btn.disabled = true;
        const r = await act(() => api("POST", "/api/codes/redeem", { code: input.value }));
        btn.disabled = false;
        if (!r) { input.focus(); input.select(); return; }
        if (r.test) return toast(`โค้ด ${r.code} ใช้ได้ · ลูกค้าจะได้ ${r.package_name} ${fmtN(r.accounts)} แอค ${hoursText(r.hours)} (ทดสอบ ไม่นับสิทธิ์)`);
        toast(`ใช้โค้ดสำเร็จ! ได้รับ ${r.package_name} ${fmtN(r.accounts)} แอค ${hoursText(r.hours)}${r.panel_name ? ` (${r.panel_name})` : ""}`);
        await this.refresh();
        refreshOverview();
        if (first && isClient() && !needsPlan()) switchView("dashboard");
    },
    toBuy() { if (matchMedia("(max-width: 1100px)").matches) $("#st-buy")?.scrollIntoView({ behavior: isLite() ? "auto" : "smooth", block: "start" }); },
    /** Commande à payer affichée (créée à l'instant, ou retrouvée en ouvrant la page) : la page descend toute seule
     *  jusqu'au QR à scanner (sinon jusqu'à la carte de paiement), s'il n'est pas déjà entièrement visible. */
    toOrder() {
        requestAnimationFrame(() => {
            const el = $("#st-order .tmn-qr") || $("#st-order");
            if (!el) return;
            const r = el.getBoundingClientRect(), top = $(".topbar")?.getBoundingClientRect().bottom || 0;
            if (r.top >= top && r.bottom <= innerHeight) return;
            el.scrollIntoView({ behavior: isLite() ? "auto" : "smooth", block: el.matches(".tmn-qr") ? "center" : "start" });
        });
    },
    busy() {
        if (!this.pending()) return false;
        toast("มีคำสั่งซื้อที่รอชำระอยู่ ชำระหรือยกเลิกก่อน แล้วจึงเลือกรายการใหม่ได้", true);
        this.toBuy();
        return true;
    },
    /** ต่ออายุ le forfait d'un Panel : même forfait, n'importe quel nombre de comptes (dès le minimum du forfait). */
    pickRenew(panelId) {
        if (this.busy()) return;
        const x = this.renewTarget(panelId);
        if (!x) return toast("แพ็กเกจของ Panel นี้ถูกลบไปแล้ว ต่ออายุไม่ได้ ซื้อแพ็กเกจใหม่แทน", true);
        const p = this.pkgOf(x.plan.package_id);
        const acc = Math.min(p.max_accounts, Math.max(p.min_accounts, x.plan.accounts || p.min_accounts));
        this.st = { mode: "renew", panel: panelId, pkg: p._id, accounts: acc, periods: 1 };
        this.fixMethod();
        this.render();
        this.toBuy();
    },
    pickPkg(id) {
        if (this.busy()) return;
        const st = this.st;
        if (st?.mode !== "new" || st.pkg !== id) {
            const p = this.data.packages.find(x => x._id === id);
            const was = st?.mode;
            this.st = { mode: "new", pkg: p._id, panel: null, accounts: Math.min(p.max_accounts, Math.max(p.min_accounts, st?.accounts || p.min_accounts)), periods: 1 };
            this.fixMethod();
            if (was !== "new") this.render();
            else {
                this.renderPkgs();
                this.renderBuy();
            }
            $(`#st-pkgs .pkg[data-pkg="${id}"] .pkg-pick`)?.focus({ preventScroll: true });
        }
        // une colonne (mobile, tablette) : le récapitulatif est sous les cartes, on l'amène à l'écran
        this.toBuy();
    },
    /** Cartes des forfaits ; un clic sur la carte ou son bouton choisit le forfait. */
    renderPkgs() {
        const grid = $("#st-pkgs");
        if (!grid) return;
        // ligne des badges (badge du forfait, « ใช้อยู่ ») : sur toutes les cartes dès qu'une en a, pour aligner les prix
        const tags = this.data.packages.some(p => p.badge || this.inUse(p._id));
        const all = featureUnion(this.data.packages);
        grid.innerHTML = this.data.packages.map(p => this.pkgCard(p, tags, all)).join("");
        $$(".pkg", grid).forEach(card => card.onclick = () => this.pickPkg(card.dataset.pkg));
    },
    inUse(pkgId) { return (this.data.plans || []).some(x => x.plan?.active && x.plan.package_id === pkgId); },
    /** « Pricing card » de Flowbite : nom, prix, liste à coches (ce que le forfait n'a pas est barré), bouton pleine largeur. */
    pkgCard(p, tags = false, all = pkgFeatures(p)) {
        const sel = this.st?.mode === "new" && this.st.pkg === p._id;
        const own = new Set(pkgFeatures(p));
        const feats = all.map(text => [text, own.has(text)]);
        // ราคาตัวแทน : envoyé par le serveur seulement à un ตัวแทน en cours (c'est le prix qu'il paie)
        const ap = p.agent_price != null && p.agent_price !== p.price;
        return `<div class="pkg${sel ? " sel" : ""}" data-pkg="${p._id}">
            ${tags ? `<div class="pkg-tags">${p.badge ? pill(p.badge, "blue", "no-dot") : ""}${this.inUse(p._id) ? pill("ใช้อยู่", "green") : ""}</div>` : ""}
            <h3 class="pkg-name">${esc(p.name)}</h3>
            <div class="pkg-price"><span class="pkg-amt">฿${fmtN(ap ? p.agent_price : p.price)}</span><span class="pkg-per">/ แอค / ${esc(hoursText(p.period_hours))}</span></div>
            ${ap ? `<div class="pkg-agent">${ic("crown")}<span>ราคาตัวแทน · ราคาปกติ <s>฿${fmtN(p.price)}</s></span></div>` : ""}
            ${p.description ? `<p class="pkg-desc">${esc(p.description)}</p>` : ""}
            ${cycleText(p) ? `<p class="pkg-cycle">${ic("clock")}<span>${esc(cycleText(p))}</span></p>` : ""}
            <ul class="pkg-feats" role="list">${feats.map(([text, on]) => `<li${on ? "" : ` class="off"`}>${ic("checkc")}<span>${on ? "" : `<span class="sr-only">ไม่มี: </span>`}${esc(text)}</span></li>`).join("")}</ul>
            <button type="button" class="btn${sel ? "" : " primary"} block pkg-pick" aria-pressed="${sel}">${sel ? `${ic("check")}เลือกแพ็กเกจนี้แล้ว` : "เลือกแพ็กเกจนี้"}</button>
        </div>`;
    },
    renderBuy(now) {
        const r = this.data, st = this.st, box = $("#st-buy");
        if (!box || !st) return;
        const waiting = this.pending();
        if (waiting) {     // commande en cours : on la paie (ou on l'annule) avant d'en passer une autre
            box.innerHTML = `<div class="order-pay" id="st-order">${orderPayHTML(waiting, r.pay)}</div>`;
            this.watch();
            if (this.shownOrder !== waiting.id) { this.shownOrder = waiting.id; this.toOrder(); }     // une fois par commande
            return;
        }
        this.watch();
        if (st.mode === "agent") return this.renderAgentBuy(box, now);
        if (st.mode === "codes") return this.renderCodesBuy(box, now);
        // pendant le recalcul, l'ancien récapitulatif reste affiché (atténué) : pas de saut de mise en page à chaque clic
        const prevSum = $("#st-sum", box)?.innerHTML || "", prevPay = $("#st-pay", box)?.innerHTML || "";
        const p = this.pkgOf(st.pkg);
        const renew = st.mode === "renew", target = renew ? this.renewTarget(st.panel) : null;
        const plans = r.plans || [], newPanel = !renew && plans.some(x => x.plan) && !plans.some(x => !x.plan);
        // ต่ออายุ : comptes d'aujourd'hui (cur) et ceux ajoutés (add, négatif = moins pour la prolongation)
        const cur = renew ? Number(target.plan.accounts) || p.min_accounts : 0, add = st.accounts - cur;
        box.innerHTML = `<div class="card-head"><h3>${renew ? `ต่ออายุ ${esc(target.panel_name)}` : esc(p.name)}</h3><span class="spacer"></span>
                ${renew ? (samePlanName(target.panel_name, p.name) ? "" : pill(p.name, "blue", "no-dot")) : newPanel ? pill("ได้ Panel ใหม่", "green") : ""}</div>
            ${renew ? `<p class="hint buy-mode">${ic("info")}<span>เวลาที่ซื้อจะเริ่มต่อจากเวลาที่เหลือของ ${esc(target.panel_name)}
                · “เพิ่มแอค” = จำนวนที่เพิ่มจากที่มีอยู่ (ตอนนี้ ${fmtN(cur)} แอค) ได้ทันที จ่ายส่วนต่างเฉพาะเวลาที่เหลือ · ต่อเวลา 0 = เพิ่มแอคอย่างเดียว
                · <button type="button" class="linkbtn" id="st-to-new">ซื้อแพ็กเกจใหม่แทน</button></span></p>` : ""}
            <div class="buy-rows">
                <div class="buy-row"><div><b>${renew ? "เพิ่มแอค" : "จำนวนแอค"}</b><small>${!renew ? "เล่นพร้อมกันได้ตามจำนวนนี้"
                        : add > 0 ? `ตอนนี้ ${fmtN(cur)} → รวม ${fmtN(st.accounts)} แอค ได้ทันที` : add < 0 ? `ลดเหลือ ${fmtN(st.accounts)} แอค ตั้งแต่ช่วงที่ต่อเพิ่ม`
                        : `ตอนนี้ ${fmtN(cur)} แอค · ต่อเท่าเดิม`}</small></div>
                    <div class="stepper"><button type="button" data-step="accounts" data-d="-1" aria-label="ลดจำนวนแอค">${ic("minus")}</button>
                        <input type="number" id="st-acc" min="${p.min_accounts - cur}" max="${p.max_accounts - cur}" value="${renew ? add : st.accounts}" aria-label="${renew ? "จำนวนแอคที่เพิ่ม" : "จำนวนแอค"}">
                        <button type="button" data-step="accounts" data-d="1" aria-label="เพิ่มจำนวนแอค">${ic("plus")}</button></div></div>
                <div class="buy-row"><div><b>${renew ? "ต่อเวลาเพิ่ม" : "ระยะเวลา"}</b><small>${renew && !st.periods ? "ไม่ต่อเวลา · เพิ่มแอคอย่างเดียว" : `${fmtN(st.periods)} × ${esc(hoursText(p.period_hours))} = ${esc(hoursText(st.periods * p.period_hours))}`}</small></div>
                    <div class="stepper"><button type="button" data-step="periods" data-d="-1" aria-label="ลดระยะเวลา">${ic("minus")}</button>
                        <input type="number" id="st-per" min="${renew ? 0 : 1}" max="${r.max_periods}" value="${st.periods}" aria-label="จำนวนรอบเวลา">
                        <button type="button" data-step="periods" data-d="1" aria-label="เพิ่มระยะเวลา">${ic("plus")}</button></div></div>
            </div>
            <div class="buy-sum${prevSum ? " stale" : ""}" id="st-sum" aria-busy="true">${prevSum || `<div class="row"><span>กำลังคำนวณ…</span></div>`}</div>
            <p class="buy-err" id="st-err"></p>
            <div id="st-pay" class="${prevPay ? "stale" : ""}">${prevPay}</div>`;
        $$("#st-pay button, #st-pay input", box).forEach(b => { b.disabled = true; });
        const clamp = () => {
            // ต่ออายุ : la case est le nombre de comptes AJOUTÉS à ceux d'aujourd'hui (le serveur reçoit le total)
            const acc = Math.floor(Number($("#st-acc").value));
            st.accounts = Math.min(p.max_accounts, Math.max(p.min_accounts, renew ? cur + (Number.isFinite(acc) ? acc : 0) : acc || p.min_accounts));
            // ต่ออายุ : 0 = comptes en plus seulement, sans prolonger
            const per = Math.floor(Number($("#st-per").value));
            st.periods = Math.min(r.max_periods, Math.max(renew ? 0 : 1, Number.isFinite(per) ? per : 1));
        };
        $$("[data-step]", box).forEach(b => b.onclick = () => {
            const k = b.dataset.step, input = $(k === "accounts" ? "#st-acc" : "#st-per");
            input.value = Number(input.value || 0) + Number(b.dataset.d);
            clamp(); this.renderBuy();
        });
        ["#st-acc", "#st-per"].forEach(sel => { $(sel, box).onchange = () => { clamp(); this.renderBuy(); }; });
        const toNew = $("#st-to-new", box);
        if (toNew) toNew.onclick = () => this.pickPkg(r.packages.some(x => x._id === st.pkg) ? st.pkg : r.packages[0]?._id);
        if (now) this.runQuote(); else this.quote();
    },
    /** สมัครตัวแทน / ต่ออายุยศ : montant (dès le minimum, raccourcis), récapitulatif du serveur, moyens de paiement
     *  (pas les พ้อย : le rang se paie en baht et les donne). */
    renderAgentBuy(box, now) {
        const r = this.data, ag = r.agent, st = this.st, pts = esc(ptsName());
        const on = !!ag.status?.active, low = on ? ag.renew_min : ag.min;
        const prevSum = $("#st-sum", box)?.innerHTML || "", prevPay = $("#st-pay", box)?.innerHTML || "";
        const chips = [...new Set([low, 500, 1000, 2000, 5000])].filter(v => v >= low && v <= ag.max).sort((a, b) => a - b).slice(0, 5);
        box.innerHTML = `<div class="card-head"><h3>${on ? "ต่ออายุยศตัวแทน" : "สมัครตัวแทน"}</h3><span class="spacer"></span>${agentBadge(ag.status)}</div>
            <p class="hint buy-mode">${ic("crown")}<span>${on
                ? `จ่ายตั้งแต่ ฿${fmtN(low)} ได้${pts}เพิ่มเท่ายอดที่จ่าย ยศและ${pts}ตัวแทนที่เหลือใช้ได้ต่ออีก ${fmtN(ag.days)} วัน ต่อจากวันหมดอายุเดิม`
                : `จ่ายตั้งแต่ ฿${fmtN(low)} ได้${pts}เท่ายอดที่จ่าย (1 บาท = 1 ${pts}) ใช้ซื้อแพ็กเกจได้ทันที${ag.prices ? " ในราคาตัวแทน" : ""} · ยศและ${pts}ตัวแทนใช้ได้ ${fmtN(ag.days)} วัน แล้วหมดอายุพร้อมกัน`}
                ${r.packages.length ? ` · <button type="button" class="linkbtn" id="st-to-new">กลับไปเลือกแพ็กเกจ</button>` : ""}</span></p>
            <div class="buy-rows ag-rows">
                <div class="buy-row"><div><b>ยอดเงิน (บาท)</b><small>ขั้นต่ำ ฿${fmtN(low)} · ได้ ${fmtN(st.amount)} ${pts}</small></div>
                    <div class="stepper"><button type="button" data-astep="-100" aria-label="ลดยอด 100 บาท">${ic("minus")}</button>
                        <input type="number" id="st-amt" min="${low}" max="${ag.max}" step="1" value="${st.amount}" aria-label="ยอดเงิน (บาท)">
                        <button type="button" data-astep="100" aria-label="เพิ่มยอด 100 บาท">${ic("plus")}</button></div></div>
                <div class="imp-chips amt-chips" role="group" aria-label="ยอดเงิน">${chips.map(v =>
                    `<button type="button" class="imp-chip" data-amt="${v}" aria-pressed="${v === st.amount}">฿${fmtN(v)}</button>`).join("")}</div>
            </div>
            <div class="buy-sum${prevSum ? " stale" : ""}" id="st-sum" aria-busy="true">${prevSum || `<div class="row"><span>กำลังคำนวณ…</span></div>`}</div>
            <p class="buy-err" id="st-err"></p>
            <div id="st-pay" class="${prevPay ? "stale" : ""}">${prevPay}</div>`;
        $$("#st-pay button, #st-pay input", box).forEach(b => { b.disabled = true; });
        const set = v => { st.amount = Math.min(ag.max, Math.max(low, Math.floor(Number(v) || low))); this.renderBuy(); };
        $$("[data-astep]", box).forEach(b => b.onclick = () => set(st.amount + Number(b.dataset.astep)));
        $$("[data-amt]", box).forEach(b => b.onclick = () => set(b.dataset.amt));
        $("#st-amt", box).onchange = e => set(e.target.value);
        const toNew = $("#st-to-new", box);
        if (toNew) toNew.onclick = () => this.pickPkg(r.packages[0]._id);
        if (now) this.runQuote(); else this.quote();
    },
    /** Achat de โค้ดตัวแทน : nombre de codes d'un produit ; payé comme un forfait (พ้อย comprises). */
    renderCodesBuy(box, now) {
        const r = this.data, st = this.st, ac = r.agent_codes, p = ac.products.find(x => x._id === st.product), max = ac.qty_max || 100;
        const prevSum = $("#st-sum", box)?.innerHTML || "", prevPay = $("#st-pay", box)?.innerHTML || "";
        box.innerHTML = `<div class="card-head"><h3>ซื้อโค้ด ${esc(p.name)}</h3><span class="spacer"></span>${agentBadge(r.agent?.status)}</div>
            <p class="hint buy-mode">${ic("gift")}<span>ได้โค้ดทันทีหลังชำระ · 1 โค้ด = ${esc(p.package_name)} ${fmtN(p.accounts)} แอค ${esc(hoursText(p.hours))} สำหรับลูกค้า 1 คน
                · โค้ดใช้ได้ตลอดที่ยศตัวแทนยังไม่หมดอายุ${r.packages.length ? ` · <button type="button" class="linkbtn" id="st-to-new">กลับไปเลือกแพ็กเกจ</button>` : ""}</span></p>
            <div class="buy-rows">
                <div class="buy-row"><div><b>จำนวนโค้ด</b><small>฿${fmtN(p.price)} ต่อโค้ด · ครั้งละ 1–${fmtN(max)} โค้ด</small></div>
                    <div class="stepper"><button type="button" data-qstep="-1" aria-label="ลดจำนวนโค้ด">${ic("minus")}</button>
                        <input type="number" id="st-qty" min="1" max="${max}" value="${st.qty}" aria-label="จำนวนโค้ด">
                        <button type="button" data-qstep="1" aria-label="เพิ่มจำนวนโค้ด">${ic("plus")}</button></div></div>
                <div class="imp-chips amt-chips" role="group" aria-label="จำนวนโค้ด">${[1, 5, 10, 20, 50].filter(v => v <= max).map(v =>
                    `<button type="button" class="imp-chip" data-qty="${v}" aria-pressed="${v === st.qty}">${fmtN(v)} โค้ด</button>`).join("")}</div>
            </div>
            <div class="buy-sum${prevSum ? " stale" : ""}" id="st-sum" aria-busy="true">${prevSum || `<div class="row"><span>กำลังคำนวณ…</span></div>`}</div>
            <p class="buy-err" id="st-err"></p>
            <div id="st-pay" class="${prevPay ? "stale" : ""}">${prevPay}</div>`;
        $$("#st-pay button, #st-pay input", box).forEach(b => { b.disabled = true; });
        const set = v => { st.qty = Math.min(max, Math.max(1, Math.floor(Number(v)) || 1)); this.renderBuy(); };
        $$("[data-qstep]", box).forEach(b => b.onclick = () => set(st.qty + Number(b.dataset.qstep)));
        $$("[data-qty]", box).forEach(b => b.onclick = () => set(b.dataset.qty));
        $("#st-qty", box).onchange = e => set(e.target.value);
        const toNew = $("#st-to-new", box);
        if (toNew) toNew.onclick = () => this.pickPkg(r.packages[0]._id);
        if (now) this.runQuote(); else this.quote();
    },
    // devis du serveur (seule source du prix), 220 ms après le dernier changement
    quote: debounce(() => VIEWS.store.runQuote(), 220),
    async runQuote() {
        const st = this.st;
        if (!st || !$("#st-sum")) return;
        const seq = (this._seq = (this._seq || 0) + 1);
        let q = null, err = "";
        const agent = st.mode === "agent";
        const body = agent ? { kind: "agent", amount: st.amount } : st.mode === "codes" ? { kind: "codes", product_id: st.product, qty: st.qty }
            : { package_id: st.pkg, accounts: st.accounts, periods: st.periods };
        if (st.mode === "renew") body.panel_id = st.panel;
        try { q = await api("POST", "/api/store/quote", body); }
        catch (e) { err = e.message; }
        if (seq !== this._seq || !$("#st-sum")) return;
        this.q = q;
        $("#st-sum").classList.remove("stale");
        $("#st-sum").removeAttribute("aria-busy");
        $("#st-err").textContent = err;
        if (!q) { $("#st-sum").innerHTML = `<div class="row"><span>—</span></div>`; setHTML($("#st-pay"), ""); return; }
        if (agent) {
            const pts = esc(ptsName()), renew = q.kind === "agent_renew";
            $("#st-sum").innerHTML = `
                <div class="row"><span>รายการ</span><b>${renew ? "ต่ออายุยศตัวแทน" : "สมัครตัวแทน"}</b></div>
                <div class="row"><span>ได้รับ</span><b>${fmtN(q.points)} ${pts} + ยศตัวแทน</b></div>
                <div class="row"><span>ยศและ${pts}ตัวแทนใช้ได้ถึง</span><b>${esc(fmtFull(q.expires_at))}<small class="hint">${renew ? `ต่อจากวันหมดอายุเดิม +${fmtN(q.days)} วัน` : `${fmtN(q.days)} วัน`}</small></b></div>
                <div class="row total"><span>ราคา</span><b><span class="money">฿${fmtN(q.cost)}</span></b></div>`;
            this.renderPay();
            return;
        }
        if (q.kind === "codes") {
            $("#st-sum").innerHTML = `
                <div class="row"><span>รายการ</span><b>โค้ด ${esc(q.product_name)}</b></div>
                <div class="row"><span>1 โค้ดได้</span><b>${esc(q.package_name)} ${fmtN(q.accounts)} แอค · ${esc(hoursText(q.hours))}<small class="hint">ลูกค้า 1 คนต่อโค้ด</small></b></div>
                <div class="row"><span>จำนวน</span><b>${fmtN(q.qty)} โค้ด × ฿${fmtN(q.unit_price)}</b></div>
                <div class="row"><span>อายุโค้ด</span><b>ตามยศตัวแทน<small class="hint">ยศหมด = โค้ดที่ยังไม่ใช้ใช้ไม่ได้ ต่ออายุยศแล้วใช้ได้อีก</small></b></div>
                <div class="row total"><span>ราคา</span><b><span class="money">฿${fmtN(q.cost)}</span></b></div>`;
            this.renderPay();
            return;
        }
        const target = q.kind === "renew" ? this.renewTarget(st.panel) : null;
        const plans = this.data.plans || [], newPanel = !target && plans.some(x => x.plan) && !plans.some(x => !x.plan);
        const later = target && q.add_hours && q.starts_at > serverNow() + 60;
        // ต่ออายุ avec plus de comptes : en plus tout de suite jusqu'à la fin en cours (raise_*), puis la prolongation
        const raise = q.raise_cost ? `<div class="row"><span>เพิ่มแอคทันที</span><b>${q.raise_from < q.accounts ? `${fmtN(q.raise_from)} → ${fmtN(q.accounts)} แอค`
                : `อย่างน้อย ${fmtN(q.accounts)} แอค`}<small class="hint">ถึง ${esc(fmtFull(q.raise_until))} · ส่วนต่างตามเวลาที่เหลือ ฿${fmtN(q.raise_cost)}</small></b></div>` : "";
        $("#st-sum").innerHTML = `
            <div class="row"><span>รายการ</span><b>${target ? `${q.add_hours ? "ต่ออายุ" : "เพิ่มแอค"} ${esc(target.panel_name)}` : newPanel ? "ซื้อแพ็กเกจใหม่ · Panel ใหม่" : "ซื้อแพ็กเกจใหม่"}</b></div>
            ${raise}
            <div class="row"><span>${target ? "จำนวนแอครวม" : "จำนวนแอค"}</span><b>${fmtN(q.accounts)} แอค</b></div>
            <div class="row"><span>ระยะเวลา</span><b>${q.add_hours ? `${esc(hoursText(q.add_hours))}${q.raise_cost ? `<small class="hint">ค่าต่ออายุ ฿${fmtN(q.renew_cost)}</small>` : ""}` : "ไม่ต่อเวลา"}</b></div>
            ${later ? `<div class="row"><span>เริ่มนับ</span><b>${esc(fmtFull(q.starts_at))}<small class="hint">ต่อจากเวลาที่เหลือ</small></b></div>` : ""}
            <div class="row"><span>หมดอายุจริง</span><b>${esc(fmtFull(q.add_hours ? q.expires_at : q.raise_until))}</b></div>
            ${q.agent_price ? `<div class="row ag-row"><span>${ic("crown")}ราคาตัวแทน</span><b>฿${fmtN(q.unit_price)} / แอค / ${esc(hoursText(this.pkgOf(st.pkg)?.period_hours))}<small class="hint">ราคาปกติ <s>฿${fmtN(q.normal_price)}</s></small></b></div>` : ""}
            <div class="row total"><span>ราคา</span><b><span class="money">฿${fmtN(q.cost)}</span></b></div>`;
        this.renderPay();
    },
    /** Moyens de paiement et bouton « ชำระเงิน » (sous le récapitulatif ; redessinés sans nouveau devis). */
    renderPay() {
        const r = this.data, q = this.q, box = $("#st-pay");
        if (!box || !q) return;
        box.classList.remove("stale");
        if (!r.can_buy) { box.innerHTML = ""; return; }
        const pay = r.pay, method = this.pay.method, pts = pay.points_name || "พ้อย", agent = this.st?.mode === "agent";
        const codes = this.st?.mode === "codes", gets = codes ? "ได้โค้ด" : "ได้แพ็กเกจ";
        const open = this.methods();
        const short = method === "points" && r.points < q.cost;
        if (q.cost <= 0) {
            box.innerHTML = `<button type="button" class="btn primary lg block" id="st-go">${ic("check")}รับแพ็กเกจ (ไม่มีค่าใช้จ่าย)</button>`;
        } else if (!pay.enabled || !open.length) {
            box.innerHTML = `<div class="notice tp-closed">${ic("lock")}<span>${esc(pay.closed_message || "ปิดรับชำระเงินชั่วคราว")}</span></div>`;
        } else {
            const m = pay.manual;
            const copy = (label, value) => value ? `<div class="copy-row"><div style="min-width:0"><small>${label}</small><b>${esc(value)}</b></div>
                <button type="button" class="btn sm" data-act="copy" data-copy="${esc(value)}">${ic("copy")}คัดลอก</button></div>` : "";
            const bank = [copy("ธนาคาร", m.bank_name), copy("เลขบัญชี", m.account_no), copy("ชื่อบัญชี", m.account_name), copy("พร้อมเพย์", m.promptpay)].join("");
            const note = x => x.id === "points" ? `คงเหลือ ${fmtN(r.points)} ${esc(pts)} · หักแล้ว${gets}ทันที` : agent ? esc(payAgentNote(x.id)) : PAY_UI[x.id]?.[1] || "";
            const go = method === "manual" ? `ส่งคำสั่งซื้อ ฿${fmtN(q.cost)}` : method === "points" ? `จ่ายด้วย${esc(pts)} ${fmtN(q.cost)}` : `ชำระเงิน ฿${fmtN(q.cost)}`;
            box.innerHTML = `<div class="pay-pick"><span class="flabel">ชำระเงินด้วย</span>
                    <div class="methods" role="group" aria-label="ช่องทางชำระเงิน">${open.map(x => `<button type="button" class="method" data-pay-method="${x.id}" aria-pressed="${x.id === method}">
                        <span class="m-ic">${ic(PAY_UI[x.id]?.[0] || "wallet")}</span><span><b>${esc(x.label)}</b><small>${note(x)}</small></span></button>`).join("")}</div></div>
                ${method === "manual" ? `<div class="pay-manual">${m.note ? `<p class="pay-note">${esc(m.note)}</p>` : ""}
                    ${bank ? `<div>${bank}</div>` : `<p class="hint">แอดมินยังไม่ได้ใส่ข้อมูลบัญชีรับเงิน กรุณาติดต่อแอดมิน</p>`}
                    <div class="slip-drop" id="st-drop" role="button" tabindex="0" aria-label="แนบรูปสลิป">${this.pay.slipUrl
                        ? `<img src="${esc(this.pay.slipUrl)}" alt="สลิปที่แนบ"><button type="button" class="btn icon sm slip-x" data-act="order-clear-slip" title="นำออก" aria-label="นำสลิปออก">${ic("x")}</button>`
                        : `${ic("image")}<b>แนบรูปสลิป</b><span class="hint">โอนยอด ฿${fmtN(q.cost)} แล้วแตะเพื่อเลือกรูป · JPG, PNG, WEBP ไม่เกิน 5 MB${pay.require_slip ? "" : " (ไม่บังคับ)"}</span>`}
                        <input type="file" id="st-file" accept="image/jpeg,image/png,image/webp" hidden></div>
                    <label>หมายเหตุ (ไม่บังคับ)<input id="st-note" maxlength="200" value="${esc(this.pay.note)}" placeholder="เช่น เวลาโอน หรือ 4 ตัวท้ายบัญชีที่โอน"></label></div>` : ""}
                ${method === "points" ? `<div class="pts-box${short ? " short" : ""}"><div><small>${esc(pts)}คงเหลือ</small><b>${fmtN(r.points)}</b></div>${ic("arrowright")}
                    <div><small>หลังซื้อ</small><b>${short ? "—" : fmtN(r.points - q.cost)}</b></div></div>
                    ${short ? `<p class="buy-err">${esc(pts)}ไม่พอ: มี ${fmtN(r.points)} ต้องใช้ ${fmtN(q.cost)} · ติดต่อแอดมินเพื่อเติม${esc(pts)} หรือเลือกช่องทางอื่น</p>` : ""}` : ""}
                <button type="button" class="btn primary lg block" id="st-go" ${short ? "disabled" : ""}>${ic(method === "manual" ? "check" : PAY_UI[method]?.[0] || "qr")}${go}</button>
                <p class="hint pay-after">${agent ? (method === "manual" ? `ได้ยศตัวแทนและ${esc(pts)}เมื่อแอดมินตรวจสลิปแล้ว` : `โอนสำเร็จแล้ว ได้ยศตัวแทนและ${esc(pts)}ทันทีอัตโนมัติ ไม่ต้องแจ้งแอดมิน`)
                    : codes ? (method === "manual" ? "ได้โค้ดเมื่อแอดมินตรวจสลิปแล้ว" : method === "points" ? `กดแล้วหัก${esc(pts)}และได้โค้ดทันที` : "โอนสำเร็จแล้ว ได้โค้ดทันทีอัตโนมัติ ไม่ต้องแจ้งแอดมิน")
                    : method === "manual" ? "แพ็กเกจเปิดใช้เมื่อแอดมินตรวจสลิปแล้ว" : method === "points" ? `กดแล้วหัก${esc(pts)}และได้แพ็กเกจทันที` : "โอนสำเร็จแล้ว แพ็กเกจเปิดใช้ทันทีอัตโนมัติ ไม่ต้องแจ้งแอดมิน"}</p>`;
        }
        $$("[data-pay-method]", box).forEach(b => b.onclick = () => { this.pay.method = b.dataset.payMethod; this.renderPay(); });
        const note = $("#st-note", box);
        if (note) note.oninput = () => { this.pay.note = note.value; };
        const drop = $("#st-drop", box), file = $("#st-file", box);
        if (drop) {
            drop.onclick = e => { if (!e.target.closest("[data-act]")) file.click(); };
            drop.onkeydown = e => { if (e.target === drop && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); file.click(); } };
            drop.ondragover = e => { e.preventDefault(); drop.classList.add("over"); };
            drop.ondragleave = () => drop.classList.remove("over");
            drop.ondrop = e => { e.preventDefault(); drop.classList.remove("over"); this.setSlip(e.dataTransfer.files[0]); };
            file.onchange = () => this.setSlip(file.files[0]);
        }
        const go = $("#st-go", box);
        if (go) go.onclick = () => this.order(q);
    },
    setSlip(file) {
        if (!file) return;
        if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return toast("สลิปต้องเป็นรูป JPG, PNG หรือ WEBP", true);
        if (file.size > 5 * 1024 * 1024) return toast("ไฟล์สลิปใหญ่เกิน 5 MB", true);
        if (this.pay.slipUrl) URL.revokeObjectURL(this.pay.slipUrl);
        this.pay.slip = file;
        this.pay.slipUrl = URL.createObjectURL(file);
        this.renderPay();
    },
    clearSlip() {
        if (this.pay.slipUrl) URL.revokeObjectURL(this.pay.slipUrl);
        this.pay = { ...this.pay, slip: null, slipUrl: "" };
    },
    /** Commande au prix affiché (expected_cost) ; portefeuille : la carte de paiement remplace le récapitulatif ;
     *  พ้อย : forfait appliqué tout de suite. */
    async order(q) {
        const st = this.st, method = q.cost > 0 ? this.pay.method : "";
        const fields = st.mode === "agent" ? { kind: "agent", amount: st.amount, expected_cost: q.cost, method }
            : st.mode === "codes" ? { kind: "codes", product_id: st.product, qty: st.qty, expected_cost: q.cost, method }
            : { package_id: st.pkg, accounts: st.accounts, periods: st.periods, expected_cost: q.cost, method };
        if (st.mode === "renew") fields.panel_id = st.panel;
        let body = fields, form = false;
        if (method === "manual") {
            if (this.data.pay.require_slip && !this.pay.slip) return toast("กรุณาแนบรูปสลิปการโอน", true);
            body = new FormData();
            Object.entries({ ...fields, note: this.pay.note }).forEach(([k, v]) => body.append(k, String(v)));
            if (this.pay.slip) body.append("slip", this.pay.slip, this.pay.slip.name);
            form = true;
        }
        // achat neuf d'un forfait déjà en cours sur un autre Panel (et non « ต่ออายุ ») : achat en double voulu ?
        if (st.mode === "new" && (this.data.plans || []).some(x => x.plan?.active && x.plan.package_id === st.pkg)
                && !await confirmBox(`คุณมีแพ็กเกจ ${this.pkgOf(st.pkg)?.name || ""} อยู่แล้ว คุณต้องการซื้อแพ็กเกจนี้อีกครั้งหรือไม่`,
                    { title: "ซื้อแพ็กเกจซ้ำ", ok: "ใช่", cancel: "ไม่" })) return;
        const first = needsPlan();       // premier forfait (ou après expiration) : le reste du site s'ouvre une fois payé
        const o = await withSpinner($("#st-go"), () => act(() => api("POST", "/api/store/order", body, form)));
        if (!o) return;
        this.firstBuy = first;
        this.watchId = o.id;
        this.clearSlip();
        this.pay.note = "";
        if (method === "manual") toast("ส่งคำสั่งซื้อแล้ว รอแอดมินตรวจสลิป");
        await this.refresh();
    },
    /** Commande en cours affichée : compte à rebours (portefeuille) et vérification régulière jusqu'à sa fin
     *  (portefeuille : toutes les 4 s ; virement, en attente de l'administrateur : toutes les 15 s). */
    watch() {
        clearTimeout(this._poll);
        clearInterval(this._tick);
        const o = this.pending();
        if (!o) return;
        this.watchId = o.id;
        if (needsPlan()) this.firstBuy = true;
        const wallet = isWallet(o), every = wallet ? 4000 : 15000;
        if (wallet) this._tick = setInterval(() => {
            const el = $("#tmn-left");
            if (!el || S.view !== "store") return clearInterval(this._tick);
            const left = Math.max(0, Math.floor(o.expires_at - serverNow()));
            el.textContent = fmtClock(left);
            if (!left) { clearInterval(this._tick); clearTimeout(this._poll); this.refresh(); }
        }, 1000);
        const live = () => S.view === "store" && $("#st-order");
        const poll = async () => {
            if (!live()) return;
            const list = await api("GET", "/api/store/orders").catch(() => null);
            if (!live()) return;
            const cur = list && list.find(x => x.id === o.id);
            if (list && (!cur || cur.status !== "pending")) { clearInterval(this._tick); await this.refresh(); return; }
            this._poll = setTimeout(poll, every);
        };
        this._poll = setTimeout(poll, every);
    },
};

// ============================================================
// Vue : back-office (หลังบ้าน)
// ============================================================
// ============================================================
// หลังบ้าน → สมาชิก : liste de tous les comptes (membres, anciens accès, ผู้ดูแลระบบ) et fiche d'un membre
// ============================================================
const MEMBER_PAGE = 50;            // lignes montrées avant « แสดงเพิ่ม »
const isStaffRow = m => m.role !== "client";
// [clé, libellé, test, montré seulement s'il y a quelqu'un]
const MEMBER_FILTERS = [
    ["all", "ทั้งหมด", () => true],
    ["pending", "รออนุมัติ", m => !!m.pending],
    ["plan", "มีแพ็กเกจ", m => !!m.plan?.active],
    ["noplan", "ไม่มีแพ็กเกจ", m => !isStaffRow(m) && !!m.plan_managed && !m.plan?.active && !m.pending],
    ["agent", "ตัวแทน", m => !!m.agent?.active],
    ["legacy", "แบบเดิม", m => !isStaffRow(m) && !m.plan_managed, true],
    ["disabled", "ปิดใช้งาน", m => !!m.disabled && !m.pending],
    ["staff", "ผู้ดูแลระบบ", isStaffRow],
];
const memberFilters = (all, cur) => MEMBER_FILTERS.filter(f => !f[3] || f[0] === cur || all.some(f[2]));
// fin la plus proche (forfait en cours, sinon accès d'avant les forfaits) ; rien = en dernier
const memberEnd = m => m.plan?.active ? m.plan.expires_at : m.expires_at && !m.expired ? m.expires_at : 9e15;
const MEMBER_SORTS = [
    ["new", "สมัครล่าสุด", (a, b) => (b.created_at || 0) - (a.created_at || 0)],
    ["login", "เข้าใช้ล่าสุด", (a, b) => (b.last_login_at || 0) - (a.last_login_at || 0)],
    ["expiry", "แพ็กเกจใกล้หมด", (a, b) => memberEnd(a) - memberEnd(b)],
    ["points", "พ้อยมากสุด", (a, b) => (b.points || 0) - (a.points || 0)],
];
async function loadMembers() {
    const [, staff] = await Promise.all([loadClients(), act(() => api("GET", "/api/users"))]);
    if (staff) S.staff = staff;
}
const memberRows = () => [...(S.clients || []).map(c => ({ ...c, role: "client" })), ...(S.staff || [])];
const findMember = id => memberRows().find(m => m.id === id);
function memberStatus(m) {
    if (isStaffRow(m)) return pill(L.role[m.role] || m.role, "blue") + (m.disabled ? pill("ปิดใช้งาน", "red") : "");
    return m.pending ? pill("รออนุมัติ", "amber") : m.disabled ? pill("ปิดใช้งาน", "red") : m.plan?.active ? pill("มีแพ็กเกจ", "green")
        : m.plan_managed ? pill("ไม่มีแพ็กเกจ") : m.expired ? pill("หมดอายุ", "red") : pill("แบบเดิม", "blue");
}
const memberSub = m => [m.id === S.me.id ? "คุณ" : "", m.contact ? esc(m.contact) : "",
    m.last_login_at ? `เข้าใช้ล่าสุด ${fmtDT(m.last_login_at)}` : `${isStaffRow(m) ? "สร้าง" : "สมัคร"} ${fmtDT(m.created_at)}`].filter(Boolean).join(" · ");
function memberPlanText(m) {
    if (!m.plan_managed)      // accès d'avant les forfaits : sa durée est celle de l'accès entier
        return `สิทธิ์เข้าใช้<div class="hint">${m.expires_at ? m.expired ? "หมดอายุแล้ว" : `เหลือ ${left(m.expires_at)}` : "ไม่จำกัด"}</div>`;
    const p = m.plan;
    if (!p) return "—";
    return `${p.count > 1 ? `${fmtN(p.count)} แพ็กเกจ` : esc(p.name)} · ${fmtN(p.accounts)} แอค<div class="hint">${p.active
        ? `${p.count > 1 ? "ใกล้หมดสุด " : ""}เหลือ ${left(p.expires_at)}` : "หมดอายุแล้ว"}</div>`;
}
function memberRowHTML(m) {
    const staff = isStaffRow(m);
    return `<tr data-member="${m.id}">
        <td data-label="" class="cell-main"><div class="cell-acc">${avatar(m.id, m.username, undefined, true)}<div>
            <button type="button" class="mbr-name" data-act="member-open" data-id="${m.id}">${esc(m.username)}</button>
            <div class="sub faint">${memberSub(m)}</div></div></div></td>
        <td data-label="สถานะ" class="m-tag"><div class="bo-st">${memberStatus(m)}${m.agent?.active ? `<button type="button" class="linkbtn ag-cell" data-act="bo-agent"
            data-id="${m.id}" title="ยศตัวแทนของ ${esc(m.username)}">${agentBadge(m.agent)}<small>เหลือ ${left(m.agent.expires_at)}</small></button>` : ""}</div></td>
        <td data-label="แพ็กเกจ" class="m-tag${staff || (m.plan_managed && !m.plan) ? " m-none" : ""}">${staff ? "—" : memberPlanText(m)}</td>
        <td data-label="${esc(ptsName())}" class="num m-kv">${fmtN(m.points || 0)}</td>
        <td data-label="Panel" class="num m-kv${staff ? " m-none" : ""}">${staff ? "—" : `${m.panels_running ? `<b>${m.panels_running}</b>/` : ""}${fmtN(m.panels)}`}</td>
        <td data-label="บัญชี" class="num m-kv${staff ? " m-none" : ""}">${staff ? "—" : fmtN(m.accounts)}</td>
        <td data-label="" class="m-act"><div class="btn-row" style="justify-content:flex-end">
            ${m.pending ? `<button class="btn sm primary" data-act="bo-approve" data-id="${m.id}">${ic("check")}อนุมัติ</button>` : ""}
            <button type="button" class="btn sm dd-btn" data-dd="member" data-id="${m.id}" aria-haspopup="menu" aria-expanded="false"
                aria-label="จัดการ ${esc(m.username)}">จัดการ${ic("chevron")}</button>
        </div></td></tr>`;
}

/** Fiche d'un membre (« Drawer » à droite, plein écran sur téléphone) : tout ce qu'on sait de lui et tout ce qu'on peut
 *  faire ; relue après chaque action (FF.refreshMembers). */
function memberPanel(id) {
    const m = findMember(id);
    if (!m) return;
    const old = $("#mem-panel");
    if (old) closeModal(old.parentElement);
    const el = openModal("", { side: true });
    el.id = "mem-panel";
    el.dataset.id = id;
    el.setAttribute("aria-labelledby", "mem-title");
    renderMemberPanel(el, m);
    $(".modal-head [data-act=modal-close]", el)?.focus({ preventScroll: true });
}
function renderMemberPanel(el, m) {
    const staff = isStaffRow(m), self = m.id === S.me.id, pts = esc(ptsName()), a = m.agent, agentOn = !!a?.active;
    const btn = (act, label, icon, cls = "") => `<button type="button" class="btn sm${cls ? " " + cls : ""}" data-act="${act}" data-id="${m.id}"
        data-name="${esc(m.username)}"${act === "user-toggle" ? ` data-disabled="${m.disabled ? 1 : 0}"` : ""}>${icon ? ic(icon) : ""}${label}</button>`;
    const sec = (title, action, content, cls = "") => `<section class="mem-sec${cls ? " " + cls : ""}">${title || action
        ? `<div class="mem-sec-head">${title ? `<h3>${title}</h3>` : ""}${action || ""}</div>` : ""}${content}</section>`;
    const facts = [
        m.contact ? ["ช่องทางติดต่อ", esc(m.contact)] : null,
        [staff ? "สร้างเมื่อ" : "สมัครเมื่อ", m.created_at ? esc(fmtFull(m.created_at)) : "—"],
        ["เข้าใช้ล่าสุด", m.last_login_at ? esc(fmtFull(m.last_login_at)) : "ยังไม่เคยเข้าใช้"],
    ].filter(Boolean).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
    const head = `<div class="modal-head mem-head">${avatar(m.id, m.username)}
        <div class="mem-title"><h2 id="mem-title">${esc(m.username)}${self ? ` <small>(คุณ)</small>` : ""}</h2><div class="bo-st">${memberStatus(m)}${agentBadge(a)}</div></div>
        <button class="btn icon ghost" data-act="modal-close" title="ปิด" aria-label="ปิด">${ic("x")}</button></div>`;
    const points = sec(pts, btn("bo-points", "เพิ่ม / หัก", "coin"),
        `<p class="mem-line">คงเหลือ <b>${fmtN(m.points || 0)}</b>${agentOn && a.points > 0 ? ` · ในนี้เป็น${pts}ตัวแทน ${fmtN(a.points)}` : ""}</p>`);
    if (staff) {
        setHTML(el, `${head}<div class="mem-body">
            <p class="mem-note">ผู้ดูแลระบบจัดการได้ทุกอย่าง: Panel, บัญชี, สมาชิก, แพ็กเกจ, คำสั่งซื้อ และตั้งค่าระบบ</p>
            ${points}
            ${sec("บัญชีผู้ใช้", "", `<dl class="mem-facts">${facts}</dl><div class="mem-actions">${btn("user-pass", "เปลี่ยนรหัสผ่าน", "key")}
                ${self ? "" : btn("user-make-user", "เปลี่ยนเป็นผู้ใช้ทั่วไป", "user")}</div>`)}
            ${self ? "" : sec("", "", `<div class="mem-actions">${btn("user-toggle", m.disabled ? "เปิดใช้งาน" : "ปิดใช้งาน", m.disabled ? "check" : "x")}
                ${btn("user-delete", "ลบผู้ใช้", "trash", "danger")}</div>`, "mem-danger")}</div>`);
        return;
    }
    const access = m.plan_managed ? "" : sec("สิทธิ์การเข้าใช้", btn("client-extend", m.expires_at ? "ต่ออายุ" : "ตั้งวันหมดอายุ", "clock"),
        `<p class="mem-line">${m.expires_at ? `${m.expired ? "หมดอายุแล้วเมื่อ" : "ใช้ได้ถึง"} <b>${esc(fmtFull(m.expires_at))}</b>${m.expired ? "" : ` · เหลือ ${left(m.expires_at)}`}`
            : "<b>ไม่จำกัด</b>"}</p>`);
    setHTML(el, `${head}<div class="mem-body">
        ${m.pending ? `<div class="notice mem-pending">${ic("alert")}<span>สมัครแล้ว รอแอดมินอนุมัติ · ยังเข้าสู่ระบบไม่ได้</span>
            <button class="btn sm primary" data-act="bo-approve" data-id="${m.id}">${ic("check")}อนุมัติ</button></div>` : ""}
        <dl class="mem-stats">
            <div><dt>Panel</dt><dd>${m.panels_running ? `${fmtN(m.panels_running)} ทำงาน / ` : ""}${fmtN(m.panels)}</dd></div>
            <div><dt>บัญชี</dt><dd>${fmtN(m.accounts)}${m.active_accounts ? ` · ${fmtN(m.active_accounts)} เล่นอยู่` : ""}</dd></div>
            <div><dt>แมตช์</dt><dd>${fmtN(m.matches || 0)}</dd></div>
        </dl>
        ${sec(m.plan_managed ? "แพ็กเกจของแต่ละ Panel" : "Panel", m.plan_managed ? btn("bo-plan", "จัดการแพ็กเกจ / ต่ออายุ", "package") : btn("client-panels", "จำนวน Panel", "layers"),
            `<div class="mem-plans" id="mem-plans"><div class="skeleton" style="height:56px"></div></div>`)}
        ${access}
        ${sec("ยศตัวแทน", btn("bo-agent", agentOn ? "เพิ่มวัน / ถอดยศ" : "ให้ยศตัวแทน", "crown"),
            `<p class="mem-line">${agentOn ? `ตัวแทน ใช้ได้ถึง <b>${esc(fmtFull(a.expires_at))}</b> · เหลือ ${left(a.expires_at)}`
                : a ? `หมดอายุเมื่อ ${esc(fmtFull(a.expires_at))}` : "ยังไม่เป็นตัวแทน"}</p>`)}
        ${points}
        ${sec("บัญชีผู้ใช้", "", `<dl class="mem-facts">${facts}</dl><div class="mem-actions">${btn("client-view", "ดูพื้นที่ของผู้ใช้", "eye")}
            ${m.plan_managed ? btn("client-panels", "จำนวน Panel", "layers") : ""}${btn("client-pass", "รหัสผ่านใหม่", "key")}${btn("user-make-admin", "เปลี่ยนเป็นผู้ดูแลระบบ", "shield")}</div>`)}
        ${sec("", "", `<div class="mem-actions">${m.pending ? "" : btn("client-toggle", m.disabled ? "เปิดใช้งาน" : "ปิดใช้งาน", m.disabled ? "check" : "x")}
            ${btn("client-delete", "ลบผู้ใช้", "trash", "danger")}</div>`, "mem-danger")}</div>`);
    updateTimers(el);
    // Panels du membre et leur forfait (même source que la fenêtre « แพ็กเกจ »)
    api("GET", `/api/admin/users/${m.id}/plans`).then(info => {
        const box = $("#mem-plans", el);
        if (!box || el.dataset.id !== m.id) return;
        const rows = info?.plans || [];
        setHTML(box, rows.length ? rows.map(x => {
            const p = x.plan, same = p && p.name === x.panel_name;
            const sub = p ? `${same ? "" : `${esc(p.name)} · `}${fmtN(p.accounts)} แอค · ${p.active ? `ถึง ${esc(fmtFull(p.expires_at))} (เหลือ ${left(p.expires_at)})` : "หมดอายุแล้ว"}`
                : m.plan_managed ? "ยังไม่มีแพ็กเกจ" : x.status === "expired" ? "หมดอายุ" : "";
            return `<div class="mem-pl"><div><b>${esc(x.panel_name)}</b>${sub ? `<small>${sub}</small>` : ""}</div>${x.running ? pill("ทำงาน", "green", "live-dot") : pill("หยุด")}</div>`;
        }).join("") : `<p class="mem-line">ยังไม่มี Panel</p>`);
        updateTimers(box);
    }).catch(() => { const box = $("#mem-plans", el); if (box) setHTML(box, `<p class="mem-line">โหลดรายการ Panel ไม่สำเร็จ</p>`); });
}
/** Après une action sur un membre : données relues (reload=false : déjà relues par l'appelant), liste et fiche ouverte
 *  redessinées ; un membre qui n'existe plus ferme sa fiche. */
FF.refreshMembers = async function (reload = true) {
    if (reload) await loadMembers();
    const bo = VIEWS.backoffice;
    if (S.view === "backoffice" && bo.tab === "members") bo.renderMembers();
    const mine = $("#mbr-mypts");
    if (mine) mine.textContent = fmtN(S.me.points || 0);
    const el = $("#mem-panel");
    if (!el) return;
    const m = findMember(el.dataset.id);
    if (m) renderMemberPanel(el, m); else closeModal(el.parentElement);
};
function adminNewModal() {
    const m = openModal(`${modalHead("เพิ่มผู้ดูแลระบบ")}
        <p class="muted" style="margin-top:0">ผู้ดูแลระบบจัดการได้ทุกอย่าง: Panel, บัญชี, สมาชิก, แพ็กเกจ, คำสั่งซื้อ และตั้งค่าระบบ</p>
        <form class="bo-form"><div class="bo-fields">
            <label>ชื่อผู้ใช้<input name="username" required minlength="3" maxlength="32" autocomplete="off"></label>
            <label>รหัสผ่าน<input name="password" type="password" required minlength="8" autocomplete="new-password"><span class="hint">อย่างน้อย 8 ตัวอักษร</span></label></div>
            <div class="modal-foot"><button type="button" class="btn" data-act="modal-close">ยกเลิก</button>
                <button class="btn primary" type="submit">${ic("plus")}สร้างผู้ดูแลระบบ</button></div></form>`);
    const f = $("form", m);
    f.username.focus();
    f.onsubmit = async e => {
        e.preventDefault();
        const r = await withSpinner(f.querySelector("[type=submit]"), () => act(() => api("POST", "/api/users",
            { username: f.username.value, password: f.password.value, role: "admin" }), "สร้างผู้ดูแลระบบแล้ว"));
        if (r) { closeModal(); FF.refreshMembers(); }
    };
}

const BO_TABS = [["home", "ภาพรวม", "grid"], ["members", "สมาชิก", "users"], ["packages", "แพ็กเกจ", "package"],
    ["codes", "โค้ด", "gift"], ["topups", "คำสั่งซื้อ", "receipt"], ["settings", "ตั้งค่าระบบ", "settings"]];
// ----- โค้ด (22/10) : forfait offert, échangé par un membre dans la page แพ็กเกจ (« มีโค้ด? »)
const CODE_FILTERS = [["all", "ทั้งหมด"], ["active", "ใช้ได้"], ["used", "มีคนใช้แล้ว"], ["done", "ใช้ครบ / หมดอายุ"]];
const CODE_STATUS = { active: ["ใช้ได้", "green"], used_up: ["ใช้ครบแล้ว", "blue"], expired: ["หมดอายุ", "amber"], agent_expired: ["ยศตัวแทนหมด", "amber"], no_package: ["แพ็กเกจถูกลบ", "red"] };
const fmtDay = ts => ts ? new Date(ts * 1000).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" }) : "ไม่หมดอายุ";
const codeUses = c => `${fmtN(c.used_count || 0)} / ${c.max_uses == null ? "ไม่จำกัด" : fmtN(c.max_uses)}`;
const codeMode = c => `<span class="tag ${c.premium ? "soft" : "muted"}">${c.premium ? "Premium" : "Normal"}</span>`;
VIEWS.backoffice = {
    mount(el) {
        this.setOpen = false;
        this.tab = BO_TABS.some(t => t[0] === lsGet("ffp.botab", "")) ? lsGet("ffp.botab", "") : "home";
        el.innerHTML = `<div id="bo-body"></div>`;
        this.renderTabs();
        this.show(this.tab);
    },
    /** Onglets dans le menu de l'espace d'administration (barre latérale, barre du bas) : onglet ouvert allumé,
     *  nombres à traiter (commandes, membres en attente), titre de la page. */
    renderTabs() {
        const b = S.adminBadges || {};
        const count = { topups: b.pending_topups, members: b.pending_users };
        const here = S.view === "backoffice";
        $$("[data-bo-tab]").forEach(el => {
            const on = here && el.dataset.boTab === this.tab;
            el.classList.toggle("active", on);
            if (on) el.setAttribute("aria-current", "page"); else el.removeAttribute("aria-current");
        });
        for (const [k] of BO_TABS) {     // menu latéral et barre du bas (mobile)
            $$(`[data-count="bo-${k}"]`).forEach(el => { el.textContent = count[k] ? fmtN(count[k]) : ""; el.classList.toggle("alert", !!count[k]); });
        }
        $("#bottom-nav [data-more]")?.classList.toggle("active", here && (S.moreItems || []).some(n => n[6] === this.tab));
        const t = BO_TABS.find(x => x[0] === this.tab);
        if (here && t) $("#page-title").innerHTML = `<span class="t-long">หลังบ้าน · ${t[1]}</span><span class="t-short">${t[1]}</span>`;
        syncAdminNav();      // téléphone : rubrique de ตั้งค่าระบบ dans le tiroir, pastille du speed dial
    },
    async show(tab) {
        if (this.dirty && tab !== this.tab && !await confirmBox("มีการตั้งค่าที่ยังไม่บันทึก ต้องการทิ้งการแก้ไขหรือไม่?", { ok: "ทิ้งการแก้ไข", danger: true })) return;
        this.dirty = false;
        if (!BO_TABS.some(t => t[0] === tab)) tab = "home";     // onglet retiré (ancien « ประวัติแต้ม »…)
        if (tab !== this.tab) this.setOpen = false;
        this.tab = tab;
        lsSet("ffp.botab", tab);
        this.renderTabs();
        const body = $("#bo-body");
        body.innerHTML = `<div class="skeleton"></div>`;
        await this[tab]?.(body);
    },
    async reloadBadges() { await loadAdminBadges(); this.renderTabs(); },

    // ----- ภาพรวม : 4 chiffres (คำสั่งซื้อทั้งหมด, สมาชิกทั้งหมด, สมาชิกสมัครใหม่, ยอดขาย) et leur graphique, par jour /
    // mois / année, en remontant dans le temps (20/10 : plus les listes « รอตรวจ » ici, leurs nombres restent sur les onglets)
    async home(body) {
        const unit0 = lsGet("ffp.bostat", "day");
        const st = this.stat || (this.stat = { unit: STAT_UNITS.some(u => u[0] === unit0) ? unit0 : "day", y: 0, m: 0, metric: "sales", table: false });
        let box = $("#bo-stats", body);
        if (!box) {
            body.innerHTML = `<div id="bo-freeze"></div><div id="bo-stats" class="bo-stats"><div class="skeleton" style="height:420px"></div></div>`;
            box = $("#bo-stats", body);
        }
        this.freezeCard($("#bo-freeze", body));
        box.classList.add("stale");      // la vue d'avant reste affichée (atténuée) pendant le chargement
        const r = await act(() => api("GET", `/api/admin/stats?unit=${st.unit}${st.y ? `&y=${st.y}&m=${st.m}` : ""}`));
        if (!box.isConnected || this.tab !== "home") return;
        box.classList.remove("stale");
        if (!r) return;
        st.y = r.y;
        st.m = r.m;
        this.statData = r;
        renderStats(box, r, st, () => this.home(body));
    },

    // « ปิดอัพเดทระบบ » (22/10) : page de fermeture des membres (l'équipe garde tout) et, au choix, « หยุดเวลาเช่า » en même
    // temps ; un arrêt du temps seul (sans fermeture, ancienne carte) reste affiché et se reprend ici
    async freezeCard(el) {
        if (!el) return;
        const r = await act(() => api("GET", "/api/admin/maintenance"));
        if (!r || !el.isConnected) return;
        this.maint = r;
        const rent = r.rent || {};
        const rentLine = rent.frozen ? `หยุดเวลาเช่าอยู่${rent.panels ? ` · Panel ลูกค้า ${fmtN(rent.panels)} Panel จะเริ่มเองเมื่อเดินเวลาต่อ` : ""}`
            : "เวลาเช่าของลูกค้าเดินตามปกติ";
        el.innerHTML = r.enabled
            ? `<div class="banner srv-banner lvl-amber maint-on">${ic("tool", "lg")}<div><b>ปิดอัพเดทระบบอยู่</b>
                <span>ตั้งแต่ ${esc(fmtDT(r.since))} (ผ่านมา ${esc(fmtDur(Math.max(0, serverNow() - (r.since || serverNow()))))}) · ลูกค้าเห็นหน้าปิดปรับปรุง แอดมินใช้งานได้ตามปกติ · ${rentLine}</span></div>
                <span class="spacer"></span><div class="maint-card-actions"><button class="btn" data-act="maint-preview">${ic("eye")}ดูหน้าที่ลูกค้าเห็น</button>
                <button class="btn primary" data-act="bo-maint-off">${ic("play")}เปิดระบบ</button></div></div>`
            : rent.frozen
            ? `<div class="banner srv-banner lvl-amber">${ic("clock", "lg")}<div><b>หยุดเวลาเช่าอยู่</b>
                <span>ตั้งแต่ ${esc(fmtDT(rent.since))} · ผ่านมา ${esc(fmtDur(rent.elapsed_s))} · วันเช่าของลูกค้าไม่ลด ไม่มีแพ็กเกจหมดอายุ · Panel ลูกค้าที่หยุดไว้ ${fmtN(rent.panels)} Panel จะเริ่มเองเมื่อเดินเวลาต่อ · เว็บเปิดให้ลูกค้าใช้งานตามปกติ</span></div>
                <span class="spacer"></span><div class="maint-card-actions"><button class="btn" data-act="bo-maint-on">${ic("tool")}ปิดอัพเดทระบบ</button>
                <button class="btn primary" data-act="bo-rent-resume">${ic("play")}เดินเวลาต่อ</button></div></div>`
            : `<div class="banner srv-banner">${ic("tool", "lg")}<div><b>ปิดอัพเดทระบบ</b>
                <span>ลูกค้าจะเห็นหน้าปิดปรับปรุงแทนเว็บ แอดมินยังเข้าหลังบ้านได้ตามปกติ · เลือกหยุดเวลาเช่าไปพร้อมกันได้ วันหมดอายุจะเลื่อนออกไปเท่าเวลาที่ปิด</span></div>
                <span class="spacer"></span><button class="btn" data-act="bo-maint-on">${ic("tool")}ปิดอัพเดทระบบ</button></div>`;
    },

    // ----- สมาชิก
    // ----- สมาชิก (22/10 : les pages « ผู้ใช้ » et « สมาชิก » réunies) : tous les comptes du site dans une liste —
    // membres inscrits, anciens accès, ผู้ดูแลระบบ — filtres avec leur nombre, recherche, tri ; une ligne ouverte = fiche
    // du membre (memberPanel) avec tout ce qu'on peut faire pour lui
    async members(body) {
        this.mf = MEMBER_FILTERS.some(f => f[0] === this.mf) ? this.mf : lsGet("ffp.mfilter", "all");
        this.msort = MEMBER_SORTS.some(s => s[0] === this.msort) ? this.msort : lsGet("ffp.msort", "new");
        if (!MEMBER_SORTS.some(s => s[0] === this.msort)) this.msort = "new";
        this.mcap = MEMBER_PAGE;
        body.innerHTML = `
            <div class="mbr-head">
                <div class="seg" id="mbr-filter" role="group" aria-label="ตัวกรองสมาชิก"></div>
                <button type="button" class="btn sm dd-btn d-filter-dd mbr-filter-dd" id="mbr-filter-dd" data-dd="member-filter" data-dd-align="start" aria-haspopup="menu" aria-expanded="false"></button>
            </div>
            <div class="mbr-tools">
                <div class="search">${ic("search")}<input id="bo-q" type="search" placeholder="ค้นหาชื่อผู้ใช้หรือช่องทางติดต่อ" aria-label="ค้นหาสมาชิก" value="${esc(this.q || "")}"></div>
                <label class="mbr-sort"><span>เรียงตาม</span><select id="mbr-sort">${MEMBER_SORTS.map(([k, l]) =>
                    `<option value="${k}"${k === this.msort ? " selected" : ""}>${k === "points" ? `${esc(ptsName())}มากสุด` : l}</option>`).join("")}</select></label>
                <span class="spacer"></span>
                <button class="btn" data-act="bo-points" data-id="${S.me.id}" data-name="${esc(S.me.username)}">${ic("coin")}${esc(ptsName())}ของฉัน · <span id="mbr-mypts">${fmtN(S.me.points || 0)}</span></button>
                <button class="btn primary" data-act="bo-admin-new">${ic("plus")}เพิ่มผู้ดูแลระบบ</button>
            </div>
            <div id="mbr-list"><div class="skeleton" style="height:320px"></div></div>`;
        const q = $("#bo-q", body);
        q.oninput = debounce(() => { this.q = q.value; this.mcap = MEMBER_PAGE; this.renderMembers(); }, 200);
        $("#mbr-sort", body).onchange = e => { this.msort = e.target.value; lsSet("ffp.msort", this.msort); this.renderMembers(); };
        // une ligne (hors de ses boutons) ouvre la fiche du membre
        $("#mbr-list", body).onclick = e => {
            if (e.target.closest("button, a, input, select, label")) return;
            const tr = e.target.closest("tr[data-member]");
            if (tr) memberPanel(tr.dataset.member);
        };
        await loadMembers();
        if (this.tab === "members") this.renderMembers();
    },
    renderMembers() {
        const box = $("#mbr-list");
        if (!box) return;
        const all = memberRows();
        const filters = memberFilters(all, this.mf);
        if (!filters.some(f => f[0] === this.mf)) this.mf = "all";
        const count = f => all.filter(f[2]).length;
        setHTML($("#mbr-filter"), filters.map(f => `<button type="button" data-act="member-filter" data-f="${f[0]}" class="${f[0] === this.mf ? "active" : ""}"
            aria-pressed="${f[0] === this.mf}">${f[1]}<span class="n">${fmtN(count(f))}</span></button>`).join(""));
        const cur = filters.find(f => f[0] === this.mf), dd = $("#mbr-filter-dd");
        setHTML(dd, `<span>${cur[1]}</span><span class="n">${fmtN(count(cur))}</span>${ic("chevron")}`);
        dd.setAttribute("aria-label", `ตัวกรองสมาชิก: ${cur[1]} (${count(cur)})`);
        const q = (this.q || "").trim().toLowerCase();
        const shown = all.filter(m => cur[2](m) && (!q || m.username.toLowerCase().includes(q) || (m.contact || "").toLowerCase().includes(q)));
        const sort = MEMBER_SORTS.find(s => s[0] === this.msort) || MEMBER_SORTS[0];
        shown.sort((a, b) => (b.pending ? 1 : 0) - (a.pending ? 1 : 0) || sort[2](a, b));       // รออนุมัติ toujours en tête
        if (!shown.length) {
            setHTML(box, q || this.mf !== "all"
                ? `<div class="empty">${ic("search")}<span>ไม่พบสมาชิกที่ตรงกับ${q ? "คำค้นหา" : "ตัวกรองนี้"}</span><button class="btn sm" data-act="member-clear">${ic("x")}ล้างตัวกรอง</button></div>`
                : empty("users", "ยังไม่มีสมาชิก · ลูกค้าสมัครสมาชิกเองได้ที่หน้าเข้าสู่ระบบ"));
            return;
        }
        const rows = shown.slice(0, this.mcap || MEMBER_PAGE);
        setHTML(box, `<div class="table-wrap"><table class="rtable bo-members mbr-table"><thead><tr><th>สมาชิก</th><th>สถานะ</th><th>แพ็กเกจ</th>
            <th class="num">${esc(ptsName())}</th><th class="num">Panel</th><th class="num">บัญชี</th><th><span class="sr-only">จัดการ</span></th></tr></thead>
            <tbody>${rows.map(memberRowHTML).join("")}</tbody></table></div>
            <div class="mbr-foot"><span class="muted">แสดง ${fmtN(rows.length)} จาก ${fmtN(shown.length)} คน</span>
                ${shown.length > rows.length ? `<button class="btn sm" data-act="member-more">${ic("down")}แสดงเพิ่ม</button>` : ""}</div>`);
        updateTimers(box);
    },

    // ----- แพ็กเกจ
    async packages(body) {
        const list = await act(() => api("GET", "/api/admin/packages"));
        if (!list || this.tab !== "packages") return;
        this.pkgs = list;
        body.innerHTML = `
            <div class="btn-row" style="margin-bottom:14px"><p class="hint" style="margin:0;flex:1 1 300px">ราคา = บาทต่อ 1 แอค ต่อ 1 รอบเวลา · ลูกค้าชำระเงินแล้วได้แพ็กเกจทันที · ซื้อใหม่ได้ Panel เพิ่ม · ต่ออายุต่อจากเวลาที่เหลือ · แก้จุดเด่นบนการ์ดและตั้งราคาตัวแทนได้ที่ปุ่ม แก้ไข</p>
                <button class="btn primary" data-act="bo-pkg-edit">${ic("plus")}เพิ่มแพ็กเกจ</button></div>
            ${list.length ? `<div class="pkg-admin">${list.map(p => `<div class="pkg-row ${p.active ? "" : "off"}">
                <div style="min-width:0"><b>${esc(p.name)} ${p.badge ? `<span class="tag soft">${esc(p.badge)}</span>` : ""} ${p.active ? "" : `<span class="tag muted">ปิดขาย</span>`}</b><small>${esc(p.description || "")}</small></div>
                <div><small>ราคา</small><span class="v">฿${fmtN(p.price)}</span> <small style="display:inline">/แอค/${esc(hoursText(p.period_hours))}</small>
                    ${p.agent_price != null ? `<small class="pkg-agent-adm">${ic("crown")}ตัวแทน ฿${fmtN(p.agent_price)}</small>` : ""}</div>
                <div><small>แมตช์ต่อแอค</small><span class="v">${p.max_parallel === 0 ? "ไม่จำกัด" : fmtN(p.max_parallel)}</span></div>
                <div><small>รอบการเล่น</small><span class="v sm">${esc(cycleText(p) || "ไม่จำกัด")}</span></div>
                <div><small>ใช้งานอยู่</small><span class="v">${fmtN(p.in_use)}</span> <small style="display:inline">คน</small></div>
                <div class="btn-row" style="justify-content:flex-end">
                    <button class="btn sm" data-act="bo-pkg-edit" data-id="${p._id}">${ic("sliders")}แก้ไข</button>
                    <button class="btn sm" data-act="bo-pkg-toggle" data-id="${p._id}">${p.active ? "ปิดขาย" : "เปิดขาย"}</button>
                    <button class="btn icon sm danger" data-act="bo-pkg-del" data-id="${p._id}" title="ลบแพ็กเกจ">${ic("trash")}</button></div>
            </div>`).join("")}</div>` : empty("package", "ยังไม่มีแพ็กเกจ")}`;
    },

    // ----- โค้ด : création en série (modale), filtres avec leur nombre, recherche, sélection pour copier ou supprimer
    async codes(body) {
        const r = await act(() => api("GET", "/api/admin/codes"));
        if (!r || this.tab !== "codes") return;
        this.codeData = r;
        const ids = new Set(r.codes.map(c => c._id));
        this.csel = new Set([...(this.csel || [])].filter(id => ids.has(id)));
        if (!CODE_FILTERS.some(f => f[0] === this.cf)) this.cf = "all";
        body.innerHTML = `${this.agentProductsHTML()}
            <div class="btn-row" style="margin-bottom:14px"><p class="hint" style="margin:0;flex:1 1 300px">ลูกค้าใส่โค้ดที่หน้า “แพ็กเกจ” แล้วได้แพ็กเกจตามโค้ดทันที (ได้ Panel ใหม่ เหมือนซื้อ) · สมาชิก 1 คนใช้โค้ดได้ 1 โค้ดเท่านั้น · ลบโค้ดแล้ว แพ็กเกจที่ลูกค้าได้ไปแล้วยังอยู่</p>
                <button class="btn primary" data-act="bo-code-new">${ic("plus")}สร้างโค้ด</button></div>
            <div class="mbr-tools code-tools">
                <div class="seg" id="code-filter" role="group" aria-label="ตัวกรองโค้ด"></div>
                <div class="search">${ic("search")}<input id="code-q" type="search" placeholder="ค้นหาโค้ด แพ็กเกจ หมายเหตุ หรือผู้ใช้" aria-label="ค้นหาโค้ด" value="${esc(this.cq || "")}"></div>
            </div>
            <div id="code-bulk"></div>
            <div id="code-list"></div>`;
        const q = $("#code-q", body);
        q.oninput = debounce(() => { this.cq = q.value; this.renderCodes(); }, 150);
        $("#code-list", body).onchange = e => {
            const id = e.target.dataset?.csel;
            if (!id) return;
            if (id === "all") this.shownCodes().forEach(c => e.target.checked ? this.csel.add(c._id) : this.csel.delete(c._id));
            else e.target.checked ? this.csel.add(id) : this.csel.delete(id);
            this.renderCodes();
        };
        this.renderCodes();
    },
    /** สินค้าโค้ดสำหรับตัวแทน (27/10) : ce que les ตัวแทน achètent à la page แพ็กเกจ pour revendre, avec les codes
     *  déjà vendus / utilisés de chacun. */
    agentProductsHTML() {
        const list = this.codeData?.products || [], codes = this.codeData?.codes || [];
        const rows = list.map(p => {
            const sold = codes.filter(c => c.product_id === p._id), used = sold.filter(c => c.used_count).length;
            return `<div class="pkg-row ${p.active ? "" : "off"}">
                <div style="min-width:0"><b>${esc(p.name)} ${p.active ? "" : `<span class="tag muted">ปิดขาย</span>`}</b>
                    <small>${p.package_name ? `${p.premium ? "Premium" : "Normal"} · ${esc(p.package_name)}` : "แพ็กเกจถูกลบไปแล้ว"} · ${fmtN(p.accounts)} แอค · ${esc(hoursText(p.hours))}</small></div>
                <div><small>ราคาต่อโค้ด</small><span class="v">฿${fmtN(p.price)}</span></div>
                <div><small>ตัวแทนซื้อไป</small><span class="v">${fmtN(sold.length)}</span> <small style="display:inline">โค้ด</small></div>
                <div><small>ลูกค้าใช้แล้ว</small><span class="v">${fmtN(used)}</span> <small style="display:inline">โค้ด</small></div>
                <div><small>ยังไม่ถูกใช้</small><span class="v">${fmtN(sold.length - used)}</span> <small style="display:inline">โค้ด</small></div>
                <div class="btn-row" style="justify-content:flex-end">
                    <button class="btn sm" data-act="bo-acode-edit" data-id="${p._id}">${ic("sliders")}แก้ไข</button>
                    <button class="btn sm" data-act="bo-acode-toggle" data-id="${p._id}">${p.active ? "ปิดขาย" : "เปิดขาย"}</button>
                    <button class="btn icon sm danger" data-act="bo-acode-del" data-id="${p._id}" title="ลบสินค้าโค้ด" aria-label="ลบสินค้าโค้ด ${esc(p.name)}">${ic("trash")}</button></div>
            </div>`;
        }).join("");
        return `<div class="card ag-products"><div class="card-head"><h3>${ic("crown")}สินค้าโค้ดสำหรับตัวแทน</h3><span class="spacer"></span>
                <button class="btn primary sm" data-act="bo-acode-edit">${ic("plus")}เพิ่มสินค้าโค้ด</button></div>
            <p class="hint">ตัวแทนที่ยศยังไม่หมดอายุซื้อโค้ดเหล่านี้ได้ที่หน้า “แพ็กเกจ” (จ่ายด้วยพ้อยหรือช่องทางปกติ ได้โค้ดทันที) แล้วนำไปขายต่อ
                · 1 โค้ดใช้ได้ลูกค้า 1 คน และไม่นับสิทธิ์ “1 คนใช้โค้ดได้ 1 โค้ด” ของโค้ดแจก · โค้ดใช้ได้ตลอดที่ยศของตัวแทนที่ซื้อยังไม่หมดอายุ (ยศหมด = ใช้ไม่ได้ ต่ออายุยศแล้วใช้ได้อีก)
                · โค้ดที่ตัวแทนซื้ออยู่ในรายการด้านล่าง (หมายเหตุ “ตัวแทน ชื่อ”)</p>
            ${list.length ? `<div class="pkg-admin ag-pkg-rows">${rows}</div>` : empty("gift", "ยังไม่มีสินค้าโค้ด กด “เพิ่มสินค้าโค้ด” เพื่อเริ่ม")}</div>`;
    },
    /** Codes du filtre et de la recherche (code tapé avec ou sans tirets, forfait, หมายเหตุ, membre qui l'a utilisé). */
    shownCodes() {
        const q = (this.cq || "").trim().toUpperCase(), qk = q.replace(/[^A-Z0-9]/g, "");
        return (this.codeData?.codes || []).filter(c => {
            if (this.cf === "active" && c.status !== "active") return false;
            if (this.cf === "used" && !c.used_count) return false;
            if (this.cf === "done" && c.status === "active") return false;
            return !q || (qk && c._id.includes(qk))
                || [c.package_name, c.note, ...(c.used || []).map(u => u.username)].some(t => String(t || "").toUpperCase().includes(q));
        });
    },
    renderCodes() {
        const box = $("#code-list");
        if (!box) return;
        const all = this.codeData?.codes || [], list = this.shownCodes();
        const count = { all: all.length, active: all.filter(c => c.status === "active").length,
            used: all.filter(c => c.used_count).length, done: all.filter(c => c.status !== "active").length };
        setHTML($("#code-filter"), CODE_FILTERS.map(([k, l]) => `<button type="button" data-code-f="${k}" class="${k === this.cf ? "active" : ""}" aria-pressed="${k === this.cf}">${l}<span class="n">${fmtN(count[k])}</span></button>`).join(""));
        $$("[data-code-f]").forEach(b => b.onclick = () => { this.cf = b.dataset.codeF; this.renderCodes(); });
        const n = this.csel.size;
        setHTML($("#code-bulk"), n ? `<div class="bulkbar"><b>เลือกแล้ว ${fmtN(n)} โค้ด</b>
            <button class="btn sm" data-act="bo-codes-copy">${ic("copy")}คัดลอกโค้ดที่เลือก</button>
            <button class="btn sm danger" data-act="bo-codes-del">${ic("trash")}ลบที่เลือก</button>
            <span class="spacer"></span><button class="btn sm ghost" data-act="bo-codes-clear">ยกเลิก</button></div>` : "");
        if (!list.length) {
            setHTML(box, `<div class="card">${all.length ? empty("search", "ไม่พบโค้ดที่ตรงกับตัวกรอง") : empty("gift", "ยังไม่มีโค้ด กด “สร้างโค้ด” เพื่อเริ่ม")}</div>`);
            return;
        }
        const allSel = list.every(c => this.csel.has(c._id));
        setHTML(box, `<div class="table-wrap"><table class="rtable code-table"><thead><tr>
            <th class="sel"><input type="checkbox" data-csel="all" aria-label="เลือกทั้งหมดที่แสดง"${allSel ? " checked" : ""}></th>
            <th>โค้ด</th><th>แพ็กเกจ</th><th class="num">สล็อต</th><th>เวลา</th><th class="num">ใช้แล้ว</th><th>หมดอายุ</th><th>สถานะ</th><th></th></tr></thead>
            <tbody>${list.map(c => {
                const [label, color] = CODE_STATUS[c.status] || [c.status, ""];
                return `<tr${this.csel.has(c._id) ? ` class="sel-row"` : ""}>
                <td class="sel" data-label=""><input type="checkbox" data-csel="${c._id}" aria-label="เลือกโค้ด ${esc(c.code)}"${this.csel.has(c._id) ? " checked" : ""}></td>
                <td data-label="โค้ด" class="cell-main"><div class="code-cell"><code class="code-v">${esc(c.code)}</code>
                    <button type="button" class="btn icon sm ghost" data-act="bo-code-copy" data-code="${esc(c.code)}" title="คัดลอกโค้ด" aria-label="คัดลอกโค้ด ${esc(c.code)}">${ic("copy")}</button></div>
                    ${c.note ? `<small class="code-note">${esc(c.note)}</small>` : ""}</td>
                <td data-label="แพ็กเกจ"><div class="code-pkg">${codeMode(c)}<span>${esc(c.package_name)}</span></div></td>
                <td data-label="สล็อต" class="num">${fmtN(c.accounts)} แอค</td>
                <td data-label="เวลา">${esc(hoursText(c.hours))}</td>
                <td data-label="ใช้แล้ว" class="num">${c.used_count ? `<button type="button" class="btn sm ghost code-uses" data-act="bo-code-users" data-id="${c._id}" title="ดูว่าใครใช้โค้ดนี้">${codeUses(c)} คน</button>` : `${codeUses(c)} คน`}</td>
                <td data-label="หมดอายุ">${esc(c.resale ? "ตามยศตัวแทน" : fmtDay(c.expires_at))}</td>
                <td data-label="สถานะ">${pill(label, color)}</td>
                <td data-label=""><button type="button" class="btn icon sm danger" data-act="bo-code-del" data-id="${c._id}" title="ลบโค้ดนี้" aria-label="ลบโค้ด ${esc(c.code)}">${ic("trash")}</button></td></tr>`;
            }).join("")}</tbody></table></div>`);
    },
    async deleteCodes(ids) {
        const codes = (this.codeData?.codes || []).filter(c => ids.includes(c._id));
        if (!codes.length) return;
        const used = codes.filter(c => c.used_count).length;
        const what = codes.length === 1 ? `โค้ด ${codes[0].code}` : `${fmtN(codes.length)} โค้ด`;
        if (!await confirmBox(`ลบ${what} ถาวร? ลูกค้าจะใช้โค้ดนี้ไม่ได้อีก${used ? ` · แพ็กเกจที่ลูกค้าได้ไปแล้ว (${fmtN(used)} โค้ดมีคนใช้) ยังอยู่ตามเดิม` : ""}`, { danger: true, ok: "ลบ" })) return;
        const r = await act(() => api("POST", "/api/admin/codes/delete", { ids: codes.map(c => c._id) }), x => `ลบแล้ว ${fmtN(x.deleted)} โค้ด`);
        if (r) { codes.forEach(c => this.csel.delete(c._id)); this.show("codes"); }
    },

    // ----- คำสั่งซื้อ
    async topups(body) {
        const status = this.tpStatus ?? "pending";
        const r = await act(() => api("GET", `/api/admin/topups?limit=200${status ? `&status=${status}` : ""}`));
        if (!r || this.tab !== "topups") return;
        const F = [["pending", "รอตรวจ"], ["tmn", "รอชำระ (วอลเล็ท)"], ["approved", "สำเร็จ"], ["rejected", "ไม่ผ่าน"], ["", "ทั้งหมด"]];
        const un = r.unmatched || [];
        body.innerHTML = `${un.length ? `<div class="card tmn-unmatched"><div class="card-head"><h3>${ic("alert")} เงินเข้าวอลเล็ทที่จับคู่ไม่ได้</h3>
                <span class="hint">ยอดหรือรหัสคำสั่งซื้อไม่ตรงกับคำสั่งซื้อไหน ตรวจว่าเป็นของใคร แล้วอนุมัติคำสั่งซื้อของลูกค้า หรือกำหนดแพ็กเกจให้ที่แท็บ “สมาชิก” จากนั้นกด “จัดการแล้ว”</span></div>
                <div class="table-wrap"><table class="rtable"><thead><tr><th>เวลา</th><th class="num">จำนวนเงิน</th><th>โอนจาก</th><th>ผู้โอน</th><th>ข้อความ</th><th></th></tr></thead><tbody>
                ${un.map(p => `<tr><td data-label="เวลา">${esc(fmtDT(p.paid_at))}</td><td data-label="จำนวนเงิน" class="num"><b>${fmtSatang(p.amount_satang)}</b></td>
                    <td data-label="โอนจาก">${p.source === "bank" ? pill("ธนาคาร", "blue") : p.source === "wallet" ? pill("วอลเล็ท", "green") : "—"}</td>
                    <td data-label="ผู้โอน"><div>${p.sender_name ? `<b>${esc(p.sender_name)}</b>`
                        : p.member_guess ? `<span title="เบอร์นี้เคยจ่ายคำสั่งซื้อของสมาชิกคนนี้">น่าจะเป็นสมาชิก <b>${esc(p.member_guess)}</b></span>`
                        : `<span class="faint">ไม่มีชื่อ (TrueMoney ไม่ส่งชื่อมา)</span>`}${p.sender_mobile ? `<div class="hint">${esc(p.sender_mobile)}</div>` : ""}</div></td>
                    <td data-label="ข้อความ">${esc(p.message || "—")}</td>
                    <td data-label=""><div class="btn-row" style="justify-content:flex-end"><button class="btn sm" data-act="bo-pay-resolve" data-id="${esc(p.id)}">${ic("check")}จัดการแล้ว</button></div></td></tr>`).join("")}
                </tbody></table></div></div>` : ""}
            <div class="seg">${F.map(([k, l]) => `<button data-tp-st="${k}" class="${k === status ? "active" : ""}">${l}${k === "pending" && r.pending ? `<span class="n">${fmtN(r.pending)}</span>` : ""}</button>`).join("")}</div>
            ${r.items.length ? topupRows(r.items, false) : empty("check", status === "pending" ? "ไม่มีคำสั่งซื้อรอตรวจ" : "ไม่มีคำสั่งซื้อ")}`;
        $$("[data-tp-st]", body).forEach(b => b.onclick = () => { this.tpStatus = b.dataset.tpSt; this.topups(body); });
    },

    // ----- ตั้งค่าระบบ : rubriques en trois groupes, une seule affichée à la fois (sur mobile : la liste, puis la
    // rubrique ouverte). Un seul formulaire pour toutes, enregistré d'un coup depuis la barre « บันทึก ».
    async settings(body) {
        const s = await act(() => api("GET", "/api/admin/settings"));
        if (!s || this.tab !== "settings") return;
        this.settingsData = s;
        if (this.focusCat) {        // venu d'un autre écran : « ไปตั้งค่า » d'un Panel de client, page « เซิร์ฟเวอร์ »
            this.setCat = this.focusCat;
            this.setOpen = true;
            this.focusCat = null;
        }
        const known = k => SET_CATS.some(c => c.key === k);
        if (!known(this.setCat)) this.setCat = known(lsGet("ffp.boset", "")) ? lsGet("ffp.boset", "") : SET_CATS[0].key;
        body.innerHTML = settingsPage(s, this.setCat, !!this.setOpen);
        bindSettings($("#bo-settings", body), this, body);
    },
};

// ---------- ภาพรวม : chiffres et graphique (GET /api/admin/stats) ----------
// [clé, libellé, icône, format] — l'ordre des tuiles ; cliquer une tuile met son chiffre dans le graphique
const STAT_METRICS = [["orders", "คำสั่งซื้อทั้งหมด", "receipt", v => fmtN(v)], ["members_total", "สมาชิกทั้งหมด", "users", v => fmtN(v)],
    ["members_new", "สมาชิกสมัครใหม่", "userplus", v => fmtN(v)], ["sales", "ยอดขาย", "coin", v => `฿${fmtN(v)}`]];
const STAT_UNITS = [["day", "รายวัน"], ["month", "รายเดือน"], ["year", "รายปี"]];
const STAT_PREV = { day: "เดือนก่อน", month: "ปีก่อน", year: "5 ปีก่อนหน้า" };
const thMonth = (y, m, month = "long") => new Date(y, m - 1, 1).toLocaleDateString("th-TH", { month, year: "numeric" });
const thYear = y => String(y + 543);          // พ.ศ. sans le préfixe « พ.ศ. » de toLocaleDateString
const statPeriod = r => r.unit === "day" ? thMonth(r.y, r.m) : r.unit === "month" ? `ปี ${thYear(r.y)}` : `${thYear(r.y - 4)} – ${thYear(r.y)}`;
/** Nom d'une case : court sous l'axe (« 20 », « ต.ค. », « 2569 »), complet dans la bulle et le tableau. */
function statLabel(b, unit, full = false) {
    if (unit === "day") return full ? new Date(b.y, b.m - 1, b.d).toLocaleDateString("th-TH", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : String(b.d);
    if (unit === "month") return full ? thMonth(b.y, b.m) : new Date(b.y, b.m - 1, 1).toLocaleDateString("th-TH", { month: "short" });
    return full ? `ปี ${thYear(b.y)}` : thYear(b.y);
}
/** Graduations rondes de l'axe (0, 50, 100… ; 1, 2… pour des nombres entiers de petite taille). */
function niceTicks(max, ints) {
    if (!(max > 0)) return [0];
    const raw = max / 4, mag = 10 ** Math.floor(Math.log10(raw)), f = raw / mag;
    let step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
    if (ints) step = Math.max(1, Math.ceil(step));
    const out = [];
    for (let v = 0; v < max + step; v += step) out.push(Math.round(v * 100) / 100);
    return out;
}
/** Graduation de l'axe : toutes au même format (« 2.5K … 10K » dès que l'axe atteint 10 000). */
const compactNum = (v, compact) => !compact ? fmtN(v) : v >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${+(v / 1e3).toFixed(1)}K` : fmtN(v);
/** Tuiles, barre des filtres (jour / mois / année, avant / après) et carte du graphique ou du tableau. */
function renderStats(box, r, st, reload) {
    const latest = !r.has_next;
    const tile = ([k, label, icon, fmt]) => {
        const v = r.totals[k], prev = r.prev[k], sel = st.metric === k;
        let delta;
        if (k === "members_total") delta = `<span class="kpi-delta flat">${latest ? "ทั้งหมดตอนนี้" : "ณ สิ้นช่วงนี้"}</span>`;
        else if (!prev) delta = `<span class="kpi-delta flat">${STAT_PREV[r.unit]}: ${fmt(prev || 0)}</span>`;
        else {
            const pct = Math.round((v - prev) / prev * 100);
            delta = pct === 0 ? `<span class="kpi-delta flat">เท่ากับ${STAT_PREV[r.unit]}</span>`
                : `<span class="kpi-delta ${pct > 0 ? "up" : "down"}">${pct > 0 ? "▲" : "▼"} ${fmtN(Math.abs(pct))}% จาก${STAT_PREV[r.unit]}</span>`;
        }
        return `<button type="button" class="bo-kpi stat-kpi${sel ? " sel" : ""}" data-stat-metric="${k}" aria-pressed="${sel}" title="ดูกราฟ${label}">
            <small>${ic(icon)}${label}</small><span class="stat-v">${fmt(v)}</span>${delta}</button>`;
    };
    const m = STAT_METRICS.find(x => x[0] === st.metric) || STAT_METRICS[3];
    const unitName = STAT_UNITS.find(u => u[0] === r.unit)[1];
    setHTML(box, `<div class="stat-bar">
            <div class="seg stat-units" role="group" aria-label="ดูแบบ">${STAT_UNITS.map(([u, l]) =>
                `<button type="button" data-stat-unit="${u}" class="${r.unit === u ? "active" : ""}" aria-pressed="${r.unit === u}">${l}</button>`).join("")}</div>
            <div class="stat-nav"><button type="button" class="btn icon sm" data-stat-step="-1" aria-label="ช่วงก่อนหน้า" title="ช่วงก่อนหน้า">${ic("chevron")}</button>
                <b class="stat-period" aria-live="polite">${esc(statPeriod(r))}</b>
                <button type="button" class="btn icon sm" data-stat-step="1" aria-label="ช่วงถัดไป" title="ช่วงถัดไป" ${r.has_next ? "" : "disabled"}>${ic("chevron")}</button>
                ${latest ? "" : `<button type="button" class="btn sm ghost" data-stat-step="0">ล่าสุด</button>`}</div>
        </div>
        <div class="bo-kpis stat-kpis">${STAT_METRICS.map(tile).join("")}</div>
        <div class="card stat-card"><div class="card-head"><h3>${esc(m[1])}${unitName}${m[0] === "sales" ? " (บาท)" : ""}</h3>
                <span class="hint">${esc(statPeriod(r))}</span><span class="spacer"></span>
                <div class="seg seg-2 stat-view" role="group" aria-label="รูปแบบ"><button type="button" data-stat-view="chart" class="${st.table ? "" : "active"}" aria-pressed="${!st.table}">กราฟ</button>
                    <button type="button" data-stat-view="table" class="${st.table ? "active" : ""}" aria-pressed="${st.table}">ตาราง</button></div></div>
            ${st.table ? statTableHTML(r) : `<div class="stat-chart"></div>`}</div>`);
    const chart = $(".stat-chart", box);
    if (chart) drawStatChart(chart, r, st);
    box.onclick = e => {
        const u = e.target.closest("[data-stat-unit]"), stp = e.target.closest("[data-stat-step]");
        const met = e.target.closest("[data-stat-metric]"), view = e.target.closest("[data-stat-view]");
        if (u && u.dataset.statUnit !== r.unit) {
            st.unit = u.dataset.statUnit;
            st.y = 0;                        // nouvelle échelle : la période en cours
            lsSet("ffp.bostat", st.unit);
            reload();
        } else if (stp && !stp.disabled) {
            const d = Number(stp.dataset.statStep);
            if (!d) st.y = 0;
            else if (r.unit === "day") { const k = r.y * 12 + (r.m - 1) + d; st.y = Math.floor(k / 12); st.m = k % 12 + 1; }
            else st.y = r.y + d * (r.unit === "year" ? 5 : 1);
            reload();
        } else if (met) {
            st.metric = met.dataset.statMetric;
            renderStats(box, r, st, reload);
        } else if (view) {
            st.table = view.dataset.statView === "table";
            renderStats(box, r, st, reload);
        }
    };
    if (!box._ro && "ResizeObserver" in window) {      // le graphique suit la largeur de la carte (vraie variation seulement :
        let w = $(".stat-chart", box)?.clientWidth || 0;     // le premier appel de l'observateur ne redessine pas, la bulle reste)
        box._ro = new ResizeObserver(debounce(() => {
            const el = $(".stat-chart", box), cw = el?.clientWidth || 0;
            if (el && cw && cw !== w && VIEWS.backoffice.statData) { w = cw; drawStatChart(el, VIEWS.backoffice.statData, VIEWS.backoffice.stat); }
        }, 120));
        box._ro.observe(box);
    }
}
/** Graphique en colonnes (une série : pas de légende, le titre la nomme) : colonnes ≤ 24 px arrondies en haut, grille
 *  fine, valeur la plus haute écrite au-dessus, bulle au survol / au doigt / au clavier (← →). */
function drawStatChart(el, r, st) {
    const m = STAT_METRICS.find(x => x[0] === st.metric) || STAT_METRICS[3], key = m[0], fmt = m[3];
    const rows = r.buckets, n = rows.length;
    const W = Math.max(260, Math.round(el.clientWidth || 600)), H = 260, top = 24, bottom = 28, right = 6;
    const vals = rows.map(b => b.future ? null : b[key]);
    const max = Math.max(0, ...vals.filter(v => v != null));
    const ticks = niceTicks(max, key !== "sales"), big = ticks[ticks.length - 1] >= 1e4, labels = ticks.map(v => compactNum(v, big));
    const left = Math.max(...labels.map(t => t.length)) * 7 + 14;
    const pw = W - left - right, ph = H - top - bottom, yMax = ticks[ticks.length - 1] || 1;
    const slot = pw / n, bw = Math.max(2, Math.min(24, slot * 0.62));
    const y = v => top + ph - (v / yMax) * ph, cx = i => left + slot * (i + 0.5);
    const bar = (x, yt, w, h) => {      // arrondi de 4 px en haut, carré sur la ligne de base
        const rr = Math.min(4, w / 2, h);
        return `M${x},${yt + h}V${yt + rr}Q${x},${yt} ${x + rr},${yt}H${x + w - rr}Q${x + w},${yt} ${x + w},${yt + rr}V${yt + h}Z`;
    };
    const grid = ticks.map((t, i) => `<line class="${i ? "sg" : "sb"}" x1="${left}" x2="${W - right}" y1="${y(t)}" y2="${y(t)}"/>
        <text class="sy" x="${left - 8}" y="${y(t) + 4}" text-anchor="end">${labels[i]}</text>`).join("");
    const lt = new Date(), today = r.unit === "day" ? (r.y === lt.getFullYear() && r.m === lt.getMonth() + 1 ? lt.getDate() - 1 : -1)
        : r.unit === "month" ? (r.y === lt.getFullYear() ? lt.getMonth() : -1) : rows.findIndex(b => b.y === lt.getFullYear());
    // étiquettes de l'axe qui ne se chevauchent pas : une toutes les `every` cases, plus la case d'aujourd'hui (en gras)
    // qui écarte ses voisines trop proches
    const every = Math.max(1, Math.ceil(30 / slot));
    const xl = rows.map((b, i) => {
        const shown = i === today || (i % every === 0 && !(today >= 0 && Math.abs(i - today) < every));
        return shown ? `<text class="sx${i === today ? " now" : ""}" x="${cx(i)}" y="${H - 8}" text-anchor="middle">${esc(statLabel(b, r.unit))}</text>` : "";
    }).join("");
    const peak = max > 0 ? vals.indexOf(max) : -1;
    const bars = rows.map((b, i) => {
        const v = vals[i];
        if (!v) return "";
        const h = Math.max(1, (v / yMax) * ph);
        return `<path class="sbar" data-i="${i}" d="${bar(cx(i) - bw / 2, top + ph - h, bw, h)}"/>`;
    }).join("");
    const peakLabel = peak >= 0 ? `<text class="smax" x="${Math.min(W - right - 2, Math.max(left + 2, cx(peak)))}" y="${y(max) - 7}"
        text-anchor="${cx(peak) > W - 40 ? "end" : cx(peak) < left + 30 ? "start" : "middle"}">${esc(fmt(max))}</text>` : "";
    const hits = rows.map((b, i) => b.future ? "" : `<rect class="shit" data-i="${i}" x="${left + slot * i}" y="${top}" width="${slot}" height="${ph}"/>`).join("");
    const none = max > 0 ? "" : `<text class="sempty" x="${left + pw / 2}" y="${top + ph / 2}" text-anchor="middle">ยังไม่มีข้อมูลในช่วงนี้</text>`;
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" tabindex="0" role="img"
            aria-label="${esc(`${m[1]} ${statPeriod(r)} รวม ${fmt(r.totals[key])} · ใช้ปุ่มลูกศรซ้ายขวาดูทีละช่วง หรือดูแบบตาราง`)}">${grid}${bars}${peakLabel}${xl}${none}${hits}</svg>
        <div class="stat-tip" hidden></div>`;
    const svg = $("svg", el), tip = $(".stat-tip", el);
    const live = rows.map((b, i) => b.future ? -1 : i).filter(i => i >= 0);
    let cur = -1;
    const show = i => {
        if (i < 0 || i >= n || rows[i].future) return;
        cur = i;
        $$(".sbar.on", svg).forEach(p => p.classList.remove("on"));
        $(`.sbar[data-i="${i}"]`, svg)?.classList.add("on");
        const b = rows[i], others = STAT_METRICS.filter(x => x[0] !== key && x[0] !== "members_total")
            .map(x => `${x[0] === "sales" ? "ยอดขาย" : x[0] === "orders" ? "คำสั่งซื้อ" : "สมาชิกใหม่"} ${x[3](b[x[0]])}`);
        tip.innerHTML = `<b>${esc(fmt(b[key]))}</b><span>${esc(m[1])} · ${esc(statLabel(b, r.unit, true))}</span><small>${esc(others.join(" · "))}</small>`;
        tip.hidden = false;
        const k = W / (svg.getBoundingClientRect().width || W);     // l'image peut être réduite (largeur 100 %)
        const tw = tip.offsetWidth, x = cx(i) / k;
        tip.style.left = `${Math.max(tw / 2, Math.min(el.clientWidth - tw / 2, x))}px`;
        const ty = (vals[i] ? y(vals[i]) : top + ph) / k;
        tip.classList.toggle("below", ty - tip.offsetHeight - 10 < 0);     // pas de place au-dessus : sous le haut de la colonne
        tip.style.top = `${Math.max(0, ty)}px`;
    };
    const hide = () => { cur = -1; tip.hidden = true; $$(".sbar.on", svg).forEach(p => p.classList.remove("on")); };
    svg.addEventListener("pointermove", e => { const h = e.target.closest(".shit"); if (h) show(+h.dataset.i); });
    svg.addEventListener("pointerdown", e => { const h = e.target.closest(".shit"); if (h) show(+h.dataset.i); });
    svg.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") hide(); });
    // focus au clavier : aujourd'hui (ou la dernière case) ; un clic / un doigt a déjà choisi sa case avant le focus
    svg.addEventListener("focus", () => { if (cur < 0) show(live.includes(today) ? today : live[live.length - 1] ?? -1); });
    svg.addEventListener("blur", hide);
    svg.addEventListener("keydown", e => {
        const at = live.indexOf(cur);
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); show(live[Math.max(0, Math.min(live.length - 1, at + (e.key === "ArrowRight" ? 1 : -1)))]); }
        else if (e.key === "Home") { e.preventDefault(); show(live[0]); }
        else if (e.key === "End") { e.preventDefault(); show(live[live.length - 1]); }
        else if (e.key === "Escape") hide();
    });
}
/** Le même contenu en tableau (lisible sans le graphique) : la plus récente en haut, total en bas. */
function statTableHTML(r) {
    const rows = r.buckets.filter(b => !b.future).reverse(), t = r.totals;
    return `<div class="table-wrap"><table class="rtable stat-table"><thead><tr><th>ช่วงเวลา</th><th class="num">ยอดขาย</th><th class="num">คำสั่งซื้อ</th>
            <th class="num">สมาชิกใหม่</th><th class="num">สมาชิกทั้งหมด</th></tr></thead><tbody>
        ${rows.map(b => `<tr><td data-label="ช่วงเวลา">${esc(statLabel(b, r.unit, true))}</td><td data-label="ยอดขาย" class="num">฿${fmtN(b.sales)}</td>
            <td data-label="คำสั่งซื้อ" class="num">${fmtN(b.orders)}</td><td data-label="สมาชิกใหม่" class="num">${fmtN(b.members_new)}</td>
            <td data-label="สมาชิกทั้งหมด" class="num">${fmtN(b.members_total)}</td></tr>`).join("")}</tbody>
        <tfoot><tr><td data-label="">รวม ${esc(statPeriod(r))}</td><td data-label="ยอดขาย" class="num">฿${fmtN(t.sales)}</td><td data-label="คำสั่งซื้อ" class="num">${fmtN(t.orders)}</td>
            <td data-label="สมาชิกใหม่" class="num">${fmtN(t.members_new)}</td><td data-label="สมาชิกทั้งหมด" class="num">${fmtN(t.members_total)}</td></tr></tfoot></table></div>`;
}

// ---------- ตั้งค่าระบบ : rubriques ----------
const SET_GROUPS = [["general", "ทั่วไป"], ["money", "การเงิน"], ["cpanel", "Panel ของลูกค้า"], ["system", "ระบบ"]];
const SET_CATS = [
    { key: "site", group: "general", icon: "grid", title: "เว็บไซต์", desc: "ชื่อเว็บ ประกาศ และช่องทางติดต่อที่ลูกค้าเห็น" },
    { key: "register", group: "general", icon: "userplus", title: "การสมัครสมาชิก", desc: "เปิดหรือปิดรับสมัคร และสิ่งที่สมาชิกใหม่ได้รับ" },
    { key: "captcha", group: "general", icon: "shield", title: "ยืนยันว่าไม่ใช่หุ่นยนต์", desc: "Cloudflare Turnstile บนหน้าเข้าสู่ระบบและสมัครสมาชิก กันบอทเดารหัสผ่านและสมัครรัว ๆ" },
    { key: "maint", group: "general", icon: "tool", title: "หน้าปิดปรับปรุงระบบ", desc: "ข้อความที่ลูกค้าเห็นตอนปิดอัพเดทระบบ · เปิดหรือปิดระบบได้ที่ หลังบ้าน → ภาพรวม" },
    { key: "payment", group: "money", icon: "bank", title: "ช่องทางชำระเงิน", desc: "เปิดหรือปิดรับชำระเงิน TrueMoney พร้อมเพย์ บัญชีที่รับโอน และการแนบสลิป" },
    { key: "plans", group: "money", icon: "package", title: "การซื้อแพ็กเกจ", desc: "เงื่อนไขการซื้อ · ราคาและรายการแพ็กเกจตั้งที่แท็บ “แพ็กเกจ”" },
    { key: "agent", group: "money", icon: "crown", title: "ยศตัวแทน", desc: "ลูกค้าจ่ายเงินซื้อยศตัวแทน ได้พ้อยเท่ายอดที่จ่ายไว้ซื้อแพ็กเกจ · ยศและพ้อยตัวแทนหมดอายุพร้อมกัน · ราคาตัวแทนของแต่ละแพ็กเกจตั้งที่แท็บ “แพ็กเกจ”" },
    { key: "cp-play", group: "cpanel", icon: "target", title: "เกมและเลเวล", desc: "โหมดเกม และเลเวลที่บัญชีของลูกค้าเล่นถึง · จำนวนบัญชี แมตช์พร้อมกัน และระยะเวลามาจากแพ็กเกจที่ลูกค้าซื้อ" },
    { key: "cp-guest", group: "cpanel", icon: "gamepad", title: "สร้างบัญชีเกม", desc: "หน้า “สร้างบัญชี”: ลูกค้าสร้างบัญชีเกมเองได้วันละกี่บัญชี" },
    { key: "cp-guard", group: "cpanel", icon: "alert", title: "กันบัญชีค้าง", desc: "เริ่มบัญชีใหม่เมื่อค้าง และข้ามบัญชีที่มีปัญหา · ใช้กับลูกค้าทุกคนที่ใช้แพ็กเกจ" },
    { key: "start-confirm", group: "cpanel", icon: "info", title: "คำเตือนก่อนเริ่ม", desc: "หน้าต่างคำเตือนที่ต้องกดยืนยันก่อนเริ่ม Panel: ปุ่ม “เริ่ม” ในแดชบอร์ดและหน้า Panel และปุ่ม “เริ่มทำงาน” ในหน้าเพิ่มแอคเค้า" },
    { key: "server", group: "system", icon: "activity", title: "เซิร์ฟเวอร์", desc: "ขีดจำกัดของทั้งเครื่อง ใช้กับทุก Panel ทั้งของแอดมินและลูกค้า · มีผลทันที แมตช์ที่กำลังเล่นไม่ถูกตัด" },
    { key: "protocol", group: "system", icon: "cpu", title: "โปรโตคอลเกม (ขั้นสูง)", desc: "สิ่งที่บอทส่งให้เซิร์ฟเวอร์เกมระหว่างหาแมตช์และในแมตช์ ใช้กับทุก Panel · ปกติไม่ต้องเปลี่ยน · มีผลกับแมตช์ใหม่ทันที" },
    { key: "match", group: "system", icon: "crosshair", title: "การเล่นแมตช์", desc: "การออกจากแมตช์ BR และการเริ่มแมตช์ถัดไป ใช้กับทุก Panel ทั้งของแอดมินและลูกค้า · มีผลกับแมตช์ใหม่ทันที แมตช์ที่กำลังเล่นไม่ถูกตัด" },
];
const setTitle = c => typeof c.title === "function" ? c.title() : c.title;
const parseNums = v => String(v ?? "").split(/[,\s]+/).filter(Boolean).map(Number);
/** Résumé d'une rubrique dans la liste, lu dans le formulaire : suit aussi ce qui n'est pas encore enregistré. */
const SET_SUMMARY = {
    site: g => `${g("site_name") || "ยังไม่ได้ตั้งชื่อ"} · ${String(g("announcement")).trim() ? "มีประกาศ" : "ไม่มีประกาศ"}`,
    register: g => ({ open: "เปิดรับสมัคร", approval: "เปิดรับ · รอแอดมินอนุมัติ", closed: "ปิดรับสมัคร" }[g("reg_mode")] || ""),
    captcha: g => g("captcha_enabled") ? "เปิดใช้ (Cloudflare Turnstile)" : "ปิดอยู่",
    maint: g => `${S.site?.maint_enabled ? "ปิดอัพเดทอยู่" : "เปิดใช้งานตามปกติ"} · ${g("maint_title") || "—"}`,
    payment: g => !g("topup_enabled") ? "ปิดรับชำระเงินอยู่" : [g("pay_points_enabled") && (g("points_name") || "พ้อย"), g("pay_truemoney_enabled") && "TrueMoney", g("pay_promptpay_enabled") && "พร้อมเพย์ QR",
        g("pay_manual_enabled") && (g("pay_bank_name") || g("pay_promptpay") ? "โอนแนบสลิป" : "โอนแนบสลิป (ยังไม่ได้กรอกบัญชี)")].filter(Boolean).join(" · ")
        || "เปิดรับ แต่ยังไม่ได้เปิดช่องทางไหน",
    plans: g => `ซื้อได้สูงสุด ${fmtN(g("plan_max_periods"))} รอบต่อครั้ง`,
    agent: g => !g("agent_enabled") ? "ปิดขายยศตัวแทน"
        : `สมัคร ฿${fmtN(g("agent_min"))} · ต่ออายุ ฿${fmtN(g("agent_renew_min"))} · ใช้ได้ ${fmtN(g("agent_days"))} วัน`,
    "cp-play": g => {
        const lv = Number(g("cp_level"));
        return `${L.mode[g("cp:game_mode")] || g("cp:game_mode")} · ${lv > 0 ? `เริ่มต้นเลเวล ${lv}` : "ไม่จำกัดเลเวล"}`;
    },
    "cp-guest": g => Number(g("guest_create_per_day")) ? `${fmtN(g("guest_create_per_day"))} บัญชีต่อคนต่อวัน` : "ปิด ลูกค้าสร้างเองไม่ได้",
    "start-confirm": g => !g("start_confirm_enabled") ? "ปิด · กดเริ่มแล้วเริ่มทันที"
        : `${g("start_confirm_staff") ? "ลูกค้าและแอดมิน" : "เฉพาะลูกค้า"} · ${g("start_confirm_title") || "—"}`,
    "cp-guard": g => {
        const a = Number(g("cp:search_timeout_s")), b = Number(g("cp:stall_timeout_min"));
        return `หาแมตช์ ${a ? `${fmtN(a)} วิ` : "ปิด"} · ไม่คืบหน้า ${b ? `${fmtN(b)} นาที` : "ปิด"}`;
    },
    server: g => {
        const m = Number(g("server_max_matches")), lag = Number(g("load_guard_lag_ms"));
        return `${m ? `สูงสุด ${fmtN(m)} แมตช์` : "แมตช์ไม่จำกัด"} · ${lag ? `พักเมื่อหน่วงเกิน ${fmtN(lag)} ms` : "ไม่พักเมื่อหน่วง"}`;
    },
    protocol: g => `${g("native_search") ? "บัญชี TH หาแมตช์ใน TH" : "หาแมตช์เป็น BD"} · ACK ทุก ${g("udp_ack_delay_s")} วิ`,
    match: g => `${g("br_leave_on_death") ? "อยู่จนตาย" : `ออกหลัง ${fmtN(g("br_leave_after_s"))} วิ`}${Number(g("br_leave_hp")) ? ` · ออกที่เลือด ≤ ${fmtN(g("br_leave_hp"))}` : ""}`
        + ` · ${g("match_end_wait") ? `รอแมตช์เดิมจบ (สูงสุด ${fmtN(g("match_end_wait_max_min"))} นาที)` : "ไม่รอแมตช์เดิมจบ"}`
        + ` · ${g("revive_check") ? "ตรวจก่อนออกตอนตาย" : "ออกทันทีเมื่อตาย"}`,
};
// champs des Panels des clients : définitions de la fenêtre d'un Panel (SETTINGS_GROUPS)
const CP_FIELD = Object.fromEntries(SETTINGS_GROUPS.flatMap(g => g[2]).map(f => [f[0], f]));
function cpField(cp, key) {
    const [, label, type, help, special] = CP_FIELD[key];
    const name = `cp:${key}`;
    if (type === "bool") return `<label class="bo-toggle wide" data-cp="${key}"><input type="checkbox" name="${name}" ${cp[key] ? "checked" : ""}>
        <span class="switch" aria-hidden="true"></span><span>${esc(label)}${help ? `<small>${esc(help)}</small>` : ""}</span></label>`;
    if (type === "select") return `<label data-cp="${key}"><span class="flabel">${esc(label)}</span><select name="${name}">${SELECT_OPTIONS[key]().map(([o, text]) =>
        `<option value="${esc(o)}" ${o === cp[key] ? "selected" : ""}>${esc(text)}</option>`).join("")}</select>${help ? `<span class="hint">${esc(help)}</span>` : ""}</label>`;
    const spec = S.meta.settings_spec[key] || {};
    return `<label data-cp="${key}"><span class="flabel">${esc(label)}</span><input type="number" name="${name}" value="${esc(cp[key] ?? spec.default ?? 0)}"
        min="${spec.min ?? ""}" max="${spec.max ?? ""}" step="any">${special ? `<span class="meaning" data-special="${special}"></span>` : ""}${help ? `<span class="hint">${esc(help)}</span>` : ""}</label>`;
}
/** Page « ตั้งค่าระบบ » : la liste des rubriques et une section par rubrique (une seule visible). */
function settingsPage(s, cur, open) {
    const cp = s.client_panel || {};
    const f = (key, label, o = {}) => {
        const v = s[key];
        const type = o.type || (typeof v === "number" ? "number" : "text");
        const attrs = [`name="${key}"`, `autocomplete="${type === "password" ? "new-password" : "off"}"`,
            o.min != null ? `min="${o.min}"` : "", o.max != null ? `max="${o.max}"` : "", o.step ? `step="${o.step}"` : "",
            o.ph ? `placeholder="${esc(o.ph)}"` : "", o.req ? "required" : "", o.im ? `inputmode="${o.im}"` : "",
            o.maxlength ? `maxlength="${o.maxlength}"` : "", o.list ? `data-list="${o.list[0]}" data-list-count="${o.list[1]}"` : ""].filter(Boolean).join(" ");
        const input = o.area ? `<textarea ${attrs}>${esc(v ?? "")}</textarea>`
            : o.select ? `<select name="${key}">${o.select.map(([k, l]) => `<option value="${k}" ${String(v) === String(k) ? "selected" : ""}>${l}</option>`).join("")}</select>`
            : `<input type="${type}" ${attrs} value="${esc(Array.isArray(v) ? v.join(", ") : v ?? "")}">`;
        return `<label class="${o.wide ? "wide" : ""}" data-f="${key}"><span class="flabel">${label}</span>${input}${o.after || ""}${o.hint ? `<span class="hint">${o.hint}</span>` : ""}</label>`;
    };
    const t = (key, label, hint = "") => `<label class="bo-toggle wide" data-f="${key}"><input type="checkbox" name="${key}" ${s[key] ? "checked" : ""}>
        <span class="switch" aria-hidden="true"></span><span>${label}${hint ? `<small>${hint}</small>` : ""}</span></label>`;
    const cpf = key => cpField(cp, key);
    const grp = (title, fields, hint = "", extra = "", cls = "") => `<div class="bo-group${cls ? ` ${cls}` : ""}">
        <div class="bo-group-head"><h3>${title}</h3>${extra}</div>${hint ? `<p class="hint">${hint}</p>` : ""}<div class="bo-fields">${fields}</div></div>`;
    const panes = {
        site: grp("ชื่อเว็บไซต์", f("site_name", "ชื่อเว็บไซต์", { maxlength: 40, req: true })
                + f("tagline", "คำโปรย", { maxlength: 120, hint: "หัวข้อใหญ่บนหน้าเข้าสู่ระบบ" }),
                "แสดงบนแถบเมนู หน้าเข้าสู่ระบบ และชื่อแท็บของเบราว์เซอร์")
            + grp("ประกาศ", f("announcement", "ข้อความประกาศ", { area: true, wide: true, maxlength: 500, hint: "เว้นว่าง = ไม่แสดงประกาศ" }),
                "แสดงบนแดชบอร์ดของลูกค้าทุกคน")
            + grp("ติดต่อแอดมิน", f("support_text", "ข้อความ", { maxlength: 200, ph: "เช่น ติดต่อแอดมิน LINE @ffpanels" })
                + f("support_url", "ลิงก์", { maxlength: 300, ph: "https://line.me/…", im: "url", hint: "ขึ้นต้นด้วย https:// · เว้นว่าง = แสดงเป็นข้อความอย่างเดียว" }),
                "แสดงใต้ฟอร์มเข้าสู่ระบบ"),
        register: grp("การรับสมัคร", f("reg_mode", "การรับสมัคร", { select: [["open", "เปิด: ใช้งานได้ทันที"], ["approval", "เปิด: ต้องรอแอดมินอนุมัติ"], ["closed", "ปิดรับสมัคร"]],
                    hint: "รออนุมัติ: สมาชิกใหม่เข้าใช้ได้เมื่อแอดมินกดอนุมัติที่แท็บ “สมาชิก”" })
                + f("reg_per_ip_hour", "สมัครได้สูงสุดต่อ IP ต่อชั่วโมง", { min: 1, max: 100, hint: "กันการสมัครรัว ๆ จากที่เดียวกัน" }))
            + grp("สมาชิกใหม่ได้รับ", f("reg_default_panels", "จำนวน Panel เริ่มต้น", { min: 0, max: 20, hint: "ลูกค้าเพิ่ม Panel เองไม่ได้ · เพิ่มให้รายคนได้ที่แท็บ “สมาชิก”" })),
        payment: grp("รับชำระเงิน", t("topup_enabled", "เปิดรับชำระเงิน", "ปิด: ช่องทางชำระเงินทั้งหมดถูกซ่อน ลูกค้าซื้อแพ็กเกจไม่ได้และเห็นข้อความด้านล่างแทน")
                + f("pay_closed_message", "ข้อความเมื่อปิดรับชำระเงิน", { area: true, wide: true, maxlength: 200,
                    hint: "แสดงเมื่อปิดรับชำระเงิน หรือเมื่อไม่มีช่องทางไหนเปิดอยู่" }),
                "ลูกค้าเลือกแพ็กเกจ ชำระเงิน แล้วได้แพ็กเกจทันที (TrueMoney และพร้อมเพย์ QR เปิดใช้เองอัตโนมัติ · โอนแนบสลิป เปิดใช้เมื่อแอดมินอนุมัติ)")
            + grp("จ่ายด้วยพ้อย", t("pay_points_enabled", "เปิดให้ลูกค้าจ่ายค่าแพ็กเกจด้วยพ้อย",
                    "1 พ้อย = 1 บาท ได้แพ็กเกจทันที · พ้อยได้จากแอดมินเพิ่มให้ที่แท็บ “สมาชิก” (ปุ่ม พ้อย) หรือจากการซื้อยศตัวแทน · ยอดที่จ่ายด้วยพ้อยไม่นับเป็นยอดขาย · ตัวแทนที่ยศยังไม่หมดอายุจ่ายด้วยพ้อยได้เสมอ แม้ปิดสวิตช์นี้")
                + f("points_name", "ชื่อเรียกพ้อย", { maxlength: 20, ph: "พ้อย", hint: "ชื่อที่ลูกค้าเห็น เช่น พ้อย หรือ เครดิต" }))
            + grp("โอนเงินแนบสลิป", t("pay_manual_enabled", "เปิดช่องทางโอนเงินแนบสลิป", "ปิด: ช่องทางนี้ไม่แสดงให้ลูกค้าเห็น")
                + t("pay_require_slip", "บังคับแนบสลิป", "ลูกค้าต้องแนบรูปสลิปทุกครั้ง แอดมินตรวจที่แท็บ “คำสั่งซื้อ”"))
            + grp("บัญชีที่รับเงิน", f("pay_bank_name", "ธนาคาร", { maxlength: 60, ph: "เช่น กสิกรไทย" }) + f("pay_account_no", "เลขบัญชี", { maxlength: 40, im: "numeric" })
                + f("pay_account_name", "ชื่อบัญชี", { maxlength: 80 }) + f("pay_promptpay", "พร้อมเพย์ (เบอร์ / เลขบัตร)", { maxlength: 40, im: "numeric" }),
                "ลูกค้าเห็นข้อมูลนี้ตอนเลือกโอนแนบสลิปในหน้าแพ็กเกจ")
            + grp("คำแนะนำการโอน", f("pay_note", "ข้อความ", { area: true, wide: true, maxlength: 500 }), "แสดงเหนือข้อมูลบัญชีในหน้าแพ็กเกจ")
            + grp("วอลเล็ท TrueMoney (ได้แพ็กเกจอัตโนมัติ)", t("pay_truemoney_enabled", "เปิดช่องทาง TrueMoney",
                    "ลูกค้าโอนผ่านแอป TrueMoney แล้วใส่รหัสคำสั่งซื้อเป็นข้อความ ระบบจับคู่จากข้อความ ยอดเต็มบาทไม่มีเศษ · ต้องมีเบอร์วอลเล็ท")
                + t("pay_promptpay_enabled", "เปิดช่องทางพร้อมเพย์ (สแกน QR)",
                    "ลูกค้าสแกน QR ยอดตรงตัว ถ้ามีคนรอจ่ายยอดเดียวกัน ระบบเพิ่มเศษ .01 .02 … ให้ไม่ซ้ำกัน · ต้องมีพร้อมเพย์ของวอลเล็ท")
                + f("pay_truemoney_phone", "เบอร์วอลเล็ทที่รับเงิน", { maxlength: 20, im: "tel", ph: "0812345678",
                    hint: "ลูกค้าเห็นเบอร์นี้ไว้โอนในแอป TrueMoney และใช้สร้างลิงก์เปิดแอป" })
                + f("pay_truemoney_promptpay", "พร้อมเพย์ของวอลเล็ท", { maxlength: 20, im: "numeric", ph: "140000629166008",
                    hint: "e-Wallet ID 15 หลัก (ขึ้นต้น 140) ใช้สร้าง QR พร้อมยอด" })
                + f("pay_truemoney_api_key", "API key (ลิงก์เปิดแอป TrueMoney)", { type: "password", maxlength: 200,
                    ph: s.pay_truemoney_api_key_set ? "ตั้งไว้แล้ว (เว้นว่าง = ไม่เปลี่ยน)" : "",
                    hint: "ไม่บังคับ · ไม่มี = ลูกค้าโอนเองด้วยเบอร์วอลเล็ทและรหัสคำสั่งซื้อ" })
                + f("pay_truemoney_webhook_secret", "Webhook Secret Key", { type: "password", maxlength: 300,
                    ph: s.pay_truemoney_webhook_secret_set ? "ตั้งไว้แล้ว (เว้นว่าง = ไม่เปลี่ยน)" : "", hint: "TrueMoney แสดงให้ครั้งเดียวหลังบันทึก Webhook URL" })
                + `<div class="wide tmn-hook"><span class="flabel">Webhook URL · ใส่ในหน้าตั้งค่า Webhook ของ TrueMoney</span>
                    <div class="copy-row"><b>${esc(location.origin)}/api/pay/truemoney/webhook</b>
                    <button type="button" class="btn sm" data-act="copy" data-copy="${esc(location.origin)}/api/pay/truemoney/webhook">${ic("copy")}คัดลอก</button></div></div>`,
                "TrueMoney กับพร้อมเพย์เข้าวอลเล็ทเดียวกัน แยกกันแค่หน้าที่ลูกค้าเห็น · ต้องมี Webhook Secret ลูกค้าจึงจะเห็นช่องทาง")
            + grp("ตรวจสลิปอัตโนมัติ", f("pay_auto_provider", "ผู้ให้บริการ", { select: [["none", "ไม่ใช้"], ["easyslip", "EasySlip"], ["slipok", "SlipOK"]] })
                + f("pay_auto_api_key", "API key", { type: "password", ph: s.pay_auto_api_key_set ? "ตั้งไว้แล้ว (เว้นว่าง = ไม่เปลี่ยน)" : "", maxlength: 200 }),
                "บันทึกค่าไว้ล่วงหน้าได้ ยังไม่เปิดใช้งานจริง", pill("เร็วๆ นี้", "amber"), "bo-soon"),
        plans: grp("การซื้อ", f("plan_max_periods", "ซื้อได้สูงสุดต่อครั้ง (รอบเวลา)", { min: 1, max: 365,
                hint: "1 รอบ = ระยะเวลาของแพ็กเกจ (เช่น 24 ชั่วโมง) · ลูกค้าซื้อหลายรอบในครั้งเดียวได้ไม่เกินจำนวนนี้" }))
            + `<div class="bo-group bo-link"><div><h3>ราคาและรายการแพ็กเกจ</h3><p class="hint">เพิ่ม แก้ไข เปิดหรือปิดขาย และตั้งราคาแพ็กเกจ</p></div>
                <button type="button" class="btn" data-bo-go="packages">${ic("package")}ไปที่แท็บ “แพ็กเกจ”${ic("arrowright")}</button></div>`,
        agent: grp("การขายยศตัวแทน", t("agent_enabled", "เปิดขายยศตัวแทน",
                    "ลูกค้าเห็นปุ่ม “สมัครตัวแทน” ในหน้าแพ็กเกจและเมนูโปรไฟล์ · ปิด: ซื้อหรือต่ออายุไม่ได้ ตัวแทนเดิมใช้ยศและพ้อยได้จนหมดอายุ")
                + f("agent_min", "สมัครครั้งแรก ขั้นต่ำ (บาท)", { min: 1, max: 1000000, hint: "ใช้ตอนสมัครใหม่หลังยศหมดอายุด้วย" })
                + f("agent_renew_min", "ต่ออายุ ขั้นต่ำ (บาท)", { min: 1, max: 1000000, hint: "ใช้ได้เฉพาะตอนยศยังไม่หมดอายุ" })
                + f("agent_days", "ยศและพ้อยตัวแทนใช้ได้ (วัน)", { min: 1, max: 3650,
                    hint: "ซื้อหรือต่ออายุแต่ละครั้ง ยศได้เพิ่มจำนวนวันนี้ ต่อจากวันหมดอายุเดิม · 30 วัน ≈ 1 เดือน" }),
                "ลูกค้าจ่ายเท่าไรได้พ้อยเท่านั้น (1 บาท = 1 พ้อย) จ่ายด้วย TrueMoney พร้อมเพย์ หรือโอนแนบสลิป · ได้ยศตัวแทนอัตโนมัติทันทีที่ชำระเงินสำเร็จ · ซื้อแพ็กเกจด้วยพ้อยจะใช้พ้อยตัวแทนก่อนเสมอ · ยศหมดอายุแล้ว พ้อยตัวแทนที่เหลือหมดไปด้วย (พ้อยที่แอดมินเพิ่มให้ไม่หมดอายุ)")
            + grp("ข้อความบนการ์ดสมัครตัวแทน", f("agent_card_title", "หัวข้อ", { maxlength: 60, req: true })
                + f("agent_card_button", "ข้อความบนปุ่ม", { maxlength: 30, req: true })
                + f("agent_card_text", "รายละเอียด", { area: true, wide: true, maxlength: 300,
                    hint: "ใส่คำพิเศษแล้วระบบเติมตัวเลขจริงให้เอง (เปลี่ยนตามการตั้งค่าด้านบน): {ขั้นต่ำ} = ยอดสมัครขั้นต่ำ · {ต่ออายุ} = ยอดต่ออายุขั้นต่ำ · {วัน} = จำนวนวัน · {พ้อย} = ชื่อเรียกพ้อย · เว้นว่าง = ไม่แสดงรายละเอียด" })
                + `<div class="wide ag-preview" data-calc="agent-preview" aria-live="polite"></div>`,
                "ลูกค้าที่ยังไม่เป็นตัวแทนเห็นการ์ดนี้ในหน้าแพ็กเกจและหน้าโปรไฟล์")
            + `<div class="bo-group bo-link"><div><h3>ราคาตัวแทนของแพ็กเกจ</h3><p class="hint">ตั้งที่แท็บ “แพ็กเกจ” → แก้ไข (ช่อง “ราคาตัวแทน”) · เว้นว่าง = ราคาเดียวกับลูกค้าทั่วไป</p></div>
                <button type="button" class="btn" data-bo-go="packages">${ic("package")}ไปที่แท็บ “แพ็กเกจ”${ic("arrowright")}</button></div>
            <div class="bo-group bo-link"><div><h3>ยศตัวแทนรายคน</h3><p class="hint">ให้ยศ เพิ่มวัน หรือถอดยศ ได้ที่แท็บ “สมาชิก” (ปุ่มมงกุฎ)</p></div>
                <button type="button" class="btn" data-bo-go="members">${ic("users")}ไปที่แท็บ “สมาชิก”${ic("arrowright")}</button></div>`,
        "cp-play": grp("โหมดเกม", cpf("game_mode"), "ใช้กับ Panel ของลูกค้าทุกคนที่ใช้แพ็กเกจ")
            + grp("เลเวล", `<label data-f="cp_level"><span class="flabel">เลเวลเริ่มต้น</span><input type="number" name="cp_level" min="0" max="100" step="1"
                    value="${esc(cp.objective_type === "level" ? cp.objective_value : 0)}"><span class="meaning" data-calc="default-level"></span>
                    <span class="hint">ใช้กับ Panel ที่ลูกค้ายังไม่ได้เลือกโหมด Normal / Premium · 0 = ไม่จำกัดเลเวล</span></label>`,
                "พอบัญชีถึงเลเวลแล้ว บัญชีถัดไปในคิวจะเริ่มเล่นเอง")
            + grp("โหมด Normal / Premium", f("normal_levels", "Normal (Safe) หยุดที่เลเวล", { wide: true, ph: "10, 15, 20, 30", list: [100, 12],
                    hint: "ลูกค้าเลือกได้หนึ่งค่า · คั่นด้วยจุลภาค เลเวล 1–100 อย่างน้อย 1 ค่า ไม่เกิน 12 ค่า · Normal เล่นแบบปลอดภัย (1 แมตช์ต่อแอค) เสมอ" })
                + f("premium_levels", "Premium เลือกหยุดที่เลเวล", { wide: true, ph: "14, 20, 30", list: [100, 12],
                    hint: "ลูกค้าเลือกได้หนึ่งค่า · คั่นด้วยจุลภาค · Premium ยังเลือกแมพและความเร็วได้ (เปิด / ปิดแต่ละแบบได้ด้านล่าง) · ใช้ได้เฉพาะแพ็กเกจที่เปิด “ใช้โหมด Premium ได้”" })
                + t("premium_unlimited", "Premium เลือก “ไม่จำกัด” ได้", "แอคเล่นไปเรื่อย ๆ ไม่หยุดที่เลเวลใด")
                + t("custom_level_enabled", "ลูกค้ากำหนดเลเวลเองได้ (กำหนดเอง)", "นอกจากปุ่มเลเวลด้านบน ลูกค้าพิมพ์เลเวลที่จะหยุดได้เอง 1–100 ทั้ง Normal และ Premium · ปิด: เลือกได้เฉพาะปุ่มเลเวลที่ตั้งไว้"),
                "ลูกค้าเลือกได้ทั้งในหน้าเพิ่มแอคเค้าและในตั้งค่า Panel เป็นค่าเดียวกัน เลือกที่ไหนก็เปลี่ยนตามกันทั้ง Panel (ทุกแอคใน Panel นั้น)")
            // แมพ / ปั้มเสี่ยง ouverts aux membres (site_settings.PLAY_GAME_KEYS) : fermé = bouton caché, Panels déjà réglés ramenés
            + grp("เปิด / ปิดโหมดให้ลูกค้าเลือก (Premium)", t("play_ranked_enabled", "แมพ Ranked", "แมพแรงก์ ออกกลางแมตช์ ได้ EXP เพิ่มเลเวล")
                + t("play_classic_enabled", "แมพ Classic", "แมพ BR ทั่วไป")
                + t("play_rank_enabled", "แมพ เพิ่มแรงค์", "แมพแรงก์ อยู่จนจบแมตช์ เก็บแต้มแรงก์ ลูกค้าเลือกแต้มที่จะหยุดได้")
                + t("play_risky_enabled", "ความเร็ว ปั้มเสี่ยง", "แต่ละแอคเล่นหลายแมตช์พร้อมกันตามแพ็กเกจ · ปิด: เล่นแบบปลอดภัย 1 แมตช์ต่อแอคเท่านั้น")
                + t("play_parallel_enabled", "ลูกค้าตั้งจำนวนแมตช์พร้อมกันเองได้ (ปั้มเสี่ยง)", "ลูกค้า Premium ที่เลือกปั้มเสี่ยงตั้งได้ว่าแต่ละแอคเล่นพร้อมกันกี่แมตช์ ในตั้งค่า Panel และหน้าเพิ่มแอคเค้า · ไม่เกิน “แมตช์พร้อมกันต่อแอค” ของแพ็กเกจ · ปิด: ใช้ค่าของแพ็กเกจเสมอ"),
                "ปิดแล้วลูกค้าจะไม่เห็นปุ่มนั้น · Panel ที่เลือกไว้แล้วเปลี่ยนทันทีหลังบันทึก (แมพที่ปิด → ใช้ “โหมดเกม” ด้านบน, ปั้มเสี่ยง → ปลอดภัย, ตั้งแมตช์พร้อมกันเอง → ตามแพ็กเกจ) · Normal เล่นตาม “โหมดเกม” ด้านบนเสมอ · Panel ของแอดมินเลือกได้ทุกแบบ")
            + `<div class="bo-group bo-link"><div><h3>จำนวนบัญชี แมตช์พร้อมกัน ระยะเวลา จำนวนเกม และเวลาปั้ม / พัก</h3><p class="hint">มาจากแพ็กเกจที่ลูกค้าซื้อ ตั้งได้ที่แท็บ “แพ็กเกจ”</p></div>
                <button type="button" class="btn" data-bo-go="packages">${ic("package")}ไปที่แท็บ “แพ็กเกจ”${ic("arrowright")}</button></div>`,
        server: grp("แมตช์ทั้งเซิร์ฟเวอร์", f("server_max_matches", "แมตช์พร้อมกันสูงสุดทั้งเซิร์ฟเวอร์", { min: 0, max: 100000,
                    after: `<span class="meaning" data-special="server"></span>`, hint: "รวมทุก Panel · 0 = ไม่จำกัด (เล่นได้เท่าที่เครื่องรับไหว)" }))
            + grp("ป้องกันเซิร์ฟเวอร์หน่วง", f("load_guard_lag_ms", "พักแมตช์ใหม่เมื่อหน่วงเกิน (ms)", { min: 0, max: 10000, hint: "0 = ปิด · แมตช์ที่กำลังเล่นจะเล่นต่อเสมอ" })
                + f("load_guard_resume_ms", "เริ่มแมตช์ใหม่อีกครั้งเมื่อหน่วงต่ำกว่า (ms)", { min: 0, max: 10000, hint: "ต้องน้อยกว่าค่าพักแมตช์ใหม่" }),
                "เมื่อเซิร์ฟเวอร์ทำงานไม่ทัน แมตช์ใหม่จะรอก่อน ดูความหน่วงจริงได้ที่หน้า “เซิร์ฟเวอร์”"),
        match: grp("ออกจากแมตช์ BR", t("br_leave_on_death", "อยู่ในแมตช์จนตัวละครตาย แล้วค่อยออก",
                    "เปิด: ออกเมื่อเลือดใกล้หมด (ค่าด้านล่าง) หรือเมื่อตาย และออกแน่นอนเมื่อครบ “อยู่นานสุด” · ปิด: ออกเมื่อครบ “ออกหลังเล่นไป”")
                + f("br_leave_hp", "ออกเมื่อเลือดเหลือไม่เกิน", { min: 0, max: 200,
                    hint: "ออกตอนยังไม่ตายจึงได้ EXP (ตายแล้วออก = 0 EXP) · 0 = ไม่ดูเลือด" })
                + f("br_death_max_s", "อยู่นานสุด (วินาที)", { min: 60, max: 3600, hint: "ใช้เมื่อเปิด “อยู่จนตาย”: ยังไม่ตายเมื่อครบเวลานี้ก็ออก" })
                + f("br_leave_after_s", "ออกหลังเล่นไป (วินาที)", { min: 0, max: 3600,
                    hint: "ใช้เมื่อปิด “อยู่จนตาย” · 0 = อยู่จนแมตช์จบ (อยู่จนจบได้ 0 EXP) · ไม่ใช้กับ Ranked BR · เก็บแต้มแรงก์" })
                + t("br_insta_leave", "ตายปุ๊บออกปั๊บ (ทดสอบ)", "เงียบทันทีที่เซิร์ฟเวอร์แจ้งว่าตัวละครตาย (ไม่ส่งคำขอออก แบบเกมจริง) · ทดสอบแล้วได้ 0 EXP แนะนำปิด"),
                "BR และ Ranked BR · เพิ่มเลเวล: EXP เข้าเมื่อออกตอนยังไม่ตาย แล้วแมตช์จบบนเซิร์ฟเวอร์")
            + grp("แมตช์ไม่มีข้อมูล", f("br_no_data_s", "ออกเมื่อไม่มีข้อมูลเกมนานเกิน (วินาที)", { min: 0, max: 3600,
                    hint: "เข้าแมตช์แล้วแต่ตัวละครไม่ได้ลงแมพ (มีแต่ปิง) · 0 = ไม่ออก" })
                + f("br_no_data_kb", "นับว่าไม่มีข้อมูลเมื่อได้รับน้อยกว่า (KB)", { min: 0, max: 100000 }),
                "ออกแล้วหาแมตช์ใหม่ แทนการค้างอยู่ในแมตช์ที่ไม่ได้เล่น")
            + grp("หลังออกจากแมตช์ BR", t("match_end_wait", "รอแมตช์ที่ออกมาจบก่อนเริ่มแมตช์ใหม่",
                    "เปิด: บัญชีไม่หาแมตช์ใหม่จนกว่าผลของแมตช์ที่ออกมาจะมาถึง (ปกติราว 2 นาทีหลังออก) แมตช์อื่นที่กำลังเล่นอยู่เล่นต่อตามปกติ · ปิด: หาแมตช์ใหม่ทันทีแบบเดิม")
                + f("match_end_wait_max_min", "รอนานสุดหลังออก (นาที)", { min: 1, max: 30,
                    hint: "ผลแมตช์ไม่มาภายในเวลานี้ = ถือว่าแมตช์จบแล้ว เริ่มแมตช์ใหม่ได้ · ปกติผลมาถึงภายใน 5 นาที" }),
                "บอทออกจากแมตช์ BR ก่อนแมตช์จบ (ออกตอนเลือดใกล้หมด) แต่แมตช์ยังเล่นต่อบนเซิร์ฟเวอร์ และ EXP เข้าตอนแมตช์จบ · เปิดแล้วบัญชีจะเล่นได้น้อยแมตช์ลงต่อชั่วโมงเพราะต้องรอ")
            + grp("เมื่อตัวละครตาย", t("revive_check", "ตรวจก่อนกดออกจากแมตช์",
                    "เปิด: นับว่าตายเมื่อเลือดหมดจริง (บางครั้งเซิร์ฟเวอร์หยุดส่งตำแหน่งทั้งที่ยังไม่ตาย) ถ้าเกมเสนอให้เกิดใหม่จะรอดูก่อน กลับมาได้ก็เล่นต่อ · ปิด: กดออกทันทีที่ตรวจว่าตายแบบเดิม")
                + f("revive_wait_s", "รอดูการเกิดใหม่ (วินาที)", { min: 0, max: 120,
                    hint: "ใช้เมื่อเกมเสนอให้เกิดใหม่ตอนตาย · ผู้เล่นจริงกดเกิดใหม่ภายใน 4–10 วินาที" }),
                "ระบบเกิดใหม่ของเกม: ตายครั้งแรกบางแมตช์เกมเสนอให้ “ชุบตัวเอง” ผู้เล่นต้องกดซื้อเอง ตายครั้งที่สองไม่มีให้ชุบ · บอทไม่กดซื้อการชุบ"),
        maint: grp("ข้อความบนหน้าปิดปรับปรุง", f("maint_title", "หัวข้อ", { maxlength: 80, req: true, wide: true })
                + f("maint_text", "ข้อความถึงลูกค้า", { area: true, wide: true, maxlength: 1000, hint: "ขึ้นบรรทัดใหม่ได้ · เว้นว่าง = แสดงแค่หัวข้อ" })
                + `<div class="wide start-preview"><button type="button" class="btn" data-act="maint-preview">${ic("eye")}ดูตัวอย่างหน้าที่ลูกค้าเห็น</button>
                    <span class="hint">แสดงข้อความที่พิมพ์อยู่ตอนนี้ ไม่ต้องบันทึกก่อน</span></div>`,
                "ระหว่างปิดอัพเดท ลูกค้าเห็นหน้านี้แทนเว็บ (ยังเห็นแถบโปรไฟล์ไว้ออกจากระบบ) แอดมินใช้งานได้ตามปกติ · ปุ่มติดต่อแอดมินใช้ช่องทางติดต่อจาก “เว็บไซต์”"),
        "cp-guest": grp("สร้างบัญชีเกม", f("guest_create_per_day", "สร้างได้ต่อคนต่อวัน", { min: 0, max: 100, hint: "0 = ปิด ไม่ให้ลูกค้าสร้าง · แอดมินสร้างได้ไม่จำกัด" })),
        "start-confirm": grp("หน้าต่างคำเตือน", t("start_confirm_enabled", "เปิดคำเตือนก่อนเริ่ม",
                    "กด “เริ่ม” หรือ “เริ่มทำงาน” แล้วต้องกดยืนยันในหน้าต่างนี้ก่อน Panel จึงจะเริ่ม · กดยกเลิก = ไม่เริ่ม · ปิด: เริ่มทันทีแบบเดิม")
                + t("start_confirm_staff", "แสดงกับแอดมินและทีมงานด้วย", "ปิด: แสดงเฉพาะลูกค้า")
                + f("start_confirm_title", "หัวข้อ", { maxlength: 80, req: true, wide: true })
                + f("start_confirm_text", "ข้อความคำเตือน", { area: true, wide: true, maxlength: 1000,
                    hint: "ขึ้นบรรทัดใหม่ได้ · เว้นว่าง = แสดงแค่หัวข้อกับปุ่ม" })
                + f("start_confirm_button", "ข้อความบนปุ่มยืนยัน", { maxlength: 30, req: true })
                + `<div class="wide start-preview"><button type="button" class="btn" data-act="start-confirm-preview">${ic("eye")}ดูตัวอย่างหน้าต่างคำเตือน</button>
                    <span class="hint">แสดงข้อความที่พิมพ์อยู่ตอนนี้ ไม่ต้องบันทึกก่อน</span></div>`,
                "ลูกค้าเห็นข้อความนี้ทุกครั้งที่กดเริ่ม Panel ใช้แจ้งเงื่อนไขหรือความเสี่ยงก่อนเริ่มทำงาน"),
        "cp-guard": grp("เมื่อบัญชีค้าง", cpf("search_timeout_s") + cpf("stall_timeout_min"), "ระบบเริ่มบัญชีนั้นใหม่เองอัตโนมัติ")
            + grp("นับว่าล้มเหลวเมื่อ", cpf("max_restarts") + cpf("max_login_failures"), "บัญชีที่ล้มเหลวจะถูกข้าม แล้วบัญชีถัดไปในคิวจะเริ่มเล่น"),
        protocol: grp("การหาแมตช์", t("native_search", "บัญชี TH หาแมตช์ในภูมิภาค TH แบบเกมจริง", "ปิด: หาเป็น BD ด้วยแม่แบบเดิม · ใช้กับ BR และแรงก์")
                + f("join_token_split", "ขนาดชิ้น token ใน 447 (ไบต์)", { min: 100, max: 5000, hint: "1060 แบบเกมจริง · ปกติไม่ต้องเปลี่ยน" }))
            + grp("รางวัลกิจกรรม EXP", t("activity_rewards_enabled", "รับรางวัลกิจกรรม EXP หลังล็อกอิน", "ปิด: ไม่ส่งคำขอรับรางวัลเลย · บัญชีบอทถูกปฏิเสธ (400) ทุกครั้ง ได้เฉพาะบัญชีที่เคยเข้าเกมจริง") + t("activity_lobby_calls", "เรียก API ล็อบบี้แบบเกมจริงก่อนรับรางวัลกิจกรรม EXP", "ใช้เน็ตราว 575 KB ต่อบัญชี · ทดสอบแล้วไม่ช่วยให้ได้รางวัล แนะนำปิด"), "การ์ด EXP จากกิจกรรม “ล็อกอิน 1/1 วัน” (ปุ่ม “รับ” ในเกม) · ไม่เกี่ยวกับ EXP จากแมตช์")
            + grp("ระหว่างแมตช์", t("udp_join_seq", "ส่งชุดข้อความตอนเข้าแมตช์แบบเกมจริง (ยังไม่แนะนำ)",
                    "เกมจริงส่ง 12 ข้อความติดกันหลังเข้าแมตช์ บอทเขียนได้ 2 (ข้อมูลเครื่อง 1026 + ช่องอุปกรณ์ 1446) · แต่วัดจากแคปเจอร์ของบอท 14 แมตช์: เซิร์ฟเวอร์ตอบรับแค่ถึง 448 แล้วไม่เคยตอบรับข้อความถัดไปเลย เพราะหลัง 448 ต้องใช้ session key ของแอนตี้ชีตซึ่งเรายังทำไม่ได้ · เปิดไว้ก็ถูกทิ้งทั้งหมด (ดู rel_out / ack_next ในล็อกจบแมตช์)")
                + t("udp_loading_end", "ส่ง “โหลดเสร็จ” หลังเข้าแมตช์")
                + t("udp_state_sync", "ส่งสถานะผู้เล่นแบบเกมจริง", "บนเกาะรอส่ง ~7 ครั้ง/วินาที แล้วหยุดตอนขึ้นเครื่องบิน (เกมจริงก็หยุด) หรือเมื่อเซิร์ฟเวอร์เริ่มแก้ตำแหน่งให้ · ปิด: ไม่ส่งเลย")
                + t("udp_time_sync", "ตอบการซิงค์เวลาของเซิร์ฟเวอร์")
                + f("udp_ack_delay_s", "รวมการตอบรับ (ACK) ทุก (วินาที)", { min: 0, max: 1, step: 0.05, hint: "0 = ตอบทุกข้อความทันที (แบบเก่า)" })
                + t("gw_anticheat_report", "ส่ง 0x28 anti-cheat replay", "ส่งข้อมูล 0x28 + 0x1d จากเกมจริง (data/anticheat_replay.json) ตอนเชื่อมต่อ + ระหว่างแมตช์ · gateway เปิดค้างระหว่างเล่น")
                + f("gw_anticheat_oracle", "Oracle bridge URL", { maxlength: 200, ph: "http://127.0.0.1:9028", wide: true, hint: "ว่าง = ปิด · ต้องรัน oracle_server.py กับ emulator ก่อน · ถ้าตั้งค่า จะใช้แทน replay" }))
            + grp("ตอนออกจากแมตช์", t("udp_quit_on_leave", "ส่งคำขอออกจากแมตช์ก่อนออก", "เฉพาะออกตอนยังไม่ตาย · ตายแล้วเงียบเฉย ๆ ไม่ส่ง แบบเกมจริง")
                + f("udp_quit_grace_s", "รอหลังส่งคำขอออก (วินาที)", { min: 0, max: 60, step: 0.5, hint: "0 = ปิดการเชื่อมต่อทันทีแบบเกมจริง" })),
        captcha: grp("Cloudflare Turnstile", t("captcha_enabled", "เปิดช่องยืนยันว่าไม่ใช่หุ่นยนต์",
                    "ทุกคนต้องผ่านช่องยืนยันก่อนเข้าสู่ระบบหรือสมัครสมาชิก · ก่อนเปิดใช้หรือเปลี่ยนคีย์ ต้องกด “ทดสอบ” ให้ผ่านก่อน")
                + f("captcha_site_key", "Site key", { maxlength: 100, ph: "0x4AAAA…", wide: true })
                + f("captcha_secret_key", "Secret key", { type: "password", maxlength: 200, wide: true,
                    ph: s.captcha_secret_key_set ? "ตั้งไว้แล้ว (เว้นว่าง = ไม่เปลี่ยน)" : "0x4AAAA…" })
                + `<div class="wide captcha-test"><div class="row"><button type="button" class="btn sm" data-act="captcha-test">${ic("shield")}ทดสอบ</button>
                    <span class="hint" data-captcha-status>ใส่ Site key แล้วกด “ทดสอบ”</span></div>
                    <div class="captcha" id="set-captcha"></div><input type="hidden" name="captcha_test_token" value=""></div>`,
                `สร้างคีย์ที่ Cloudflare → Turnstile → Add widget · ใส่โดเมนของเว็บนี้ (${esc(location.hostname)}) · Widget mode: Managed แล้วคัดลอก Site key และ Secret key มาใส่`),
    };
    const item = c => `<button type="button" class="bo-set-item${c.key === cur ? " active" : ""}" data-set="${c.key}"${c.key === cur ? ` aria-current="true"` : ""}>
        <span class="bo-set-ic">${ic(c.icon)}</span><span class="bo-set-txt"><b>${esc(setTitle(c))}</b><small data-sum="${c.key}"></small></span>
        <span class="sr-only"></span><i class="bo-set-flag" aria-hidden="true"></i>${ic("chevron", "bo-set-chev")}</button>`;
    return `<form id="bo-settings" class="bo-set" data-open="${open ? 1 : 0}" novalidate>
        <nav class="bo-set-nav" aria-label="หมวดการตั้งค่า">${SET_GROUPS.map(([g, label]) => `<div class="bo-set-group"><div class="bo-set-glabel">${label}</div>
            <div class="bo-set-list">${SET_CATS.filter(c => c.group === g).map(item).join("")}</div></div>`).join("")}</nav>
        <div class="bo-set-main">${SET_CATS.map(c => `<section class="bo-pane" data-pane="${c.key}" aria-labelledby="bp-${c.key}"${c.key === cur ? "" : " hidden"}>
            <header class="bo-pane-head"><button type="button" class="btn sm ghost bo-set-back" data-set-back>${ic("chevron", "back-chev")}ตั้งค่าทั้งหมด</button>
                <h2 id="bp-${c.key}" tabindex="-1">${ic(c.icon)}${esc(setTitle(c))}</h2><p class="hint">${c.desc}</p></header>
            <div class="card bo-pane-body">${panes[c.key]}</div></section>`).join("")}</div>
        <div class="bo-save" id="bo-save" hidden><span id="bo-save-msg"></span><span class="spacer"></span>
            <button type="button" class="btn" data-act="bo-settings-reset">ยกเลิก</button><button type="submit" class="btn primary">${ic("check")}บันทึกการตั้งค่า</button></div>
    </form>`;
}
/** « ตั้งค่าระบบ » : changement de rubrique, champs liés, rubriques modifiées, erreurs sous chaque champ, enregistrement. */
function bindSettings(form, view, body) {
    const edited = new Set();          // rubriques modifiées depuis le dernier enregistrement
    const get = name => { const el = form.elements[name]; return !el ? "" : el.type === "checkbox" ? el.checked : el.value; };
    const paneOf = el => el.closest("[data-pane]")?.dataset.pane;
    const compact = () => matchMedia("(max-width: 899px)").matches;
    const select = (key, open) => {
        view.setCat = key;
        view.setOpen = open;
        lsSet("ffp.boset", key);
        form.dataset.open = open ? "1" : "0";
        $$(".bo-set-item", form).forEach(b => {
            const on = b.dataset.set === key;
            b.classList.toggle("active", on);
            if (on) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
        });
        $$(".bo-pane", form).forEach(p => { p.hidden = p.dataset.pane !== key; });
        syncAdminNav();
    };
    // champs liés : valeur de l'objectif, nombres par mode, sens des valeurs spéciales, exemples, résumés de la liste
    const sync = () => {
        $$("[data-special]", form).forEach(el => {
            el.textContent = valueMeaning(el.dataset.special, el.parentElement.querySelector("input").value);
            el.hidden = !el.textContent;
        });
        const dl = $('[data-calc="default-level"]', form);
        if (dl) {
            const v = Number(get("cp_level"));
            dl.textContent = !Number.isInteger(v) || v < 0 ? "" : v === 0 ? "ไม่จำกัด: แต่ละบัญชีเล่นไปเรื่อย ๆ ไม่สลับไปบัญชีถัดไปเอง"
                : `แต่ละบัญชีเล่นถึงเลเวล ${v} แล้วบัญชีถัดไปในคิวเริ่มเอง`;
            dl.hidden = !dl.textContent;
        }
        $$("[data-sum]", form).forEach(el => { el.textContent = SET_SUMMARY[el.dataset.sum](get); });
        // ยศตัวแทน : aperçu de la carte avec ce qui est écrit (pas encore enregistré compris)
        const ap = $('[data-calc="agent-preview"]', form);
        if (ap) setHTML(ap, `<span class="flabel">ตัวอย่างที่ลูกค้าเห็น</span>${agentCardHTML(null, null, `tabindex="-1" aria-hidden="true"`, false, {
            title: get("agent_card_title"), text: get("agent_card_text"), button: get("agent_card_button"),
            min: Number(get("agent_min")) || 0, renew_min: Number(get("agent_renew_min")) || 0, days: Number(get("agent_days")) || 0,
            points_name: get("points_name") || "พ้อย" })}`);
    };
    // pastilles de la liste (modifiée / à corriger) et barre « บันทึก »
    const flags = () => {
        $$(".bo-set-item", form).forEach(b => {
            const key = b.dataset.set, err = !!$(`[data-pane="${key}"] [aria-invalid="true"]`, form);
            b.classList.toggle("err", err);
            b.classList.toggle("dirty", !err && edited.has(key));
            $(".sr-only", b).textContent = err ? " (มีช่องที่ต้องแก้)" : edited.has(key) ? " (แก้ไขแล้ว ยังไม่บันทึก)" : "";
        });
        $("#bo-save", form).hidden = !edited.size;
        $("#bo-save-msg", form).textContent = `ยังไม่ได้บันทึก: ${SET_CATS.filter(c => edited.has(c.key)).map(setTitle).join(", ")}`;
    };
    const errId = el => `fe-${el.name.replace(/[^a-z0-9_]/gi, "-")}`;
    const setErr = (el, msg) => {
        let span = document.getElementById(errId(el));
        if (!span) {
            span = document.createElement("span");
            span.className = "field-err";
            span.id = errId(el);
            const wrap = el.closest("label");
            if (!wrap || wrap.classList.contains("bo-toggle")) (wrap || el).after(span); else wrap.append(span);
        }
        span.textContent = msg;
        el.setAttribute("aria-invalid", "true");
        el.setAttribute("aria-describedby", span.id);
    };
    const clearErr = el => {
        if (!el?.name || !el.hasAttribute("aria-invalid")) return;
        el.removeAttribute("aria-invalid");
        el.removeAttribute("aria-describedby");
        document.getElementById(errId(el))?.remove();
    };
    const goTo = el => {
        select(paneOf(el), true);
        if (compact()) window.scrollTo(0, 0);
        el.focus({ preventScroll: true });
        el.scrollIntoView({ block: "center", behavior: isLite() ? "auto" : "smooth" });
    };
    // contrôle avant l'envoi, mêmes bornes que le serveur : le message s'affiche sous le champ
    const problem = el => {
        if (!el.name || el.disabled || el.closest("label")?.hidden) return "";
        const val = el.value.trim();
        if (el.type === "number") {
            const lo = el.min === "" ? null : Number(el.min), hi = el.max === "" ? null : Number(el.max), v = Number(val);
            if (val !== "" && Number.isFinite(v) && (lo === null || v >= lo) && (hi === null || v <= hi)) return "";
            return lo !== null && hi !== null ? `ใส่ตัวเลข ${fmtN(lo)} ถึง ${fmtN(hi)}` : lo !== null ? `ใส่ตัวเลขตั้งแต่ ${fmtN(lo)} ขึ้นไป` : "ใส่ตัวเลข";
        }
        if (el.required && !val) return "ช่องนี้ห้ามว่าง";
        if (el.name === "support_url" && val && !/^https?:\/\/\S+$/i.test(val)) return "ต้องเป็นลิงก์ที่ขึ้นต้นด้วย https:// หรือ http://";
        if (el.dataset.list) {
            const nums = parseNums(val), max = Number(el.dataset.list);
            if (nums.some(n => !Number.isInteger(n) || n < 1 || n > max)) return `ใส่ตัวเลข 1–${fmtN(max)} คั่นด้วยจุลภาค`;
            if (new Set(nums).size > Number(el.dataset.listCount)) return `ใส่ได้ไม่เกิน ${el.dataset.listCount} ค่า`;
        }
        return "";
    };
    // erreurs du serveur (« clé: message ; … ») : ramenées sous le champ concerné, avec un libellé lisible
    const SERVER_HINTS = [[/เลเวลเริ่มต้น/, "cp_level"], [/เลเวลที่ลูกค้าเลือกได้/, "client_level_choices"], [/normal_levels/, "normal_levels"]];
    const serverErrors = message => {
        let placed = 0;
        for (const part of String(message).replace(/Panel ของลูกค้า:\s*/g, "").split(/;\s*/).filter(Boolean)) {
            const m = part.match(/^([a-z_]+)(?::\s*|\s+)(.+)$/);
            let el = m && (form.elements[m[1]] || form.elements[`cp:${m[1]}`]), text = m ? m[2] : part;
            if (!el) {
                const hit = SERVER_HINTS.find(([re]) => re.test(part));
                el = hit && form.elements[hit[1]];
                text = part;
            }
            if (el?.name) { setErr(el, text); placed++; }
        }
        return placed;
    };
    const onEdit = e => {
        const key = e.target.name && paneOf(e.target);
        if (!key) return;
        edited.add(key);
        view.dirty = true;
        clearErr(e.target);
        if (e.target.name === "load_guard_lag_ms") clearErr(form.elements.load_guard_resume_ms);
        sync();
        flags();
    };
    form.addEventListener("input", onEdit);
    form.addEventListener("change", onEdit);
    $$(".bo-set-item", form).forEach(b => b.onclick = () => {
        const small = compact();
        select(b.dataset.set, true);
        if (small) {
            window.scrollTo(0, 0);
            $(`#bp-${b.dataset.set}`, form)?.focus({ preventScroll: true });
        } else if (form.getBoundingClientRect().top < (parseFloat(getComputedStyle(form).scrollMarginTop) || 0)) {
            form.scrollIntoView({ block: "start" });
        }
    });
    $$("[data-set-back]", form).forEach(b => b.onclick = () => {
        select(view.setCat, false);
        window.scrollTo(0, 0);
        $(`.bo-set-item[data-set="${view.setCat}"]`, form)?.focus({ preventScroll: true });
    });
    bindGo(form, view);
    form.onsubmit = async e => {
        e.preventDefault();
        $$('[aria-invalid="true"]', form).forEach(clearErr);
        let first = null, count = 0;
        for (const el of form.elements) {
            const msg = problem(el);
            if (msg) { setErr(el, msg); count++; first = first || el; }
        }
        const lag = form.elements.load_guard_lag_ms, res = form.elements.load_guard_resume_ms;
        if (!lag.hasAttribute("aria-invalid") && !res.hasAttribute("aria-invalid") && Number(lag.value) > 0
            && Number(res.value) >= Number(lag.value)) {
            setErr(res, "ต้องน้อยกว่าค่าพักแมตช์ใหม่");
            count++;
            first = first || res;
        }
        if (count) {
            flags();
            goTo(first);
            toast(`ยังบันทึกไม่ได้: มี ${count} ช่องที่ต้องแก้ (ดูข้อความสีแดง)`, true);
            return;
        }
        const out = {}, panel = {};
        for (const el of form.elements) {
            if (!el.name || el.name === "cp_level") continue;
            if (el.name.startsWith("cp:")) {     // réglages des Panels des clients : envoyés ensemble (client_panel)
                panel[el.name.slice(3)] = el.type === "checkbox" ? el.checked : el.type === "number" ? Number(el.value) : el.value;
                continue;
            }
            if (el.type === "checkbox") out[el.name] = el.checked;
            else if (el.dataset.list) out[el.name] = parseNums(el.value);
            else if (el.type === "number") out[el.name] = el.value === "" ? null : Number(el.value);
            else out[el.name] = el.value;
        }
        const level = Number(form.elements.cp_level.value);     // niveau par défaut : 0 = sans limite de niveau
        out.client_panel = { ...panel, objective_type: level > 0 ? "level" : "none", objective_value: level > 0 ? level : 0 };
        const btn = $('#bo-save [type="submit"]', form);
        btn.disabled = true;
        let r;
        try {
            r = await api("PUT", "/api/admin/settings", out);
        } catch (err) {
            btn.disabled = false;
            const placed = serverErrors(err.message);
            flags();
            const bad = $('[aria-invalid="true"]', form);
            if (bad) goTo(bad);
            toast(placed ? `ยังบันทึกไม่ได้: มี ${placed} ช่องที่ต้องแก้ (ดูข้อความสีแดง)` : err.message, true);
            return;
        }
        toast("บันทึกการตั้งค่าแล้ว");
        view.dirty = false;
        S.site = { ...S.site, site_name: r.site_name, tagline: r.tagline, announcement: r.announcement, support_text: r.support_text,
            support_url: r.support_url, reg_mode: r.reg_mode, topup_enabled: r.topup_enabled,
            client_level_choices: r.client_level_choices, points_name: r.points_name,
            normal_levels: r.normal_levels, premium_levels: r.premium_levels, premium_unlimited: r.premium_unlimited,
            agent_enabled: r.agent_enabled, agent_min: r.agent_min, agent_renew_min: r.agent_renew_min, agent_days: r.agent_days,
            agent_card_title: r.agent_card_title, agent_card_text: r.agent_card_text, agent_card_button: r.agent_card_button,
            start_confirm_enabled: r.start_confirm_enabled, start_confirm_staff: r.start_confirm_staff,
            start_confirm_title: r.start_confirm_title, start_confirm_text: r.start_confirm_text, start_confirm_button: r.start_confirm_button,
            custom_level_enabled: r.custom_level_enabled, maint_enabled: r.maint_enabled, maint_title: r.maint_title, maint_text: r.maint_text,
            play_ranked_enabled: r.play_ranked_enabled, play_classic_enabled: r.play_classic_enabled,
            play_rank_enabled: r.play_rank_enabled, play_risky_enabled: r.play_risky_enabled,
            play_parallel_enabled: r.play_parallel_enabled };
        VIEWS.backoffice.maint = null;      // fenêtre « ปิดอัพเดทระบบ » : le texte enregistré ici
        FF.onApp();
        view.settings(body);
    };
    sync();
    flags();
}
function bindGo(root, view) {
    $$("[data-bo-go]", root).forEach(b => b.onclick = () => view.show(b.dataset.boGo));
}
/** Sous le montant d'une commande du portefeuille : montant à virer (en attente) ou réellement reçu s'il diffère. */
function walletPayNote(t) {
    if (!isWallet(t)) return "";
    if (t.paid_amount) {
        const paid = payText(t.paid_amount);
        return paid !== fmtN(t.amount) || t.requested_amount ? `<div class="hint">โอนจริง ฿${paid}${t.requested_amount ? ` (ขอไว้ ${fmtN(t.requested_amount)})` : ""}</div>` : "";
    }
    return t.pay_amount && t.pay_amount.slice(-2) !== "00" ? `<div class="hint">ยอดโอน ฿${payText(t.pay_amount)}</div>` : "";
}
/** Commandes du back-office ; compact (aperçu de « ภาพรวม ») : forfait et heure sous le nom, sans colonnes État / Heure. */
function topupRows(items, compact) {
    return `<div class="table-wrap"><table class="rtable"><thead><tr><th>สลิป</th><th>สมาชิก</th>${compact ? "" : "<th>รายการ</th>"}<th class="num">ยอดเงิน</th>${compact ? "" : "<th>สถานะ</th><th>เวลา</th>"}<th></th></tr></thead><tbody>
        ${items.map(t => {
            const [label, color] = topupState(t);
            const tmn = isWallet(t);
            // à décider : virement avec justificatif ; portefeuille pas (encore) reconnu ; payée mais pas appliquée
            const review = t.status === "pending" || (tmn && ["expired", "cancelled"].includes(t.status));
            const what = orderName(t);
            const data = `data-id="${t.id}" data-amount="${t.amount}" data-user="${esc(t.username)}" data-what="${esc(what)}"${isAgentOrder(t) ? ` data-agent="1"` : ""}`;
            return `<tr>
                <td data-label="สลิป">${t.has_slip ? `<img class="slip-thumb" loading="lazy" src="/api/topups/${t.id}/slip" alt="สลิปของ ${esc(t.username)}" data-act="slip-view" data-id="${t.id}">` : `<span class="faint">ไม่มี</span>`}</td>
                <td data-label="สมาชิก"><div><b>${esc(t.username)}</b>${compact ? `<div class="hint">${esc(what)} · ${esc(fmtDT(t.created_at))}</div>` : ""}${tmn ? `<div class="hint">${WALLET_LABEL[t.method]}${t.ref ? ` · ${esc(t.ref)}` : ""}</div>` : ""}${t.note && !compact ? `<div class="hint">${esc(t.note)}</div>` : ""}</div></td>
                ${compact ? "" : `<td data-label="รายการ"><div>${esc(what)}${t.order ? `<div class="hint">${esc(orderKindText(t.order))}</div>` : ""}</div></td>`}
                <td data-label="ยอดเงิน" class="num"><b>${fmtBaht(t.amount)}</b>${walletPayNote(t)}</td>
                ${compact ? "" : `<td data-label="สถานะ"><div>${pill(label, color)}${t.reviewed_by || t.admin_note ? `<div class="hint">${esc([t.reviewed_by, t.admin_note].filter(Boolean).join(" · "))}</div>` : ""}</div></td>
                <td data-label="เวลา">${esc(fmtDT(t.created_at))}</td>`}
                <td data-label=""><div class="btn-row" style="justify-content:flex-end">${review ? `
                    <button class="btn sm danger" data-act="bo-tp-reject" data-id="${t.id}">ปฏิเสธ</button>
                    <button class="btn sm primary" data-act="bo-tp-approve" ${data}>${ic("check")}อนุมัติ</button>`
                    : t.status === "paid_error" ? `
                    <button class="btn sm" data-act="bo-tp-resolve" ${data}>จัดการแล้ว</button>
                    <button class="btn sm primary" data-act="bo-tp-approve" ${data} data-retry="1">${ic("restart")}${compact ? "เปิดใช้อีกครั้ง" : "ลองเปิดใช้อีกครั้ง"}</button>` : ""}</div></td></tr>`;
        }).join("")}</tbody></table></div>`;
}

// ---------- fenêtres du back-office ----------
async function planModal(c) {
    const [pkgs, info] = await Promise.all([act(() => api("GET", "/api/admin/packages")), act(() => api("GET", `/api/admin/users/${c.id}/plans`))]);
    if (!pkgs || !info) return;
    const rows = info.plans;
    const segs = p => p.segments.length > 1 ? ` · ${p.segments.map(x => `${fmtN(x.accounts)} แอค ถึง ${fmtFull(x.until)}`).join(" → ")}` : "";
    const opt = x => `<option value="${x.panel_id}">${esc(x.panel_name)}${x.plan ? ` · ${esc(x.plan.name)} ${fmtN(x.plan.accounts)} แอค` : " · ยังไม่มีแพ็กเกจ"}</option>`;
    const m = openModal(`${modalHead(`แพ็กเกจของ ${esc(c.username)}`)}
        <p class="muted" style="margin-top:0">แพ็กเกจแยกตาม Panel · กำหนดโดยแอดมิน ลูกค้าไม่ต้องชำระเงิน · ต่ออายุ: เลือก Panel แล้วใส่ชั่วโมงที่ใช้ได้อีก</p>
        ${c.expires_at ? `<p class="notice">${ic("alert")}<span>ยูสนี้ถูกตั้งวันหมดอายุทั้งยูสไว้ถึง <b>${esc(fmtFull(c.expires_at))}</b> (หน้าต่ออายุแบบเก่า) สมาชิกแพ็กเกจไม่ต้องมี
            <button type="button" class="btn sm" id="pl-unl">ยกเลิก (ไม่จำกัด)</button></span></p>` : ""}
        <div class="tx-list">${rows.length ? rows.map(x => `<div class="tx"><div class="tx-ic ${x.plan?.active ? "plus" : "minus"}">${ic("layers")}</div>
            <div style="min-width:0"><b>${esc(x.panel_name)}</b><small>${x.plan ? `${esc(x.plan.name)} · ${fmtN(x.plan.accounts)} แอค · ${x.plan.active ? `ถึง ${esc(fmtFull(x.plan.expires_at))}${esc(segs(x.plan))}` : "หมดอายุแล้ว"}` : "ยังไม่มีแพ็กเกจ"}</small></div>
            <div class="tx-amt">${x.running ? pill("ทำงาน", "green") : ""}</div></div>`).join("") : empty("layers", "ยังไม่มี Panel")}</div>
        <form class="bo-form" style="margin-top:12px"><div class="bo-fields">
            <label class="wide">Panel<select name="panel">${rows.map(opt).join("")}<option value="">＋ Panel ใหม่ (หรือ Panel ที่ยังไม่มีแพ็กเกจ)</option></select></label>
            <label class="wide">แพ็กเกจ<select name="pkg">${pkgs.map(p => `<option value="${p._id}">${esc(p.name)} · ฿${fmtN(p.price)}/${esc(hoursText(p.period_hours))}</option>`).join("")}</select></label>
            <label>จำนวนแอค<input name="accounts" type="number" min="1" max="1000" value="1"></label>
            <label>ใช้ได้อีก (ชั่วโมง)<input name="hours" type="number" min="1" value="24"><span class="hint">นับจากตอนนี้ แทนที่แพ็กเกจเดิมของ Panel นั้น</span></label></div>
            <div class="modal-foot"><button type="button" class="btn danger" id="pl-remove">${ic("trash")}ยกเลิกแพ็กเกจของ Panel นี้</button><span class="spacer"></span>
                <button type="button" class="btn" data-act="modal-close">ปิด</button><button class="btn primary" type="submit">${ic("check")}บันทึก</button></div></form>`);
    const f = $("form", m), rm = $("#pl-remove", m);
    const sync = () => {
        const x = rows.find(y => y.panel_id === f.panel.value), p = x?.plan;
        if (p) {
            f.pkg.value = p.package_id;
            f.accounts.value = p.accounts || 1;
            f.hours.value = p.active ? Math.max(1, Math.round(p.remaining_s / 3600)) : 24;
        }
        rm.hidden = !p;
    };
    f.panel.onchange = sync;
    sync();
    // ouvert depuis หลังบ้าน → สมาชิก ou depuis la page « ผู้ใช้ » (bouton ต่ออายุ) : la liste affichée est relue
    const refresh = () => FF.refreshMembers();
    f.onsubmit = async e => {
        e.preventDefault();
        const r = await act(() => api("POST", `/api/admin/users/${c.id}/plan`, { panel_id: f.panel.value, package_id: f.pkg.value,
            accounts: Number(f.accounts.value), hours: Number(f.hours.value) }), "บันทึกแพ็กเกจแล้ว");
        if (r) { closeModal(); refresh(); }
    };
    rm.onclick = async () => {
        const x = rows.find(y => y.panel_id === f.panel.value);
        if (!x || !await confirmBox(`ยกเลิกแพ็กเกจของ ${x.panel_name} (${c.username})? Panel นี้จะหยุดทันที`, { danger: true, ok: "ยกเลิกแพ็กเกจ" })) return;
        if (await act(() => api("POST", `/api/admin/users/${c.id}/plan`, { panel_id: x.panel_id, package_id: "" }), "ยกเลิกแพ็กเกจแล้ว")) { closeModal(); refresh(); }
    };
    const unl = $("#pl-unl", m);
    if (unl) unl.onclick = async () => {
        if (await act(() => api("PATCH", `/api/clients/${c.id}`, { unlimited: true }), "ยกเลิกวันหมดอายุทั้งยูสแล้ว")) { closeModal(); await loadClients(); refresh(); }
    };
}
FF.planModal = planModal;
/** พ้อย d'un membre : solde, ajouter / retirer (motif), historique. */
async function pointsModal(c) {
    const info = await act(() => api("GET", `/api/admin/users/${c.id}/points`));
    if (!info) return;
    const pts = esc(ptsName());
    const m = openModal(`${modalHead(`${pts}ของ ${esc(c.username)}`)}
        ${c.id === S.me.id ? `<p class="hint" style="margin-top:0">${pts}ของคุณเอง (แอดมิน) · จ่ายค่าแพ็กเกจได้แบบทดสอบ แพ็กเกจไม่เปลี่ยน</p>` : ""}
        <div class="pts-box"><div><small>คงเหลือ</small><b id="pm-bal">${fmtN(info.balance)}</b></div>
            ${info.agent?.active ? `<div><small>ในนี้เป็น${pts}ตัวแทน (หมดอายุ ${esc(fmtDT(info.agent.expires_at))})</small><b>${fmtN(info.agent.points)}</b></div>` : ""}</div>
        <form class="bo-form"><div class="bo-fields">
            <label>จำนวน${pts}<input name="amount" type="number" min="1" max="100000000" required placeholder="เช่น 100"></label>
            <label>หมายเหตุ (ลูกค้าเห็น)<input name="note" maxlength="200" placeholder="เช่น โปรโมชัน หรือ คืนเงิน"></label></div>
            <div class="modal-foot"><button type="button" class="btn" data-act="modal-close">ปิด</button><span class="spacer"></span>
                <button type="button" class="btn danger" data-sign="-1">${ic("minus")}หัก${pts}</button>
                <button type="button" class="btn primary" data-sign="1">${ic("plus")}เพิ่ม${pts}</button></div></form>
        <div class="section-title" style="margin-top:14px"><h3 style="margin:0">ประวัติ</h3></div><div id="pm-list">${pointsList(info.items, true)}</div>`);
    const f = $("form", m);
    f.onsubmit = e => e.preventDefault();
    $$("[data-sign]", m).forEach(b => b.onclick = async () => {
        const n = Math.floor(Number(f.amount.value));
        if (!(n > 0)) return toast(`ใส่จำนวน${ptsName()}ที่มากกว่า 0`, true);
        const delta = n * Number(b.dataset.sign);
        const r = await withSpinner(b, () => act(() => api("POST", `/api/admin/users/${c.id}/points`, { delta, note: f.note.value }),
            delta > 0 ? `เพิ่ม${ptsName()} ${fmtN(n)} แล้ว` : `หัก${ptsName()} ${fmtN(n)} แล้ว`));
        if (!r) return;
        $("#pm-bal", m).textContent = fmtN(r.balance);
        setHTML($("#pm-list", m), pointsList(r.items, true));
        f.reset();
        c.points = r.balance;
        // listes et soldes affichés ailleurs : à jour (membres, ผู้ดูแลระบบ, son propre solde)
        if (c.id === S.me.id) { S.me.points = r.balance; renderProfileButton(); }
        FF.refreshMembers();
        if (S.view === "profile" && c.id === S.me.id) VIEWS.profile.refresh();
    });
}
/** ยศตัวแทน d'un membre : état, jours ajoutés (après la fin en cours ; sinon à partir de maintenant, sans พ้อย),
 *  retrait (ses พ้อย de ตัวแทน expirent avec lui). */
function agentModal(c) {
    const a = c.agent, on = !!a?.active, pts = esc(ptsName());
    const m = openModal(`${modalHead(`ยศตัวแทนของ ${esc(c.username)}`)}
        <div class="pts-box"><div><small>สถานะ</small><b>${on ? "ตัวแทน" : a ? "หมดอายุแล้ว" : "ยังไม่เป็นตัวแทน"}</b></div>
            ${a ? `<div><small>${on ? "ใช้ได้ถึง" : "หมดเมื่อ"}</small><b>${esc(fmtDT(a.expires_at))}</b></div>` : ""}
            ${on ? `<div><small>${pts}ตัวแทน</small><b>${fmtN(a.points)}</b></div>` : ""}
            ${a?.paid ? `<div><small>จ่ายค่ายศแล้ว</small><b>฿${fmtN(a.paid)}</b></div>` : ""}</div>
        <p class="hint">${on ? `เพิ่มวันต่อจากวันหมดอายุเดิม ${pts}ตัวแทนที่เหลือใช้ได้นานขึ้นด้วย · ถอดยศ = หมดอายุทันที ${pts}ตัวแทนที่เหลือหมดไปด้วย`
            : `ให้ยศตัวแทนเริ่มจากตอนนี้ (ไม่ได้${pts}) · ลูกค้าได้${pts}เมื่อซื้อยศเอง หรือแอดมินเพิ่ม${pts}ให้ที่ปุ่ม ${pts}`}</p>
        <form class="bo-form"><div class="bo-fields"><label>${on ? "เพิ่มยศอีก (วัน)" : "ให้ยศ (วัน)"}<input name="days" type="number" min="1" max="3650" value="30" required></label></div>
            <div class="modal-foot">${on ? `<button type="button" class="btn danger" id="ag-end">${ic("x")}ถอดยศ</button>` : ""}<span class="spacer"></span>
                <button type="button" class="btn" data-act="modal-close">ปิด</button><button class="btn primary" type="submit">${ic("crown")}${on ? "เพิ่มวัน" : "ให้ยศตัวแทน"}</button></div></form>`);
    const done = async body => {
        const r = await act(() => api("POST", `/api/admin/users/${c.id}/agent`, body), body.end ? "ถอดยศตัวแทนแล้ว" : "บันทึกยศตัวแทนแล้ว");
        if (!r) return;
        closeModal();
        FF.refreshMembers();
    };
    $("form", m).onsubmit = e => {
        e.preventDefault();
        const days = Math.floor(Number(e.target.days.value));
        if (!(days >= 1 && days <= 3650)) return toast("ใส่จำนวนวัน 1 ถึง 3650", true);
        done({ days });
    };
    const end = $("#ag-end", m);
    if (end) end.onclick = async () => {
        if (await confirmBox(`ถอดยศตัวแทนของ ${c.username}? ${ptsName()}ตัวแทนที่เหลือ ${fmtN(a.points)} จะหมดอายุทันที`, { danger: true, ok: "ถอดยศ" })) done({ end: true });
    };
}
function packageModal(p) {
    const v = p || { name: "", description: "", price: 5, period_hours: 24, max_parallel: 1, premium: false, min_accounts: 1, max_accounts: 50, badge: "", active: true, order: 0,
        max_matches: 0, play_minutes: 0, rest_minutes: 0 };
    const feats0 = pkgFeatures(v).join("\n");
    const m = openModal(`${modalHead(p ? `แก้ไข ${esc(p.name)}` : "เพิ่มแพ็กเกจ")}
        <form class="bo-form"><div class="bo-fields">
            <label class="wide">ชื่อแพ็กเกจ<input name="name" maxlength="40" required value="${esc(v.name)}"></label>
            <label class="wide">คำอธิบาย<input name="description" maxlength="200" value="${esc(v.description)}"></label>
            <label>ราคา (บาท ต่อแอค ต่อรอบ)<input name="price" type="number" min="0" value="${v.price}"><span class="hint">0 = ฟรี ลูกค้ากดรับได้เลย</span></label>
            <label>ราคาตัวแทน (บาท ต่อแอค ต่อรอบ)<input name="agent_price" type="number" min="0" value="${v.agent_price ?? ""}" placeholder="เว้นว่าง = ราคาปกติ">
                <span class="hint">ตัวแทนที่ยศยังไม่หมดอายุจ่ายราคานี้ (ทุกช่องทางชำระเงิน) · ต้องไม่มากกว่าราคาปกติ · ลูกค้าทั่วไปไม่เห็นราคานี้</span></label>
            <label>รอบเวลา (ชั่วโมง)<input name="period_hours" type="number" min="1" value="${v.period_hours}"><span class="hint">24 = 1 วัน</span></label>
            <label class="bo-toggle wide"><input type="checkbox" name="premium" ${v.premium ? "checked" : ""}><span class="switch" aria-hidden="true"></span>
                <span>ใช้โหมด Premium ได้<small>เปิด: ตอนเพิ่มแอคเค้า ลูกค้าเลือกได้ทั้ง Normal และ Premium (หยุดที่เลเวล ${premiumLevelsText()} · แมพ Ranked หรือ Classic · ปลอดภัยหรือปั้มเสี่ยง) · ปิด: เลือกได้แค่ Normal (ปลอดภัย 1 แมตช์ต่อแอค)</small></span></label>
            <label>แมตช์พร้อมกันต่อแอค ตอนปั้มเสี่ยง<input name="max_parallel" type="number" min="0" max="100" value="${v.max_parallel}"><span class="hint">ใช้กับโหมด Premium แบบปั้มเสี่ยง · 0 = ไม่จำกัด (เล่นได้เท่าที่เครื่องรับไหว) · ลูกค้าตั้งเองได้ไม่เกินค่านี้ (เปิด / ปิดได้ที่ “เกมและเลเวล”)</span></label>
            <label>เล่นกี่เกมแล้วหยุด (ต่อแอค)<input name="max_matches" type="number" min="0" max="100000" value="${v.max_matches || 0}"><span class="hint">ครบจำนวนนี้ แอคนั้น “เสร็จสิ้น” แม้ยังไม่ถึงเลเวลที่เลือก · นับรวมทุกรอบ · 0 = ไม่จำกัด · ลูกค้าแก้เองไม่ได้</span></label>
            <label>เวลาปั้มต่อรอบ (นาที)<input name="play_minutes" type="number" min="0" max="10080" value="${v.play_minutes || 0}"><span class="hint">แต่ละแอคเล่นครบเวลานี้แล้วหยุดรอบนั้น · 60 = 1 ชม. · 0 = ไม่แบ่งรอบ</span></label>
            <label>พักก่อนเล่นรอบถัดไป (นาที)<input name="rest_minutes" type="number" min="0" max="10080" value="${v.rest_minutes || 0}"><span class="hint">ครบเวลาปั้มแล้วออฟไลน์พักเท่านี้ แล้วกลับมาเล่นเอง (ระหว่างพัก แอคอื่นในคิวเล่นแทน) · 0 = ไม่พัก: ครบเวลาปั้มแล้วหยุดเลย</span></label>
            <p class="hint wide" style="margin:0">จำนวนเกมและเวลาปั้ม / พัก: ลูกค้าเห็นแต่แก้เองไม่ได้ · บันทึกแล้วใช้กับ Panel ของลูกค้าที่ใช้แพ็กเกจนี้ทันที รวมแอคที่กำลังเล่นอยู่</p>
            <label>ซื้อได้ขั้นต่ำ (แอค)<input name="min_accounts" type="number" min="1" value="${v.min_accounts}"></label>
            <label>ซื้อได้สูงสุด (แอค)<input name="max_accounts" type="number" min="1" value="${v.max_accounts}"></label>
            <label>ป้าย (ไม่บังคับ)<input name="badge" maxlength="20" value="${esc(v.badge)}" placeholder="เช่น แนะนำ"></label>
            <label class="wide">จุดเด่น (หนึ่งบรรทัดต่อหนึ่งข้อ)<textarea name="features" rows="6" maxlength="1400">${esc(feats0)}</textarea>
                <span class="hint">เพิ่ม ลบ หรือแก้ข้อความได้ทุกข้อ · ข้อที่แพ็กเกจอื่นมีแต่แพ็กเกจนี้ไม่มี จะขึ้นขีดฆ่าบนการ์ดให้เอง (ข้อความต้องพิมพ์เหมือนกันจึงนับเป็นข้อเดียวกัน)</span></label>
            <label>ลำดับการแสดง<input name="order" type="number" value="${v.order}"></label></div>
            <div class="modal-foot"><button type="button" class="btn" data-act="modal-close">ยกเลิก</button><button class="btn primary" type="submit">${ic("check")}บันทึก</button></div></form>`);
    $("form", m).onsubmit = async e => {
        e.preventDefault();
        const f = e.target, body = {};
        for (const k of ["name", "description", "badge"]) body[k] = f[k].value;
        for (const k of ["price", "period_hours", "max_parallel", "max_matches", "play_minutes", "rest_minutes", "min_accounts", "max_accounts", "order"]) body[k] = Number(f[k].value);
        if (body.rest_minutes > 0 && !(body.play_minutes > 0)) return toast("ตั้งเวลาพักแล้ว ต้องตั้ง “เวลาปั้มต่อรอบ” ด้วย (พักหลังจากปั้มครบเวลา)", true);
        body.agent_price = f.agent_price.value.trim() === "" ? null : Number(f.agent_price.value);     // vide = prix normal
        body.premium = f.premium.checked;
        // points forts : enregistrés seulement s'ils ont été modifiés (sinon ils restent générés d'après le forfait)
        if (f.features.value.trim() !== feats0.trim()) body.features = f.features.value.split("\n").map(x => x.trim()).filter(Boolean);
        const r = await act(() => p ? api("PATCH", `/api/admin/packages/${p._id}`, body) : api("POST", "/api/admin/packages", body), "บันทึกแพ็กเกจแล้ว");
        if (r) { closeModal(); VIEWS.backoffice.show("packages"); }
    };
}
/** หลังบ้าน → โค้ด → สินค้าโค้ดสำหรับตัวแทน : nom, forfait reçu par le client, comptes et durée d'un code, prix payé par
 *  le ตัวแทน, validité d'un code acheté, en vente ou non. `p` absent : nouveau produit. */
function agentCodeModal(p) {
    const pk = VIEWS.backoffice.codeData?.packages || [];
    if (!pk.length) { toast("ยังไม่มีแพ็กเกจ สร้างแพ็กเกจก่อนที่แท็บ “แพ็กเกจ”", true); return; }
    const v = p || { name: "", package_id: pk[0]._id, accounts: 1, hours: 24, price: 10, active: true, order: 0 };
    const days = v.hours % 24 === 0;
    const m = openModal(`${modalHead(p ? `แก้ไข ${esc(p.name)}` : "เพิ่มสินค้าโค้ดสำหรับตัวแทน")}
        <form class="bo-form"><div class="bo-fields">
            <label class="wide"><span class="flabel">ชื่อสินค้า (ตัวแทนเห็นชื่อนี้)${itip("ชื่อที่ตัวแทนเห็นตอนเลือกซื้อโค้ด ควรบอกแพ็กเกจ จำนวนแอค และระยะเวลา เช่น Premium 3 แอค 1 วัน")}</span><input name="name" maxlength="60" required value="${esc(v.name)}" placeholder="เช่น Premium 1 แอค 1 วัน"></label>
            <label class="wide"><span class="flabel">แพ็กเกจที่ลูกค้าได้เมื่อใช้โค้ด${itip("ลูกค้าที่ใส่โค้ดจะได้ Panel ใหม่ 1 อัน พร้อมแพ็กเกจนี้ (โหมด Normal / Premium และแมตช์พร้อมกันต่อแอคตามแพ็กเกจ)")}</span><select name="package_id" required>${pk.map(x =>
                `<option value="${x._id}"${x._id === v.package_id ? " selected" : ""}>${x.premium ? "Premium" : "Normal"} · ${esc(x.name)}${x.active ? "" : " (ปิดขายอยู่)"}</option>`).join("")}</select></label>
            <label><span class="flabel">จำนวนแอคต่อโค้ด${itip("ลูกค้า 1 คนที่ใช้โค้ดนี้ ใส่ไอดีเกมให้บอทเล่นพร้อมกันได้กี่ไอดี เช่น 3 = เล่น 3 ไอดีพร้อมกัน")}</span><input name="accounts" type="number" min="1" max="1000" value="${v.accounts}" required></label>
            <label><span class="flabel">ระยะเวลาต่อโค้ด${itip("ลูกค้าใช้แพ็กเกจได้นานเท่าไร นับจากตอนที่ใส่โค้ด เช่น 1 วัน")}</span><span class="code-dur"><input name="dur" type="number" min="1" value="${days ? v.hours / 24 : v.hours}" required aria-label="ระยะเวลา">
                <select name="unit" aria-label="หน่วย"><option value="24"${days ? " selected" : ""}>วัน</option><option value="1"${days ? "" : " selected"}>ชั่วโมง</option></select></span></label>
            <label><span class="flabel">ราคาต่อโค้ด (บาท)${itip("ราคาที่ตัวแทนจ่ายต่อ 1 โค้ด ระบบไม่คูณจำนวนแอคหรือเวลาให้ ตั้งราคาให้สมกับแอคและเวลาของโค้ด เช่น 3 แอค 1 วัน ≈ 3 เท่าของราคา 1 แอค")}</span><input name="price" type="number" min="1" value="${v.price}" required><span class="hint">ราคาที่ตัวแทนจ่ายต่อ 1 โค้ด · จ่ายด้วยพ้อยได้</span></label>
            <p class="hint wide" style="margin:0">อายุโค้ด: ใช้ได้ตลอดที่ยศของตัวแทนที่ซื้อยังไม่หมดอายุ · ยศหมด = โค้ดที่ยังไม่ใช้ใช้ไม่ได้ ต่ออายุยศแล้วใช้ได้อีก</p>
            <label class="bo-toggle wide"><input type="checkbox" name="active" ${v.active ? "checked" : ""}><span class="switch" aria-hidden="true"></span>
                <span>เปิดขาย<small>ปิด: ตัวแทนไม่เห็นสินค้านี้ · โค้ดที่ซื้อไปแล้วยังใช้ได้</small></span></label>
            <label><span class="flabel">ลำดับการแสดง${itip("เลขน้อยแสดงก่อน ใช้เรียงสินค้าในหน้าแพ็กเกจของตัวแทน")}</span><input name="order" type="number" value="${v.order || 0}"></label></div>
            <div class="modal-foot"><button type="button" class="btn" data-act="modal-close">ยกเลิก</button><button class="btn primary" type="submit">${ic("check")}บันทึก</button></div></form>`);
    $("form", m).onsubmit = async e => {
        e.preventDefault();
        const f = e.target.elements;
        const body = { name: f.name.value, package_id: f.package_id.value, accounts: Number(f.accounts.value),
            hours: Number(f.dur.value) * Number(f.unit.value), price: Number(f.price.value), active: f.active.checked,
            order: Number(f.order.value) };
        const r = await act(() => p ? api("PATCH", `/api/admin/agent-codes/${p._id}`, body) : api("POST", "/api/admin/agent-codes", body), "บันทึกสินค้าโค้ดแล้ว");
        if (r) { closeModal(); VIEWS.backoffice.show("codes"); }
    };
}
/** หลังบ้าน → โค้ด → สร้างโค้ด : forfait (son mode), comptes, durée, membres, date de fin, nombre de codes ; ensuite la
 *  liste des codes créés, à copier d'un coup. */
function codeModal() {
    const pk = VIEWS.backoffice.codeData?.packages || [];
    if (!pk.length) { toast("ยังไม่มีแพ็กเกจ สร้างแพ็กเกจก่อนที่แท็บ “แพ็กเกจ”", true); return; }
    const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const today = new Date();
    const m = openModal(`${modalHead("สร้างโค้ด")}
        <form class="bo-form"><div class="bo-fields">
            <label class="wide">โหมด / แพ็กเกจ<select name="package_id" required>${pk.map(p =>
                `<option value="${p._id}">${p.premium ? "Premium" : "Normal"} · ${esc(p.name)}${p.active ? "" : " (ปิดขายอยู่)"}</option>`).join("")}</select>
                <span class="hint">ลูกค้าได้แพ็กเกจนี้ (โหมด แมตช์ต่อแอค และการตั้งค่าตามแพ็กเกจ) บน Panel ใหม่</span></label>
            <label>จำนวนสล็อต (แอค)<input name="accounts" type="number" min="1" max="1000" value="1" required></label>
            <label>ระยะเวลา<span class="code-dur"><input name="dur" type="number" min="1" value="1" required aria-label="ระยะเวลา">
                <select name="unit" aria-label="หน่วย"><option value="24">วัน</option><option value="1">ชั่วโมง</option></select></span></label>
            <label>ใช้ได้กี่คน<input name="max_uses" type="number" min="1" max="100000" value="1"><span class="hint">สมาชิก 1 คนใช้โค้ดได้ 1 โค้ดเท่านั้น (ทุกโค้ดรวมกัน)</span></label>
            <label class="bo-toggle"><input type="checkbox" name="uses_unl"><span class="switch" aria-hidden="true"></span>
                <span>ไม่จำกัดจำนวนคน<small>ใช้ได้ทุกคนจนกว่าโค้ดจะหมดอายุหรือถูกลบ</small></span></label>
            <label>โค้ดหมดอายุวันที่<input name="exp" type="date" min="${ymd(today)}" value="${ymd(new Date(Date.now() + 30 * 86400e3))}"><span class="hint">ใช้ได้ถึง 23:59 ของวันนั้น</span></label>
            <label class="bo-toggle"><input type="checkbox" name="exp_none"><span class="switch" aria-hidden="true"></span>
                <span>ไม่มีวันหมดอายุ<small>ใช้ได้จนกว่าจะใช้ครบจำนวนหรือถูกลบ</small></span></label>
            <label>จำนวนโค้ดที่จะสร้าง<input name="count" type="number" min="1" max="500" value="1" required><span class="hint">ครั้งละ 1–500 โค้ด เงื่อนไขเดียวกันทุกโค้ด</span></label>
            <label>หมายเหตุ (ไม่บังคับ)<input name="note" maxlength="100" placeholder="เช่น แจกกลุ่มไลน์"></label></div>
            <div class="modal-foot"><button type="button" class="btn" data-act="modal-close">ยกเลิก</button><button class="btn primary" type="submit">${ic("gift")}สร้างโค้ด</button></div></form>`);
    const f = $("form", m);
    const sync = () => { f.max_uses.disabled = f.uses_unl.checked; f.exp.disabled = f.exp_none.checked; };
    f.uses_unl.onchange = f.exp_none.onchange = sync;
    f.onsubmit = async e => {
        e.preventDefault();
        let expires_at = null;
        if (!f.exp_none.checked) {
            const [y, mo, d] = (f.exp.value || "").split("-").map(Number);
            if (!y) { toast("เลือกวันหมดอายุ หรือเปิด “ไม่มีวันหมดอายุ”", true); return; }
            expires_at = new Date(y, mo - 1, d, 23, 59, 59).getTime() / 1000;
        }
        const body = { package_id: f.package_id.value, accounts: Number(f.accounts.value), hours: Number(f.dur.value) * Number(f.unit.value),
            max_uses: f.uses_unl.checked ? null : Number(f.max_uses.value), expires_at, count: Number(f.count.value), note: f.note.value };
        const btn = $("button[type=submit]", f);
        btn.disabled = true;
        const r = await act(() => api("POST", "/api/admin/codes", body));
        btn.disabled = false;
        if (!r) return;
        VIEWS.backoffice.show("codes");
        const c = r[0], text = r.map(x => x.code).join("\n");
        m.innerHTML = `${modalHead(`สร้างโค้ดแล้ว ${fmtN(r.length)} โค้ด`)}
            <p class="muted" style="margin-top:0">${c.premium ? "Premium" : "Normal"} · ${esc(c.package_name)} · ${fmtN(c.accounts)} แอค · ${esc(hoursText(c.hours))}
                · ใช้ได้ ${c.max_uses == null ? "ไม่จำกัดคน" : `${fmtN(c.max_uses)} คน`} · ${c.expires_at ? `ถึง ${esc(fmtDay(c.expires_at))}` : "ไม่หมดอายุ"}</p>
            <textarea class="code-out" readonly rows="${Math.min(10, r.length)}" aria-label="โค้ดที่สร้าง">${esc(text)}</textarea>
            <div class="modal-foot"><button type="button" class="btn" data-act="modal-close">ปิด</button>
                <button type="button" class="btn primary" data-act="bo-code-copy" data-code="${esc(text)}">${ic("copy")}คัดลอก${r.length > 1 ? "ทั้งหมด" : "โค้ด"}</button></div>`;
    };
}
/** Membres qui ont utilisé un code (et quand). */
function codeUsersModal(c) {
    openModal(`${modalHead(`ผู้ใช้โค้ด ${esc(c.code)}`)}
        <p class="muted" style="margin-top:0">${codeUses(c)} คน · ${esc(c.package_name)} ${fmtN(c.accounts)} แอค ${esc(hoursText(c.hours))}</p>
        <div class="table-wrap"><table class="rtable"><thead><tr><th>สมาชิก</th><th>ใช้เมื่อ</th></tr></thead><tbody>
        ${(c.used || []).slice().reverse().map(u => `<tr><td data-label="สมาชิก"><b>${esc(u.username || "—")}</b></td><td data-label="ใช้เมื่อ">${esc(fmtFull(u.at))}</td></tr>`).join("")}
        </tbody></table></div>`);
}
function slipModal(id) {
    openModal(`${modalHead("สลิปการโอน")}<img class="slip-full" src="/api/topups/${encodeURIComponent(id)}/slip" alt="สลิปการโอน">`, { wide: false });
}
function approveModal(d) {
    const retry = !!d.retry, gets = d.agent ? `ยศตัวแทนและ${ptsName()}` : "แพ็กเกจ";
    // [« activer », titre de la relance] : forfait (textes d'avant) ou rang de ตัวแทน
    const [use, again] = d.agent ? ["ให้ยศตัวแทน", `ให้ยศตัวแทน ${esc(d.user)} อีกครั้ง`] : ["เปิดใช้แพ็กเกจ", `เปิดใช้แพ็กเกจให้ ${esc(d.user)} อีกครั้ง`];
    const m = openModal(`${modalHead(retry ? again : `อนุมัติคำสั่งซื้อของ ${esc(d.user)}`)}
        <p class="muted" style="margin-top:0"><b>${esc(d.what)}</b> · ยอด <b>${fmtBaht(Number(d.amount))}</b><br>${retry
            ? `ลูกค้าชำระเงินแล้ว แต่ระบบ${use}เองไม่ได้ ลองอีกครั้ง หรือกำหนด${d.agent ? "ยศตัวแทน" : "แพ็กเกจ"}ให้เองที่แท็บ “สมาชิก” แล้วกด “จัดการแล้ว”`
            : `ตรวจยอดและสลิปให้ตรงก่อนอนุมัติ · อนุมัติแล้วลูกค้าได้${esc(gets)}ทันที`}</p>
        <form class="bo-form"><label>หมายเหตุ (ไม่บังคับ)<input name="note" maxlength="200"></label>
            <div class="modal-foot"><button type="button" class="btn" data-act="modal-close">ยกเลิก</button><button class="btn primary" type="submit">${ic("check")}${retry ? use : `อนุมัติและ${use}`}</button></div></form>`);
    $("form", m).onsubmit = async e => {
        e.preventDefault();
        const r = await act(() => api("POST", `/api/admin/topups/${d.id}/approve`, { note: e.target.note.value }), `อนุมัติแล้ว ลูกค้าได้${gets}แล้ว`);
        if (r) { closeModal(); VIEWS.backoffice.reloadBadges(); VIEWS.backoffice.show(VIEWS.backoffice.tab); }
    };
}
/** Commande payée mais pas appliquée, réglée à la main (forfait attribué dans « สมาชิก », remboursement…). */
function resolveModal(d) {
    const m = openModal(`${modalHead("จัดการคำสั่งซื้อแล้ว")}
        <p class="muted" style="margin-top:0"><b>${esc(d.user)}</b> · ${esc(d.what)} · ยอด <b>${fmtBaht(Number(d.amount))}</b><br>
            ใช้เมื่อกำหนดแพ็กเกจให้เองที่แท็บ “สมาชิก” หรือคืนเงินให้ลูกค้าแล้ว รายการนี้จะไม่นับเป็นรายการรอตรวจอีก</p>
        <form class="bo-form"><label>หมายเหตุ (ลูกค้าจะเห็น)<input name="note" maxlength="200" placeholder="เช่น กำหนดแพ็กเกจให้แล้ว หรือ คืนเงินแล้ว"></label>
            <div class="modal-foot"><button type="button" class="btn" data-act="modal-close">ยกเลิก</button><button class="btn primary" type="submit">${ic("check")}จัดการแล้ว</button></div></form>`);
    $("form", m).onsubmit = async e => {
        e.preventDefault();
        const r = await act(() => api("POST", `/api/admin/topups/${d.id}/resolve`, { note: e.target.note.value }), "บันทึกแล้ว");
        if (r) { closeModal(); VIEWS.backoffice.reloadBadges(); VIEWS.backoffice.show(VIEWS.backoffice.tab); }
    };
}
function rejectModal(id) {
    const m = openModal(`${modalHead("ปฏิเสธคำสั่งซื้อ")}
        <form class="bo-form"><label>เหตุผล (ลูกค้าจะเห็น)<input name="note" maxlength="200" required placeholder="เช่น ยอดในสลิปไม่ตรง"></label>
            <div class="modal-foot"><button type="button" class="btn" data-act="modal-close">ยกเลิก</button><button class="btn danger" type="submit">ปฏิเสธ</button></div></form>`);
    $("form", m).onsubmit = async e => {
        e.preventDefault();
        const r = await act(() => api("POST", `/api/admin/topups/${id}/reject`, { note: e.target.note.value }), "ปฏิเสธแล้ว");
        if (r) { closeModal(); VIEWS.backoffice.reloadBadges(); VIEWS.backoffice.show(VIEWS.backoffice.tab); }
    };
}

Object.assign(ACTIONS, {
    // ตั้งค่าระบบ → ยืนยันว่าไม่ใช่หุ่นยนต์ : widget avec la clé saisie ; son jeton part avec « บันทึก » (essai côté serveur)
    "captcha-test": async () => {
        const form = $("#bo-settings");
        if (!form) return;
        const key = form.elements.captcha_site_key.value.trim(), tok = form.elements.captcha_test_token;
        const status = $("[data-captcha-status]", form), box = $("#set-captcha", form);
        tok.value = "";
        if (!key) { status.textContent = "ใส่ Site key ก่อน"; return; }
        status.textContent = "กำลังโหลดช่องยืนยัน…";
        try {
            await renderTurnstile(box, key, {
                callback: t => { tok.value = t; status.textContent = "ผ่านแล้ว · กด “บันทึก” ภายใน 5 นาที"; },
                "expired-callback": () => { tok.value = ""; status.textContent = "หมดเวลา กด “ทดสอบ” ใหม่"; },
                "error-callback": code => { tok.value = ""; status.textContent = `Site key ไม่ถูกต้อง หรือยังไม่ได้ใส่โดเมน ${location.hostname} ใน Turnstile (รหัส ${code})`; return true; },
            });
            status.textContent = "ยืนยันในช่องด้านล่าง";
        } catch (e) { status.textContent = e.message; }
    },
    "pf-password": () => passwordModal(),
    // ตั้งค่าระบบ → คำเตือนก่อนเริ่ม : la fenêtre telle qu'elle est écrite (pas encore enregistrée comprise)
    "start-confirm-preview": () => {
        const form = $("#bo-settings");
        if (!form) return;
        const v = k => form.elements[k]?.value ?? "";
        FF.confirmStart({ start_confirm_title: v("start_confirm_title"), start_confirm_text: v("start_confirm_text"),
            start_confirm_button: v("start_confirm_button") });
    },
    "order-clear-slip": () => { VIEWS.store.clearSlip(); VIEWS.store.renderPay(); },
    "order-cancel": async d => {
        const msg = d.wallet ? "ยกเลิกคำสั่งซื้อนี้? ถ้าโอนเงินไปแล้วอย่ายกเลิก รอสักครู่ แพ็กเกจจะเปิดใช้เองเมื่อเงินเข้า" : "ยกเลิกคำสั่งซื้อนี้? สลิปที่แนบไว้จะถูกลบ";
        if (!await confirmBox(msg, { danger: true, ok: "ยกเลิกคำสั่งซื้อ" })) return;
        if (await act(() => api("POST", `/api/store/orders/${d.id}/cancel`, {}), "ยกเลิกคำสั่งซื้อแล้ว")) {
            VIEWS.store.watchId = null;
            VIEWS.store.refresh();
        }
    },
    "slip-view": d => slipModal(d.id),
    "bo-approve": async d => {
        if (await act(() => api("POST", `/api/admin/users/${d.id}/approve`, {}), "อนุมัติสมาชิกแล้ว")) { VIEWS.backoffice.reloadBadges(); FF.refreshMembers(); }
    },
    "member-open": d => memberPanel(d.id),
    "member-filter": d => {
        const bo = VIEWS.backoffice;
        bo.mf = d.f;
        bo.mcap = MEMBER_PAGE;
        lsSet("ffp.mfilter", d.f);
        bo.renderMembers();
    },
    "member-more": () => { const bo = VIEWS.backoffice; bo.mcap = (bo.mcap || MEMBER_PAGE) + MEMBER_PAGE; bo.renderMembers(); },
    "member-clear": () => {
        const bo = VIEWS.backoffice, q = $("#bo-q");
        bo.mf = "all";
        bo.q = "";
        lsSet("ffp.mfilter", "all");
        if (q) q.value = "";
        bo.renderMembers();
    },
    "bo-admin-new": () => adminNewModal(),
    "bo-plan": d => { const c = S.clients.find(x => x.id === d.id); if (c) planModal(c); },
    "bo-agent": d => { const c = S.clients.find(x => x.id === d.id); if (c) agentModal(c); },
    "agent-open": () => FF.openAgent(),
    "bo-points": d => pointsModal(S.clients.find(x => x.id === d.id) || { id: d.id, username: d.name || "" }),
    "bo-maint-on": () => maintOnModal(),
    "bo-maint-off": () => maintOffModal(),
    "maint-preview": (d, el) => maintPreview(el),
    "maint-check": (d, el) => withSpinner(el, () => checkReopen(true)),
    "bo-rent-freeze": async () => {
        if (!await confirmBox("หยุดนับวันเช่าของลูกค้าทุกคน และหยุด Panel ลูกค้าที่กำลังทำงาน (แมตช์ที่เล่นอยู่จะถูกหยุด) จนกว่าจะกดเดินเวลาต่อ?", { danger: true, ok: "หยุดเวลาเช่า" })) return;
        const r = await act(() => api("POST", "/api/admin/rent-freeze", { frozen: true }), "หยุดเวลาเช่าแล้ว");
        if (r) VIEWS.backoffice.show("home");
    },
    "bo-rent-resume": async () => {
        if (!await confirmBox("เดินเวลาเช่าต่อ? วันหมดอายุของลูกค้าจะเลื่อนออกไปเท่าเวลาที่หยุด และ Panel ลูกค้าที่หยุดไว้จะเริ่มทำงานอีกครั้ง", { ok: "เดินเวลาต่อ" })) return;
        const r = await act(() => api("POST", "/api/admin/rent-freeze", { frozen: false }),
            x => `เดินเวลาต่อแล้ว · เลื่อนวันหมดอายุ ${fmtN(x.members)} สมาชิก ${fmtDur(x.shifted_s)} · เริ่ม Panel ${fmtN(x.restarted)} Panel`);
        if (r) VIEWS.backoffice.show("home");
    },
    "bo-pkg-edit": d => packageModal(d.id ? (VIEWS.backoffice.pkgs || []).find(p => p._id === d.id) : null),
    "bo-code-new": () => codeModal(),
    // สินค้าโค้ดสำหรับตัวแทน (sans id : nouveau)
    "bo-acode-edit": d => agentCodeModal((VIEWS.backoffice.codeData?.products || []).find(x => x._id === d.id)),
    "bo-acode-toggle": async d => {
        const p = (VIEWS.backoffice.codeData?.products || []).find(x => x._id === d.id);
        if (p && await act(() => api("PATCH", `/api/admin/agent-codes/${p._id}`, { active: !p.active }), p.active ? "ปิดขายแล้ว" : "เปิดขายแล้ว"))
            VIEWS.backoffice.show("codes");
    },
    "bo-acode-del": async d => {
        const p = (VIEWS.backoffice.codeData?.products || []).find(x => x._id === d.id);
        if (!p || !await confirmBox(`ลบสินค้า “${p.name}”? ตัวแทนจะซื้อไม่ได้อีก · โค้ดที่ซื้อไปแล้วยังใช้ได้`, { danger: true, ok: "ลบ" })) return;
        if (await act(() => api("DELETE", `/api/admin/agent-codes/${p._id}`), "ลบสินค้าโค้ดแล้ว")) VIEWS.backoffice.show("codes");
    },
    "bo-code-copy": async d => {
        const ok = await copyText(d.code);
        toast(!ok ? "คัดลอกไม่ได้ เลือกข้อความแล้วกด Ctrl+C" : d.code.includes("\n") ? `คัดลอกแล้ว ${fmtN(d.code.split("\n").length)} โค้ด` : "คัดลอกโค้ดแล้ว", !ok);
    },
    "bo-code-users": d => { const c = (VIEWS.backoffice.codeData?.codes || []).find(x => x._id === d.id); if (c) codeUsersModal(c); },
    "bo-code-del": d => VIEWS.backoffice.deleteCodes([d.id]),
    "bo-codes-del": () => VIEWS.backoffice.deleteCodes([...(VIEWS.backoffice.csel || [])]),
    "bo-codes-copy": async () => {
        const bo = VIEWS.backoffice, text = (bo.codeData?.codes || []).filter(c => bo.csel?.has(c._id)).map(c => c.code).join("\n");
        if (text) toast(await copyText(text) ? `คัดลอกแล้ว ${fmtN(text.split("\n").length)} โค้ด` : "คัดลอกไม่ได้");
    },
    "bo-codes-clear": () => { VIEWS.backoffice.csel = new Set(); VIEWS.backoffice.renderCodes(); },
    "bo-pkg-toggle": async d => {
        const p = (VIEWS.backoffice.pkgs || []).find(x => x._id === d.id);
        if (p && await act(() => api("PATCH", `/api/admin/packages/${p._id}`, { active: !p.active }), p.active ? "ปิดขายแล้ว" : "เปิดขายแล้ว")) VIEWS.backoffice.show("packages");
    },
    "bo-pkg-del": async d => {
        const p = (VIEWS.backoffice.pkgs || []).find(x => x._id === d.id);
        if (!p || !await confirmBox(`ลบแพ็กเกจ “${p.name}” ถาวร?`, { danger: true, ok: "ลบ" })) return;
        if (await act(() => api("DELETE", `/api/admin/packages/${p._id}`), "ลบแพ็กเกจแล้ว")) VIEWS.backoffice.show("packages");
    },
    "bo-tp-approve": d => approveModal(d),
    "bo-tp-reject": d => rejectModal(d.id),
    "bo-tp-resolve": d => resolveModal(d),
    "bo-pay-resolve": async d => {
        if (!await confirmBox("ทำเครื่องหมายว่าจัดการเงินเข้ารายการนี้แล้ว?", { ok: "จัดการแล้ว" })) return;
        if (await act(() => api("POST", `/api/admin/payments/${d.id}/resolve`, {}), "บันทึกแล้ว")) {
            VIEWS.backoffice.reloadBadges();
            VIEWS.backoffice.show("topups");
        }
    },
    "bo-settings-reset": () => { VIEWS.backoffice.dirty = false; VIEWS.backoffice.show("settings"); },
    // fenêtre d'un Panel de client à forfait -> réglages communs des Panels des clients
    "bo-client-panel": () => openSettingsCat("cp-play"),
    "bo-goto-set": d => openSettingsCat(d.cat),
    "bo-goto-tab": d => openBackofficeTab(d.tab),
});
/** Ouvre « หลังบ้าน » sur un onglet (ภาพรวม, สมาชิก, คำสั่งซื้อ…) depuis une autre page. */
function openBackofficeTab(tab) {
    lsSet("ffp.botab", tab);
    if (S.view === "backoffice") VIEWS.backoffice.show(tab); else switchView("backoffice");
}
/** Ouvre « หลังบ้าน → ตั้งค่าระบบ » sur une rubrique (fenêtre d'un Panel, pages « เซิร์ฟเวอร์ » et « แพ็กเกจ »). */
function openSettingsCat(cat) {
    closeModal();
    VIEWS.backoffice.focusCat = cat;
    openBackofficeTab("settings");
}
