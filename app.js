"use strict";
/* ============================================================
   FF Panels — interface d'administration (JS sans dépendance)
   ============================================================ */

// Page restée en cache d'une version d'avant (Safari iOS la rouvre sans la redemander) alors que ce fichier est celui
// du jour : il lui manque des éléments (24/10 : « $("#maint-view") is null », connexion impossible). Rechargée une fois
// depuis le serveur, à une adresse jamais en cache ; `_r` évite de boucler. ASSET_V : injectée par api.StaticFiles.
const ASSET_V = "1793119347";
(() => {
    const url = new URL(location.href);
    const pageV = new URL(document.currentScript?.src || location.href).searchParams.get("v");
    if (pageV && pageV !== ASSET_V && !url.searchParams.has("_r")) {
        url.searchParams.set("_r", ASSET_V);
        location.replace(url.href);
        throw new Error("page périmée : rechargement");
    }
    if (url.searchParams.has("_r")) {
        url.searchParams.delete("_r");
        history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    }
})();

// ---------- utilitaires ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf = new Intl.NumberFormat("th-TH");
const nf1 = new Intl.NumberFormat("th-TH", { maximumFractionDigits: 1 });
const fmtN = v => (v === null || v === undefined || v === "") ? "—" : nf.format(v);
const fmtPct = v => (v === null || v === undefined) ? "—" : nf1.format(v) + "%";
const fmtDur = s => {
    s = Math.max(0, Math.floor(s || 0));
    const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
    if (d) return `${d}d ${h}h`;
    if (h) return `${h}h ${String(m).padStart(2, "0")}m`;
    return `${m}m ${String(sec).padStart(2, "0")}s`;
};
/** Minutes -> « 2 ชม. 30 นาที » (เวลาปั้ม / เวลาพัก). */
const minText = m => { m = Math.max(0, Math.round(Number(m) || 0)); return m >= 60 ? `${Math.floor(m / 60)} ชม.${m % 60 ? ` ${m % 60} นาที` : ""}` : `${m} นาที`; };
const fmtTime = ts => ts ? new Date(ts * 1000).toLocaleTimeString("th-TH") : "—";
const fmtHM = ts => ts ? new Date(ts * 1000).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" }) : "—";
const fmtDT = ts => ts ? new Date(ts * 1000).toLocaleString("th-TH", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const hue = str => { let h = 0; for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const initials = name => (String(name || "?").replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2) || "?").toUpperCase();
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible */ } };

// ---------- icônes (SVG inline, trait) ----------
const ICONS = {
    tool: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    grid: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    layers: '<path d="M12 2 2 7l10 5 10-5-10-5z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
    gamepad: '<rect x="2" y="6" width="20" height="12" rx="4"/><path d="M6 12h4M8 10v4"/><circle cx="15.5" cy="11" r=".8"/><circle cx="18" cy="13" r=".8"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    play: '<path d="M7 4.5v15l12-7.5-12-7.5z" fill="currentColor" stroke="none"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
    refresh: '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M3 21v-5h5"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    skip: '<path d="M5 4l10 8-10 8V4z"/><path d="M19 5v14"/>',
    restart: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    up: '<path d="m18 15-6-6-6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    top: '<path d="M5 3h14"/><path d="m18 13-6-6-6 6"/><path d="M12 7v14"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    crosshair: '<circle cx="12" cy="12" r="10"/><path d="M22 12h-4M6 12H2M12 6V2M12 22v-4"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>',
    check: '<path d="M22 11.1V12a10 10 0 1 1-5.9-9.1"/><path d="M22 4 12 14l-3-3"/>',
    trend: '<path d="m23 6-9.5 9.5-5-5L1 18"/><path d="M17 6h6v6"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
    zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
    key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
    database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.7-4 3-9 3s-9-1.3-9-3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/>',
    shuffle: '<path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="m15 15 6 6"/><path d="m4 4 5 5"/>',
    eraser: '<path d="m7 21-4.3-4.3a2.4 2.4 0 0 1 0-3.4l9.6-9.6a2.4 2.4 0 0 1 3.4 0l5.6 5.6a2.4 2.4 0 0 1 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    userplus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    // boutique : forfaits, paiement, profil
    wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    package: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="m7.5 4.27 9 5.15"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M14.8 9A2 2 0 0 0 13 8h-2a2 2 0 1 0 0 4h2a2 2 0 1 1 0 4h-2a2 2 0 0 1-1.8-1"/><path d="M12 6v2m0 8v2"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    bank: '<path d="M3 22h18"/><path d="M6 18v-7M10 18v-7M14 18v-7M18 18v-7"/><path d="m12 2 8 5H4z"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>',
    receipt: '<path d="M4 2v20l3-2 2 2 3-2 3 2 2-2 3 2V2l-3 2-2-2-3 2-3-2-2 2z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    eyeoff: '<path d="M9.9 4.2A10 10 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.2 3.2M6.6 6.6A18.4 18.4 0 0 0 1 12s4 8 11 8a9.7 9.7 0 0 0 5.4-1.6"/><path d="m1 1 22 22"/><path d="M14.1 14.1a3 3 0 0 1-4.2-4.2"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
    upgrade: '<circle cx="12" cy="12" r="10"/><path d="m16 12-4-4-4 4M12 16V8"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    link: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/>',
    tick: '<path d="M20 6 9 17l-5-5"/>',
    checkc: '<path d="M8.5 11.5 11 14l4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"/>',
    arrowright: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    crown: '<path d="M11.56 3.27a.5.5 0 0 1 .88 0l2.95 5.6a1 1 0 0 0 1.52.29l4.27-3.66a.5.5 0 0 1 .82.5l-2.83 10.24a1 1 0 0 1-.96.76H5.79a1 1 0 0 1-.96-.76L2.01 6a.5.5 0 0 1 .82-.5l4.27 3.66a1 1 0 0 0 1.52-.29z"/><path d="M5 21h14"/>',
};
const ic = (name, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;

// ---------- libellés ----------
const L = {
    run: { LOGGING_IN: "กำลังเข้าสู่ระบบ", CONNECTING: "เกตเวย์", ONLINE: "ออนไลน์", SEARCHING: "กำลังหาแมตช์", IN_MATCH: "อยู่ในแมตช์",
           RECONNECTING: "กำลังเชื่อมต่อใหม่", STALLED: "กำลังเริ่มใหม่", DRAINING: "กำลังจบงาน", STOPPING: "กำลังหยุด", ENDED: "เสร็จสิ้น",
           WAITING: "รอช่องแมตช์ว่าง" },
    runColor: { LOGGING_IN: "blue", CONNECTING: "blue", ONLINE: "green", SEARCHING: "violet", IN_MATCH: "green",
                RECONNECTING: "amber", STALLED: "amber", DRAINING: "blue", STOPPING: "amber", ENDED: "", WAITING: "" },
    queue: { pending: "รอคิว", active: "กำลังเล่น", completed: "เสร็จสิ้น", failed: "ล้มเหลว", stopped: "หยุดแล้ว", disabled: "ปิดใช้งาน", banned: "ถูกแบน" },
    queueColor: { pending: "", active: "green", completed: "blue", failed: "red", stopped: "amber", disabled: "", banned: "red" },
    panel: { stopped: "หยุดแล้ว", running: "กำลังทำงาน", finished: "คิวเสร็จสิ้น", expired: "หมดอายุ" },
    panelColor: { stopped: "", running: "green", finished: "blue", expired: "red" },
    end: { objective_reached: "ถึงเป้าหมายแล้ว", max_matches: "ครบแมตช์สูงสุด", max_duration: "ครบระยะเวลาสูงสุด", login_failed: "เข้าสู่ระบบล้มเหลว",
           stalled: "ค้าง", manual_stop: "หยุดด้วยตนเอง", panel_stopped: "Panel หยุดแล้ว", skipped: "ข้ามแล้ว",
           shutdown: "เซิร์ฟเวอร์หยุด", crash: "ข้อผิดพลาด", banned: "บัญชีถูกแบน", panel_expired: "สิทธิ์หมดอายุ",
           rebalanced: "กลับเข้าคิว (ลดจำนวนที่เล่นพร้อมกัน)", rest: "ครบเวลาปั้ม · พักก่อนเล่นรอบถัดไป" },
    obj: { none: "ไม่มีกำหนด (เล่นไปเรื่อย ๆ)", matches: "เล่นครบจำนวนแมตช์", exp: "ได้ EXP ครบตามที่กำหนด", level: "ถึงเลเวลที่กำหนด", duration: "เล่นครบเวลาที่กำหนด" },
    objValue: { matches: "จำนวนแมตช์ต่อบัญชี", exp: "EXP ที่ต้องได้ต่อบัญชี", level: "เลเวลเป้าหมาย", duration: "เวลาต่อบัญชี (นาที)" },
    role: { admin: "ผู้ดูแลระบบ", operator: "ผู้ปฏิบัติงาน", viewer: "ดูอย่างเดียว", client: "ผู้ใช้" },
    match: { completed: "เสร็จสิ้น", failed: "ล้มเหลว", aborted: "ถูกยกเลิก" },
    authType: { guest: "UID + รหัสผ่าน", access_token: "Access token" },
    mode: { lone_wolf: "Lone Wolf", br: "Battle Royale", br_ranked: "Ranked BR · เพิ่มเลเวล",
            br_ranked_rank: "Ranked BR · เพิ่มแรงค์", clash_squad: "Clash Squad" },
    modeShort: { lone_wolf: "LW", br: "BR", br_ranked: "RK-LV", br_ranked_rank: "RK-RP", clash_squad: "CS" },
};
const lwMinLevel = () => S.meta?.lone_wolf_min_level || 3;
// plusieurs modes à la fois (réglage mode_mix) : parties simultanées par compte dans chaque mode
const MIX_KEYS = ["slots_br_ranked_rank", "slots_br_ranked", "slots_br", "slots_clash_squad", "slots_lone_wolf"];
/** « Ranked BR · เพิ่มแรงค์ ×1 + Battle Royale ×2 » si mode_mix est actif, sinon "". `get(clé)` lit un réglage. */
const mixText = get => !get("mode_mix") ? "" : MIX_KEYS.filter(k => Number(get(k)) > 0)
    .map(k => `${L.mode[k.slice(6)] || k.slice(6)} ×${Number(get(k))}`).join(" + ");
const QUEUE_ORDER = ["active", "pending", "completed", "failed", "banned", "stopped", "disabled"];
// [vue, titre, titre court, icône, accès ("admin" | "operate" | "client" | "pay" | ""), groupe ("" = hors menu : pages du menu du profil)]
const NAV = [
    ["store", "แพ็กเกจ", "แพ็กเกจ", "package", "pay", "shop"],       // หน้าสุด (ซ้ายมือ) ของเมนู
    ["dashboard", "แดชบอร์ด", "หน้าหลัก", "grid", "", "main"],
    ["panels", "Panel", "Panel", "layers", "", ""],      // hors menu : « จัดการ Panel » sur la แดชบอร์ด
    ["accounts", "บัญชี", "บัญชี", "gamepad", "", "main"],
    ["import", "เพิ่มแอคเค้า", "เพิ่มแอค", "upload", "", "main"],
    ["create", "สร้างบัญชี", "สร้าง", "userplus", "operate", "main"],
    ["admin", "แดชบอร์ดแอดมิน", "แอดมิน", "shield", "admin", "staff"],
    // « ผู้ใช้ » (22/10) : réuni avec หลังบ้าน → สมาชิก ; un ancien lien #access y mène (switchView)
    ["server", "เซิร์ฟเวอร์", "เซิร์ฟเวอร์", "activity", "admin", "staff"],
    ["profile", "โปรไฟล์ของฉัน", "โปรไฟล์", "user", "", ""],
    ["backoffice", "หลังบ้าน · ตั้งค่าระบบ", "หลังบ้าน", "settings", "admin", ""],
];
const NAV_GROUPS = { shop: "ร้านค้า", main: "งานเลเวล", staff: "ผู้ดูแลระบบ" };
// barre du bas (mobile, « Application bar » de Flowbite) : 4 destinations + « เมนู » pour le reste ; la page des
// forfaits (BOTTOM_CTA) est le bouton rond du centre
const BOTTOM_FIRST = { admin: ["dashboard", "accounts", "store", "import"], client: ["dashboard", "accounts", "store", "import"] };
// หลังบ้าน : pages de l'administration ; quand l'une d'elles est ouverte, le menu ne montre qu'elles (+ กลับหน้าบ้าน)
const ADMIN_AREA = ["backoffice", "admin", "server"];
const inAdminArea = (view = S.view) => isAdmin() && ADMIN_AREA.includes(view);
const BOTTOM_CTA = "store";
// [titre, icône, champs, avancé] — les groupes avancés sont repliés sous « ตั้งค่าขั้นสูง ».
// Champ : [clé, libellé, type, aide, sens des valeurs spéciales (0 / -1)]
const SETTINGS_GROUPS = [
    ["1. เล่นอะไร และเล่นนานแค่ไหน", "target", [
        ["game_mode", "โหมดเกม", "select", "Lone Wolf: บัญชีที่ต่ำกว่าเลเวล 3 จะเล่น Battle Royale ก่อน แล้วสลับเป็น Lone Wolf เองเมื่อถึงเลเวล 3"],
        // โหมดเพิ่มแรงค์ seulement (bindSettingsForm) : remplace « แต่ละบัญชีเล่นจนกว่าจะ… »
        ["rank_target", "หยุดเมื่อแต้มแรงก์ถึง", "rank", "เลือกแรงก์จากรายการ หรือพิมพ์แต้มเอง · บัญชีที่ถึงแต้มนี้จะ “เสร็จสิ้น” · โหมดนี้ใช้แต้มแรงก์แทนเลเวลเป้าหมาย"],
        ["objective_type", "แต่ละบัญชีเล่นจนกว่าจะ…", "select", "พอถึงเป้าหมาย บัญชีนั้นจะ “เสร็จสิ้น” แล้วบัญชีถัดไปในคิวจะเริ่มเล่นเอง · บันทึกแล้วใช้กับทุกบัญชีใน Panel นี้ รวมบัญชีที่เลือกเลเวลตอนเพิ่มแอค (Normal / Premium) · บัญชีที่เสร็จแล้วแต่ยังไม่ถึงเลเวลนี้จะกลับมาเล่นต่อ"],
        ["objective_value", "ค่า", "number", ""],
    ]],
    ["2. เล่นหลายโหมดพร้อมกัน (ไม่บังคับ)", "gamepad", [
        ["mode_mix", "เปิด: แต่ละบัญชีเล่นหลายโหมดพร้อมกันตามจำนวนด้านล่าง (แทน “โหมดเกม”)", "bool", ""],
        ["slots_br_ranked_rank", "Ranked BR · เพิ่มแรงค์", "number", "แมตช์พร้อมกันต่อบัญชีในโหมดนี้", "skip"],
        ["slots_br_ranked", "Ranked BR · เพิ่มเลเวล", "number", "แมตช์พร้อมกันต่อบัญชีในโหมดนี้", "skip"],
        ["slots_br", "Battle Royale (ทั่วไป)", "number", "แมตช์พร้อมกันต่อบัญชีในโหมดนี้", "skip"],
        ["slots_clash_squad", "Clash Squad", "number", "แมตช์พร้อมกันต่อบัญชีในโหมดนี้", "skip"],
        ["slots_lone_wolf", "Lone Wolf", "number", "บัญชีที่ต่ำกว่าเลเวล 3 นับเป็น Battle Royale", "skip"],
    ]],
    ["3. เล่นพร้อมกันกี่บัญชี", "users", [
        ["concurrency", "จำนวนบัญชีที่เล่นพร้อมกัน", "number", "บัญชีที่เหลือจะ “รอคิว” และเริ่มเล่นเองเมื่อมีบัญชีเล่นจบ"],
        ["panel_max_matches", "แมตช์พร้อมกันสูงสุดของ Panel", "number", "บัญชีที่กำลังเล่นทั้งหมดใน Panel นี้แบ่งจำนวนแมตช์นี้กัน · 0 = ไม่จำกัด (เล่นได้เท่าที่เครื่องรับไหว)", "server"],
    ]],
    // Panels des clients à forfait : ces trois réglages viennent du forfait (หลังบ้าน → แพ็กเกจ), le client ne les change pas
    ["4. เล่นกี่เกม · ปั้มกี่นาทีแล้วพัก (ไม่บังคับ)", "clock", [
        ["max_matches", "เล่นกี่เกมแล้วหยุด (ต่อบัญชี)", "number", "ครบจำนวนนี้ บัญชีนั้นจะ “เสร็จสิ้น” แม้ยังไม่ถึงเป้าหมาย · นับรวมทุกรอบ ไม่เริ่มนับใหม่เมื่อหยุด/เริ่ม Panel หรือรีสตาร์ทเซิร์ฟเวอร์", "unlimited"],
        ["play_minutes", "เวลาปั้มต่อรอบ (นาที)", "number", "แต่ละบัญชีเล่นครบเวลานี้แล้วหยุดรอบนั้น · 60 = 1 ชม.", "mins"],
        ["rest_minutes", "พักก่อนเล่นรอบถัดไป (นาที)", "number", "ครบเวลาปั้มแล้วออฟไลน์พักเท่านี้ แล้วกลับมาเล่นรอบใหม่เอง · ระหว่างพัก บัญชีถัดไปในคิวเล่นแทนได้", "rest"],
    ]],
    ["ขีดจำกัดต่อบัญชี", "clock", [
        ["max_duration_min", "เวลาสูงสุดต่อบัญชี (นาที)", "number", "จบบัญชีเมื่อเล่นครบเวลานี้ แม้ยังไม่ถึงเป้าหมาย", "unlimited"],
        ["max_parallel_matches", "แมตช์พร้อมกันต่อบัญชี", "number", "1 บัญชีเล่นได้กี่แมตช์ในเวลาเดียวกัน", "unlimited"],
    ], true],
    ["คิว", "layers", [
        ["switch_delay_s", "พักก่อนเริ่มบัญชีถัดไป (วินาที)", "number", "เวลาพักระหว่างบัญชีที่เล่นจบกับบัญชีถัดไป"],
        ["loop_queue", "เล่นครบทุกบัญชีแล้ว ให้วนกลับไปเริ่มใหม่", "bool", ""],
        ["auto_resume", "เปิดโปรแกรมใหม่แล้ว ให้ Panel นี้เริ่มเล่นต่อเอง", "bool", ""],
    ], true],
    ["กันบัญชีค้าง", "alert", [
        ["search_timeout_s", "หาแมตช์ไม่เจอนานเกิน (วินาที)", "number", "หาแมตช์นานเท่านี้แล้วยังไม่เจอ → เข้าสู่ระบบใหม่ทันที (เกตเวย์ผิดพลาด 3 ครั้งใน 5 นาทีก็เริ่มใหม่ทันทีเช่นกัน)", "off"],
        ["stall_timeout_min", "ไม่มีความคืบหน้านานเกิน (นาที)", "number", "ไม่มีแมตช์และไม่ได้ EXP นานเท่านี้ → เริ่มบัญชีใหม่ (ไม่นับเวลารอช่องแมตช์ว่าง)", "off"],
        ["max_restarts", "เริ่มใหม่ได้กี่ครั้งก่อนนับว่าล้มเหลว", "number", "เกินจำนวนนี้ บัญชีจะถูกตั้งเป็น “ล้มเหลว” แล้วข้ามไป"],
        ["max_login_failures", "เข้าสู่ระบบพลาดติดกันได้กี่ครั้ง", "number", "เกินจำนวนนี้ บัญชีจะถูกตั้งเป็น “ล้มเหลว” แล้วข้ามไป"],
    ], true],
];

// ---------- état ----------
const S = {
    me: null, meta: null, ov: null, view: "dashboard", ws: null, wsRetry: null, clockOffset: 0,
    accounts: { items: [], total: 0 }, accFilters: { panel: "all", state: "", rank: "", q: "" }, selected: new Set(),
    panelFilter: lsGet("ffp.filter", "all"), panelSearch: "",
    dashAllPanels: false, dashOpen: new Set(),     // แดชบอร์ด : « แสดงทั้งหมด » des Panels / des comptes d'un Panel
    // espace consulté par l'administrateur : "me" (le sien) ou l'id d'un utilisateur ouvert avec « ดู »
    scope: lsGet("ffp.scope", "me") === "all" ? "me" : lsGet("ffp.scope", "me"), clients: [], staff: [], showCards: lsGet("ffp.cards", true),
};
const isAdmin = () => S.me && S.me.role === "admin";
const isClient = () => S.me && S.me.role === "client";
const canOperate = () => S.me && ["admin", "operator", "client"].includes(S.me.role);
const canDelete = () => S.me && ["admin", "client"].includes(S.me.role);
const canManagePanels = () => S.me && ["admin", "operator"].includes(S.me.role);
/** Entrée de NAV permise : 5e colonne "admin" (administrateur), "operate" (tous sauf lecture seule), "client" (utilisateur),
 *  "pay" (utilisateur, et l'administrateur qui voit la page comme le client). */
/** Membre inscrit sans forfait en cours (jamais acheté, expiré ou retiré) : seulement la page « แพ็กเกจ » (choisir,
 *  payer, recevoir), le reste revient avec le forfait (le serveur refuse aussi le reste, ffbot.api). L'administrateur
 *  qui consulte son espace voit tout. */
const needsPlan = () => !!(isClient() && S.me.plan_managed && !(S.me.plan && S.me.plan.active));
const NO_PLAN_VIEWS = ["store"];
/** Page « Panel » : équipe seulement. Le client a ses Panels sur le tableau de bord (démarrer, arrêter, fenêtre du
 *  Panel : niveau visé, file, remise en file, vidage) ; leur nombre vient de son forfait. */
const navAllowed = n => (!needsPlan() || NO_PLAN_VIEWS.includes(n[0])) && !(n[0] === "panels" && isClient())
    && (!n[4] || (n[4] === "admin" ? isAdmin() : n[4] === "client" ? isClient() : n[4] === "pay" ? isClient() || isAdmin() : canOperate()));
/** Page d'arrivée : le tableau de bord, ou les forfaits pour un membre qui n'en a pas encore. */
const homeView = () => needsPlan() ? "store" : "dashboard";
/** Utilisateur dont l'administrateur consulte l'espace (bouton « ดู »), sinon null. */
const scopeClient = () => (isAdmin() && S.scope !== "me") ? S.clients.find(c => c.id === S.scope) : null;
const spaceName = () => scopeClient() ? `พื้นที่ของ ${scopeClient().username}` : "พื้นที่ของคุณ";
const serverNow = () => Date.now() / 1000 + S.clockOffset;

// ---------- API ----------
async function api(method, path, body, isForm) {
    if (path.startsWith("/api/") && !path.startsWith("/api/auth/"))   // espace consulté (ignoré côté serveur hors administrateur)
        path += (path.includes("?") ? "&" : "?") + "owner=" + encodeURIComponent(S.scope || "me");
    const opts = { method, headers: {}, credentials: "same-origin" };
    if (method !== "GET") opts.headers["X-FFBot"] = "1";
    if (body !== undefined) {
        if (isForm) opts.body = body;
        else { opts.headers["Content-Type"] = "application/json"; opts.body = JSON.stringify(body); }
    }
    const res = await fetch(path, opts);
    let data = null;
    try { data = await res.json(); } catch { /* réponse vide */ }
    if (res.status === 401 && path !== "/api/auth/login") {
        showLogin(data && data.expired ? data.error : "");
        throw new Error((data && data.error) || "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่");
    }
    if (res.status === 503 && data && data.maintenance) {     // « ปิดอัพเดทระบบ » pendant que la page est ouverte
        window.FF?.showMaintenance?.();
        throw new Error(data.error);
    }
    if (res.status === 503 && data && data.engine_down) {     // moteur des bots en redémarrage (site séparé) : réessayer
        throw Object.assign(new Error(data.error), { engineDown: true });
    }
    if (!res.ok || !data || data.ok === false) throw new Error((data && data.error) || `ข้อผิดพลาด ${res.status}`);
    return data.data === undefined ? true : data.data;   // undefined est réservé aux échecs (voir act)
}

/** Message en bas à droite. Le même message déjà affiché n'est pas répété (son délai repart) ; 3 au plus à l'écran. */
function toast(msg, isError = false) {
    const box = $("#toasts"), cls = "toast" + (isError ? " error" : ""), ms = isError ? 6000 : 3000;
    let el = [...box.children].find(t => t.className === cls && t.dataset.msg === msg);
    if (!el) {
        el = document.createElement("div");
        el.className = cls;
        el.dataset.msg = msg;
        el.innerHTML = `${ic(isError ? "alert" : "check")}<span>${esc(msg)}</span>`;
        box.appendChild(el);
        while (box.children.length > 3) box.firstElementChild.remove();
    }
    clearTimeout(el._t);
    el._t = setTimeout(() => el.remove(), ms);
}

async function act(fn, okMsg) {
    try {
        const r = await fn();
        if (okMsg) toast(typeof okMsg === "function" ? okMsg(r) : okMsg);
        return r;
    } catch (e) {
        toast(e.message, true);
        return undefined;
    }
}

// ---------- modales ----------
// side : panneau collé au bord droit, toute la hauteur (« Drawer » de Flowbite ; plein écran sur téléphone)
function openModal(html, { wide = false, side = false, onClose = null } = {}) {
    const back = document.createElement("div");
    back.className = `modal-backdrop${side ? " side" : ""}`;
    back.innerHTML = `<div class="modal${wide ? " wide" : ""}${side ? " side" : ""}" role="dialog" aria-modal="true">${html}</div>`;
    back._onClose = onClose;
    back.addEventListener("mousedown", e => { if (e.target === back) closeModal(back); });
    $("#modal-root").appendChild(back);
    return back.firstElementChild;
}
function closeModal(back) {
    back = back || $("#modal-root").lastElementChild;
    if (!back) return;
    if (back._onClose) back._onClose();
    back.remove();
}
const modalHead = (title, extra = "") => `<div class="modal-head"><h2>${title}</h2>${extra}<button class="btn icon ghost" data-act="modal-close" title="ปิด">${ic("x")}</button></div>`;
function confirmBox(message, { danger = false, ok = "ยืนยัน", cancel = "ยกเลิก", title = "ยืนยันการดำเนินการ" } = {}) {
    return new Promise(resolve => {
        const m = openModal(`${modalHead(esc(title))}<p class="muted" style="margin:0">${esc(message)}</p>
            <div class="modal-foot"><button class="btn" data-x="no">${esc(cancel)}</button>
            <button class="btn ${danger ? "danger" : "primary"}" data-x="yes">${esc(ok)}</button></div>`, { onClose: () => resolve(false) });
        const back = m.parentElement;
        m.querySelector('[data-x="yes"]').onclick = () => { back._onClose = null; back.remove(); resolve(true); };
        m.querySelector('[data-x="no"]').onclick = () => closeModal(back);
    });
}
document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });

// ---------- composants ----------
const pill = (text, color = "", cls = "") => `<span class="pill ${color} ${cls}"><i></i>${esc(text)}</span>`;
const runPill = st => pill(L.run[st] || st, L.runColor[st] || "", st === "IN_MATCH" ? "live-dot" : "");
/** Raison courte d'une attente de place (état WAITING), libellé complet au survol. */
const WAIT_SHORT = { WORKERS_FULL: "เซิร์ฟเวอร์เต็ม", PANEL_SHARE: "ให้ Panel อื่นก่อน", PANEL_FULL: "Panel เต็ม",
    FAIR_SHARE: "ให้บัญชีอื่นก่อน", LOAD_GUARD: "เซิร์ฟเวอร์หน่วง", SERVER_MAX: "ถึงขีดจำกัด", MATCH_END_WAIT: "รอแมตช์เดิมจบ" };
const waitNote = r => r.state === "WAITING" && r.wait_reason && WAIT_SHORT[r.wait_reason]
    ? `<small class="wait-why" title="${esc(S.meta.codes?.[r.wait_reason] || r.wait_reason)}">${esc(WAIT_SHORT[r.wait_reason])}</small>` : "";
const queuePill = st => pill(L.queue[st] || st, L.queueColor[st] || "");
const panelPill = p => pill(L.panel[p.running ? "running" : p.status] || p.status, L.panelColor[p.running ? "running" : p.status] || "", p.running ? "live-dot" : "");
const avatar = (id, name, state, sm = false) => `<div class="avatar${sm ? " sm" : ""}" style="--h:${hue(id)}">${esc(initials(name))}${state !== undefined ? `<i class="sdot ${state ? "s-" + (L.runColor[state] || "") : ""}"></i>` : ""}</div>`;
/** Identifiant copiable d'un clic (fonctionne aussi en http:// depuis un téléphone, voir copyText). */
const idChip = (value, label = "ID", cls = "") => value
    ? `<button type="button" class="idchip ${cls}" data-act="copy" data-copy="${esc(value)}" title="คัดลอก ${esc(value)}">${label ? `<small>${esc(label)}</small>` : ""}<span>${esc(value)}</span>${ic("copy")}</button>`
    : `<span class="idchip empty-id">${label ? `<small>${esc(label)}</small>` : ""}<span>…</span></span>`;
const empty = (icon, text) => `<div class="empty">${ic(icon)}<span>${text}</span></div>`;

function modeChip(s) {
    const mix = mixText(k => s[k]);
    if (mix) return `<span class="chip" title="เล่นหลายโหมดพร้อมกัน (ต่อบัญชี)">${ic("gamepad")}${esc(mix)}</span>`;
    const m = s.game_mode || "lone_wolf";
    const title = m === "lone_wolf" ? `ต่ำกว่าเลเวล ${lwMinLevel()}: เล่น Battle Royale แล้วสลับเป็น Lone Wolf อัตโนมัติ` : "แมตช์คู่ขนาน: เริ่มหาแมตช์ใหม่ทันทีที่พบแมตช์";
    return `<span class="chip" title="${esc(title)}">${ic("gamepad")}${esc(L.mode[m] || m)}</span>`;
}
function objLabel(s) {
    if (rankMode(s)) { const pts = rankGoal(s); return pts ? `แรงก์ ${rankGoalName(pts)} (${fmtN(pts)} แต้ม)` : "ไม่จำกัด"; }
    const v = fmtN(s.objective_value);
    return { none: "ไม่จำกัด", matches: `${v} แมตช์ / บัญชี`, exp: `+${v} EXP / บัญชี`, level: `เลเวล ${v}`, duration: `${v} นาที / บัญชี` }[s.objective_type] || "—";
}
function queueBar(counts, legend = true) {
    const total = QUEUE_ORDER.reduce((a, k) => a + (counts[k] || 0), 0);
    if (!total) return `<div class="qbar"></div>${legend ? `<div class="qlegend"><span class="faint">ไม่มีบัญชี</span></div>` : ""}`;
    const seg = QUEUE_ORDER.filter(k => counts[k]).map(k => `<span class="q-${k}" style="flex:${counts[k]}" title="${esc(L.queue[k])}: ${counts[k]}"></span>`).join("");
    const leg = QUEUE_ORDER.filter(k => counts[k]).map(k => `<span><i class="q-${k}"></i>${esc(L.queue[k])} <b>${fmtN(counts[k])}</b></span>`).join("");
    return `<div class="qbar">${seg}</div>${legend ? `<div class="qlegend">${leg}</div>` : ""}`;
}
function runtimeMap() {
    const map = {};
    (S.ov?.panels || []).forEach(p => p.active.forEach(r => { map[r.account_id] = r; }));
    return map;
}
const panelName = id => (S.ov?.panels || []).find(p => p.id === id)?.name || (id ? "?" : "ไม่ได้กำหนด Panel");
const panelOptions = (selected, extra = []) => extra.concat((S.ov?.panels || []).map(p => [p.id, p.name]))
    .map(([v, t]) => `<option value="${esc(v)}"${v === selected ? " selected" : ""}>${esc(t)}</option>`).join("");
const since = ts => `<span data-since="${ts || ""}"></span>`;
const fmtLeft = s => s <= 0 ? "หมดอายุ" : s >= 86400 ? `${Math.floor(s / 86400)}d ${Math.floor(s % 86400 / 3600)}h` : s >= 3600 ? `${Math.floor(s / 3600)}h ${String(Math.floor(s % 3600 / 60)).padStart(2, "0")}m` : `${Math.floor(s / 60)}m ${String(Math.floor(s % 60)).padStart(2, "0")}s`;
const left = ts => ts ? `<span data-left="${ts}"></span>` : "ไม่จำกัด";
const fmtFull = ts => ts ? new Date(ts * 1000).toLocaleString("th-TH", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "ไม่จำกัด";
function updateTimers(root = document) {
    const t = serverNow();
    $$("[data-left]", root).forEach(el => {
        const r = Number(el.dataset.left) - t;
        el.textContent = fmtLeft(r);
        el.classList.toggle("neg", r < 3 * 3600);
    });
    $$("[data-since]", root).forEach(el => { const s = Number(el.dataset.since); el.textContent = s ? fmtDur(t - s) : "—"; });
    // compte à rebours neutre (fin d'un tour de jeu, fin d'une pause) : jamais en rouge, « ใกล้ถึงแล้ว » une fois passé
    $$("[data-cd]", root).forEach(el => { const r = Number(el.dataset.cd) - t; el.textContent = r > 0 ? fmtDur(r) : "ใกล้ถึงแล้ว"; });
}
/** Compte à rebours jusqu'à `ts` (mis à jour chaque seconde par updateTimers). */
const countdown = ts => `<span data-cd="${ts || ""}"></span>`;
/** Tour de jeu en cours d'un compte (play_minutes) : « พักใน 42m 10s » (ou « หยุดใน … » sans pause). */
const roundNote = r => r.round_ends_at ? `<small class="round-note" title="${esc(r.rest_minutes
    ? `ครบเวลาปั้มรอบนี้แล้วพัก ${minText(r.rest_minutes)} แล้วเล่นรอบถัดไปเอง` : "ครบเวลาปั้มแล้วบัญชีนี้จะ “เสร็จสิ้น”")}">${ic("clock")}${r.rest_minutes ? "พักใน" : "หยุดใน"} ${countdown(r.round_ends_at)}</small>` : "";
/** Parties de l'objectif : celles du run (sessions d'avant et tours comprises) quand il y a un nombre à atteindre. */
const runMatches = r => r.match_target ? (r.run_matches ?? r.matches_completed) : r.matches_completed;
/** Nombre de parties à atteindre d'un Panel (objectif « matches », max_matches ; le plus petit), 0 = aucun — comme
 *  runner._match_limit. */
function matchLimit(s) {
    const v = [s?.objective_type === "matches" && !rankMode(s) ? Number(s.objective_value) || 0 : 0, Number(s?.max_matches) || 0]
        .filter(x => x > 0);
    return v.length ? Math.min(...v) : 0;
}
/** Compte de la file en pause entre deux tours (rest_until, hors session) : « พัก · 12m 03s ». */
const restPill = until => until ? `<span class="pill amber" title="พักระหว่างรอบ ถึง ${esc(fmtHM(until))} แล้วเล่นรอบถัดไปเอง"><i></i>พัก · ${countdown(until)}</span>` : "";
/** Compte hors session : parties du run / nombre à atteindre du Panel, « (12/50) ». */
const runOf = a => {
    const lim = matchLimit((S.ov?.panels || []).find(p => p.id === a.panel_id)?.settings);
    return lim && a.run_matches != null ? ` <span class="faint">(${fmtN(a.run_matches)}/${fmtN(lim)})</span>` : "";
};

/** Mode joué par le compte ; « BR → LW » quand le panel est en Lone Wolf mais que le compte est encore sous le niveau 3. */
function modeTag(r) {
    if (r && r.mode_plan) {     // plusieurs modes : parties en cours / plafond de chaque mode
        const act = r.active_by_mode || {};
        return Object.entries(r.mode_plan).map(([m, cap]) =>
            `<span class="mode-tag m-${esc(m)}" title="${esc(L.mode[m] || m)}: กำลังเล่น ${act[m] || 0} จาก ${cap} แมตช์">${esc(L.modeShort[m] || m)} ${act[m] || 0}/${cap}</span>`).join(" ");
    }
    const m = r && r.game_mode;
    if (!m) return "";
    const auto = m === "br" && r.game_mode_setting === "lone_wolf";
    const title = auto ? `ตั้งเป็น Lone Wolf: เล่น Battle Royale จนถึงเลเวล ${lwMinLevel()} แล้วสลับอัตโนมัติ` : (L.mode[m] || m);
    return `<span class="mode-tag m-${esc(m)}" title="${esc(title)}">${esc(L.modeShort[m] || m)}${auto ? `<small>→ LW เลเวล ${lwMinLevel()}</small>` : ""}</span>`;
}
/** PV en direct de chaque partie BR en cours (dégâts reçus d'après UDP_PLAYER_HURT) : vert > 120, ambre > 60, rouge ≤ 60. */
function hpTags(r) {
    const live = (r && r.live_hp) || [];
    return live.map(x => {
        const cls = x.hp > 120 ? "ok" : x.hp > 60 ? "warn" : "low";
        return `<span class="hp-tag hp-${cls}" title="เลือดโดยประมาณ · แมตช์คู่ขนาน #${esc(x.m)} ${esc(L.mode[x.mode] || x.mode || "")}: ${esc(x.hp)}/200">${ic("heart")}${esc(x.hp)}</span>`;
    }).join(" ");
}
/** Progression vers le niveau suivant. Bleu : EXP déjà acquise au début de la session, vert : gagnée pendant la session. */
function levelBar(r, lp) {
    const pct = lp.progress_pct;
    const startIn = r.exp_start == null ? lp.earned_in_level : Math.min(lp.earned_in_level, Math.max(0, r.exp_start - lp.base_exp));
    const before = Math.min(pct, startIn / lp.needed_for_level * 100);
    return `<div class="lvl-bar" role="progressbar" aria-label="ความคืบหน้าสู่เลเวล ${lp.next_level}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
            <span class="lb-before" style="width:${before}%"></span><span class="lb-gain" style="width:${Math.max(0, pct - before)}%"></span></div>`;
}
function levelBox(r) {
    const lp = r.level_progress;
    if (!lp) return "";
    const maxed = lp.next_level === lp.level;
    return `<div class="lvl" title="ทองอ่อน: EXP เมื่อเริ่มเซสชัน · ทอง: EXP ที่ได้ระหว่างเซสชัน">
        <div class="lvl-head"><small>เลเวล ${lp.level}${maxed ? " (สูงสุด)" : ` → <b>${lp.next_level}</b>`}</small><span>เหลืออีก ${fmtN(lp.remaining_exp)} EXP</span></div>
        ${levelBar(r, lp)}
        <div class="lvl-foot"><span>${fmtN(lp.earned_in_level)} / ${fmtN(lp.needed_for_level)}</span><b>${fmtPct(lp.progress_pct)}</b></div>
    </div>`;
}
/** Version une ligne de la progression (tableau de bord compact). */
function levelMini(r) {
    const lp = r.level_progress;
    if (!lp) return `<div class="al-lvl"><small>เลเวล</small><b class="al-v">${fmtN(r.level)}</b></div>`;
    const maxed = lp.next_level === lp.level;
    return `<div class="al-lvl" title="${fmtN(lp.earned_in_level)} / ${fmtN(lp.needed_for_level)} EXP · ทองอ่อน: EXP เมื่อเริ่มเซสชัน · ทอง: EXP ที่ได้ระหว่างเซสชัน">
        <div class="al-lvl-head"><small>Lv.${lp.level}${maxed ? " (สูงสุด)" : ` → <b>${lp.next_level}</b>`}</small><span>${fmtPct(lp.progress_pct)}</span></div>
        ${levelBar(r, lp)}
        <div class="al-lvl-foot">เหลืออีก ${fmtN(lp.remaining_exp)} EXP</div>
    </div>`;
}

// ---------- carte de profil (PNG généré par le serveur depuis le profil en jeu) ----------
const CARD_SCALE = 2;          // rendu 640×140 affiché en 320×70 : net sur les écrans haute densité
const CARD_RETRY_MS = 60000;   // une carte en erreur est redemandée au plus toutes les minutes
const CARD_PARTIAL_RETRY_MS = 30000;   // carte incomplète (images par défaut en attendant le profil) : redemandée toutes les 30 s
const cardCache = new Map();   // url -> { state: "loading" | "ok" | "error", src, partial, error, at }
const cardLoads = new Map();   // url -> chargement en cours
/** `level` (niveau connu en direct) change l'URL : le serveur relit le profil et la carte suit la montée de niveau. */
const cardUrl = (accountId, level) => `/api/accounts/${encodeURIComponent(accountId)}/card?scale=${CARD_SCALE}${level ? `&lv=${level}` : ""}`;

function loadCard(url, fresh = false) {
    if (!cardLoads.has(url)) cardLoads.set(url, fetchCard(url, fresh).finally(() => cardLoads.delete(url)));
    return cardLoads.get(url);
}
async function fetchCard(url, fresh) {
    const prev = cardCache.get(url);
    if (!prev) cardCache.set(url, { state: "loading" });
    let next;
    try {
        const res = await fetch(fresh ? `${url}&refresh=1` : url, { credentials: "same-origin", cache: fresh ? "no-store" : "default" });
        if (!res.ok) {
            let msg = "";
            try { msg = (await res.json()).error || ""; } catch { /* réponse non JSON */ }
            throw new Error(msg || `การ์ดโปรไฟล์ไม่พร้อมใช้งาน (ข้อผิดพลาด ${res.status})`);
        }
        const partial = res.headers.get("X-Card-Partial") === "1";
        next = { state: "ok", src: URL.createObjectURL(await res.blob()), partial, at: Date.now() };
    } catch (e) {
        // on garde la carte déjà affichée (nouvel essai plus tard si elle était incomplète)
        if (prev?.state === "ok") { if (fresh) toast(e.message, true); next = { ...prev, at: Date.now() }; }
        else next = { state: "error", error: e.message, at: Date.now() };
    }
    cardCache.set(url, next);
    $$(".gcard").forEach(el => { if (el.dataset.card === url) setHTML(el, cardInner(url)); });
    if (prev?.src && prev.src !== next.src) URL.revokeObjectURL(prev.src);
    pruneCards();
    return next.state === "ok";
}
function pruneCards() {
    if (cardCache.size <= 120) return;
    const shown = new Set($$(".gcard").map(el => el.dataset.card));
    for (const [url, c] of cardCache) {
        if (cardCache.size <= 80) break;
        if (shown.has(url) || cardLoads.has(url)) continue;
        if (c.src) URL.revokeObjectURL(c.src);
        cardCache.delete(url);
    }
}
function cardInner(url) {
    let c = cardCache.get(url);
    if (!c) { loadCard(url); c = cardCache.get(url); }
    else if (c.state === "error" && Date.now() - c.at > CARD_RETRY_MS) loadCard(url);
    else if (c.state === "ok" && c.partial && Date.now() - c.at > CARD_PARTIAL_RETRY_MS) loadCard(url);
    if (c.state === "ok") return `<img src="${c.src}" width="320" height="70" alt="การ์ดโปรไฟล์" draggable="false">`;
    if (c.state === "error") return `<div class="gcard-msg">${ic("alert")}<span title="${esc(c.error)}">${esc(c.error)}</span>
        <button class="btn icon sm ghost" data-act="card-retry" data-url="${esc(url)}" title="ลองอีกครั้ง">${ic("refresh")}</button></div>`;
    return `<div class="gcard-skel" role="status" aria-label="กำลังโหลดการ์ดโปรไฟล์"></div>`;
}
/** Place la carte dans `box`. Pendant le chargement d'une nouvelle carte (montée de niveau), l'ancienne reste affichée. */
function mountCard(box, url) {
    if (!box) return;
    if (!url) { setHTML(box, ""); return; }
    const shown = box.firstElementChild;
    if (shown && shown.dataset.card !== url && shown.querySelector("img")) {
        const c = cardCache.get(url);
        if (!c) { loadCard(url).then(() => mountCard(box, url)); return; }
        if (c.state === "loading") return;
    }
    setHTML(box, `<div class="gcard" data-card="${esc(url)}"></div>`);
    setHTML(box.firstElementChild, cardInner(url));
}

const accountRow = (r, opts) => `<div class="arow st-${r.state}">${accountRowInner(r, opts)}</div>`;
/** Compte actif d'un panel (tableau de bord) : carte de profil + ligne compacte, mises à jour séparément (la carte ne clignote pas). */
function renderAccountRow(el, r) {
    if (!el._built) {
        el.innerHTML = `<div class="arow-card" data-act="acc-open" data-id="${esc(r.account_id)}" title="รายละเอียดบัญชี"><div class="arow-card-img"></div><span class="card-rank"></span></div><div class="arow-body"></div>`;
        el._built = true;
    }
    const card = el.firstElementChild;
    mountCard(card.firstElementChild, S.showCards ? cardUrl(r.account_id, r.level) : "");
    setHTML(card.lastElementChild, S.showCards ? cardRank(r.br_rank, r.br_points) : "");
    setHTML(el.lastElementChild, accountLineInner(r));
}
/** Petite icône du rang BR posée sur la carte de profil (coin haut droit). */
const cardRank = (id, pts, size = 20) => id ? `<span title="${esc(`แรงก์ BR ${rankName(id)} · ${fmtN(pts)} แต้ม`)}">${rankIcon(id, false, size)}</span>` : "";
/** En-tête des colonnes des comptes actifs d'un Panel (tableau de bord) : mêmes colonnes que accountLineInner. */
const ACC_HEAD = `<div class="acc-head" aria-hidden="true"><span class="ah-card">โปรไฟล์</span><span>บัญชี</span><span>สถานะ</span>
    <span>แมตช์</span><span>EXP ที่ได้</span><span>เลเวล</span><span class="ah-act">จัดการ</span></div>`;
const accountOps = r => canOperate() ? `
        <button class="btn icon sm ghost" data-act="acc-refresh" data-id="${r.account_id}" title="รีเฟรชโปรไฟล์ (EXP, เลเวล)">${ic("refresh")}</button>
        <button class="btn icon sm ghost" data-act="acc-restart" data-id="${r.account_id}" title="เริ่มใหม่ (เข้าสู่ระบบใหม่)">${ic("restart")}</button>
        <button class="btn icon sm ghost" data-act="acc-skip" data-id="${r.account_id}" title="ข้ามไปบัญชีถัดไป">${ic("skip")}</button>
        <button class="btn icon sm ghost" data-act="acc-stop" data-id="${r.account_id}" title="หยุดบัญชีนี้">${ic("stop")}</button>` : "";
/** Ligne du tableau (tableau de bord) : identité · état · matchs · EXP · niveau · actions, alignées sur ACC_HEAD ; se
 *  replie en carte sur un écran étroit. Les PV des parties sont dans la fenêtre du compte (accountRowInner). */
function accountLineInner(r) {
    const target = r.match_target, live = r.active_matches || 0;
    return `<div class="al">
        <div class="al-id">${avatar(r.account_id, r.name, r.state)}
            <div class="arow-id"><div class="al-name"><b title="${esc(r.name)}">${esc(r.name)}</b>${r.region ? `<span title="ภูมิภาค">${esc(r.region)}</span>` : ""}</div>
                <div class="arow-sub">${idChip(r.game_id)}<span class="timer" title="ระยะเวลาเซสชัน">${ic("clock")}${since(r.started_at)}</span></div></div></div>
        <div class="al-state">${modeTag(r)}${rankGoalTag(r)}${runPill(r.state)}${waitNote(r)}${roundNote(r)}</div>
        <div class="al-stat al-matches"><small>แมตช์</small><b class="al-v">${fmtN(runMatches(r))}${target ? `<span>/${fmtN(target)}</span>` : ""}</b>${live ? `<span class="al-live on" title="แมตช์ที่กำลังเล่นอยู่ตอนนี้">${ic("crosshair")}เล่นอยู่ ${fmtN(live)}</span>` : ""}</div>
        <div class="al-stat al-exp" title="EXP ก่อนเริ่ม ${fmtN(r.exp_start)} · EXP ปัจจุบัน ${fmtN(r.exp)}"><small>EXP ที่ได้</small><b class="al-v pos">+${fmtN(r.exp_gained)}</b><em>${fmtN(Math.round(r.exp_per_min || 0))}/นาที</em></div>
        ${levelMini(r)}
        <div class="icon-actions">${accountOps(r)}<button class="btn icon sm ghost" data-act="acc-open" data-id="${r.account_id}" title="รายละเอียด">${ic("info")}</button></div>
    </div>`;
}
function accountRowInner(r, { withDetail = true } = {}) {
    const target = r.match_target;
    const ops = accountOps(r);
    const speed = `${fmtN(Math.round(r.exp_per_min || 0))} EXP / นาที`;
    const live = r.active_matches || 0;
    const note = `<span class="ok speed" title="ความเร็วเฉลี่ยของเซสชัน">${ic("trend")}${esc(speed)}</span>` +
        `<span class="ok live${live ? " on" : ""}" title="แมตช์ที่กำลังเล่นของบัญชีนี้">${ic("crosshair")}${fmtN(live)} แมตช์กำลังเล่น</span>`;
    const sub = [r.level_progress ? "" : `เลเวล ${fmtN(r.level)}`, r.region ? esc(r.region) : ""].filter(Boolean).join(" · ");
    return `
        <div class="arow-top">
            ${avatar(r.account_id, r.name, r.state)}
            <div class="arow-id"><b title="${esc(r.name)}">${esc(r.name)}</b>
                <div class="arow-sub">${idChip(r.game_id)}${sub ? `<span>${sub}</span>` : ""}<span class="timer" title="ระยะเวลาเซสชัน">${ic("clock")}${since(r.started_at)}</span></div></div>
            <div class="arow-tags">${modeTag(r)}${rankGoalTag(r)}${hpTags(r)}${runPill(r.state)}${waitNote(r)}${roundNote(r)}</div>
        </div>
        <div class="arow-grid">
            <div class="mcount"><small>แมตช์</small><b>${fmtN(runMatches(r))}${target ? `<span>/${fmtN(target)}</span>` : ""}</b></div>
            <div class="x-before" title="EXP เมื่อเริ่มเซสชัน"><small>EXP ก่อนเริ่ม</small><b>${fmtN(r.exp_start)}</b></div>
            <div class="x-now" title="EXP ปัจจุบัน"><small>EXP ปัจจุบัน</small><b>${fmtN(r.exp)}</b></div>
            <div class="x-gain" title="EXP ที่ได้ระหว่างเซสชัน"><small>EXP ที่ได้</small><b class="pos">+${fmtN(r.exp_gained)}</b></div>
        </div>
        ${levelBox(r)}
        <div class="arow-foot">${note}<div class="icon-actions">${ops}${withDetail ? `<button class="btn icon sm ghost" data-act="acc-open" data-id="${r.account_id}" title="รายละเอียด">${ic("info")}</button>` : ""}</div></div>`;
}

// ============================================================
// Vues
// ============================================================
const VIEWS = {};

// ---------- Tableau de bord administrateur : tout le système (rechargé toutes les 5 s quand la page est ouverte) ----------
const AD_LEVEL = { ok: ["green", "check", "ลื่นไหล"], warning: ["amber", "alert", "โหลดสูง"], critical: ["red", "alert", "โหลดเกิน"] };
VIEWS.admin = {
    actions() { return `<button class="btn icon ghost" data-act="admin-refresh" title="รีเฟรช">${ic("refresh")}</button>`; },
    mount(el) {
        el.innerHTML = `<div class="ad-body" id="ad-body">${empty("clock", "กำลังโหลด…")}</div>`;
        this.load();
    },
    update() {
        if (Date.now() - (this._at || 0) > 5000) this.load();
    },
    async load() {
        this._at = Date.now();
        const [d] = await Promise.all([act(() => api("GET", "/api/admin/overview")), loadClients()]);
        const box = $("#ad-body");
        if (!d || !box) return;
        setHTML(box, this.render(d));
        updateTimers(box);
    },
    render(d) {
        const t = d.totals, u = d.users, s = d.server;
        const [lvColor, lvIcon, lvText] = AD_LEVEL[s.level] || AD_LEVEL.ok;
        const kpi = (icon, color, v, l, sub = "") => `<div class="kpi"><div class="kpi-ic ${color}">${ic(icon)}</div><div><div class="v">${v}</div><div class="l">${l}</div>${sub ? `<div class="s">${sub}</div>` : ""}</div></div>`;
        const expiring = d.expiring.length ? `<div class="ad-list">${d.expiring.map(x => `<div class="ad-row">
                ${avatar(x.id, x.name, undefined, true)}<b>${esc(x.name)}</b>
                <span class="spacer"></span>${x.expired ? pill("หมดอายุแล้ว", "red") : `<span class="ad-left">เหลือ ${left(x.expires_at)}</span>`}
                <button class="btn sm" data-act="client-extend" data-id="${x.id}">${ic("clock")}ต่ออายุ</button></div>`).join("")}</div>`
            : empty("check", "ไม่มีผู้ใช้ที่ใกล้หมดอายุ");
        const events = d.events.length ? `<div class="ad-list">${d.events.map(e => `<div class="ad-ev">
                <time>${fmtDT(e.ts)}</time><div><span class="lv-${esc(e.level)}">${esc(e.message)}</span>
                <small>${esc(e.owner_name || "")}${e.account_name ? ` · ${esc(e.account_name)}` : ""}</small></div></div>`).join("")}</div>`
            : empty("check", "ไม่มีคำเตือนหรือข้อผิดพลาด");
        const status = x => x.disabled ? pill("ปิดใช้งาน", "red") : x.expired ? pill("หมดอายุ", "red")
            : x.panels_running ? pill("กำลังทำงาน", "green", "live-dot") : pill("หยุดอยู่");
        const spaces = [d.spaces[0], ...d.spaces.slice(1).sort((a, b) => (b.panels_running - a.panels_running) || (b.active_accounts - a.active_accounts) || a.name.localeCompare(b.name))];
        const rows = spaces.map(x => `<tr>
            <td data-label="" class="cell-main"><div class="cell-acc">${x.id === "me" ? `<div class="avatar sm ad-admin">${ic("shield")}</div>` : avatar(x.id, x.name, undefined, true)}
                <div><b>${x.id === "me" ? "พื้นที่ของคุณ" : esc(x.name)}</b><div class="sub faint">${x.id === "me" ? "ผู้ดูแลระบบ" : x.last_login_at ? `เข้าใช้ล่าสุด ${fmtDT(x.last_login_at)}` : "ยังไม่เคยเข้าใช้"}</div></div></div></td>
            <td data-label="สถานะ">${status(x)}</td>
            <td data-label="Panel" class="num">${x.panels_running ? `<b>${x.panels_running}</b>/` : ""}${x.panels}</td>
            <td data-label="บัญชี" class="num">${x.active_accounts ? `<b>${fmtN(x.active_accounts)}</b> เล่นอยู่ · ` : ""}${fmtN(x.accounts)}</td>
            <td data-label="แมตช์" class="num">${fmtN(x.matches)}${x.active_matches ? ` <span class="al-live on">${ic("crosshair")}${fmtN(x.active_matches)}</span>` : ""}</td>
            <td data-label="EXP ที่ได้" class="num pos">+${fmtN(x.exp_gained)}</td>
            <td data-label="หมดอายุ">${x.id === "me" ? "—" : x.expires_at ? left(x.expires_at) : "ไม่จำกัด"}</td>
            <td data-label=""><div class="btn-row" style="justify-content:flex-end">
                <button class="btn sm" data-act="${x.id === "me" ? "scope-home-dash" : "client-view"}" data-id="${x.id}">${ic("eye")}ดู</button></div></td></tr>`).join("");
        return `
            <div class="kpis">
                ${kpi("users", "blue", fmtN(u.active), "ผู้ใช้ที่ใช้งานอยู่", `ทั้งหมด ${fmtN(u.total)} · หมดอายุ ${fmtN(u.expired)} · ปิดใช้งาน ${fmtN(u.disabled)}`)}
                ${kpi("layers", "violet", `${fmtN(t.panels_running)}<span class="faint" style="font-size:15px">/${fmtN(t.panels)}</span>`, "Panel ที่กำลังทำงาน")}
                ${kpi("gamepad", "green", fmtN(t.active_accounts), "บัญชีที่กำลังเล่น", `ทั้งหมด ${fmtN(t.accounts)} · รอคิว ${fmtN(t.queue.pending || 0)}`)}
                ${kpi("crosshair", "cyan", fmtN(t.active_matches), "แมตช์ที่กำลังเล่น", `ชั่วโมงที่ผ่านมา ${fmtN(t.matches_last_hour)} · รวม ${fmtN(t.matches)}`)}
                ${kpi("trend", "amber", `+${fmtN(t.exp_gained)}`, "EXP ที่ได้ทั้งหมด")}
            </div>
            <div class="banner srv-banner lvl-${lvColor}">${ic(lvIcon, "lg")}<div><b>เซิร์ฟเวอร์: ${lvText}</b>
                <span>CPU ${fmtPct(s.cpu_percent)} · หน่วง ${nf1.format(s.lag_ms || 0)} ms · worker UDP ${fmtN(s.workers || 0)} · หน่วยความจำ ${s.memory_mb ? `${fmtN(Math.round(s.memory_mb))} MB` : "—"} · ออนไลน์มาแล้ว ${fmtDur(s.uptime)}</span></div>
                <span class="spacer"></span><button class="btn sm" data-act="goto" data-to="server">${ic("activity")}ดูรายละเอียด</button></div>
            <div class="ad-grid">
                <div class="card"><div class="card-head"><h3>${ic("clock")} ใกล้หมดอายุ</h3><span class="hint">ภายใน 3 วัน</span></div>${expiring}</div>
                <div class="card"><div class="card-head"><h3>${ic("alert")} ปัญหาล่าสุด</h3><span class="hint">คำเตือนและข้อผิดพลาด</span></div>${events}</div>
            </div>
            <div class="card"><div class="card-head"><h3>${ic("users")} ทุกพื้นที่</h3><span class="hint">${fmtN(u.total)} ผู้ใช้ · ผู้ดูแลระบบ ${fmtN(u.admins)} คน</span>
</div>
                <div class="table-wrap"><table class="rtable"><thead><tr><th>พื้นที่</th><th>สถานะ</th><th class="num">Panel</th><th class="num">บัญชี</th><th class="num">แมตช์</th><th class="num">EXP ที่ได้</th><th>หมดอายุ</th><th></th></tr></thead>
                <tbody>${rows}</tbody></table></div></div>`;
    },
};

// ---------- Tableau de bord ----------
const PANEL_FILTERS = [["all", "ทั้งหมด"], ["running", "กำลังทำงาน"], ["stopped", "หยุดแล้ว"], ["finished", "เสร็จสิ้น"]];
const DASH_LIMIT = 10;      // แดชบอร์ด : Panels et comptes en jeu montrés avant « แสดงทั้งหมด »
const panelMatchesFilter = (p, f) => f === "all" || (f === "running" ? p.running : !p.running && p.status === f);

VIEWS.dashboard = {
    // pas d'actions globales dans la barre du haut (retirées le 18/10 : chaque Panel a ses boutons, « กระจายใหม่ » est sur la page Panel)
    mount(el) {
        el.innerHTML = `
            <div id="d-banner"></div>
            <div class="panel-toolbar">
                <div class="seg" id="d-filter"></div>
                <button type="button" class="btn sm dd-btn d-filter-dd" id="d-filter-dd" data-dd="dash-filter" data-dd-align="start" aria-haspopup="menu" aria-expanded="false"></button>
                <div class="search" id="d-search-wrap" hidden>${ic("search")}<input id="d-search" type="search" placeholder="กรอง Panel…" value="${esc(S.panelSearch)}"></div>
                <span class="spacer"></span>
                ${canManagePanels() ? `<button class="btn sm ghost" data-act="goto" data-to="panels" title="สร้าง Panel, จำนวน Panel, กระจายบัญชีใหม่, จัดลำดับ">${ic("layers")}<span>จัดการ Panel</span></button>` : ""}
                <button class="btn sm ghost" data-act="toggle-cards" aria-pressed="${S.showCards}" title="แสดงหรือซ่อนการ์ดโปรไฟล์ของบัญชีที่กำลังเล่น">${ic("user")}<span>การ์ดโปรไฟล์</span></button>
            </div>
            <div class="panel-grid" id="d-grid"></div>
            <div class="dash-more" id="d-more"></div>`;
        $("#d-search", el).oninput = e => { S.panelSearch = e.target.value.toLowerCase(); this.update(); };
        this.update();
    },
    update() {
        const ov = S.ov;
        if (!ov || !$("#d-grid")) return;
        const t = ov.totals;
        setHTML($("#d-banner"), accessBanner());
        const counts = Object.fromEntries(PANEL_FILTERS.map(([k]) => [k, ov.panels.filter(p => panelMatchesFilter(p, k)).length]));
        setHTML($("#d-filter"), PANEL_FILTERS.map(([k, l]) => `<button data-act="panel-filter" data-f="${k}" class="${S.panelFilter === k ? "active" : ""}">${l}<span class="n">${counts[k]}</span></button>`).join(""));
        // téléphone : le filtre choisi dans un menu déroulant (DD_MENUS « dash-filter ») au lieu de la bande à faire défiler
        const cur = PANEL_FILTERS.find(([k]) => k === S.panelFilter) || PANEL_FILTERS[0], dd = $("#d-filter-dd");
        setHTML(dd, `<span>${cur[1]}</span><span class="n">${counts[cur[0]]}</span>${ic("chevron")}`);
        dd.setAttribute("aria-label", `ตัวกรอง Panel: ${cur[1]} (${counts[cur[0]]})`);
        $("#d-search-wrap").hidden = ov.panels.length < 5;
        const shown = ov.panels.filter(p => panelMatchesFilter(p, S.panelFilter) && (!S.panelSearch || p.name.toLowerCase().includes(S.panelSearch)));
        const grid = $("#d-grid");
        // 10 premiers Panels ; au-delà, « แสดงทั้งหมด » (et « แสดงน้อยลง »)
        setHTML($("#d-more"), shown.length > DASH_LIMIT ? `<button class="btn" data-act="dash-panels-all" aria-expanded="${S.dashAllPanels}">${S.dashAllPanels
            ? `${ic("up")}แสดงน้อยลง` : `${ic("down")}แสดงทั้งหมด (${fmtN(shown.length)} Panel)`}</button>` : "");
        if (!ov.panels.length) { setHTML(grid, empty("layers", isClient() ? "ไม่มี Panel ในสิทธิ์ของคุณ" : "ไม่มี Panel ในพื้นที่นี้")); return; }
        if (!shown.length) { setHTML(grid, empty("search", "ไม่มี Panel ที่ตรงกับตัวกรอง")); return; }
        if (grid._html) { grid.innerHTML = ""; grid._html = null; }
        keyedRender(grid, S.dashAllPanels ? shown : shown.slice(0, DASH_LIMIT), p => p.id, null,
            p => `pcard st-${p.running ? "running" : p.status}`, "article",
            (el, p) => this.renderPanel(el, p));
        updateTimers($("#main"));
    },
    /** Squelette fixe + sous-parties mises à jour séparément : un compte qui change ne redessine que sa carte. */
    renderPanel(el, p) {
        if (!el._built) {
            el.innerHTML = `<div class="pc-top"></div><div class="pcard-body">${ACC_HEAD}<div class="acc-list"></div><div class="pc-more"></div><div class="pc-rest"></div><div class="pc-empty"></div></div>`;
            el._built = true;
        }
        $(".pcard-body", el).classList.toggle("no-cards", !S.showCards);
        setHTML($(".pc-top", el), this.panelTop(p));
        // 10 premiers comptes en jeu ; au-delà, « แสดงทั้งหมด » pour ce Panel
        const open = S.dashOpen.has(p.id);
        keyedRender($(".acc-list", el), open ? p.active : p.active.slice(0, DASH_LIMIT), r => r.account_id, null, r => `arow arow-line st-${r.state}`, "div", renderAccountRow);
        setHTML($(".pc-more", el), p.active.length > DASH_LIMIT ? `<button class="btn sm ghost block" data-act="dash-acc-all" data-id="${p.id}" aria-expanded="${open}">${open
            ? `${ic("up")}แสดงน้อยลง` : `${ic("down")}แสดงทั้งหมด (${fmtN(p.active.length)} บัญชี)`}</button>` : "");
        setHTML($(".pc-rest", el), restStrip(p));
        // comptes en pause entre deux tours : en attente, mais la file les saute jusqu'à la fin de leur pause
        const pending = p.counts.pending || 0, resting = p.resting_count || 0;
        const emptyText = p.running ? (pending > resting ? "กำลังเริ่มบัญชีถัดไป…"
                : resting ? `บัญชีกำลังพัก · เล่นรอบถัดไปเวลา ${fmtHM(p.resting[0]?.until)}` : "ไม่มีบัญชีรอคิวแล้ว") :
            pending ? `Panel หยุดแล้ว · มี ${pending} บัญชีรอคิว` : "ไม่มีบัญชีรอคิว";
        setHTML($(".pc-empty", el), p.active.length ? "" : empty(p.running ? "clock" : "inbox", emptyText));
    },
    panelTop(p) {
        const ctl = !canOperate() ? "" : p.running
            ? `<button class="btn sm danger" data-act="panel-stop" data-id="${p.id}">${ic("stop")}<span class="label">หยุด</span></button>`
            : `<button class="btn sm primary" data-act="panel-start" data-id="${p.id}" ${p.expired ? "disabled title=\"สิทธิ์หมดอายุ\"" : ""}>${ic("play")}<span class="label">เริ่ม</span></button>`;
        return `
            <div class="pcard-head">
                <div class="pcard-title"><h3 title="${esc(p.name)}">${esc(p.name)}</h3>${panelPill(p)}</div>
                <div class="pcard-actions">
                    ${isClient() && S.me?.plan_managed && p.expires_at ? `<button class="btn sm" data-act="plan-renew" data-id="${p.id}" title="ต่ออายุแพ็กเกจของ ${esc(p.name)}">${ic("restart")}<span class="label">ต่ออายุ</span></button>` : ""}
                    <button class="btn icon sm" data-act="panel-refresh" data-id="${p.id}" title="รีเฟรช (EXP / เลเวลของบัญชีที่กำลังเล่น)">${ic("refresh")}</button>
                    <button class="btn icon sm" data-act="panel-open" data-id="${p.id}" title="รายละเอียด: การตั้งค่า, บัญชีถัดไป, คิว">${ic("sliders")}</button>
                    ${ctl}
                </div>
            </div>
            ${this.panelMeta(p)}`;
    },
    /** Ligne d'infos du panel : parties en cours / part des places du serveur, expiration. */
    panelMeta(p) {
        const share = p.running && p.match_share != null
            ? `<span class="chip" title="ช่องแมตช์ที่ Panel นี้ได้รับจากเซิร์ฟเวอร์: แบ่งให้ Panel ที่ทำงานอยู่อย่างยุติธรรม ส่วนที่ Panel ไหนใช้ไม่หมดจะยกให้ Panel อื่น">${ic("crosshair")}เล่นอยู่ <b>${fmtN(p.active_matches)}</b>/ส่วนแบ่ง <b>${fmtN(p.match_share)}</b></span>` : "";
        const meta = [share, expiryChip(p)].filter(Boolean).join("");
        return meta ? `<div class="pcard-meta">${meta}</div>` : "";
    },
};

/** Comptes en pause entre deux tours (play_minutes / rest_minutes) : nom et compte à rebours de la fin de leur pause. */
function restStrip(p) {
    if (!p.resting_count) return "";
    return `<div class="pm-next pc-rest-list"><small>${ic("clock")}พัก ${fmtN(p.resting_count)} บัญชี</small>
        ${p.resting.map(a => `<a href="#" class="chip" data-act="acc-open" data-id="${a.id}" title="พักถึง ${esc(fmtHM(a.until))} แล้วเล่นรอบถัดไปเอง">${esc(a.name)} <span class="faint">· ${countdown(a.until)}</span></a>`).join("")}
        ${p.resting_count > p.resting.length ? `<span class="faint">+${fmtN(p.resting_count - p.resting.length)}</span>` : ""}</div>`;
}
/** Tours de jeu d'un Panel en clair (« 50 เกม · ปั้ม 2 ชม. พัก 30 นาที »), "" sans aucun réglage. */
function cycleText(s) {
    const max = Number(s?.max_matches) || 0, play = Number(s?.play_minutes) || 0, rest = Number(s?.rest_minutes) || 0;
    return [max && `เล่น ${fmtN(max)} เกมแล้วหยุด`, play && (rest ? `ปั้มรอบละ ${minText(play)} พัก ${minText(rest)}` : `ปั้ม ${minText(play)} แล้วหยุด`)]
        .filter(Boolean).join(" · ");
}
/** Résumé d'un panel (détail) : réglages en cours et prochains comptes de la file. */
function panelSummary(p) {
    const s = p.settings, cycle = cycleText(s);
    return `<div class="pm-meta">
            ${modeChip(s)}
            <span class="chip">${ic("target")}${esc(objLabel(s))}</span>
            ${cycle ? `<span class="chip" title="รอบการเล่นของแต่ละบัญชี${p.owner_id ? " (ตามแพ็กเกจ)" : ""}">${ic("clock")}${esc(cycle)}</span>` : ""}
            <span class="chip" title="บัญชีที่กำลังเล่น / จำนวนบัญชีที่เล่นพร้อมกันได้${(p.concurrency_effective ?? s.concurrency) < s.concurrency ? ` (ตั้งไว้ ${s.concurrency} จำกัดตามจำนวนแมตช์ของ Panel)` : ""}">${ic("users")}<b>${p.active.length}/${p.concurrency_effective ?? s.concurrency}</b> บัญชีกำลังเล่น</span>
            <span class="chip" title="แมตช์พร้อมกันสูงสุดของ Panel">${ic("crosshair")}สูงสุด <b>${panelMatchLimit(s.panel_max_matches) ? fmtN(panelMatchLimit(s.panel_max_matches)) : "∞"}</b> แมตช์</span>
            ${p.running && p.match_share != null ? `<span class="chip" title="ช่องแมตช์ที่ได้รับจากเซิร์ฟเวอร์ตอนนี้ (เซิร์ฟเวอร์รับได้ ${fmtN(S.meta.match_capacity || 0)} แมตช์ แบ่งให้ทุก Panel ที่ทำงานอยู่)">ส่วนแบ่งเซิร์ฟเวอร์ <b>${fmtN(p.match_share)}</b></span>` : ""}
            ${p.running && p.started_at ? `<span class="chip">${ic("clock")}ตั้งแต่ <b>${fmtHM(p.started_at)}</b></span>` : ""}
        </div>
        ${p.next_in_queue.length ? `<div class="pm-next"><small>ถัดไป</small>
            ${p.next_in_queue.map(a => `<a href="#" class="chip" data-act="acc-open" data-id="${a.id}">${esc(a.name)}${a.level ? ` <span class="faint">· เลเวล ${a.level}</span>` : ""}</a>`).join("")}
            ${p.queue_more ? `<span class="faint">+${fmtN(p.queue_more)}</span>` : ""}</div>` : ""}
        ${restStrip(p)}`;
}
function updatePanelLive() {
    const box = $("#pm-summary");
    const p = box && (S.ov?.panels || []).find(x => x.id === box.dataset.pid);
    if (p) setHTML(box, panelSummary(p));
}

/** Remplace le contenu seulement s'il a changé (évite le clignotement et garde les survols). */
function setHTML(el, html) {
    if (el && el._html !== html) { el.innerHTML = html; el._html = html; }
}
/** Rendu par clé : chaque élément n'est redessiné que si son HTML a changé. */
function keyedRender(container, items, keyOf, htmlOf, classOf, tag = "div", renderEl = null) {
    const existing = new Map([...container.children].map(el => [el.dataset.key, el]));
    items.forEach((item, i) => {
        const key = keyOf(item);
        let el = existing.get(key);
        if (!el) { el = document.createElement(tag); el.dataset.key = key; }
        existing.delete(key);
        const cls = classOf(item);
        if (el.className !== cls) el.className = cls;
        if (renderEl) renderEl(el, item); else setHTML(el, htmlOf(item));
        if (container.children[i] !== el) container.insertBefore(el, container.children[i] || null);
    });
    existing.forEach(el => el.remove());
}

// ---------- Panels (gestion) ----------
VIEWS.panels = {
    actions() {
        return (canOperate() ? `<button class="btn sm" data-act="redistribute" title="กระจายบัญชีที่รอคิวให้ทุก Panel อย่างเท่า ๆ กัน">${ic("shuffle")}<span class="label">กระจายใหม่</span></button>` : "")
            + (canDelete() ? `<button class="btn sm danger" data-act="purge-all" title="ลบบัญชีทั้งหมดออกจาก Panel">${ic("eraser")}<span class="label">ล้าง Panel ทั้งหมด</span></button>` : "")
            + (canManagePanels() ? `<button class="btn sm amber" data-act="panel-new">${ic("plus")}<span class="label">สร้าง Panel</span></button>` : "");
    },
    mount(el) {
        const count = S.ov ? S.ov.panels.length : 0;
        const client = scopeClient();
        el.innerHTML = `
            ${isAdmin() ? `<div class="card"><div class="section-head">
                <div><h2>จำนวน Panel${client ? ` ของ ${esc(client.username)}` : ""}</h2><div class="hint">${client ? "Panel ของผู้ใช้แต่ละอันจะรันครั้งละ 1 บัญชี และหมดอายุพร้อมกับสิทธิ์การเข้าใช้" : "เพิ่ม Panel ว่าง หรือลบ Panel ท้ายสุด (บัญชีในนั้นจะยังเก็บไว้ แต่ไม่ได้กำหนด Panel)"}</div></div>
                <span class="spacer"></span>
                <div class="stepper"><button data-act="count-step" data-d="-1" title="ลด">${ic("minus")}</button><input id="panel-count" type="number" min="0" max="100" value="${count}"><button data-act="count-step" data-d="1" title="เพิ่ม">${ic("plus")}</button></div>
                <button class="btn primary" data-act="panels-count">นำไปใช้</button></div></div>` : ""}
            <div class="plist" id="p-list"></div>`;
        this.update();
    },
    update() {
        const box = $("#p-list");
        if (!box || !S.ov) return;
        const panels = S.ov.panels;
        if (!panels.length) { setHTML(box, empty("layers", isClient() ? "ไม่มี Panel ในสิทธิ์ของคุณ" : "ไม่มี Panel ในพื้นที่นี้")); return; }
        if (box._html) { box.innerHTML = ""; box._html = null; }
        keyedRender(box, panels, p => p.id, p => {
            const i = panels.indexOf(p), c = p.counts;
            return `
                <div class="prow-order">${canManagePanels() ? `<button class="btn icon sm ghost" data-act="panel-move" data-id="${p.id}" data-dir="-1" ${i === 0 ? "disabled" : ""} title="เลื่อนขึ้น">${ic("up")}</button>
                    <button class="btn icon sm ghost" data-act="panel-move" data-id="${p.id}" data-dir="1" ${i === panels.length - 1 ? "disabled" : ""} title="เลื่อนลง">${ic("down")}</button>` : ""}</div>
                <div class="prow-main"><b><a href="#" data-act="panel-open" data-id="${p.id}">${esc(p.name)}</a>${panelPill(p)}</b>
                    <span>${esc(mixText(k => p.settings[k]) || L.mode[p.settings.game_mode] || L.mode.lone_wolf)} · ${esc(objLabel(p.settings))} · เล่นพร้อมกัน ${p.concurrency_effective ?? p.settings.concurrency} บัญชี${(p.concurrency_effective ?? p.settings.concurrency) < p.settings.concurrency ? ` (ตั้งไว้ ${p.settings.concurrency})` : ""}${p.expires_at ? ` · หมดอายุใน ${left(p.expires_at)}` : ""}</span></div>
                <div class="prow-stats">
                    <span class="chip">บัญชี <b>${fmtN(c.total)}</b></span>
                    <span class="chip">กำลังเล่น <b>${p.active.length}</b></span>
                    <span class="chip">รอคิว <b>${fmtN(c.pending || 0)}</b></span>
                    <span class="chip">เสร็จสิ้น <b>${fmtN(c.completed || 0)}</b></span>
                    ${c.failed ? `<span class="chip" style="color:var(--red)">ล้มเหลว <b>${fmtN(c.failed)}</b></span>` : ""}
                    <span class="chip">แมตช์ <b>${fmtN(p.stats.matches || 0)}</b></span>
                    <span class="chip">EXP <b class="pos">+${fmtN(p.stats.exp_gained_live)}</b></span>
                </div>
                <div class="prow-actions">
                    ${canOperate() ? (p.running ? `<button class="btn icon danger" data-act="panel-stop" data-id="${p.id}" title="หยุด">${ic("stop")}</button>`
                                                : `<button class="btn icon primary" data-act="panel-start" data-id="${p.id}" title="เริ่ม" ${p.expired ? "disabled" : ""}>${ic("play")}</button>`) : ""}
                    <button class="btn icon" data-act="panel-refresh" data-id="${p.id}" title="รีเฟรช">${ic("refresh")}</button>
                    <button class="btn icon" data-act="panel-open" data-id="${p.id}" title="การตั้งค่า">${ic("sliders")}</button>
                    ${canManagePanels() ? `<button class="btn icon" data-act="panel-duplicate" data-id="${p.id}" title="ทำสำเนา (การตั้งค่าเดียวกัน ไม่รวมบัญชี)">${ic("copy")}</button>` : ""}
                    ${canOperate() ? `<button class="btn icon" data-act="panel-reset" data-id="${p.id}" title="นำบัญชีที่เสร็จสิ้น / ล้มเหลว / หยุดแล้ว กลับเข้าคิว">${ic("restart")}</button>` : ""}
                    ${canDelete() ? `<button class="btn icon" data-act="panel-purge" data-id="${p.id}" title="ล้าง Panel นี้ (ลบบัญชีทั้งหมดใน Panel)">${ic("eraser")}</button>` : ""}
                    ${isAdmin() ? `<button class="btn icon danger" data-act="panel-delete" data-id="${p.id}" title="ลบ Panel">${ic("trash")}</button>` : ""}
                </div>`;
        }, () => "prow");
    },
};

const SELECT_OPTIONS = {
    objective_type: () => S.meta.objective_types.map(o => [o, L.obj[o] || o]),
    game_mode: () => (S.meta.game_modes || ["lone_wolf", "br", "clash_squad"]).map(o => [o, L.mode[o] || o]),
};
/** Limite effective de matchs du panel : le réglage ; 0 = illimité, donc ce que les workers du serveur peuvent jouer. */
const panelMatchLimit = v => Number(v) || S.meta.match_capacity || 0;
/** Sens d'une valeur spéciale, affiché sous le champ. */
function valueMeaning(kind, v) {
    v = Number(v);
    if (kind === "server") {      // plafond de parties (Panel, tout le serveur) : 0 = ce que la machine peut jouer
        const cap = S.meta.match_capacity || 0;
        return v > 0 ? `สูงสุด ${fmtN(v)} แมตช์` : cap ? `ไม่จำกัด → เครื่องรับได้ ${fmtN(cap)} แมตช์` : "ไม่จำกัด";
    }
    if (kind === "unlimited") return v === 0 ? "ไม่จำกัด" : "";
    if (kind === "mins") return v === 0 ? "ไม่จำกัด (ไม่แบ่งรอบ)" : `= ${minText(v)}`;
    if (kind === "rest") return v === 0 ? "ไม่พัก: ครบเวลาปั้มแล้วบัญชีนั้น “เสร็จสิ้น”" : `= ${minText(v)}`;
    if (kind === "off") return v === 0 ? "ปิดอยู่" : "";
    if (kind === "skip") return v === 0 ? "ไม่เล่นโหมดนี้" : "";
    return "";
}
/** Résumé en clair de ce que fera le panel avec les valeurs du formulaire. */
function settingsSummary(form) {
    const f = form.elements, num = k => Number(f[k]?.value) || 0;
    const n = Math.max(1, num("concurrency"));
    const t = f.objective_type.value, v = fmtN(num("objective_value"));
    const mixOn = !!f.mode_mix?.checked;
    const pts = num("rank_target");      // โหมดเพิ่มแรงค์ : points de rang à la place de l'objectif
    const goal = !mixOn && f.game_mode?.value === "br_ranked_rank"
        ? (pts ? `แต้มแรงก์ถึง <b>${fmtN(pts)}</b> (แรงก์ <b>${esc(rankGoalName(pts) || "—")}</b>)` : "")
        : { matches: `ครบ <b>${v} แมตช์</b>`, exp: `ได้ EXP เพิ่ม <b>${v}</b>`, level: `ถึง<b>เลเวล ${v}</b>`, duration: `ครบ <b>${v} นาที</b>` }[t];
    // tours de jeu : sans pause, la fin du tour arrête le compte (comme une limite) ; avec pause, il rejoue ensuite
    const play = num("play_minutes"), rest = num("rest_minutes");
    const caps = [num("max_matches") && `${fmtN(num("max_matches"))} แมตช์`, num("max_duration_min") && `${fmtN(num("max_duration_min"))} นาที`,
        play && !rest && `ปั้ม ${minText(play)}`].filter(Boolean);
    const limit = panelMatchLimit(f.panel_max_matches.value);
    const eff = limit ? Math.min(n, limit) : n;     // le serveur ne lance jamais plus de comptes que de places de match
    const perAcc = limit ? Math.max(1, Math.floor(limit / eff)) : 0;
    const mix = mixText(k => k === "mode_mix" ? mixOn : f[k]?.value);
    const lines = [
        mix ? `แต่ละบัญชีเล่น <b>${esc(mix)}</b> แมตช์พร้อมกัน · ครั้งละ <b>${fmtN(eff)} บัญชี</b> บัญชีที่เหลือรอคิว`
            : `เล่น <b>${esc(L.mode[f.game_mode.value] || "")}</b> ครั้งละ <b>${fmtN(eff)} บัญชี</b> บัญชีที่เหลือรอคิว`,
        goal ? `แต่ละบัญชีเล่นจน${goal}${caps.length ? ` (หรือครบ ${caps.join(" / ")}ก่อน)` : ""} แล้วบัญชีถัดไปจะเริ่มเล่นเอง`
             : `แต่ละบัญชีเล่นไปเรื่อย ๆ ${caps.length ? `จนครบ ${caps.join(" / ")}` : "ไม่มีกำหนดจบ (บัญชีถัดไปจะเริ่มเมื่อกดข้ามหรือหยุดบัญชีเดิม)"}`,
        play && rest ? `เล่นเป็นรอบ: ปั้มรอบละ <b>${minText(play)}</b> แล้วออฟไลน์พัก <b>${minText(rest)}</b> แล้วกลับมาเล่นรอบใหม่เอง (ระหว่างพัก บัญชีถัดไปในคิวเล่นแทน)` : "",
        limit ? `Panel นี้เล่นพร้อมกันได้สูงสุด <b>${fmtN(limit)} แมตช์</b> (เฉลี่ยประมาณ ${fmtN(perAcc)} แมตช์ต่อบัญชี)` : `จำนวนแมตช์พร้อมกันของ Panel: <b>ไม่จำกัด</b>`,
    ].filter(Boolean);
    const warn = rest && !play ? "ตั้งเวลาพักแล้ว แต่ยังไม่ได้ตั้ง “เวลาปั้มต่อรอบ” (พักได้หลังจากปั้มครบเวลา ต้องตั้งทั้งสองค่า)"
        : mixOn && !mix
        ? "เปิด “เล่นหลายโหมดพร้อมกัน” แล้ว แต่ยังไม่ได้ตั้งจำนวนแมตช์ของโหมดไหนเลย (ต้องอย่างน้อย 1 โหมด)"
        : limit && n > limit
        ? `ตั้งไว้ ${fmtN(n)} บัญชี แต่ระบบจะเล่นพร้อมกันแค่ ${fmtN(limit)} บัญชี (เท่ากับจำนวนแมตช์ของ Panel) เพราะบัญชีที่ไม่มีช่องแมตช์ได้แต่รอและทำให้ระบบช้า ถ้าอยากเล่นพร้อมกันมากขึ้น ให้เพิ่ม “แมตช์พร้อมกันสูงสุดของ Panel”` : "";
    return `<ul>${lines.map(l => `<li>${l}</li>`).join("")}</ul>${warn ? `<p class="warn">${ic("alert")}<span>${warn}</span></p>` : ""}`;
}
/** `readOnly` : Panel d'un client (réglé par l'administrateur et le forfait) — mêmes champs, tous désactivés, sans bouton. */
function settingsForm(settings, name, locked = false, readOnly = false) {
    const field = ([key, label, type, help, special]) => {
        const v = settings[key];
        if (locked && !readOnly && key in (S.meta.client_forced || {}))
            return `<label data-field="${key}"><span class="flabel">${esc(label)}</span><input type="number" name="${key}" value="${esc(S.meta.client_forced[key])}" disabled><span class="hint">${ic("key")} ผู้ใช้ธรรมดา: ${key === "concurrency" ? `ครั้งละ ${esc(S.meta.client_forced[key])} บัญชีต่อ Panel` : "ค่าที่เซิร์ฟเวอร์กำหนด"}</span></label>`;
        if (type === "bool") return `<label class="check"><input type="checkbox" name="${key}"${v ? " checked" : ""}>${esc(label)}</label>`;
        if (type === "rank") return `<div class="rk-field" data-field="${key}"><span class="flabel">${esc(label)}</span>${rankPick(v, key)}<span class="hint">${esc(help)}</span></div>`;
        if (type === "select") {
            const cur = v ?? S.meta.settings_spec[key]?.default;
            return `<label>${esc(label)}<select name="${key}">${SELECT_OPTIONS[key]().map(([o, text]) =>
                `<option value="${esc(o)}"${o === cur ? " selected" : ""}>${esc(text)}</option>`).join("")}</select><span class="hint">${esc(help)}</span></label>`;
        }
        const spec = S.meta.settings_spec[key] || {};
        return `<label data-field="${key}"><span class="flabel">${esc(label)}</span><input type="number" name="${key}" value="${esc(v)}" min="${spec.min ?? ""}" max="${spec.max ?? ""}" required>${special ? `<span class="meaning" data-special="${special}"></span>` : ""}<span class="hint">${esc(help)}</span></label>`;
    };
    const group = ([title, icon, fields]) => `<fieldset class="fieldset"><legend>${ic(icon)}${esc(title)}</legend><div class="form-grid">${fields.map(field).join("")}</div></fieldset>`;
    return `<form class="settings-form${readOnly ? " read-only" : ""}">${readOnly ? `<fieldset class="ro-wrap" disabled>` : ""}
        <label style="margin-bottom:14px">ชื่อ Panel<input name="name" value="${esc(name)}" maxlength="60" required></label>
        <div class="settings-summary">${ic("info")}<div data-summary></div></div>
        ${SETTINGS_GROUPS.filter(g => !g[3]).map(group).join("")}
        <details class="adv-settings"><summary>${ic("sliders")}<span>ตั้งค่าขั้นสูง</span><span class="hint" data-adv-count></span>${ic("chevron", "chev")}</summary>
            <div class="adv-body">${SETTINGS_GROUPS.filter(g => g[3]).map(group).join("")}</div></details>
        <p class="form-error"></p>${readOnly ? "</fieldset>" : ""}
        ${canOperate() && !readOnly ? `<div class="modal-foot" style="margin-top:0"><button class="btn primary" type="submit">บันทึก</button></div>` : ""}
    </form>`;
}
function bindSettingsForm(form) {
    const advanced = SETTINGS_GROUPS.filter(g => g[3]).flatMap(g => g[2]);
    const sync = () => {
        const t = form.elements.objective_type.value;
        const wrap = form.querySelector('[data-field="objective_value"]');
        wrap.hidden = t === "none";
        wrap.querySelector(".flabel").textContent = L.objValue[t] || "ค่า";
        $$("[data-special]", form).forEach(el => {
            el.textContent = valueMeaning(el.dataset.special, el.parentElement.querySelector("input").value);
            el.hidden = !el.textContent;
        });
        // plusieurs modes : nombres par mode affichés seulement si l'option est cochée ; « โหมดเกม » alors sans effet
        const mixOn = !!form.elements.mode_mix?.checked;
        MIX_KEYS.forEach(k => { const w = form.querySelector(`[data-field="${k}"]`); if (w) w.hidden = !mixOn; });
        const gm = form.elements.game_mode?.closest("label");
        if (gm) gm.style.opacity = mixOn ? ".45" : "";
        // โหมดเพิ่มแรงค์ : points de rang d'arrêt à la place de l'objectif (champ caché et ignoré ailleurs)
        const rankOn = !mixOn && form.elements.game_mode?.value === "br_ranked_rank";
        const rk = form.querySelector('[data-field="rank_target"]');
        if (rk) { rk.hidden = !rankOn; form.elements.rank_target.disabled = !rankOn; }
        [form.elements.objective_type.closest("label"), wrap].forEach(el => { el.style.opacity = rankOn ? ".45" : ""; });
        $("[data-summary]", form).innerHTML = settingsSummary(form);
        const changed = advanced.filter(([key, , type]) => {
            const d = S.meta.settings_spec[key]?.default, input = form.elements[key];
            return input && (type === "bool" ? input.checked !== !!d : Number(input.value) !== Number(d));
        }).length;
        $("[data-adv-count]", form).textContent = changed ? `แก้จากค่าเริ่มต้นแล้ว ${changed} ค่า` : "ค่าเริ่มต้นใช้งานได้ ไม่ต้องแก้";
    };
    // points de rang (rankPick) : liste et champ suivis avant le résumé
    const rankSync = e => { const w = e.target.closest(".rk-pick"); if (w) rankPickSync(w, e.target); };
    form.addEventListener("input", rankSync);
    form.addEventListener("change", rankSync);
    form.addEventListener("input", sync);
    form.addEventListener("change", sync);
    sync();
}
function readSettingsForm(form) {
    const settings = {};
    SETTINGS_GROUPS.flatMap(g => g[2]).forEach(([key, , type]) => {
        const input = form.elements[key];
        settings[key] = type === "bool" ? input.checked : type === "number" || type === "rank" ? Number(input.value) : input.value;
    });
    return { name: form.elements.name.value, settings };
}

function newPanelModal() {
    const defaults = Object.fromEntries(Object.entries(S.meta.settings_spec).map(([k, v]) => [k, v.default]));
    const m = openModal(`${modalHead(scopeClient() ? `สร้าง Panel ให้ ${esc(scopeClient().username)}` : "สร้าง Panel")}${settingsForm(defaults, `Panel ${(S.ov?.panels.length || 0) + 1}`, !!scopeClient())}`);
    const form = $("form", m);
    bindSettingsForm(form);
    form.onsubmit = async e => {
        e.preventDefault();
        if (await act(() => api("POST", "/api/panels", readSettingsForm(form)), "สร้าง Panel แล้ว")) { closeModal(); refreshOverview(); }
    };
}

async function panelModal(pid, tab = "settings") {
    const p = S.ov.panels.find(x => x.id === pid);
    if (!p) return;
    const dupBtn = canManagePanels() ? `<button class="btn icon ghost" data-act="panel-duplicate" data-id="${p.id}" title="ทำสำเนา Panel นี้ (การตั้งค่าเดียวกัน ไม่รวมบัญชี)">${ic("copy")}</button>` : "";
    const m = openModal(`${modalHead(esc(p.name), panelPill(p) + dupBtn)}
        <div class="pm-summary" id="pm-summary" data-pid="${p.id}">${panelSummary(p)}</div>
        <div class="tabs"><button data-tab="settings">การตั้งค่า</button><button data-tab="queue">คิว</button><button data-tab="history">ประวัติ</button></div>
        <div class="tab-body"></div>`, { wide: true });
    const body = $(".tab-body", m);
    const show = async t => {
        $$(".tabs button", m).forEach(b => b.classList.toggle("active", b.dataset.tab === t));
        body.removeAttribute("data-pid");
        body.innerHTML = empty("clock", "กำลังโหลด…");
        if (t === "settings") {
            const cur = S.ov.panels.find(x => x.id === pid) || p;
            // client : le choix Normal / Premium du Panel (le même que sur la page หน้าเพิ่มแอคเค้า) ; le reste vient
            // de l'administrateur et du forfait (résumé en haut de la fenêtre)
            if (isClient()) { renderPlayTab(body, pid); return; }
            // Panel d'un client à forfait vu par l'administrateur : réglé pour tous dans « หลังบ้าน »
            const owner = isAdmin() && cur.owner_id ? (S.clients || []).find(c => c.id === cur.owner_id) : null;
            const readOnly = isClient() || !!owner?.plan_managed;
            const note = isClient()
                ? `<p class="notice ro-note">${ic("lock")}<span>การตั้งค่า Panel กำหนดโดยแอดมิน${S.me.plan_managed ? "และแพ็กเกจของคุณ" : ""} แก้ไขเองไม่ได้</span></p>`
                : readOnly ? `<p class="notice ro-note">${ic("lock")}<span>Panel ของลูกค้าที่ใช้แพ็กเกจ: ตั้งค่าที่หลังบ้าน → ตั้งค่าระบบ → “เกมและเลเวล” (จำนวนบัญชี แมตช์พร้อมกัน ระยะเวลา จำนวนเกม และเวลาปั้ม / พัก มาจากแพ็กเกจ)</span>
                    <button type="button" class="btn sm" data-act="bo-client-panel">${ic("settings")}ไปตั้งค่า</button></p>` : "";
            body.innerHTML = note + settingsForm(cur.settings, cur.name, !!cur.owner_id, readOnly)
                + (readOnly ? "" : `<p class="hint">การเปลี่ยนแปลงมีผลทันที รวมถึงบัญชีที่กำลังเล่นอยู่</p>`);
            const form = $("form", body);
            bindSettingsForm(form);
            form.onsubmit = async e => {
                e.preventDefault();
                if (readOnly) return;
                if (await act(() => api("PATCH", `/api/panels/${pid}`, readSettingsForm(form)), "บันทึกการตั้งค่าแล้ว")) refreshOverview();
            };
        } else if (t === "queue") {
            await renderQueue(body, pid);
        } else {
            const sessions = await act(() => api("GET", `/api/panels/${pid}/history?limit=100`));
            body.innerHTML = sessionsTable(sessions || [], true);
        }
    };
    $$(".tabs button", m).forEach(b => b.onclick = () => show(b.dataset.tab));
    show(tab);
}

// ---------- Normal / Premium : réglages du Panel ----------
const LEVEL_MAX = 100;          // niveau maximal du jeu (comme site_settings.CLIENT_LEVEL_MAX)
const playLists = () => ({
    levels: S.site?.normal_levels?.length ? S.site.normal_levels : [10, 15, 20, 30],
    plevels: S.site?.premium_levels?.length ? S.site.premium_levels : [14, 20, 30],
    unlimited: S.site?.premium_unlimited !== false,
    custom: S.site?.custom_level_enabled !== false,      // « กำหนดเอง » : n'importe quel niveau 1–100
});
/** แมพ / ปั้มเสี่ยง ouverts aux membres (หลังบ้าน → เกมและเลเวล, comme site_settings.PLAY_KEYS) ; Panel de
 *  l'administrateur : tout reste ouvert. `what` : une carte, "risky" ou "parallel" (แมตช์พร้อมกันต่อแอค). */
const PLAY_OPEN_KEYS = { br_ranked: "play_ranked_enabled", br: "play_classic_enabled", br_ranked_rank: "play_rank_enabled",
    risky: "play_risky_enabled", parallel: "play_parallel_enabled" };
const playOpen = (panel, what) => !panel?.owner_id || S.site?.[PLAY_OPEN_KEYS[what]] !== false;
const PAR_MAX = 100;            // แมตช์พร้อมกันต่อแอค au plus (comme models.PANEL_SETTING_SPEC["max_parallel_matches"])
/** Choix Normal / Premium d'un Panel, lu dans SES réglages : la même valeur partout (หน้าเพิ่มแอคเค้า, onglet
 *  การตั้งค่า du client, formulaire de l'administrateur), enregistrée dans le Panel dès qu'on clique
 *  (POST /api/panels/:id/play) ; panel.play garde le mode et la carte d'un Premium. */
function playOf(panel) {
    const s = panel?.settings || {}, p = panel?.play || {};
    const level = s.objective_type === "level" ? Number(s.objective_value) || 0 : 0;
    const style = p.style === "risky" || p.style === "safe" ? p.style : Number(s.max_parallel_matches) === 1 ? "safe" : "risky";
    const game = !s.mode_mix && ["br", "br_ranked", "br_ranked_rank"].includes(s.game_mode) ? s.game_mode : "";
    let mode = p.mode === "premium" || p.mode === "normal" ? p.mode
        : style === "risky" || !playLists().levels.includes(level) ? "premium" : "normal";
    if (!panel?.premium) mode = "normal";
    // carte fermée par l'administrateur depuis : celle du Panel, sinon la première ouverte ("" : aucune, mode de jeu
    // de l'administrateur) ; ปั้มเสี่ยง fermé : ปลอดภัย (le serveur fait de même, SiteSettings.allowed_play)
    let g = p.game || game || "br_ranked";
    if (!playOpen(panel, g)) g = [game, "br_ranked", "br", "br_ranked_rank"].find(x => x && playOpen(panel, x)) || "";
    const st = mode === "premium" && !(style === "risky" && !playOpen(panel, "risky")) ? style : "safe";
    // แมตช์พร้อมกันต่อแอค choisi en ปั้มเสี่ยง (0 = celles du forfait / ไม่จำกัด) ; Panel de l'administrateur d'avant ce
    // choix : celui de ses réglages
    const own = Number(s.max_parallel_matches) > 1 && !panel?.owner_id ? Number(s.max_parallel_matches) : 0;
    const parallel = st === "risky" && playOpen(panel, "parallel") ? Number(p.parallel) || own : 0;
    // rank : points de rang d'arrêt (โหมดเพิ่มแรงค์ : réglage rank_target du Panel, carte เพิ่มแรงค์ d'un Premium ou
    // mode de jeu du Panel d'un Normal)
    return { mode, level, style: st, game: g, parallel,
        objective: s.objective_type || "level", rank: Number(s.rank_target) || 0, rankOn: rankMode(s) };
}
/** Ce que le Panel fait vraiment (ses réglages) : carte · parties en même temps par compte · niveau d'arrêt. */
function playSummary(panel) {
    const s = panel?.settings || {};
    const par = Number(s.max_parallel_matches);
    const map = s.mode_mix ? "หลายโหมด" : (L.mode[s.game_mode] || s.game_mode || "—");
    const pts = rankGoal(s);
    const stop = rankMode(s) ? (pts ? `หยุดที่แรงก์ ${esc(rankGoalName(pts))} (${fmtN(pts)} แต้ม)` : "ไม่หยุด เล่นไปเรื่อย ๆ")
        : s.objective_type === "level" ? `หยุดที่เลเวล ${fmtN(s.objective_value)}`
        : s.objective_type === "none" ? "ไม่หยุด เล่นไปเรื่อย ๆ" : "เป้าหมายตามตั้งค่า Panel";
    const cycle = cycleText(s);         // tours de jeu : du forfait (Panel d'un membre) ou des réglages de l'administrateur
    return `<b>สรุป:</b> แมพ ${esc(map)} · ${par === 1 ? "1 แมตช์ต่อแอค" : par > 1 ? `สูงสุด ${par} แมตช์พร้อมกันต่อแอค` : "หลายแมตช์พร้อมกันต่อแอค"} · ${stop}${cycle ? ` · ${esc(cycle)}` : ""}`;
}
/** Boutons du choix Normal / Premium de `panel` (data-* lus par playClick). */
function playChips(panel) {
    const { levels, plevels, unlimited, custom } = playLists();
    const premiumOk = !!panel?.premium;
    const c = playOf(panel), premium = c.mode === "premium";
    const s = panel?.settings || {};
    const games = [["br_ranked", "Ranked", "target"], ["br", "Classic", "crosshair"], ["br_ranked_rank", "เพิ่มแรงค์", "trend"]]
        .filter(([g]) => playOpen(panel, g));
    const chip = (attr, on, label, icon = "", off = false, title = "") => `<button type="button" class="imp-chip" ${attr} aria-pressed="${on}"${off ? " disabled" : ""}${title ? ` title="${esc(title)}"` : ""}>${icon ? ic(icon) : ""}${label}</button>`;
    const field = (id, label, chips, hint = "") => `<div class="imp-field"><span class="flabel" id="${id}">${label}</span>
            <div class="imp-chips" role="group" aria-labelledby="${id}">${chips}</div>${hint ? `<span class="hint">${hint}</span>` : ""}</div>`;
    const list = premium ? plevels : levels;
    const cur = c.objective === "level" ? c.level : c.objective === "none" ? 0 : -1;
    // valeur réglée ailleurs (formulaire de l'administrateur) hors de la liste : montrée telle quelle
    const fixed = "ตั้งไว้ในตั้งค่า Panel";
    const own = cur > 0 && !list.includes(cur);              // niveau hors de la liste : « กำหนดเอง »
    const extra = own && !custom ? chip("", true, `Lv ${cur}`, "", true, fixed)
        : cur === 0 && !(premium && unlimited) ? chip("", true, "ไม่จำกัด", "", true, fixed)
        : cur < 0 ? chip("", true, "ตามเป้าหมายของ Panel", "", true, fixed) : "";
    const lvChips = list.map(v => chip(`data-lv="${v}"`, v === cur, `Lv ${v}`)).join("")
        + (premium && unlimited ? chip('data-lv="0"', cur === 0, "ไม่จำกัด") : "") + extra
        // กำหนดเอง : le niveau tapé (Entrée ou le bouton l'enregistre dans le Panel)
        + (custom ? `<span class="lv-custom${own ? " on" : ""}" data-saved="${own ? cur : ""}"><label class="lv-box"><span class="lv-box-l">กำหนดเอง</span><input
                type="number" min="1" max="${LEVEL_MAX}" step="1" inputmode="numeric" value="${own ? cur : ""}" placeholder="1–${LEVEL_MAX}"
                aria-label="กำหนดเลเวลที่จะหยุดเอง 1–${LEVEL_MAX}"></label>
            ${chip("data-lv-custom", own, own ? `${ic("check")}Lv ${cur}` : "ใช้เลเวลนี้")}</span>` : "");
    // แมตช์พร้อมกันต่อแอค (ปั้มเสี่ยง) : « สูงสุดตามแพ็กเกจ », quelques nombres, ou un nombre tapé ; au plus celui du forfait
    // (panel.parallel_max, 0 = ไม่จำกัด). Forfait à 1 ou 2 parties : rien à choisir.
    const cap = Number(panel?.parallel_max) || 0, hi = cap || PAR_MAX;
    const parPresets = [2, 3, 5, 10].filter(v => v < hi);
    const parOwn = c.parallel > 0 && !parPresets.includes(c.parallel);
    const parField = () => cap && cap <= 2 ? "" : field("pl-par-l", "แมตช์พร้อมกันต่อแอค",
        chip('data-par="0"', c.parallel === 0, cap ? `สูงสุดตามแพ็กเกจ (${fmtN(cap)})` : "ไม่จำกัด")
        + parPresets.map(v => chip(`data-par="${v}"`, v === c.parallel, `${v} แมตช์`)).join("")
        + `<span class="lv-custom${parOwn ? " on" : ""}" data-saved="${parOwn ? c.parallel : ""}"><label class="lv-box"><span class="lv-box-l">กำหนดเอง</span><input
                type="number" min="2" max="${hi}" step="1" inputmode="numeric" value="${parOwn ? c.parallel : ""}" placeholder="2–${hi}"
                aria-label="กำหนดจำนวนแมตช์พร้อมกันต่อแอคเอง 2–${hi}"></label>
            ${chip("data-par-custom", parOwn, parOwn ? `${ic("check")}${c.parallel} แมตช์` : "ใช้ค่านี้")}</span>`,
        `แต่ละแอคเล่นพร้อมกันได้กี่แมตช์${cap ? ` (แพ็กเกจนี้สูงสุด ${fmtN(cap)})` : ""} · มากขึ้นเลเวลขึ้นไวขึ้น แต่เสี่ยงขึ้น · พิมพ์ในช่อง <span class="nowrap">“กำหนดเอง”</span> (2–${hi}) แล้วกด <span class="nowrap">“ใช้ค่านี้”</span>`);
    return field("pl-mode-l", "โหมด",
            chip('data-mode="normal"', !premium, "Normal", "shield")
            + chip('data-mode="premium"', premium, "Premium", "zap", !premiumOk, premiumOk ? "" : "แพ็กเกจนี้ไม่มีโหมด Premium"),
            premium ? "เลือกแมพ ความเร็ว และเลเวลที่จะหยุดได้เอง"
                : `เล่นแบบปลอดภัย (1 แมตช์ต่อแอค) แมพ ${esc(s.mode_mix ? "หลายโหมด" : (L.mode[s.game_mode] || "ตามที่ Panel ตั้งไว้"))}${premiumOk ? "" : " · แพ็กเกจนี้ไม่มีโหมด Premium"}`)
        // แมพ / ปั้มเสี่ยง : seulement ceux que l'administrateur a laissés ouverts (playOpen)
        + (premium ? (games.length ? field("pl-game-l", "แมพ", games.map(([g, label, icon]) => chip(`data-game="${g}"`, c.game === g, label, icon)).join(""),
                c.game === "br" ? "Classic: แมพ BR ทั่วไป"
                    : c.game === "br_ranked_rank" ? "เพิ่มแรงค์: แมพแรงก์ อยู่จนจบแมตช์ เก็บแต้มแรงก์ (ได้ EXP น้อย)"
                    : c.game === "br_ranked" ? "Ranked: แมพแรงก์ ได้ EXP เพิ่มเลเวล" : "เลือกแมพที่จะเล่น") : "")
            + field("pl-st-l", "ความเร็ว",
                chip('data-style="safe"', c.style === "safe", "ปลอดภัย", "shield")
                + (playOpen(panel, "risky") ? chip('data-style="risky"', c.style === "risky", "ปั้มเสี่ยง", "zap") : ""),
                c.style === "risky" ? "แต่ละแอคเล่นหลายแมตช์พร้อมกัน เลเวลขึ้นไวกว่า แต่เสี่ยงกว่า"
                    : "แต่ละแอคเล่นครั้งละ 1 แมตช์ เหมือนคนเล่นจริง")
            + (c.style === "risky" && playOpen(panel, "parallel") ? parField() : "")
            : "")
        // โหมดเพิ่มแรงค์ : on s'arrête aux points de rang, pas au niveau (presque 0 EXP par partie)
        + (c.rankOn ? `<div class="imp-field"><span class="flabel">หยุดเมื่อแต้มแรงก์ถึง</span>${rankPick(c.rank)}
                <span class="hint">เลือกแรงก์จากรายการ (บันทึกทันที) หรือพิมพ์แต้มในช่อง <span class="nowrap">“แต้ม”</span> (${fmtN(RANK_PTS_MIN)}–${fmtN(RANK_PTS_MAX)}) แล้วกด <span class="nowrap">“ใช้แต้มนี้”</span></span></div>`
            : field("pl-lv-l", "หยุดเมื่อถึงเลเวล", lvChips, custom ? `เลือกจากปุ่ม หรือพิมพ์เลเวลในช่อง <span class="nowrap">“กำหนดเอง”</span> (1–${LEVEL_MAX}) แล้วกด <span class="nowrap">“ใช้เลเวลนี้”</span>` : ""));
}
/** Clic sur un bouton du choix : nouveau choix complet, enregistré tout de suite dans le Panel (tous ses comptes,
 *  comptes en cours compris), puis la vue d'ensemble est rafraîchie : les autres endroits suivent. */
async function playClick(panel, b) {
    const { levels, plevels, unlimited, custom } = playLists();
    const c = playOf(panel);
    const cur = c.objective === "level" ? c.level : 0;
    if (b.dataset.mode) c.mode = b.dataset.mode;
    c.level = b.dataset.lv !== undefined ? Number(b.dataset.lv) : cur;
    if (b.dataset.lvCustom !== undefined) {          // กำหนดเอง : le niveau tapé à côté du bouton
        const v = Number(b.parentElement.querySelector("input")?.value);
        if (!Number.isInteger(v) || v < 1 || v > LEVEL_MAX) { toast(`พิมพ์เลเวล 1 ถึง ${LEVEL_MAX}`, true); return false; }
        c.level = v;
    }
    if (b.dataset.rankSave !== undefined) {         // แต้มแรงก์ : le champ (rempli aussi par la liste), vide = ไม่จำกัด
        const v = Number(b.closest(".rk-pick").querySelector("input")?.value) || 0;
        if (!Number.isInteger(v) || (v && (v < RANK_PTS_MIN || v > RANK_PTS_MAX))) {
            toast(`พิมพ์แต้ม ${fmtN(RANK_PTS_MIN)} ถึง ${fmtN(RANK_PTS_MAX)}`, true);
            return false;
        }
        c.rank = v;
    }
    if (b.dataset.style) c.style = b.dataset.style;
    if (b.dataset.game) c.game = b.dataset.game;
    if (b.dataset.par !== undefined) c.parallel = Number(b.dataset.par);
    if (b.dataset.parCustom !== undefined) {         // แมตช์พร้อมกันต่อแอค tapé : 2 … celles du forfait
        const hi = Number(panel.parallel_max) || PAR_MAX;
        const v = Number(b.parentElement.querySelector("input")?.value);
        if (!Number.isInteger(v) || v < 2 || v > hi) { toast(`พิมพ์จำนวนแมตช์ 2 ถึง ${hi}`, true); return false; }
        c.parallel = v;
    }
    // changement de mode : niveau gardé s'il est dans la nouvelle liste (ou tapé, si « กำหนดเอง » est permis), sinon le
    // plus proche au-dessus
    const ownOk = custom && c.level >= 1 && c.level <= LEVEL_MAX;
    if (c.mode === "premium") {
        if (!(plevels.includes(c.level) || (c.level === 0 && unlimited) || ownOk)) c.level = plevels.find(v => v >= cur) ?? plevels[0];
    } else if (!levels.includes(c.level) && !ownOk) c.level = levels.find(v => v >= cur) ?? levels[0];
    const body = c.mode === "premium" ? { mode: "premium", level: c.level, style: c.style, game: c.game, rank: c.rank,
            ...(c.style === "risky" && c.parallel ? { parallel: c.parallel } : {}) }
        : { mode: "normal", level: c.level, rank: c.rank };
    const r = await act(() => api("POST", `/api/panels/${panel.id}/play`, body));
    if (!r) return false;
    panel.play = r.play;
    panel.settings = r.settings;
    toast(`บันทึกลง Panel “${panel.name}” แล้ว · ใช้กับทุกแอคใน Panel นี้`);
    refreshOverview();
    return true;
}
/** กำหนดเอง, dans `box` : Entrée dans le champ = clic sur le bouton ; le bouton suit ce qui est tapé — « ✓ Lv N »
 *  seulement quand le champ montre le niveau déjà enregistré, sinon « ใช้เลเวลนี้ » (rien n'est enregistré avant le clic).
 *  Points de rang (rankPick) : un rang choisi dans la liste est enregistré tout de suite, un nombre tapé avec Entrée ou
 *  « ใช้แต้มนี้ ». */
function lvCustomWire(box) {
    box.onkeydown = e => {
        if (e.key === "Enter" && e.target.matches(".lv-custom input")) {
            e.preventDefault();
            e.target.closest(".lv-custom").querySelector("[data-lv-custom], [data-par-custom], [data-rank-save]")?.click();
        }
    };
    box.onchange = e => {
        const wrap = e.target.closest(".rk-pick");
        if (!wrap || !e.target.matches(".rk-sel")) return;
        rankPickSync(wrap, e.target);
        if (e.target.value !== "custom") wrap.querySelector("[data-rank-save]")?.click();
    };
    box.oninput = e => {
        const pick = e.target.closest(".rk-pick");
        if (pick) { if (e.target.matches("input")) rankPickSync(pick, e.target); return; }
        const wrap = e.target.closest(".lv-custom"), b = wrap?.querySelector("[data-lv-custom], [data-par-custom]");
        if (!b || !e.target.matches("input")) return;
        const saved = Number(wrap.dataset.saved) || 0, par = b.dataset.parCustom !== undefined;
        const on = saved > 0 && e.target.value !== "" && Number(e.target.value) === saved;
        b.setAttribute("aria-pressed", String(on));
        b.innerHTML = on ? `${ic("check")}${par ? `${saved} แมตช์` : `Lv ${saved}`}` : par ? "ใช้ค่านี้" : "ใช้เลเวลนี้";
        wrap.classList.toggle("on", on);
    };
}
/** Onglet « การตั้งค่า » d'un client : le choix Normal / Premium du Panel (le même que sur หน้าเพิ่มแอคเค้า). */
function renderPlayTab(body, pid) {
    const panel = () => (S.ov?.panels || []).find(x => x.id === pid);
    const draw = () => {
        const p = panel();
        if (!p) { body.innerHTML = ""; return; }
        body.innerHTML = `<section class="lvl-pick" aria-labelledby="pl-title">
                <h4 id="pl-title">${ic("sliders")}การเล่นของ Panel นี้</h4>
                <p class="hint">ใช้กับทุกแอคใน Panel นี้ เป็นค่าเดียวกับที่เลือกในหน้าเพิ่มแอคเค้า เปลี่ยนที่ไหนก็เปลี่ยนตามกัน · กดแล้วบันทึกทันที รวมถึงแอคที่กำลังเล่นอยู่</p>
                <div class="imp-play">${playChips(p)}</div>
                <p class="imp-sum">${playSummary(p)}</p>
            </section>`;
    };
    lvCustomWire(body);
    body.onclick = async e => {
        const b = e.target.closest(".imp-chip");
        const p = panel();
        if (!b || b.disabled || !p || body.dataset.busy) return;
        body.dataset.busy = "1";
        $$(".imp-chip", body).forEach(x => x.disabled = true);
        try { await playClick(p, b); } finally { delete body.dataset.busy; draw(); }
    };
    draw();
}

async function renderQueue(body, pid) {
    const data = await act(() => api("GET", `/api/accounts?panel=${pid}&limit=2000`));
    if (!data) return;
    const items = data.items;
    body.dataset.pid = pid;
    body._items = items;
    body.innerHTML = `
        <div class="btn-row" style="margin-bottom:12px">
            <span class="muted">${fmtN(data.total)} บัญชี · ลำดับการเล่นจากบนลงล่าง</span><span class="spacer"></span>
            ${canOperate() ? `<button class="btn sm" data-act="panel-reset" data-id="${pid}">${ic("restart")}นำบัญชีที่เสร็จสิ้น / ล้มเหลว กลับเข้าคิว</button>` : ""}
            ${canDelete() && items.length ? `<button class="btn sm danger" data-act="panel-purge" data-id="${pid}">${ic("eraser")}ล้าง Panel นี้</button>` : ""}
        </div>
        ${items.length ? `<div class="table-wrap"><table class="rtable"><thead><tr><th>#</th><th>บัญชี</th><th>คิว</th><th>สถานะ</th><th class="num">เลเวล</th>
            <th class="num">แมตช์</th><th class="num">EXP ที่ได้</th><th>สิ้นสุดล่าสุด</th><th></th></tr></thead><tbody>
            ${items.map((a, i) => `<tr>
                <td data-label="#" class="num">${i + 1}</td>
                <td data-label="" class="cell-main">${accCell(a)}</td>
                <td data-label="คิว">${queuePill(a.queue_state)}</td>
                <td data-label="สถานะ">${a.runtime ? runPill(a.runtime.state) : restPill(a.rest_until) || '<span class="faint">—</span>'}</td>
                <td data-label="เลเวล" class="num">${levelCell(a.game.level, a.level_progress)}</td>
                <td data-label="แมตช์" class="num">${fmtN(a.stats.matches)}${a.runtime ? (a.runtime.match_target ? ` <span class="faint">(${fmtN(runMatches(a.runtime))}/${fmtN(a.runtime.match_target)})</span>` : "") : runOf(a)}</td>
                <td data-label="EXP ที่ได้" class="num pos">+${fmtN((a.stats.exp_gained || 0) + (a.runtime ? a.runtime.exp_gained : 0))}</td>
                <td data-label="สิ้นสุดล่าสุด">${a.last_end_reason ? esc(L.end[a.last_end_reason] || a.last_end_reason) : '<span class="faint">—</span>'}</td>
                <td data-label=""><div class="btn-row" style="justify-content:flex-end;flex-wrap:nowrap">${canOperate() ? `
                    <button class="btn icon sm ghost" data-act="queue-move" data-id="${a.id}" data-dir="-1" ${i === 0 ? "disabled" : ""} title="เลื่อนขึ้น">${ic("up")}</button>
                    <button class="btn icon sm ghost" data-act="queue-move" data-id="${a.id}" data-dir="1" ${i === items.length - 1 ? "disabled" : ""} title="เลื่อนลง">${ic("down")}</button>
                    <button class="btn icon sm ghost" data-act="acc-prioritize" data-id="${a.id}" title="ขึ้นหัวคิว">${ic("top")}</button>
                    ${["completed", "failed", "stopped", "disabled"].includes(a.queue_state) ? `<button class="btn icon sm ghost" data-act="acc-reset" data-id="${a.id}" title="นำกลับเข้าคิว">${ic("restart")}</button>` : ""}
                    ${a.queue_state === "active" ? `<button class="btn icon sm danger" data-act="acc-stop" data-id="${a.id}" title="หยุด">${ic("stop")}</button>` : ""}` : ""}
                </div></td></tr>`).join("")}</tbody></table></div>` : empty("inbox", "ไม่มีบัญชีใน Panel นี้ เพิ่มแอคได้ที่หน้า “เพิ่มแอคเค้า”")}`;
}

/** Choix fait à l'ajout du compte (หน้าเพิ่มแอคเค้า) : niveau où il s'arrête, ทีละแมตช์ ou ปั้มเสี่ยง. */
const targetGame = t => t?.game ? (t.game === "br" ? "Classic" : "Ranked") : "";
const targetText = t => t ? `${t.mode === "premium" ? "Premium" : "Normal"}${targetGame(t) ? ` · แมพ ${targetGame(t)}` : ""} · ${t.level ? `หยุดที่เลเวล ${t.level}` : "ไม่จำกัดเลเวล"} · ${t.style === "risky" ? "ปั้มเสี่ยง" : "ปลอดภัย"}` : "";
const targetTag = t => t ? `<div class="tgt-tag" title="${esc(targetText(t))}">${t.level ? `หยุด Lv ${t.level}` : "ไม่จำกัด"}${targetGame(t) ? ` · ${targetGame(t)}` : ""}${t.style === "risky" ? " · เสี่ยง" : ""}</div>` : "";
/** Rangs classés (relevé du profil de jeu : game.br_rank / cs_rank = 300 + n, n = 1 pour Bronze I). Liste du jeu actuel
 *  (Platinum et Diamond jusqu'à V, puis Heroic, Elite Heroic, Master, Elite Master), vérifiée le 20/10 sur des comptes
 *  réels : BR 309 = 1 920 pts (Gold III), 314 = 2 528 (Platinum IV), 315 = 2 678 (Platinum V), 316 = 2 781
 *  (Diamond I), 326 = 6 965 (Master) ; CS 308 = 28 (Gold II), 324 = 212 (Elite Master). Icônes : web/rank_br_NN.png,
 *  rank_cs_NN.png (freefirejornal.com). Grandmaster (top 300) n'a pas de numéro connu : affiché « แรงก์ #id ». */
const BR_RANKS = ["Bronze I", "Bronze II", "Bronze III", "Silver I", "Silver II", "Silver III", "Gold I", "Gold II", "Gold III",
    "Gold IV", "Platinum I", "Platinum II", "Platinum III", "Platinum IV", "Platinum V", "Diamond I", "Diamond II", "Diamond III",
    "Diamond IV", "Diamond V", "Heroic I", "Heroic II", "Elite Heroic III", "Elite Heroic IV", "Elite Heroic V", "Master I",
    "Master II", "Elite Master III", "Elite Master IV", "Elite Master V"];
const CS_RANKS = [...BR_RANKS.slice(0, 20), "Heroic", "Elite Heroic", "Master", "Elite Master"];
/** Points de rang BR où l'on monte à chaque rang de BR_RANKS (les rangs du jeu se chevauchent : on n'en redescend que
 *  plus bas). Vérifié le 23/10 sur les comptes relevés : 302 = 1 144, 309 = 1 920, 311 = 2 113, 314 = 2 528,
 *  315 = 2 678, 316 = 2 781, 326 = 6 965. */
const BR_RANK_POINTS = [1000, 1100, 1200, 1300, 1400, 1500, 1600, 1725, 1850, 1975, 2100, 2225, 2350, 2475, 2600,
    2750, 2900, 3050, 3200, 3350, 3500, 3800, 4300, 4900, 5500, 6300, 7100, 8000, 9000, 10000];
const RANK_PTS_MIN = 1000, RANK_PTS_MAX = 50000;      // comme models.RANK_POINTS_MIN / RANK_POINTS_MAX
/** Rang BR atteint avec `pts` points : n de BR_RANKS (1 = Bronze I), 0 en dessous. */
const rankAt = pts => BR_RANK_POINTS.filter(p => pts >= p).length;
/** โหมดเพิ่มแรงค์ (Ranked BR · เพิ่มแรงค์ seul, comme models.rank_mode) et ses points d'arrêt (0 = ไม่จำกัด). */
const rankMode = s => !!s && !s.mode_mix && s.game_mode === "br_ranked_rank";
const rankGoal = s => rankMode(s) ? Number(s.rank_target) || 0 : 0;
const rankGoalName = pts => BR_RANKS[rankAt(pts) - 1] || "";
/** Rangs BR par palier : [["Bronze", [0, 1, 2]], …, ["Elite Master", [27, 28, 29]]] (index dans BR_RANKS). */
const rankGroups = () => {
    const groups = {};
    BR_RANKS.forEach((r, i) => { const g = r.replace(/ [IVX]+$/, ""); (groups[g] = groups[g] || []).push(i); });
    return Object.entries(groups);
};
/** Filtre « แรงก์ » de la page บัญชี : tous, pas encore relu, un palier entier (« a-b ») ou un rang (« n-n »). */
const rankFilterOptions = cur => `<option value="">ทุกแรงก์</option><option value="none"${cur === "none" ? " selected" : ""}>ยังไม่มีแรงก์ (ยังไม่ได้อ่าน)</option>`
    + rankGroups().map(([g, idx]) => {
        const all = `${idx[0] + 1}-${idx[idx.length - 1] + 1}`;
        return `<optgroup label="${esc(g)}"><option value="${all}"${cur === all ? " selected" : ""}>${esc(g)} ทั้งหมด</option>${idx.map(i =>
            `<option value="${i + 1}-${i + 1}"${cur === `${i + 1}-${i + 1}` ? " selected" : ""}>${esc(BR_RANKS[i])} · ${fmtN(BR_RANK_POINTS[i])}+</option>`).join("")}</optgroup>`;
    }).join("");
/** « หยุดที่แรงก์ » : rang où le compte s'arrêtera avec `pts` points. */
function rankStopText(pts) {
    if (!pts) return `${ic("info")}<span>ไม่หยุดตามแต้ม เล่นไปเรื่อย ๆ</span>`;
    if (pts < RANK_PTS_MIN || pts > RANK_PTS_MAX) return `${ic("alert")}<span>ใส่แต้ม ${fmtN(RANK_PTS_MIN)}–${fmtN(RANK_PTS_MAX)}</span>`;
    const id = 300 + rankAt(pts);
    return `<span>หยุดที่แรงก์</span>${rankIcon(id, false, 26, false)}<b class="rank-${rankTier(id)}">${esc(rankName(id))}</b><span class="faint">· ${fmtN(pts)} แต้ม</span>`;
}
/** Points de rang où s'arrêter (โหมดเพิ่มแรงค์) : liste des rangs (points pour y monter) ou « กำหนดแต้มเอง » dans le
 *  champ, puis le rang d'arrêt (rankStopText). `name` : champ du formulaire de l'administrateur ; sans : bouton
 *  « ใช้แต้มนี้ » qui enregistre dans le Panel (playClick). Câblé par rankPickSync. */
function rankPick(pts, name = "") {
    pts = Number(pts) || 0;
    const opts = rankGroups().map(([g, idx]) => `<optgroup label="${esc(g)}">${idx.map(i =>
        `<option value="${BR_RANK_POINTS[i]}"${pts === BR_RANK_POINTS[i] ? " selected" : ""}>${esc(BR_RANKS[i])} · ${fmtN(BR_RANK_POINTS[i])} แต้ม</option>`).join("")}</optgroup>`).join("");
    const own = pts > 0 && !BR_RANK_POINTS.includes(pts);
    return `<div class="rk-pick" data-saved="${pts}">
        <div class="rk-row"><select class="rk-sel" aria-label="เลือกแรงก์ที่จะหยุด"><option value="0"${pts ? "" : " selected"}>ไม่จำกัด · เล่นไปเรื่อย ๆ</option>${opts}
                <option value="custom"${own ? " selected" : ""}>กำหนดแต้มเอง…</option></select>
            <span class="lv-custom${name || !pts ? "" : " on"}"><label class="lv-box"><span class="lv-box-l">แต้ม</span><input type="number"${name ? ` name="${name}"` : ""}
                min="${RANK_PTS_MIN}" max="${RANK_PTS_MAX}" step="1" inputmode="numeric" value="${pts || ""}" placeholder="${RANK_PTS_MIN}–${RANK_PTS_MAX}"
                aria-label="แต้มแรงก์ที่จะหยุด ${RANK_PTS_MIN}–${RANK_PTS_MAX}"></label>
            ${name ? "" : `<button type="button" class="imp-chip" data-rank-save aria-pressed="true">${ic("check")}บันทึกแล้ว</button>`}</span></div>
        <div class="rk-stop" aria-live="polite">${rankStopText(pts)}</div>
    </div>`;
}
/** rankPick : la liste remplit le champ (« กำหนดแต้มเอง… » : le champ prend la main), le champ choisit la ligne de la
 *  liste qui lui correspond, le rang d'arrêt et le bouton suivent ce qui est tapé. `from` : l'élément modifié. */
function rankPickSync(wrap, from) {
    const sel = wrap.querySelector(".rk-sel"), input = wrap.querySelector("input");
    if (from === sel) {
        if (sel.value === "custom") { input.focus(); input.select(); }
        else input.value = sel.value === "0" ? "" : sel.value;
    } else {
        const v = Number(input.value) || 0;
        sel.value = !v ? "0" : BR_RANK_POINTS.includes(v) ? String(v) : "custom";
    }
    const v = Number(input.value) || 0;
    wrap.querySelector(".rk-stop").innerHTML = rankStopText(v);
    const b = wrap.querySelector("[data-rank-save]");
    if (b) {
        const on = v === Number(wrap.dataset.saved);
        b.setAttribute("aria-pressed", String(on));
        b.innerHTML = on ? `${ic("check")}บันทึกแล้ว` : "ใช้แต้มนี้";
        b.parentElement.classList.toggle("on", on && v > 0);
    }
}
/** Compte en โหมดเพิ่มแรงค์ avec des points d'arrêt : points actuels / points visés, icône du rang visé. */
const rankGoalTag = r => r?.rank_target
    ? `<span class="rank-goal" title="${esc(`แต้มแรงก์ตอนนี้ ${r.br_points ? fmtN(r.br_points) : "—"} · หยุดที่ ${fmtN(r.rank_target)} แต้ม (${rankGoalName(r.rank_target)})`)}">${rankIcon(300 + rankAt(r.rank_target), false, 18, false)}${r.br_points ? fmtN(r.br_points) : "—"}<span class="faint">/${fmtN(r.rank_target)}</span></span>`
    : "";
const rankIndex = id => { const n = Number(id) - 300; return n >= 1 ? n : 0; };
function rankName(id, cs = false) {
    const n = rankIndex(id);
    return !n ? "" : (cs ? CS_RANKS : BR_RANKS)[n - 1] || `แรงก์ #${id}`;
}
const rankTier = (id, cs = false) => (rankName(id, cs).replace(/^Elite /, "").split(" ")[0] || "").toLowerCase();
/** `lazy` : false pour une icône redessinée souvent (rang d'arrêt) — sinon elle reste vide un instant à chaque fois. */
const rankIcon = (id, cs = false, size = 22, lazy = true) => {
    const n = rankIndex(id);
    return n && n <= (cs ? CS_RANKS : BR_RANKS).length
        ? `<img class="rank-ic" src="/static/rank_${cs ? "cs" : "br"}_${String(n).padStart(2, "0")}.png?v=1" width="${size}" height="${size}" alt=""${lazy ? ' loading="lazy"' : ""}>` : "";
};
/** Cellule « แรงก์ » : icône, rang BR et points ; rien tant que le profil n'a pas été relu pendant une session. */
const rankCell = g => g?.br_rank
    ? `<span class="rank-tag rank-${rankTier(g.br_rank)}" title="${esc(`แรงก์ BR ${rankName(g.br_rank)} · ${fmtN(g.br_points)} แต้ม${g.br_max_rank ? ` · สูงสุดซีซันนี้ ${rankName(g.br_max_rank)}` : ""}${g.cs_rank ? ` · Clash Squad ${rankName(g.cs_rank, true)} (${fmtN(g.cs_points)})` : ""}`)}">${rankIcon(g.br_rank)}${esc(rankName(g.br_rank))} <span class="faint">${fmtN(g.br_points)}</span></span>`
    : '<span class="faint">—</span>';
const levelCell = (level, lp) => lp
    ? `<span title="${esc(`อีก ${fmtN(lp.remaining_exp)} EXP ถึงเลเวล ${lp.next_level} (${fmtN(lp.earned_in_level)} / ${fmtN(lp.needed_for_level)})`)}">${fmtN(lp.level)} <span class="faint">· ${fmtPct(lp.progress_pct)}</span></span>`
    : fmtN(level);
const accName = a => a.game.nickname || a.login.uid || "Token";
const accCell = a => `<div class="cell-acc">${avatar(a.id, accName(a), a.runtime ? a.runtime.state : undefined, true)}<div><a href="#" data-act="acc-open" data-id="${a.id}"><b>${esc(accName(a))}</b></a>
    <div class="sub">${a.game.account_id ? idChip(a.game.account_id) : ""}${a.login.uid ? idChip(a.login.uid, "UID") : `<span class="faint mono">${esc(a.login.secret)}</span>`}${a.label ? `<span class="faint">${esc(a.label)}</span>` : ""}</div></div></div>`;

function sessionsTable(sessions, withAccount) {
    if (!sessions.length) return empty("inbox", "ไม่มีเซสชันที่บันทึกไว้");
    return `<div class="table-wrap"><table class="rtable"><thead><tr>${withAccount ? "<th>บัญชี</th>" : "<th>Panel</th>"}<th>เริ่ม</th><th class="num">ระยะเวลา</th>
        <th>สิ้นสุด</th><th class="num">แมตช์</th><th class="num">EXP ที่ได้</th><th class="num">เลเวล</th><th class="num">เชื่อมต่อใหม่</th></tr></thead><tbody>
        ${sessions.map(s => `<tr>
            <td data-label="" class="cell-main">${withAccount ? `<a href="#" data-act="acc-open" data-id="${s.account_id}"><b>${esc(s.account_name || "?")}</b></a>` : esc(s.panel_name || "")}</td>
            <td data-label="เริ่ม">${fmtDT(s.started_at)}</td>
            <td data-label="ระยะเวลา" class="num">${fmtDur((s.ended_at || serverNow()) - s.started_at)}</td>
            <td data-label="สิ้นสุด">${s.ended_at ? esc(L.end[s.end_reason] || s.end_reason || "—") : pill("กำลังทำงาน", "green")}</td>
            <td data-label="แมตช์" class="num">${fmtN(s.matches_completed)}${s.matches_failed ? ` <span class="neg">/${s.matches_failed}✕</span>` : ""}</td>
            <td data-label="EXP ที่ได้" class="num pos">+${fmtN(s.exp_gained)}</td>
            <td data-label="เลเวล" class="num">${s.level_start ?? "?"} → ${s.level_end ?? "?"}</td>
            <td data-label="เชื่อมต่อใหม่" class="num">${fmtN(s.reconnects)}</td></tr>`).join("")}</tbody></table></div>`;
}

// ---------- Comptes ----------
VIEWS.accounts = {
    actions() {
        return (canDelete() ? `<button class="btn sm danger" data-act="purge-all" title="ลบบัญชีทั้งหมดในพื้นที่นี้">${ic("trash")}<span class="label">ลบทั้งหมด</span></button>` : "")
            + (canOperate() ? `<button class="btn sm amber" data-act="goto-import">${ic("upload")}<span class="label">เพิ่มแอคเค้า</span></button>` : "");
    },
    mount(el) {
        const f = S.accFilters;
        if (isClient() && f.panel === "none") f.panel = "all";
        el.innerHTML = `
            <div class="filters">
                <select id="f-panel">${panelOptions(f.panel, isClient() ? [["all", "แพ็กเกจของฉันทั้งหมด"]] : [["all", "Panel ทั้งหมด"], ["none", "ไม่ได้กำหนด Panel"]])}</select>
                <select id="f-state"><option value="">ทุกสถานะ</option>${S.meta.queue_states.map(s => `<option value="${s}"${s === f.state ? " selected" : ""}>${esc(L.queue[s])}</option>`).join("")}</select>
                <select id="f-rank" aria-label="ค้นหาตามแรงก์ BR">${rankFilterOptions(f.rank)}</select>
                <div class="search">${ic("search")}<input id="f-q" type="search" placeholder="UID, ชื่อในเกม, ID เกม…" value="${esc(f.q)}"></div>
            </div>
            <div id="bulkbar"></div>
            <div class="acc-bar"><div class="muted" id="acc-total"></div><div class="acc-bar-act" id="acc-bar-act"></div></div>
            <div id="acc-table">${empty("clock", "กำลังโหลด…")}</div>`;
        $("#f-panel", el).onchange = e => { f.panel = e.target.value; this.load(); };
        $("#f-state", el).onchange = e => { f.state = e.target.value; this.load(); };
        $("#f-rank", el).onchange = e => { f.rank = e.target.value; this.load(); };
        $("#f-q", el).oninput = debounce(e => { f.q = e.target.value; this.load(); }, 250);
        this.load();
    },
    query() {
        const f = S.accFilters;
        const qs = new URLSearchParams({ panel: f.panel, limit: "1000" });
        if (f.state) qs.set("state", f.state);
        if (f.rank) qs.set("rank", f.rank);
        if (f.q) qs.set("q", f.q);
        return qs.toString();
    },
    async load(force = false) {
        // Une seule requête à la fois pour un même filtre. Avant, l'heure n'était notée qu'à la réponse : chaque tick
        // du temps réel (2 s) en relançait une autre tant que la 1re n'était pas revenue — avec ~500 comptes (~1 Mo),
        // les requêtes s'empilaient et la page restait sur « กำลังโหลด… ». `force` (après une action) : relue une
        // fois de plus à la fin de la requête en cours, partie avant l'action.
        const key = this.query();
        if (this._inflight === key) { if (force) this._again = true; return; }
        this._inflight = key;
        this._loadedAt = Date.now();
        let data;
        try { data = await act(() => api("GET", `/api/accounts?${key}`)); }
        finally { if (this._inflight === key) this._inflight = null; }
        if (this._again) { this._again = false; this.load(); }
        if (!data || key !== this.query()) return;      // filtre changé pendant l'attente : réponse périmée
        S.accounts = data;
        const ids = new Set(data.items.map(a => a.id));
        [...S.selected].forEach(id => { if (!ids.has(id)) S.selected.delete(id); });
        this._loadedAt = Date.now();
        this.render();
    },
    update() {
        // l'état en direct vient du temps réel ; la liste complète est relue toutes les 10 s (30 s au-delà de 300 comptes)
        const every = (S.accounts?.total || 0) > 300 ? 30000 : 10000;
        if (Date.now() - (this._loadedAt || 0) > every) this.load();
        else this.render();
    },
    render() {
        const box = $("#acc-table");
        if (!box || !S.accounts) return;
        if (gridSel.drag) { gridSel.pending = true; return; }   // pas de nouveau tableau au milieu d'un glissé
        const rt = runtimeMap();
        const { items, total } = S.accounts;
        const allSel = items.length > 0 && items.every(a => S.selected.has(a.id));
        $("#acc-total").innerHTML = `${fmtN(total)} บัญชี${total > items.length ? ` — แสดง ${fmtN(items.length)} รายการ` : ""}`
            + (canOperate() && items.length ? `<span class="grid-hint">ลากเมาส์เลือกหลายแถว · Shift+คลิก เลือกช่วง · Ctrl+คลิก เพิ่ม/เอาออก · Ctrl+A ทั้งหมด · คลิกขวา ดูคำสั่ง · Ctrl+C คัดลอก UID+รหัสผ่าน</span>` : "");
        // « เลือกทั้งหมด » (téléphone : le tableau devient des cartes, sans l'en-tête ni sa case) et « คัดลอกทั้งหมด » :
        // toute la liste filtrée, aussi au-delà des lignes affichées (le serveur la refait)
        setHTML($("#acc-bar-act"), canOperate() && items.length
            ? `<label class="check acc-all"><input type="checkbox" data-sel="all"${allSel ? " checked" : ""}>เลือกทั้งหมด</label>
                <button class="btn sm" data-act="copy-all" title="คัดลอก UID + รหัสผ่านของทุกบัญชีในรายการนี้ (${fmtN(total)} บัญชีตามตัวกรอง) แบบ guest_account_info บรรทัดละบัญชี">${ic("copy")}คัดลอกทั้งหมด</button>`
            : "");
        this.renderBulk();
        if (!items.length) {
            // aucun compte du tout ≠ aucun compte pour ce filtre : message et action différents
            const f = S.accFilters, filtered = f.panel !== "all" || f.state || f.rank || f.q;
            setHTML(box, filtered
                ? `<div class="empty">${ic("search")}<span>ไม่มีบัญชีที่ตรงกับตัวกรอง</span><button class="btn sm" data-act="acc-clear-filters">${ic("x")}ล้างตัวกรอง</button></div>`
                : `<div class="empty">${ic("gamepad")}<span>ยังไม่มีบัญชีในพื้นที่นี้</span>${canOperate() ? `<button class="btn sm primary" data-act="goto-import">${ic("upload")}เพิ่มแอคเค้า</button>` : ""}</div>`);
            return;
        }
        setHTML(box, `<div class="table-wrap"><table class="rtable acc-grid"><thead><tr>
            ${canOperate() ? `<th><input type="checkbox" data-sel="all"${allSel ? " checked" : ""}></th>` : ""}
            <th>บัญชี</th><th>Panel</th><th>คิว</th><th>สถานะสด</th><th class="num">เลเวล</th><th>แรงก์</th><th class="num">แมตช์</th>
            <th class="num">EXP ที่ได้</th>${canDelete() ? "<th></th>" : ""}</tr></thead><tbody>
            ${items.map(a => {
                const r = rt[a.id] || a.runtime;
                const row = { ...a, runtime: r };
                return `<tr data-row="${a.id}"${S.selected.has(a.id) ? ' class="sel"' : ""}>
                    ${canOperate() ? `<td data-label="เลือก"><input type="checkbox" data-sel="${a.id}"${S.selected.has(a.id) ? " checked" : ""}></td>` : ""}
                    <td data-label="" class="cell-main">${accCell(row)}</td>
                    <td data-label="Panel">${esc(panelName(a.panel_id))} <span class="faint mono">#${a.queue_position}</span></td>
                    <td data-label="คิว">${queuePill(a.queue_state)}</td>
                    <td data-label="สถานะสด">${r ? runPill(r.state) + " " + modeTag(r) : restPill(a.rest_until) || '<span class="faint">—</span>'}</td>
                    <td data-label="เลเวล" class="num">${levelCell(r?.level ?? a.game.level, r?.level_progress || a.level_progress)}${targetTag(a.target)}</td>
                    <td data-label="แรงก์">${rankCell(a.game)}</td>
                    <td data-label="แมตช์" class="num">${fmtN(a.stats.matches || 0)}${r ? (r.match_target ? ` <span class="faint">(${fmtN(runMatches(r))}/${fmtN(r.match_target)})</span>` : "") : runOf(a)}</td>
                    <td data-label="EXP ที่ได้" class="num pos">+${fmtN((a.stats.exp_gained || 0) + (r ? r.exp_gained : 0))}</td>
                    ${canDelete() ? `<td data-label="" class="acc-del"><button class="btn icon sm danger" data-act="acc-delete" data-id="${a.id}" title="ลบบัญชีนี้">${ic("trash")}</button></td>` : ""}</tr>`;
            }).join("")}</tbody></table></div>`);
    },
    renderBulk() {
        const bar = $("#bulkbar");
        if (!bar) return;
        const n = S.selected.size;
        if (!n || !canOperate()) { setHTML(bar, ""); return; }
        setHTML(bar, `<div class="bulkbar"><b>เลือกแล้ว ${n} รายการ</b>
            <select id="bulk-panel">${panelOptions("", isClient() ? [] : [["", "ไม่กำหนด Panel"]])}</select>
            <button class="btn sm" data-act="bulk-move">ย้าย</button>
            <button class="btn sm" data-act="bulk-state" data-state="pending">นำกลับเข้าคิว</button>
            <button class="btn sm" data-act="bulk-state" data-state="disabled">ปิดใช้งาน</button>
            <button class="btn sm" data-act="bulk-stop">หยุด</button>
            <button class="btn sm" data-act="sel-copy" data-fmt="guest" title="คัดลอก UID + รหัสผ่านของบัญชีที่เลือก แบบ guest_account_info บรรทัดละบัญชี (นำเข้าใหม่ได้) — Ctrl+C">${ic("copy")}คัดลอก UID+รหัส</button>
            <button class="btn sm" data-act="bulk-copy" title="คัดลอก ID เกม (ใช้ UID หากยังไม่ทราบ ID) บรรทัดละหนึ่งรายการ">${ic("copy")}คัดลอก ID</button>
            ${canDelete() ? `<button class="btn sm danger" data-act="bulk-delete">${ic("trash")}ลบที่เลือก</button>` : ""}
            <span class="spacer"></span><button class="btn sm ghost" data-act="bulk-clear">ยกเลิก</button></div>`);
    },
};
document.addEventListener("change", e => {
    const sel = e.target.dataset?.sel;
    if (!sel) return;
    if (sel === "all") S.accounts.items.forEach(a => e.target.checked ? S.selected.add(a.id) : S.selected.delete(a.id));
    else e.target.checked ? S.selected.add(sel) : S.selected.delete(sel);
    if (sel !== "all") gridSel.anchor = sel;
    VIEWS.accounts.render();
});

// ---------- Sélection du tableau des comptes « comme un tableur » ----------
// Glisser = plage de lignes ; Shift+clic = plage depuis la dernière ligne choisie ; Ctrl/⌘+clic ou glissé = ajout
// (Ctrl+clic sur une ligne déjà choisie la retire) ; Ctrl+A = tout ; Échap = rien ; clic droit = menu des actions ;
// Ctrl+C = UID + mot de passe (guest_account_info) des lignes choisies. Souris seulement : au doigt, les cases à cocher.
const gridSel = { drag: null, anchor: null, pending: false, lastY: 0, lastX: 0, raf: 0 };
const GRID_SKIP = "a, button, input, select, textarea, label";

function gridIds() { return S.accounts.items.map(a => a.id); }
function gridSelectRange(fromId, toId, base) {
    const ids = gridIds();
    let i = ids.indexOf(fromId), j = ids.indexOf(toId);
    if (i < 0 || j < 0) return;
    if (i > j) [i, j] = [j, i];
    S.selected.clear();
    base.forEach(id => S.selected.add(id));
    for (let k = i; k <= j; k++) S.selected.add(ids[k]);
}
/** Met à jour l'affichage de la sélection sans reconstruire le tableau (glissé fluide même avec 1000 lignes). */
function gridPaint() {
    document.querySelectorAll("#acc-table tr[data-row]").forEach(tr => {
        const on = S.selected.has(tr.dataset.row);
        tr.classList.toggle("sel", on);
        const cb = tr.querySelector("input[data-sel]");
        if (cb) cb.checked = on;
    });
    const allOn = S.accounts.items.length > 0 && S.accounts.items.every(a => S.selected.has(a.id));
    document.querySelectorAll('input[data-sel="all"]').forEach(cb => { cb.checked = allOn; });   // en-tête + « เลือกทั้งหมด »
    VIEWS.accounts.renderBulk();
}
function gridRowAt(x, y) {
    const el = document.elementFromPoint(x, y);
    return el && el.closest("#acc-table tr[data-row]");
}
function gridDragTick() {
    // glissé : la ligne sous la souris rejoint la plage ; près du bord de la fenêtre, la page défile toute seule
    if (!gridSel.drag) return;
    const edge = 56, y = gridSel.lastY;
    if (y < edge) window.scrollBy(0, -Math.ceil((edge - y) / 3));
    else if (y > innerHeight - edge) window.scrollBy(0, Math.ceil((y - innerHeight + edge) / 3));
    const tr = gridRowAt(gridSel.lastX, Math.min(Math.max(y, 1), innerHeight - 1));
    if (tr && tr.dataset.row !== gridSel.drag.last) {
        gridSel.drag.last = tr.dataset.row;
        gridSelectRange(gridSel.anchor, tr.dataset.row, gridSel.drag.base);
        gridPaint();
    }
    gridSel.raf = requestAnimationFrame(gridDragTick);
}
function gridEndDrag() {
    if (!gridSel.drag) return;
    gridSel.drag = null;
    cancelAnimationFrame(gridSel.raf);
    document.body.classList.remove("grid-dragging");
    if (gridSel.pending) { gridSel.pending = false; VIEWS.accounts.render(); }
}
document.addEventListener("mousedown", e => {
    if (e.button !== 0 || !canOperate()) return;
    const tr = e.target.closest("#acc-table tr[data-row]");
    if (!tr || e.target.closest(GRID_SKIP) || !matchMedia("(pointer: fine)").matches) return;
    e.preventDefault();                 // pas de sélection de texte pendant le glissé
    hideGridMenu();
    const id = tr.dataset.row, add = e.ctrlKey || e.metaKey;
    if (e.shiftKey && gridSel.anchor && gridIds().includes(gridSel.anchor)) {
        gridSelectRange(gridSel.anchor, id, add ? [...S.selected] : []);
        gridPaint();
        return;
    }
    if (add && S.selected.has(id)) {    // Ctrl+clic sur une ligne choisie : retirée
        S.selected.delete(id);
        gridSel.anchor = id;
        gridPaint();
        return;
    }
    gridSel.anchor = id;
    gridSel.drag = { base: add ? [...S.selected] : [], last: id };
    gridSel.lastX = e.clientX;
    gridSel.lastY = e.clientY;
    gridSelectRange(id, id, gridSel.drag.base);
    gridPaint();
    document.body.classList.add("grid-dragging");
    gridSel.raf = requestAnimationFrame(gridDragTick);
});
document.addEventListener("mousemove", e => { if (gridSel.drag) { gridSel.lastX = e.clientX; gridSel.lastY = e.clientY; } });
document.addEventListener("mouseup", gridEndDrag);
window.addEventListener("blur", gridEndDrag);

function hideGridMenu() { document.getElementById("grid-menu")?.remove(); }
function showGridMenu(x, y) {
    hideGridMenu();
    const n = S.selected.size;
    const m = document.createElement("div");
    m.id = "grid-menu";
    m.className = "ctxmenu";
    m.setAttribute("role", "menu");
    m.innerHTML = `<div class="ctx-head">เลือกแล้ว ${fmtN(n)} บัญชี</div>
        <button data-act="sel-copy" data-fmt="guest">${ic("copy")}<span>คัดลอก UID + รหัสผ่าน<small>guest_account_info บรรทัดละบัญชี</small></span><kbd>Ctrl+C</kbd></button>
        <button data-act="sel-copy" data-fmt="uidpass">${ic("copy")}<span>คัดลอก UID:รหัสผ่าน<small>uid:password บรรทัดละบัญชี</small></span></button>
        <button data-act="sel-copy" data-fmt="uid">${ic("copy")}<span>คัดลอก UID</span></button>
        <button data-act="bulk-copy">${ic("copy")}<span>คัดลอก ID เกม</span></button>
        <hr>
        <button data-act="sel-move">${ic("layers")}<span>ย้ายไป Panel…</span></button>
        <button data-act="bulk-state" data-state="pending">${ic("clock")}<span>นำกลับเข้าคิว</span></button>
        <button data-act="bulk-state" data-state="disabled">${ic("x")}<span>ปิดใช้งาน</span></button>
        <button data-act="bulk-stop">${ic("x")}<span>หยุด</span></button>
        ${canDelete() ? `<hr><button class="danger" data-act="bulk-delete">${ic("trash")}<span>ลบ</span></button>` : ""}`;
    document.body.appendChild(m);
    const r = m.getBoundingClientRect();
    m.style.left = `${Math.max(8, Math.min(x, innerWidth - r.width - 8))}px`;
    m.style.top = `${Math.max(8, Math.min(y, innerHeight - r.height - 8))}px`;
}
document.addEventListener("contextmenu", e => {
    const tr = e.target.closest("#acc-table tr[data-row]");
    if (!tr || !canOperate() || e.target.closest("input, textarea")) return;
    e.preventDefault();
    if (!S.selected.has(tr.dataset.row)) {   // clic droit hors sélection : cette ligne seule, comme un tableur
        S.selected.clear();
        S.selected.add(tr.dataset.row);
        gridSel.anchor = tr.dataset.row;
        gridPaint();
    }
    showGridMenu(e.clientX, e.clientY);
});
// clic sur une action du menu (géré par le gestionnaire global data-act) ou ailleurs : le menu se ferme
document.addEventListener("click", hideGridMenu);
window.addEventListener("scroll", hideGridMenu, { passive: true });
window.addEventListener("resize", hideGridMenu);
document.addEventListener("keydown", e => {
    if (S.view !== "accounts" || !canOperate()) return;
    if (e.target.closest("input, textarea, select, [contenteditable]") || $("#modal-root").lastElementChild) return;
    const mod = e.ctrlKey || e.metaKey, key = e.key.toLowerCase();
    if (mod && key === "a") {
        e.preventDefault();
        S.accounts.items.forEach(a => S.selected.add(a.id));
        gridPaint();
    } else if (mod && key === "c" && S.selected.size && !String(window.getSelection() || "")) {
        e.preventDefault();
        ACTIONS["sel-copy"]({ fmt: "guest" });
    } else if (e.key === "Escape" && (S.selected.size || $("#grid-menu"))) {
        hideGridMenu();
        S.selected.clear();
        gridPaint();
    }
}, true);   // phase de capture : avant la fermeture des fenêtres par Échap (une fenêtre ouverte garde la sélection)

function moveModal() {
    const m = openModal(`${modalHead(`ย้าย ${fmtN(S.selected.size)} บัญชี`)}
        <label><span>ไปที่ Panel</span><select id="mv-panel">${panelOptions("", isClient() ? [] : [["", "ไม่กำหนด Panel"]])}</select></label>
        <p class="muted" style="margin:8px 0 0">บัญชีที่กำลังเล่นอยู่จะถูกข้าม</p>
        <div class="modal-foot"><button class="btn" data-act="modal-close">ยกเลิก</button>
        <button class="btn primary" data-act="sel-move-go">ย้าย</button></div>`);
    $("#mv-panel", m).focus();
}

async function accountModal(id) {
    const data = await act(() => api("GET", `/api/accounts/${id}`));
    if (!data) return;
    const a = data.account;
    const live = runtimeMap()[a.id] || a.runtime;
    const url = a.game.account_id || live ? cardUrl(a.id, live?.level || a.game.level) : "";
    const card = url ? `<div class="acc-card"><div class="acc-card-wrap"><div id="acc-card" data-id="${a.id}"></div><span class="card-rank">${cardRank(a.game.br_rank, a.game.br_points, 30)}</span></div>
            <div class="acc-card-actions">
                <button class="btn sm" data-act="card-refresh" title="โหลดโปรไฟล์ใหม่จากเซิร์ฟเวอร์เกม">${ic("refresh")}รีเฟรชการ์ด</button>
                <a class="btn sm ghost" id="acc-card-open" href="${esc(url)}" target="_blank" rel="noopener">${ic("eye")}เปิดรูปภาพ</a>
            </div></div>`
        : `<div class="acc-card"><div class="gcard"><div class="gcard-msg">${ic("info")}<span>การ์ดโปรไฟล์จะพร้อมใช้งานหลังบัญชีเข้าสู่ระบบครั้งแรก</span></div></div></div>`;
    // Panel en โหมดเพิ่มแรงค์ : points de rang où le compte s'arrête
    const ps = (S.ov?.panels || []).find(p => p.id === a.panel_id)?.settings, pts = rankGoal(ps);
    const rankTarget = !rankMode(ps) ? "" : `<div><small>หยุดเมื่อแต้มแรงก์ถึง</small><span>${pts
        ? `${rankIcon(300 + rankAt(pts), false, 28)}${esc(rankGoalName(pts))} · ${fmtN(pts)} แต้ม` : "ไม่จำกัด (เล่นไปเรื่อย ๆ)"}</span></div>`;
    // รอบการเล่น : parties du run / nombre à atteindre, pause en cours entre deux tours
    // (run fini avec le compte : plus de compteur, « สิ้นสุดล่าสุด » dit pourquoi)
    const lim = live?.match_target || matchLimit(ps), done = live ? runMatches(live) : a.run_matches;
    const cycleKv = (lim && done != null ? `<div><small>เล่นแล้ว (นับรวมทุกรอบ)</small><span>${fmtN(done)} / ${fmtN(lim)} เกม</span></div>` : "")
        + (a.rest_until && !live ? `<div><small>กำลังพัก</small><span>เล่นรอบถัดไปเวลา ${esc(fmtHM(a.rest_until))} (อีก ${countdown(a.rest_until)})</span></div>` : "");
    const m = openModal(`${modalHead(`${esc(accName(a))}`, queuePill(a.queue_state))}
        ${card}
        <div id="acc-live" data-id="${a.id}"></div>
        <div class="kv" style="margin-top:12px">
            <div><small>วิธีเข้าสู่ระบบ</small><span>${esc(L.authType[a.login.type] || a.login.type)}</span></div>
            <div><small>${a.login.uid ? "UID เข้าสู่ระบบ" : "Token"}</small>${a.login.uid ? idChip(a.login.uid, "", "lg") : `<span>${esc(a.login.secret)}</span>`}</div>
            <div><small>ID เกม</small>${a.game.account_id ? idChip(a.game.account_id, "", "lg") : "<span>— (หลังเข้าสู่ระบบครั้งแรก)</span>"}</div>
            <div><small>ภูมิภาค</small><span>${esc(a.game.region || "—")}</span></div>
            <div><small>เลเวล</small><span>${fmtN(a.game.level)}</span></div>
            ${a.target ? `<div><small>เป้าหมาย</small><span>${esc(targetText(a.target))}</span></div>` : ""}
            <div><small>EXP</small><span>${fmtN(a.game.exp)}</span></div>
            <div><small>แรงก์ BR</small><span>${a.game.br_rank ? `${rankIcon(a.game.br_rank, false, 28)}${esc(rankName(a.game.br_rank))} · ${fmtN(a.game.br_points)} แต้ม` : "— (อ่านได้ตอนบัญชีเล่น)"}</span></div>
            ${rankTarget}
            ${cycleKv}
            ${a.game.cs_rank ? `<div><small>แรงก์ Clash Squad</small><span>${rankIcon(a.game.cs_rank, true, 28)}${esc(rankName(a.game.cs_rank, true))} · ${fmtN(a.game.cs_points)} แต้ม</span></div>` : ""}
            <div><small>เลเวลถัดไป</small><span>${a.level_progress ? `${fmtN(a.level_progress.remaining_exp)} EXP → ${a.level_progress.next_level} (${fmtPct(a.level_progress.progress_pct)})` : "—"}</span></div>
            <div><small>Panel</small><span>${esc(panelName(a.panel_id))} #${a.queue_position}</span></div>
            <div><small>แมตช์ (รวม)</small><span>${fmtN(a.stats.matches)}</span></div>
            <div><small>EXP ที่ได้ (รวม)</small><span class="pos">+${fmtN(a.stats.exp_gained)}</span></div>
            <div><small>สิ้นสุดล่าสุด</small><span>${esc(L.end[a.last_end_reason] || a.last_end_reason || "—")}</span></div>
            <div><small>เพิ่มเมื่อ</small><span>${fmtDT(a.created_at)}</span></div>
        </div>
        ${canOperate() ? `<div class="btn-row" style="margin-top:14px;align-items:flex-end">
            <label style="flex:1 1 220px">ป้ายกำกับ<input id="acc-label" value="${esc(a.label)}" maxlength="60" placeholder="บันทึกย่อ"></label>
            <button class="btn" data-act="acc-label" data-id="${a.id}">บันทึก</button></div>
        <div class="btn-row" style="margin-top:12px">
            <button class="btn sm" data-act="acc-prioritize" data-id="${a.id}">${ic("top")}ขึ้นหัวคิว</button>
            <button class="btn sm" data-act="acc-reset" data-id="${a.id}">${ic("restart")}นำกลับเข้าคิว</button>
            <button class="btn sm" data-act="acc-stop" data-id="${a.id}">${ic("stop")}หยุด / นำออก</button>
            <button class="btn sm" data-act="acc-refresh" data-id="${a.id}">${ic("refresh")}รีเฟรชโปรไฟล์</button>
            ${a.login.type === "guest" ? `<button class="btn sm" data-act="acc-copy-login" data-id="${a.id}" title="คัดลอก UID + รหัสผ่าน แบบ guest_account_info (ใช้นำเข้าใหม่หรือเข้าเกมได้)">${ic("copy")}คัดลอกบัญชี</button>` : ""}
            ${canDelete() ? `<button class="btn sm danger" data-act="acc-delete" data-id="${a.id}">${ic("trash")}ลบ</button>` : ""}
        </div>` : ""}`, { wide: true });
    mountCard($("#acc-card", m), url);
    updateAccountLive();
}
function updateAccountLive() {
    const box = $("#acc-live");
    if (!box) return;
    const r = runtimeMap()[box.dataset.id];
    setHTML(box, r ? accountRow(r, { withDetail: false }) : "");
    updateTimers(box);
    const card = $("#acc-card");
    if (card && r && r.level) {   // montée de niveau en direct : nouvelle carte
        const url = cardUrl(card.dataset.id, r.level);
        mountCard(card, url);
        $("#acc-card-open").href = url;
    }
}

// ---------- Import ----------
/** Comptes liés (Google, Facebook…) : page de connexion de Garena, qui renvoie sur la boutique kiosgamer avec « ?eat=… »
 *  dans l'adresse ; ce lien collé ici est vérifié (/api/eat/check) puis ajouté à la liste, l'import le change en
 *  access token (ffbot.eat). Token expiré (~15 jours) : nouveau lien du même compte = token remplacé. */
const EAT_LOGIN_URL = "https://auth.garena.com/universal/oauth?platform={p}&response_type=code&locale=en-SG&client_id=100067"
    + "&redirect_uri=https://api.ff.garena.co.id/auth/auth/callback_n?site=https://api-discountstore.kiosgamer.gameid.garena.co.id/oauth/callback_redirect/";
const EAT_PLATFORMS = [
    { id: 8, name: "Google", svg: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>' },
    { id: 3, name: "Facebook", svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#1877F2"/><path fill="#fff" d="M13.4 23v-8.3h2.6l.4-3h-3V9.8c0-.9.3-1.5 1.5-1.5h1.6V5.6c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.7v3h2.6V23z"/></svg>' },
    { id: 10, name: "Apple", svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>' },
    { id: 11, name: "X", svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932zM17.61 20.644h2.039L6.486 3.24H4.298z"/></svg>' },
    { id: 5, name: "VK", svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6" fill="#0077FF"/><text x="12" y="16.2" fill="#fff" font-family="Arial,sans-serif" font-size="10.5" font-weight="700" text-anchor="middle">VK</text></svg>' },
];

VIEWS.import = {
    mount(el) {
        el.innerHTML = `
            <div class="import-grid one">
                <div class="card">
                    <div class="card-head"><h3>บัญชีที่ผูก Google / Facebook / Apple / X / VK</h3></div>
                    <ol class="eat-how muted">
                        <li>กดช่องทางที่บัญชีเกมผูกไว้ แล้วล็อกอินในหน้าที่เปิดขึ้น</li>
                        <li>ล็อกอินเสร็จจะไปหน้าร้านค้า kiosgamer: คัดลอกลิงก์ทั้งหมดจากแถบที่อยู่ (มี <code>?eat=</code>) มาวางในช่องด้านล่าง</li>
                    </ol>
                    <div class="eat-logins">${EAT_PLATFORMS.map(p => `<a class="eat-login" href="${esc(EAT_LOGIN_URL.replace("{p}", p.id))}" target="_blank" rel="noopener noreferrer"><span class="eat-logo">${p.svg}</span>${p.name}</a>`).join("")}</div>
                    <div class="eat-row">
                        <input id="eat-link" type="text" inputmode="url" autocomplete="off" spellcheck="false" placeholder="วางลิงก์ที่มี ?eat=… หลังล็อกอิน" aria-label="ลิงก์ EAT">
                        <button class="btn" data-act="eat-paste">วาง</button>
                        <button class="btn primary" data-act="eat-add">${ic("plus")}เพิ่มบัญชี</button>
                    </div>
                    <div class="eat-found" id="eat-found" aria-live="polite"></div>
                </div>
                <div class="card">
                    <div class="card-head"><h3>วางโค้ดของคุณที่ด้านล่างเลย !!</h3>${scopeClient() ? `<span class="chip">${ic("user")}นำเข้าให้: <b>${esc(scopeClient().username)}</b></span>` : ""}</div>
                    <textarea id="imp-text" spellcheck="false" aria-label="บัญชีที่จะนำเข้า"
                        placeholder="บรรทัดละ 1 บัญชี วางได้ทั้ง&#10;• UID:รหัสผ่าน&#10;• Access token (วางแค่โทเค่นได้เลย)&#10;• ไฟล์ guest (guest_account_info)&#10;• ลิงก์ที่มี ?eat=… (หลังล็อกอิน Google / Facebook ด้านบน)"></textarea>
                    <label class="imp-target">แพ็กเกจของคุณ<select id="imp-target"></select></label>
                    <div class="imp-play" id="imp-play"></div>
                    <div class="imp-foot"><span class="imp-sum" id="imp-sum" aria-live="polite"></span>
                        <button class="btn primary" data-act="import-run">${ic("play")}เริ่มทำงาน</button></div>
                </div>
            </div>
            <div id="imp-report"></div>`;
        this.busy = false;
        this.fillTarget();
        $("#imp-target").onchange = () => this.renderPlay(true);
        $("#eat-link").onkeydown = e => { if (e.key === "Enter") this.eatAdd(); };
        $("#eat-link").onpaste = () => setTimeout(() => this.eatAdd());
        lvCustomWire($("#imp-play"));
        $("#imp-play").onclick = async e => {
            const b = e.target.closest(".imp-chip");
            const panel = this.panel();
            if (!b || b.disabled || !panel || this.busy) return;
            this.busy = true;
            $$("#imp-play .imp-chip").forEach(x => x.disabled = true);
            try { await playClick(panel, b); } finally { this.busy = false; this.renderPlay(true); }
        };
        this.renderPlay(true);
    },
    update() { this.fillTarget(); this.renderPlay(); },
    /** « วาง » : presse-papiers (https seulement, avec permission du navigateur), sinon coller à la main. */
    async eatPaste() {
        let text = "";
        try { text = await navigator.clipboard.readText(); } catch { /* refusé ou http:// */ }
        if (!text) return toast("วางเองในช่องด้วย Ctrl+V หรือกดค้างที่ช่อง", true);
        $("#eat-link").value = text.trim();
        this.eatAdd();
    },
    /** Lien vérifié (compte trouvé) puis ajouté à la liste en « eat=<jeton> # pseudo » ; « เริ่มทำงาน » l'importe. */
    async eatAdd() {
        const input = $("#eat-link"), btn = $('[data-act="eat-add"]');
        const link = input?.value.trim();
        if (!link || btn.disabled) return;
        btn.disabled = true;
        const r = await act(() => api("POST", "/api/eat/check", { link }));
        if (!btn.isConnected) return;
        btn.disabled = false;
        if (!r) return;
        input.value = "";
        const ta = $("#imp-text"), who = `${r.nickname || "?"} (ID ${r.account_id || "?"} · Lv ${r.level ?? "?"} · ${r.platform || "EAT"})`;
        if (ta.value.includes(`eat=${r.eat}`)) return toast(`${who} อยู่ในรายการแล้ว`);
        ta.value = (ta.value.trim() ? ta.value.trimEnd() + "\n" : "") + `eat=${r.eat} # ${who}`;
        $("#eat-found").innerHTML = `${ic("check")}<span>เพิ่ม <b>${esc(who)}</b> ลงรายการแล้ว: กด «เริ่มทำงาน» ด้านล่าง</span>`;
    },
    panel() { return (S.ov?.panels || []).find(p => p.id === $("#imp-target")?.value); },
    /** Choix Normal / Premium = réglages du Panel choisi (playChips) : affiché depuis le Panel, enregistré dans le
     *  Panel au clic ; redessiné quand le Panel change (ailleurs, par quelqu'un d'autre), pas à chaque rafraîchissement. */
    renderPlay(force = false) {
        const box = $("#imp-play");
        if (!box) return;
        const panel = this.panel(), s = panel?.settings || {};
        const key = panel ? JSON.stringify([panel.id, panel.name, panel.premium, panel.parallel_max, panel.play, s.objective_type, s.objective_value,
            s.rank_target, s.max_parallel_matches, s.game_mode, s.mode_mix, S.site?.normal_levels, S.site?.premium_levels, S.site?.premium_unlimited,
            S.site?.custom_level_enabled, ...Object.values(PLAY_OPEN_KEYS).map(k => S.site?.[k])]) : "";
        if (!force && (box.dataset.key === key || this.busy)) return;
        box.dataset.key = key;
        box.innerHTML = panel ? playChips(panel) : "";
        const sum = $("#imp-sum");
        if (sum) sum.innerHTML = panel ? playSummary(panel) : "";
    },
    /** Destination : un des Panels de l'espace (ni « sans Panel » ni « répartir ») ; rempli dès que la liste arrive et
     *  quand elle change, en gardant le choix fait. Aucun Panel : import impossible, bouton désactivé. */
    fillTarget() {
        const sel = $("#imp-target");
        if (!sel) return;
        const panels = S.ov?.panels || [];
        const key = S.ov ? panels.map(p => `${p.id}:${p.name}:${p.premium ? 1 : 0}`).join("|") : "loading";
        if (sel.dataset.key === key) return;
        const keep = sel.value;
        sel.dataset.key = key;
        sel.innerHTML = panels.length ? panelOptions(panels.some(p => p.id === keep) ? keep : panels[0].id)
            : `<option value="">${S.ov ? (isClient() ? "ยังไม่มีแพ็กเกจ" : "ยังไม่มี Panel ให้นำเข้า") : "กำลังโหลด…"}</option>`;
        sel.disabled = !panels.length;
        const btn = $('[data-act="import-run"]');
        if (btn) btn.disabled = !panels.length;
        this.renderPlay(true);   // le choix affiché est celui du Panel choisi
    },
    /** « เริ่มทำงาน » : import dans le Panel choisi, puis ce Panel démarre tout seul et on part au tableau de bord
     *  (bouton qui tourne au moins un instant). Rien de valide : le rapport reste affiché ici. */
    async run() {
        const text = $("#imp-text").value, target = $("#imp-target").value;
        if (!text.trim()) return toast("วางโค้ดบัญชีก่อน", true);
        if (!target) return toast("เลือกแพ็กเกจของคุณก่อน", true);
        if (window.FF?.confirmStart && !await FF.confirmStart()) return;      // คำเตือนก่อนเริ่ม (ตั้งค่าระบบ)
        // pas de choix envoyé : les comptes suivent les réglages du Panel (choix Normal / Premium enregistré au clic)
        const fd = new FormData();
        fd.append("target", target);
        fd.append("text", text);
        const btn = $('[data-act="import-run"]');
        btn.disabled = true; btn.innerHTML = `${ic("refresh", "spin")}กำลังเริ่มทำงาน…`;
        const [report] = await Promise.all([act(() => api("POST", "/api/accounts/import", fd, true)), new Promise(r => setTimeout(r, 900))]);
        const reset = () => { if (btn.isConnected) { btn.disabled = false; btn.innerHTML = `${ic("play")}เริ่มทำงาน`; } };
        if (!report) return reset();
        if (!report.imported && !report.duplicates) {
            reset();
            this.renderReport(report);
            return toast("ไม่มีบัญชีที่ใช้ได้ ตรวจโค้ดที่วางอีกครั้ง", true);
        }
        // Panels qui ont reçu des comptes (et celui choisi) : démarrés s'ils ne tournent pas déjà
        const ids = new Set([target, ...Object.entries(report.assigned || {}).filter(([pid, n]) => pid && n > 0).map(([pid]) => pid)]);
        let started = 0;
        for (const id of ids) {
            const p = (S.ov?.panels || []).find(x => x.id === id);
            if (!p || p.running) continue;
            if (await act(() => api("POST", `/api/panels/${id}/start`, {}))) started++;
        }
        $("#imp-text").value = "";
        reset();
        const extra = [report.duplicates && `ซ้ำ ${fmtN(report.duplicates)}`, report.invalid && `ไม่ถูกต้อง ${fmtN(report.invalid)}`].filter(Boolean).join(" · ");
        toast(`${started ? "เริ่มทำงานแล้ว" : "นำเข้าแล้ว"} · ${fmtN(report.imported)} บัญชีใหม่${extra ? ` (${extra})` : ""}`, !!report.invalid && !report.imported);
        refreshOverview();
        switchView("dashboard");
    },
    renderReport(r) {
        const rows = list => `<div class="table-wrap"><table class="rtable"><thead><tr><th>แหล่งที่มา</th><th class="num">#</th><th>สาเหตุ</th><th>ตัวอย่าง</th></tr></thead><tbody>
            ${list.map(e => `<tr><td data-label="แหล่งที่มา">${esc(e.source)}</td><td data-label="#" class="num">${e.index}</td><td data-label="สาเหตุ" class="wrap">${esc(e.reason)}</td><td data-label="ตัวอย่าง" class="mono faint">${esc(e.preview)}</td></tr>`).join("")}</tbody></table></div>`;
        const assigned = Object.entries(r.assigned).filter(([, n]) => n > 0).map(([pid, n]) => `<span class="chip">${esc(panelName(pid || null))} <b>${n}</b></span>`).join("");
        $("#imp-report").innerHTML = `<div class="card">
            <div class="card-head"><h3>นำเข้าเสร็จสิ้น</h3></div>
            <div class="kpis report-kpis">
                <div class="kpi"><div class="kpi-ic blue">${ic("file")}</div><div><div class="v">${fmtN(r.total)}</div><div class="l">ทั้งหมด</div></div></div>
                <div class="kpi"><div class="kpi-ic green">${ic("check")}</div><div><div class="v pos">${fmtN(r.imported)}</div><div class="l">นำเข้าแล้ว</div></div></div>
                <div class="kpi"><div class="kpi-ic amber">${ic("layers")}</div><div><div class="v" style="color:var(--amber)">${fmtN(r.duplicates)}</div><div class="l">ซ้ำ</div></div></div>
                <div class="kpi"><div class="kpi-ic red">${ic("alert")}</div><div><div class="v neg">${fmtN(r.invalid)}</div><div class="l">ไม่ถูกต้อง</div></div></div>
            </div>
            ${Object.keys(r.by_type).length ? `<div class="btn-row" style="margin-top:14px"><span class="muted">ตามรูปแบบ:</span>${Object.entries(r.by_type).map(([t, n]) => `<span class="chip">${esc(L.authType[t] || t)} <b>${n}</b></span>`).join("")}</div>` : ""}
            ${assigned ? `<div class="btn-row" style="margin-top:8px"><span class="muted">การกระจาย:</span>${assigned}</div>` : ""}
            ${r.source_errors.length ? `<h4 style="margin-top:16px">แหล่งที่อ่านไม่ได้</h4><ul>${r.source_errors.map(e => `<li><b>${esc(e.source)}</b>: ${esc(e.reason)}</li>`).join("")}</ul>` : ""}
            ${r.errors.length ? `<h4 style="margin:16px 0 8px">ข้อผิดพลาด (${r.errors.length})</h4>${rows(r.errors)}` : ""}
            ${r.duplicate_items.length ? `<details style="margin-top:14px"><summary class="muted" style="cursor:pointer">รายการซ้ำที่ข้ามไป (${r.duplicate_items.length})</summary><div style="margin-top:8px">${rows(r.duplicate_items)}</div></details>` : ""}
        </div>`;
    },
};

// ---------- Création de comptes invités (quota par personne et par jour ; administrateurs : illimité) ----------
VIEWS.create = {
    q: null,
    mount(el) {
        el.innerHTML = `
            <div class="card">
                <div class="card-head"><h3>${ic("userplus")} สร้างบัญชี Free Fire ใหม่</h3><span id="gc-quota"></span></div>
                <p class="muted" style="margin-top:0">สมัครบัญชี Guest ใหม่แบบเดียวกับการเปิดเกมครั้งแรก: ได้ UID + รหัสผ่านแบบสุ่ม และชื่อในเกมที่เกมตั้งให้ ใช้เวลาไม่กี่วินาที
                    · ภูมิภาคของบัญชีขึ้นกับที่ตั้งของเซิร์ฟเวอร์</p>
                <div class="btn-row"><button class="btn primary lg" data-act="gc-create" disabled>${ic("plus")}สร้างบัญชี</button><span class="hint" id="gc-note"></span></div>
            </div>
            <div id="gc-list" style="margin-top:16px">${empty("clock", "กำลังโหลด…")}</div>`;
        this.load();
    },
    update() {   // minuit passé : le quota du jour suivant
        if (this.q && this.q.remaining === 0 && serverNow() >= this.q.resets_at) { this.q = null; this.load(); }
    },
    async load() {
        const r = await act(() => api("GET", "/api/guest-accounts"));
        if (!r || S.view !== "create") return;
        this.quota(r.quota);
        this.list(r.items);
    },
    quota(q) {
        this.q = q;
        const box = $("#gc-quota"), note = $("#gc-note"), btn = $('[data-act="gc-create"]');
        if (!box || !btn) return;
        const wait = fmtLeft(q.resets_at - serverNow());
        if (q.limit === null) {
            box.innerHTML = `<span class="chip">${ic("shield")}ไม่จำกัด (ผู้ดูแลระบบ) · วันนี้สร้างแล้ว <b>${fmtN(q.used)}</b></span>`;
            note.textContent = "";
        } else if (q.limit === 0) {
            box.innerHTML = `<span class="chip" style="color:var(--red)">${ic("x")}ปิดการสร้างบัญชี</span>`;
            note.textContent = "ผู้ดูแลระบบปิดการสร้างบัญชีไว้";
        } else {
            box.innerHTML = `<span class="chip"${q.remaining ? "" : ' style="color:var(--red)"'}>${ic("clock")}วันนี้สร้างได้อีก <b>${fmtN(q.remaining)}</b> จาก ${fmtN(q.limit)} บัญชี</span>`;
            note.textContent = q.remaining ? `จำกัด ${q.limit} บัญชีต่อวัน · นับใหม่ตอนเที่ยงคืน (อีก ${wait})`
                : `ครบโควตาวันนี้แล้ว · สร้างได้อีกครั้งหลังเที่ยงคืน (อีก ${wait})`;
        }
        btn.disabled = q.busy || q.limit === 0 || (q.limit !== null && !q.remaining);
    },
    list(items) {
        const box = $("#gc-list");
        if (!box) return;
        if (!items.length) { box.innerHTML = `<div class="card">${empty("inbox", "ยังไม่มีบัญชีที่สร้าง")}</div>`; return; }
        const all = isAdmin();
        box.innerHTML = `<div class="card"><div class="card-head"><h3>บัญชีที่สร้างแล้ว</h3><span class="hint">${all ? "ของทุกคน" : "ของคุณ"} · ${fmtN(items.length)} บัญชี</span></div>
            <div class="table-wrap"><table class="rtable"><thead><tr><th>ชื่อในเกม</th><th>ID เกม</th><th>UID</th>${all ? "<th>ผู้สร้าง</th>" : ""}<th>สร้างเมื่อ</th><th></th></tr></thead><tbody>
            ${items.map(a => `<tr>
                <td data-label="" class="cell-main"><div class="cell-acc">${avatar(a.id, a.nickname, undefined, true)}<div><b>${esc(a.nickname || "—")}</b>${a.region ? `<div class="sub faint">${esc(a.region)}</div>` : ""}</div></div></td>
                <td data-label="ID เกม">${idChip(a.account_id, "")}</td>
                <td data-label="UID">${idChip(a.uid, "")}</td>
                ${all ? `<td data-label="ผู้สร้าง">${esc(a.username || "—")}</td>` : ""}
                <td data-label="สร้างเมื่อ">${esc(fmtFull(a.created_at))}</td>
                <td data-label=""><div class="btn-row" style="justify-content:flex-end">
                    <button class="btn sm primary" data-act="gc-copy" data-id="${a.id}" title="คัดลอก UID + รหัสผ่าน แบบ guest_account_info (ใช้เข้าเกมหรือนำเข้าได้)">${ic("copy")}คัดลอกบัญชี</button>
                    <button class="btn sm" data-act="gc-copy" data-id="${a.id}" data-fmt="uidpass" title="คัดลอกแบบ UID:รหัสผ่าน (หนึ่งบรรทัด)">UID:รหัสผ่าน</button>
                </div></td></tr>`).join("")}</tbody></table></div></div>`;
    },
    async create(btn) {
        const label = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `${ic("refresh", "spin")}กำลังสร้างบัญชี…`;
        const r = await act(() => api("POST", "/api/guest-accounts"));
        btn.innerHTML = label;
        if (r) guestCreatedModal(r);
        await this.load();   // quota à jour (bouton réactivé si un essai raté ne compte pas)
    },
};
function guestCreatedModal(r) {
    const a = r.item;
    openModal(`${modalHead(`${ic("check", "lg")} สร้างบัญชีสำเร็จ`)}
        <div class="kv">
            <div><small>ชื่อในเกม</small><span>${esc(a.nickname || "—")}</span></div>
            <div><small>ID เกม</small><span>${idChip(a.account_id, "")}</span></div>
            <div><small>UID</small><span>${idChip(a.uid, "")}</span></div>
            ${a.region ? `<div><small>ภูมิภาค</small><span>${esc(a.region)}</span></div>` : ""}
        </div>
        <pre class="example" style="white-space:pre-wrap;word-break:break-all">${esc(r.text)}</pre>
        ${a.warning ? `<p class="hint" style="color:var(--amber)">${ic("alert")} ${esc(a.warning)}</p>`
            : a.preset ? `<p class="hint">${ic("check")} เลือก “ผู้เล่นมีประสบการณ์” และชุดเริ่มต้นที่ ${esc(a.preset)} แล้ว (เหมือนตอนสมัครในเกม)</p>` : ""}
        <p class="hint">กด “คัดลอกบัญชี” เพื่อเก็บไว้ (ใช้เข้าเกมหรือเพิ่มที่หน้า “เพิ่มแอคเค้า” ได้) · คัดลอกซ้ำได้ภายหลังจากรายการ “บัญชีที่สร้างแล้ว”</p>
        <div class="modal-foot"><button class="btn" data-act="modal-close">ปิด</button>
            <button class="btn" data-act="gc-copy" data-id="${a.id}" data-fmt="uidpass">UID:รหัสผ่าน</button>
            <button class="btn primary" data-act="gc-copy" data-id="${a.id}">${ic("copy")}คัดลอกบัญชี</button></div>`);
}

// ---------- Bandeau d'espace / d'accès ----------
function expiryChip(p) {
    if (!p.expires_at) return "";
    return p.expired ? `<span class="chip" style="color:var(--red)">${ic("clock")}หมดอายุ</span>`
        : `<span class="chip" title="หมดอายุ ${esc(fmtFull(p.expires_at))}${p.owner_id ? " · หมดอายุแล้วแพ็กเกจและแอคในแพ็กเกจจะถูกลบทันที" : ""}">${ic("clock")}หมดอายุในอีก <b>${left(p.expires_at)}</b></span>`;
}
function accessBanner() {
    const shop = window.FF?.dashboardBanner?.();     // annonce + forfait (app-shop.js)
    if (shop != null) return shop;
    if (isClient()) {
        const n = S.ov ? S.ov.panels.length : 0;
        // accès expiré : la connexion reste ouverte (22/10), les Panels ne démarrent plus
        return `<div class="banner">${ic("key", "lg")}<div><b>สิทธิ์การเข้าใช้ของคุณ</b><span>${n} Panel · 1 บัญชีต่อ Panel ในแต่ละครั้ง · ${S.me.expired
            ? `<b class="neg">หมดอายุแล้วเมื่อ ${esc(fmtFull(S.me.expires_at))}</b> เริ่ม Panel ไม่ได้ กรุณาติดต่อแอดมินเพื่อต่ออายุ`
            : S.me.expires_at ? `หมดอายุ ${esc(fmtFull(S.me.expires_at))} (อีก <b>${left(S.me.expires_at)}</b>)` : "สิทธิ์การเข้าใช้ไม่จำกัด"}</span></div></div>`;
    }
    return "";
}
/** Bandeau « vous regardez l'espace de X » : seulement quand l'administrateur a ouvert un utilisateur avec « ดู ». */
function renderScopeBar() {
    const bar = $("#scopebar");
    if (!bar) return;
    const c = !["server", "create"].includes(S.view) ? scopeClient() : null;   // « สร้างบัญชี » : par personne, pas par espace
    bar.hidden = !c;
    if (!c) { bar.innerHTML = ""; return; }
    bar.innerHTML = `${ic("eye")}<span>กำลังดูพื้นที่ของผู้ใช้ <b>${esc(c.username)}</b></span>
        <span class="chip">${c.panels} Panel · ${fmtN(c.accounts)} บัญชี</span>
        <span class="chip">${ic("clock")}${c.expires_at ? `หมดอายุในอีก <b>${left(c.expires_at)}</b>` : "ไม่จำกัด"}</span>
        <span class="spacer"></span>
        <button class="btn sm" data-act="client-extend" data-id="${c.id}">${ic("clock")}ต่ออายุ</button>
        <button class="btn sm primary" data-act="scope-home">${ic("restart")}กลับไปพื้นที่ของฉัน</button>`;
    updateTimers(bar);
}
async function setScope(value) {
    S.scope = value;
    lsSet("ffp.scope", value);
    S.selected.clear();
    S.accFilters.panel = "all";
    if (S.ws && S.ws.readyState === 1) S.ws.send(JSON.stringify({ type: "scope", owner: value }));
    await refreshOverview();
    switchView(S.view);
}
async function loadClients() {
    const list = await act(() => api("GET", "/api/clients"));
    if (list) S.clients = list;
    return S.clients;
}

// ---------- Accès des clients (fenêtres ouvertes depuis หลังบ้าน → สมาชิก, app-shop.js) ----------
const genPassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    const a = new Uint32Array(12);
    crypto.getRandomValues(a);
    return [...a].map(n => chars[n % chars.length]).join("");
};

function credentialsModal(c) {
    const text = [
        "สิทธิ์การเข้าใช้ FF Panels",
        `ที่อยู่: ${location.origin}`,
        `ชื่อผู้ใช้: ${c.username}`,
        `รหัสผ่าน: ${c.password}`,
        `Panel: ${c.panels} (1 บัญชีต่อ Panel ในแต่ละครั้ง)`,
        `ใช้ได้ถึง: ${fmtFull(c.expires_at)}`,
    ].join("\n");
    openModal(`${modalHead(`${ic("check", "lg")} สร้างสิทธิ์การเข้าใช้แล้ว`)}
        <p class="muted" style="margin-top:0">ส่งข้อมูลนี้ให้ผู้ใช้ รหัสผ่านจะไม่แสดงอีก (คุณสามารถตั้งรหัสผ่านใหม่ได้ภายหลัง)</p>
        <pre class="example" style="white-space:pre-wrap;font-size:13.5px">${esc(text)}</pre>
        <div class="modal-foot"><button class="btn" data-act="modal-close">ปิด</button><button class="btn primary" data-act="copy" data-copy="${esc(text)}">${ic("copy")}คัดลอกทั้งหมด</button></div>`);
}

async function patchClient(id, body, msg) {
    const r = await act(() => api("PATCH", `/api/clients/${id}`, body), msg);
    if (r) { await loadClients(); window.FF?.refreshMembers?.(false); if (S.view === "admin") VIEWS.admin.load(); refreshOverview(); renderScopeBar(); }
    return r;
}
function extendModal(id) {
    const c = S.clients.find(x => x.id === id);
    if (!c) return;
    if (!c.expires_at) {
        // accès illimité : « +24 ชั่วโมง » le limiterait à 24 h ; seule action utile = fixer une durée
        const m = openModal(`${modalHead(`สิทธิ์การเข้าใช้ของ ${esc(c.username)}`)}
            <p class="muted" style="margin-top:0">สิทธิ์การเข้าใช้: <b>ไม่จำกัด</b> อยู่แล้ว ไม่ต้องต่ออายุ</p>
            <div class="btn-row" style="align-items:flex-end">
                <label style="flex:0 0 120px">จำกัดเวลาใช้งาน<input id="x-n" type="number" min="1" value="30"></label>
                <select id="x-u" style="width:auto"><option value="24">วัน</option><option value="1">ชั่วโมง</option></select>
                <button class="btn" id="x-set">${ic("clock")}ตั้งวันหมดอายุ</button>
            </div>`);
        $("#x-set", m).onclick = async () => {
            if (await patchClient(id, { set_hours: Number($("#x-n", m).value) * Number($("#x-u", m).value) }, "ตั้งวันหมดอายุแล้ว")) closeModal();
        };
        return;
    }
    const m = openModal(`${modalHead(`ต่ออายุสิทธิ์การเข้าใช้ของ ${esc(c.username)}`)}
        <p class="muted" style="margin-top:0">หมดอายุปัจจุบัน: <b>${esc(fmtFull(c.expires_at))}</b>${c.expired ? " (หมดอายุแล้ว: การต่ออายุจะเริ่มนับจากตอนนี้)" : ""} · Panel ของผู้ใช้จะถูกต่ออายุไปพร้อมกัน</p>
        <div class="btn-row">${[[24, "+24 ชั่วโมง"], [72, "+72 ชั่วโมง"], [168, "+7 วัน"], [720, "+30 วัน"]].map(([h, l]) => `<button class="btn" data-h="${h}">${l}</button>`).join("")}</div>
        <div class="btn-row" style="margin-top:14px;align-items:flex-end">
            <label style="flex:0 0 120px">ระยะเวลาอื่น ๆ<input id="x-n" type="number" min="1" value="10"></label>
            <select id="x-u" style="width:auto"><option value="24">วัน</option><option value="1">ชั่วโมง</option></select>
            <button class="btn" id="x-go">${ic("plus")}เพิ่ม</button>
            <span class="spacer"></span>
            <button class="btn" id="x-unl">ตั้งเป็นไม่จำกัด</button>
        </div>`);
    const done = async body => { if (await patchClient(id, body, "ต่ออายุสิทธิ์การเข้าใช้แล้ว")) closeModal(); };
    $$("[data-h]", m).forEach(b => b.onclick = () => done({ extend_hours: Number(b.dataset.h) }));
    $("#x-go", m).onclick = () => done({ extend_hours: Number($("#x-n", m).value) * Number($("#x-u", m).value) });
    $("#x-unl", m).onclick = () => done({ unlimited: true });
}
function clientPanelsModal(id) {
    const c = S.clients.find(x => x.id === id);
    if (!c) return;
    const m = openModal(`${modalHead(`Panel ของ ${esc(c.username)}`)}
        <p class="muted" style="margin-top:0">ขณะนี้มี <b>${c.panels}</b> Panel · Panel ที่เพิ่มใหม่จะหมดอายุพร้อมสิทธิ์การเข้าใช้ หากลดจำนวน ระบบจะลบ Panel ตัวท้ายสุดออก (ต้องหยุดการทำงานก่อน และบัญชีจะยังคงอยู่)</p>
        <div class="btn-row"><div class="stepper"><button data-d="-1">${ic("minus")}</button><input id="cp-n" type="number" min="0" max="50" value="${c.panels}"><button data-d="1">${ic("plus")}</button></div>
        <button class="btn primary" id="cp-go">นำไปใช้</button></div>`);
    $$("[data-d]", m).forEach(b => b.onclick = () => { const i = $("#cp-n", m); i.value = Math.max(0, Math.min(50, Number(i.value) + Number(b.dataset.d))); });
    $("#cp-go", m).onclick = async () => { if (await patchClient(id, { panels: Number($("#cp-n", m).value) }, "อัปเดตจำนวน Panel แล้ว")) closeModal(); };
}
function clientPasswordModal(id) {
    const c = S.clients.find(x => x.id === id);
    if (!c) return;
    const m = openModal(`${modalHead(`รหัสผ่านใหม่สำหรับ ${esc(c.username)}`)}
        <div class="input-btn"><input id="np" value="${genPassword()}" minlength="8"><button class="btn" id="np-gen">${ic("refresh")}</button></div>
        <p class="hint">ผู้ใช้จะถูกออกจากระบบในทุกเซสชันที่เปิดอยู่</p>
        <div class="modal-foot"><button class="btn primary" id="np-go">บันทึก</button></div>`);
    $("#np-gen", m).onclick = () => { $("#np", m).value = genPassword(); };
    $("#np-go", m).onclick = async () => {
        const pwd = $("#np", m).value;
        if (await patchClient(id, { password: pwd }, "เปลี่ยนรหัสผ่านแล้ว")) {
            closeModal();
            credentialsModal({ username: c.username, password: pwd, panels: c.panels, expires_at: c.expires_at });
        }
    };
}

// ---------- Administrateurs ----------
function passwordModal({ userId = null, name = "" } = {}) {
    const self = !userId;
    const m = openModal(`${modalHead(self ? "เปลี่ยนรหัสผ่านของฉัน" : `รหัสผ่านของ ${esc(name)}`)}
        <form>${self ? `<label>รหัสผ่านปัจจุบัน<input name="current" type="password" required autocomplete="current-password"></label>` : ""}
            <label style="margin-top:12px">รหัสผ่านใหม่<input name="new" type="password" required minlength="8" autocomplete="new-password"></label>
            <div class="modal-foot"><button class="btn primary" type="submit">บันทึก</button></div></form>`);
    $("form", m).onsubmit = async e => {
        e.preventDefault();
        const f = e.target;
        const r = self ? await act(() => api("POST", "/api/auth/password", { current: f.current.value, new: f.new.value }), "เปลี่ยนรหัสผ่านแล้ว")
                       : await act(() => api("PATCH", `/api/users/${userId}`, { password: f.new.value }), "เปลี่ยนรหัสผ่านแล้ว");
        if (r !== undefined) closeModal();
    };
}

// ---------- copie ----------
/** navigator.clipboard n'existe qu'en https / localhost : en http:// (téléphone sur le réseau) on passe par execCommand. */
async function copyText(text) {
    try {
        if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
    } catch { /* repli ci-dessous */ }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    ta.remove();
    return ok;
}
/** Copie d'un texte que renvoie le serveur (identifiants : jamais présents dans la page). Safari (iPhone) n'accepte
 *  l'écriture du presse-papiers que pendant le toucher lui-même : elle commence donc tout de suite, avec la promesse du
 *  texte (ClipboardItem) ; ailleurs, ou si c'est refusé, copie habituelle une fois le texte arrivé, sinon fenêtre
 *  « คัดลอก ». `request` renvoie la promesse de { text, count, … } (undefined si erreur, déjà signalée par act) ;
 *  résultat : cette réponse, avec manual = true quand l'utilisateur doit copier lui-même. */
async function copyFromServer(request) {
    const pending = request();
    let copied = false;
    if (window.isSecureContext && navigator.clipboard?.write && typeof ClipboardItem === "function") {
        const blob = pending.then(r => r?.count ? new Blob([r.text], { type: "text/plain" }) : Promise.reject(new Error("vide")));
        blob.catch(() => {});           // rien à copier : pas d'erreur « non traitée », le refus est géré plus bas
        try { await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]); copied = true; }
        catch { /* refusé ou rien à copier : voir plus bas */ }
    }
    const r = await pending;
    if (!r?.count || copied) return r;
    if (await copyText(r.text)) return r;
    manualCopyModal(r.text);
    return { ...r, manual: true };
}
function manualCopyModal(text) {
    const m = openModal(`${modalHead("คัดลอก")}<p class="muted" style="margin-top:0">เบราว์เซอร์บล็อกการคัดลอกอัตโนมัติ: ข้อความถูกเลือกไว้แล้ว กรุณากดคัดลอกเอง</p>
        <textarea readonly style="min-height:${text.includes("\n") ? 160 : 50}px">${esc(text)}</textarea>`);
    const ta = $("textarea", m);
    ta.focus();
    ta.select();
}

// ---------- redistribution ----------
async function redistributeModal() {
    const panels = S.ov.panels;
    const unassigned = S.ov.unassigned.pending || 0;
    const m = openModal(`${modalHead(`กระจายบัญชีที่รอคิวใหม่`)}
        <p class="muted" style="margin-top:0">แต่ละ Panel จะมีจำนวนบัญชีที่ต้องเล่น (กำลังเล่น + รอคิว) เท่ากัน โดยต่างกันไม่เกิน 1
            บัญชีที่กำลังเล่น เสร็จสิ้น หรือล้มเหลวจะไม่ถูกย้าย และแต่ละ Panel จะคงบัญชีที่อยู่หัวคิวไว้</p>
        <fieldset class="fieldset"><legend>${ic("layers")}Panel ที่เกี่ยวข้อง</legend>
            <div class="check-grid">${panels.map(p => `<label class="check"><input type="checkbox" data-rp="${p.id}" checked>${esc(p.name)}</label>`).join("")}</div>
            ${unassigned ? `<label class="check" style="margin-top:12px"><input type="checkbox" id="rd-unassigned" checked>รวมบัญชีที่ยังไม่ได้กำหนด Panel ${fmtN(unassigned)} บัญชี</label>` : ""}
        </fieldset>
        <div id="rd-preview">${empty("clock", "กำลังคำนวณ…")}</div>
        <div class="modal-foot"><button class="btn" data-act="modal-close">ยกเลิก</button>
            <button class="btn primary" id="rd-apply" disabled>${ic("shuffle")}กระจายใหม่</button></div>`);
    const box = $("#rd-preview", m), apply = $("#rd-apply", m);
    const params = () => ({
        panel_ids: $$("[data-rp]", m).filter(c => c.checked).map(c => c.dataset.rp),
        include_unassigned: $("#rd-unassigned", m)?.checked ?? false,
    });
    const preview = async () => {
        const p = params();
        apply.disabled = true;
        if (!p.panel_ids.length) { box.innerHTML = empty("layers", "เลือกอย่างน้อยหนึ่ง Panel"); return; }
        const r = await act(() => api("POST", "/api/accounts/redistribute", { ...p, dry_run: true }));
        if (!r) return;
        const maxTotal = Math.max(1, ...r.panels.map(x => x.total_after));
        box.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Panel</th><th class="num">กำลังเล่น</th><th class="num">รอคิว</th><th class="num">รวม</th><th class="bar-col"></th></tr></thead><tbody>
            ${r.panels.map(x => {
                const d = x.pending_after - x.pending_before;
                return `<tr><td><b>${esc(x.name)}</b></td><td class="num">${fmtN(x.active)}</td>
                    <td class="num">${fmtN(x.pending_before)} → <b>${fmtN(x.pending_after)}</b> ${d ? `<span class="${d > 0 ? "pos" : "neg"}">(${d > 0 ? "+" : ""}${d})</span>` : ""}</td>
                    <td class="num"><b>${fmtN(x.total_after)}</b></td>
                    <td class="bar-col"><div class="pbar" style="margin:0"><span style="width:${Math.round(x.total_after / maxTotal * 100)}%"></span></div></td></tr>`;
            }).join("")}</tbody></table></div>
            <p class="muted" style="margin:12px 0 0">${r.moved ? `จะย้าย <b class="pos">${fmtN(r.moved)}</b> บัญชี${r.from_unassigned ? ` (ในจำนวนนี้ยังไม่ได้กำหนด Panel ${fmtN(r.from_unassigned)} บัญชี)` : ""}`
                : r.movable ? "สมดุลอยู่แล้ว: ไม่มีบัญชีที่ต้องย้าย" : "ไม่มีบัญชีที่รอคิวให้แบ่ง"}</p>`;
        apply.disabled = !r.moved;
    };
    m.addEventListener("change", preview);
    apply.onclick = async () => {
        apply.disabled = true;
        const r = await act(() => api("POST", "/api/accounts/redistribute", { ...params(), dry_run: false }), r => `กระจายใหม่ ${r.moved} บัญชีแล้ว`);
        if (r) { closeModal(); refreshAfter(); } else apply.disabled = false;
    };
    preview();
}

// ============================================================
// Actions (délégation de clics)
// ============================================================
const refreshAfter = () => { refreshOverview(); if (S.view === "accounts") VIEWS.accounts.load(true); refreshQueueModal(); };
async function refreshQueueModal() {
    const body = $(".modal .tab-body[data-pid]");
    if (body) await renderQueue(body, body.dataset.pid);
}
const accAction = (action, msg) => async d => { if (await act(() => api("POST", `/api/accounts/${d.id}/${action}`), msg) !== undefined) refreshAfter(); };
async function withSpinner(btn, fn) {
    const svg = btn.querySelector("svg");
    btn.disabled = true;
    svg?.classList.add("spin");
    try { return await fn(); } finally { btn.disabled = false; svg?.classList.remove("spin"); }
}

const ACTIONS = {
    "modal-close": () => closeModal(),
    "goto-import": () => switchView("import"),
    "acc-clear-filters": () => { S.accFilters = { panel: "all", state: "", rank: "", q: "" }; switchView("accounts"); },
    "srv-refresh": () => { VIEWS.server.load(); VIEWS.server.loadDiag(); },
    "diag-log": d => VIEWS.server.openLog(d.kind, d.q || ""),
    "copy": async (d, el) => {
        if (await copyText(d.copy)) {
            el.classList.add("copied");
            setTimeout(() => el.classList.remove("copied"), 1200);
            toast(`คัดลอกแล้ว: ${d.copy}`);
        } else manualCopyModal(d.copy);
    },
    "bulk-copy": async () => {
        const text = S.accounts.items.filter(a => S.selected.has(a.id)).map(a => a.game.account_id || a.login.uid).filter(Boolean).join("\n");
        if (!text) return toast("ไม่มี ID ให้คัดลอก", true);
        if (await copyText(text)) toast(`คัดลอก ${text.split("\n").length} ID แล้ว`);
        else manualCopyModal(text);
    },
    "sel-copy": async d => {
        // UID + mot de passe demandés au serveur seulement maintenant (jamais présents dans la page), dans l'ordre du tableau
        const ids = S.accounts.items.filter(a => S.selected.has(a.id)).map(a => a.id);
        if (!ids.length) return toast("ยังไม่ได้เลือกบัญชี", true);
        const r = await copyFromServer(() => act(() => api("POST", "/api/accounts/bulk", { action: "credentials", format: d.fmt || "guest", ids })));
        if (!r) return;
        if (!r.count) return toast("บัญชีที่เลือกไม่มี UID + รหัสผ่าน (ไม่ใช่บัญชี guest)", true);
        const what = d.fmt === "uid" ? "UID" : "บัญชี (UID + รหัสผ่าน)";
        if (!r.manual) toast(`คัดลอก ${fmtN(r.count)} ${what} แล้ว${r.skipped ? ` — ข้าม ${fmtN(r.skipped)} บัญชีที่ไม่ใช่ guest` : ""}`);
    },
    "copy-all": async () => {
        // tous les comptes de la liste (filtres Panel / état / แรงก์ / recherche de la page), aussi au-delà des lignes
        // affichées : le serveur refait la liste ; identifiants demandés seulement maintenant, comme sel-copy
        const f = S.accFilters;
        const r = await copyFromServer(() => act(() => api("POST", "/api/accounts/bulk",
            { action: "credentials", format: "guest", all: true, panel: f.panel, state: f.state, rank: f.rank, q: f.q })));
        if (!r) return;
        if (!r.count) return toast("ไม่มีบัญชี guest (UID + รหัสผ่าน) ในรายการนี้", true);
        if (!r.manual) toast(`คัดลอกทั้งหมด ${fmtN(r.count)} บัญชี (UID + รหัสผ่าน) แล้ว${r.skipped ? ` — ข้าม ${fmtN(r.skipped)} บัญชีที่ไม่ใช่ guest` : ""}`);
    },
    "sel-move": () => moveModal(),
    "sel-move-go": async () => {
        const r = await act(() => api("POST", "/api/accounts/bulk", { action: "move", ids: [...S.selected], panel_id: $("#mv-panel").value || null }),
            r => `ย้าย ${r.moved} บัญชีแล้ว${r.skipped_active ? ` (ข้ามบัญชีที่กำลังเล่น ${r.skipped_active} บัญชี)` : ""}`);
        if (r) { closeModal(); S.selected.clear(); refreshAfter(); }
    },
    "redistribute": () => redistributeModal(),
    "purge-all": async () => {
        const r = await act(() => api("POST", "/api/accounts/purge", { dry_run: true }));
        if (!r) return;
        if (!r.count) return toast("ไม่มีบัญชีให้ลบ");
        if (!await confirmBox(`ลบบัญชีทั้ง ${r.count} บัญชีของ ${spaceName()} ถาวรหรือไม่? บัญชีที่กำลังเล่นจะถูกหยุด และไม่สามารถย้อนกลับได้`, { danger: true, ok: `ลบ ${r.count} บัญชี` })) return;
        if (await act(() => api("POST", "/api/accounts/purge", {}), x => `ลบ ${x.deleted} บัญชีแล้ว`)) { S.selected.clear(); refreshAfter(); }
    },
    "panel-purge": async d => {
        const p = S.ov.panels.find(x => x.id === d.id);
        const n = p ? p.counts.total : 0;
        if (!n) return toast("Panel นี้ไม่มีบัญชี");
        if (!await confirmBox(`ล้าง “${panelName(d.id)}”: ลบบัญชีทั้ง ${n} บัญชีใน Panel นี้ถาวรหรือไม่?`, { danger: true, ok: "ล้าง Panel" })) return;
        if (await act(() => api("POST", `/api/panels/${d.id}/purge`), x => `ลบ ${x.deleted} บัญชีแล้ว`)) refreshAfter();
    },
    "client-view": async d => { await setScope(d.id); switchView("dashboard"); },
    "scope-home": async () => { await setScope("me"); },
    "scope-home-dash": async () => { await setScope("me"); switchView("dashboard"); },
    "goto": d => switchView(d.to),
    // liste longue (profil) : montrer / cacher les éléments au-delà des 10 premiers
    "cap-toggle": (d, el) => {
        const open = el.previousElementSibling?.classList.toggle("open");
        el.innerHTML = open ? `${ic("up")}แสดงน้อยลง` : `${ic("down")}แสดงทั้งหมด (${fmtN(Number(d.n))} รายการ)`;
    },
    // « ต่ออายุ » (แดชบอร์ด) : page แพ็กเกจ ouverte sur la prolongation du forfait de ce Panel
    "plan-renew": d => {
        VIEWS.store.wantRenew = d.id;
        if (S.view === "store") VIEWS.store.refresh(); else switchView("store");
    },
    "admin-refresh": (d, el) => withSpinner(el, () => VIEWS.admin.load()),
    "user-make-admin": async d => {
        const c = S.clients.find(x => x.id === d.id);
        if (!c || !await confirmBox(`เปลี่ยน ${c.username} เป็นผู้ดูแลระบบหรือไม่? เขาจะจัดการได้ทุกอย่าง และ ${c.panels} Panel กับ ${fmtN(c.accounts)} บัญชีของเขาจะย้ายเข้าพื้นที่ของผู้ดูแลระบบ (ต้องหยุด Panel ของเขาก่อน)`, { ok: "เปลี่ยนเป็นผู้ดูแลระบบ" })) return;
        if (await act(() => api("POST", `/api/users/${d.id}/role`, { role: "admin" }), `${c.username} เป็นผู้ดูแลระบบแล้ว`)) {
            if (S.scope === d.id) await setScope("me");
            await window.FF?.refreshMembers?.();
            refreshOverview();
        }
    },
    "user-make-user": async d => {
        if (!await confirmBox(`เปลี่ยน ${d.name} เป็นผู้ใช้ธรรมดาหรือไม่? เขาจะเห็นเฉพาะพื้นที่ของตัวเอง (ได้ Panel ใหม่ 1 อัน ไม่มีวันหมดอายุ) และต้องเข้าสู่ระบบใหม่`, { danger: true, ok: "เปลี่ยนเป็นผู้ใช้" })) return;
        if (await act(() => api("POST", `/api/users/${d.id}/role`, { role: "client" }), `${d.name} เป็นผู้ใช้ธรรมดาแล้ว`)) {
            await window.FF?.refreshMembers?.();
        }
    },
    "client-extend": d => {
        // สมาชิกแพ็กเกจ : le temps est dans le forfait de chaque Panel, pas dans l'accès entier
        const c = S.clients.find(x => x.id === d.id);
        if (c?.plan_managed && window.FF?.planModal) FF.planModal(c); else extendModal(d.id);
    },
    "client-panels": d => clientPanelsModal(d.id),
    "client-pass": d => clientPasswordModal(d.id),
    "client-toggle": async d => {
        const c = S.clients.find(x => x.id === d.id);
        if (c && !c.disabled && !await confirmBox(`ปิดการเข้าถึงของ ${c.username} หรือไม่? Panel ของผู้ใช้นี้จะถูกหยุด และจะเข้าสู่ระบบไม่ได้อีก`, { danger: true, ok: "ปิดการเข้าถึง" })) return;
        await patchClient(d.id, { disabled: !(c && c.disabled) }, c && c.disabled ? "เปิดการเข้าถึงอีกครั้งแล้ว" : "ปิดการเข้าถึงแล้ว");
    },
    "client-delete": async d => {
        const c = S.clients.find(x => x.id === d.id);
        if (!c || !await confirmBox(`ลบการเข้าถึงของ ${c.username} พร้อม ${c.panels} Panel และ ${c.accounts} บัญชีหรือไม่? ไม่สามารถย้อนกลับได้`, { danger: true, ok: "ลบ" })) return;
        if (await act(() => api("DELETE", `/api/clients/${d.id}`), "ลบการเข้าถึงแล้ว")) {
            if (S.scope === d.id) await setScope("me");
            await window.FF?.refreshMembers?.();
        }
    },
    "panel-filter": d => { S.panelFilter = d.f; lsSet("ffp.filter", d.f); VIEWS.dashboard.update(); },
    "dash-panels-all": () => { S.dashAllPanels = !S.dashAllPanels; VIEWS.dashboard.update(); },
    "dash-acc-all": d => { if (!S.dashOpen.delete(d.id)) S.dashOpen.add(d.id); VIEWS.dashboard.update(); },
    "toggle-cards": (d, el) => {
        S.showCards = !S.showCards;
        lsSet("ffp.cards", S.showCards);
        el.setAttribute("aria-pressed", S.showCards);
        VIEWS.dashboard.update();
    },
    "card-retry": (d, el) => withSpinner(el, () => loadCard(d.url, true)),
    "card-refresh": (d, el) => withSpinner(el, async () => {
        const url = $("#acc-card .gcard")?.dataset.card;
        if (url && await loadCard(url, true)) toast("รีเฟรชการ์ดแล้ว");
    }),
    "panel-refresh": (d, el) => withSpinner(el, async () => {
        const r = await act(() => api("POST", `/api/panels/${d.id}/refresh`),
            r => r.refreshed ? `ส่งคำขอรีเฟรช ${r.refreshed} บัญชีแล้ว` : "รีเฟรชข้อมูล Panel แล้ว");
        await new Promise(res => setTimeout(res, r && r.refreshed ? 1500 : 0));   // laisse le temps au relevé d'EXP
        await refreshOverview();
    }),
    "panel-start": async d => {
        if (window.FF?.confirmStart && !await FF.confirmStart()) return;      // คำเตือนก่อนเริ่ม (ตั้งค่าระบบ)
        if (await act(() => api("POST", `/api/panels/${d.id}/start`), "เริ่ม Panel แล้ว")) refreshOverview();
    },
    "panel-stop": async d => {
        if (!await confirmBox(`หยุด “${panelName(d.id)}” หรือไม่? บัญชีที่กำลังเล่นจะเล่นต่อเมื่อเริ่มครั้งถัดไป`, { danger: true, ok: "หยุด" })) return;
        if (await act(() => api("POST", `/api/panels/${d.id}/stop`), "หยุด Panel แล้ว")) refreshOverview();
    },
    "panel-open": d => panelModal(d.id),
    "panel-new": () => newPanelModal(),
    "panel-duplicate": async d => {
        const r = await act(() => api("POST", `/api/panels/${d.id}/duplicate`), x => `ทำสำเนา Panel แล้ว: “${x.name}”`);
        if (r) { closeModal(); refreshOverview(); }
    },
    "panel-delete": async d => {
        if (!await confirmBox(`ลบ “${panelName(d.id)}” หรือไม่? บัญชีใน Panel นี้จะยังอยู่ แต่จะไม่ได้กำหนด Panel`, { danger: true, ok: "ลบ" })) return;
        if (await act(() => api("DELETE", `/api/panels/${d.id}`), "ลบ Panel แล้ว")) refreshOverview();
    },
    "panel-reset": async d => {
        if (!await confirmBox("นำบัญชีที่เสร็จสิ้น ล้มเหลว หรือหยุดแล้วใน Panel นี้กลับไปรอคิวหรือไม่?")) return;
        if (await act(() => api("POST", `/api/panels/${d.id}/reset-queue`, {}), r => `นำ ${r.reset} บัญชีกลับไปรอคิวแล้ว`)) refreshAfter();
    },
    "panel-move": async d => {
        const ids = S.ov.panels.map(p => p.id);
        const i = ids.indexOf(d.id), j = i + Number(d.dir);
        if (j < 0 || j >= ids.length) return;
        [ids[i], ids[j]] = [ids[j], ids[i]];
        if (await act(() => api("POST", "/api/panels/reorder", { ids }))) refreshOverview();
    },
    "count-step": d => { const inp = $("#panel-count"); inp.value = Math.max(0, Math.min(100, Number(inp.value) + Number(d.d))); },
    "panels-count": async () => {
        const count = Number($("#panel-count").value);
        const cur = S.ov.panels.length;
        if (count === cur) return toast(`มี ${cur} Panel อยู่แล้ว`);
        if (count < cur && !await confirmBox(`ลบ Panel ${cur - count} รายการสุดท้ายหรือไม่? บัญชีใน Panel เหล่านั้นจะไม่ได้กำหนด Panel`, { danger: true, ok: "นำไปใช้" })) return;
        if (await act(() => api("POST", "/api/panels/count", { count }), r => `สร้าง ${r.created} Panel, ลบ ${r.removed} Panel`)) refreshOverview();
    },
    "queue-move": async d => {
        const body = $(".modal .tab-body[data-pid]");
        const ids = body._items.map(a => a.id);
        const i = ids.indexOf(d.id), j = i + Number(d.dir);
        if (j < 0 || j >= ids.length) return;
        [ids[i], ids[j]] = [ids[j], ids[i]];
        if (await act(() => api("POST", `/api/panels/${body.dataset.pid}/queue`, { ids }))) refreshQueueModal();
    },
    "acc-open": d => accountModal(d.id),
    "acc-stop": accAction("stop", "ส่งคำขอหยุดแล้ว"),
    "acc-skip": accAction("skip", "ข้ามบัญชีแล้ว"),
    "acc-restart": accAction("restart", "ส่งคำขอเริ่มใหม่แล้ว"),
    "acc-refresh": (d, el) => withSpinner(el, () => accAction("refresh", "ส่งคำขอรีเฟรชแล้ว")(d)),
    "acc-copy-login": async d => {
        // UID + mot de passe demandés au serveur seulement maintenant (jamais présents dans la page avant le clic)
        const r = await act(() => api("POST", `/api/accounts/${d.id}/credentials`));
        if (!r) return;
        if (await copyText(r.text)) toast("คัดลอกบัญชีแล้ว (UID + รหัสผ่าน)");
        else manualCopyModal(r.text);
    },
    "gc-create": (d, el) => VIEWS.create.create(el),
    "gc-copy": async d => {
        // compte créé (page « สร้างบัญชี ») : identifiants demandés au serveur seulement maintenant, comme acc-copy-login
        const r = await act(() => api("POST", `/api/guest-accounts/${d.id}/credentials`, { format: d.fmt || "guest" }));
        if (!r) return;
        if (await copyText(r.text)) toast(d.fmt === "uidpass" ? "คัดลอก UID:รหัสผ่าน แล้ว" : "คัดลอกบัญชีแล้ว (UID + รหัสผ่าน)");
        else manualCopyModal(r.text);
    },
    "acc-prioritize": accAction("prioritize", "ย้ายไปหัวคิวแล้ว"),
    "acc-reset": accAction("reset", "กลับไปรอคิวแล้ว"),
    "acc-delete": async d => {
        if (!await confirmBox("ลบบัญชีนี้ถาวรหรือไม่? ประวัติเซสชันจะยังถูกเก็บไว้", { danger: true, ok: "ลบ" })) return;
        if (await act(() => api("POST", "/api/accounts/bulk", { action: "delete", ids: [d.id] }), "ลบบัญชีแล้ว")) { closeModal(); refreshAfter(); }
    },
    "acc-label": async d => { await act(() => api("PATCH", `/api/accounts/${d.id}`, { label: $("#acc-label").value }), "บันทึกป้ายกำกับแล้ว"); },
    "bulk-move": async () => {
        const r = await act(() => api("POST", "/api/accounts/bulk", { action: "move", ids: [...S.selected], panel_id: $("#bulk-panel").value || null }),
            r => `ย้าย ${r.moved} บัญชีแล้ว${r.skipped_active ? ` (ข้ามบัญชีที่กำลังเล่น ${r.skipped_active} บัญชี)` : ""}`);
        if (r) { S.selected.clear(); refreshAfter(); }
    },
    "bulk-state": async d => {
        if (await act(() => api("POST", "/api/accounts/bulk", { action: "state", state: d.state, ids: [...S.selected] }), r => `แก้ไข ${r.updated} บัญชีแล้ว`)) { S.selected.clear(); refreshAfter(); }
    },
    "bulk-stop": async () => {
        if (await act(() => api("POST", "/api/accounts/bulk", { action: "stop", ids: [...S.selected] }), "ส่งคำขอหยุดแล้ว")) { S.selected.clear(); refreshAfter(); }
    },
    "bulk-delete": async () => {
        if (!await confirmBox(`ลบ ${S.selected.size} บัญชีถาวรหรือไม่?`, { danger: true, ok: "ลบ" })) return;
        if (await act(() => api("POST", "/api/accounts/bulk", { action: "delete", ids: [...S.selected] }), r => `ลบ ${r.deleted} บัญชีแล้ว`)) { S.selected.clear(); refreshAfter(); }
    },
    "bulk-clear": () => { S.selected.clear(); VIEWS.accounts.render(); },
    "import-run": () => VIEWS.import.run(),
    "eat-paste": () => VIEWS.import.eatPaste(),
    "eat-add": () => VIEWS.import.eatAdd(),
    "user-toggle": async d => {
        if (await act(() => api("PATCH", `/api/users/${d.id}`, { disabled: d.disabled !== "1" }), d.disabled === "1" ? "เปิดใช้งานแล้ว" : "ปิดใช้งานแล้ว")) window.FF?.refreshMembers?.();
    },
    "user-pass": d => passwordModal({ userId: d.id, name: d.name }),
    "user-delete": async d => {
        if (!await confirmBox(`ลบผู้ใช้ “${d.name}” หรือไม่?`, { danger: true, ok: "ลบ" })) return;
        if (await act(() => api("DELETE", `/api/users/${d.id}`), "ลบผู้ใช้แล้ว")) window.FF?.refreshMembers?.();
    },
};
document.addEventListener("click", e => {
    const el = e.target.closest("[data-act]");
    if (!el || el.disabled) return;
    const fn = ACTIONS[el.dataset.act];
    if (!fn) return;
    e.preventDefault();
    fn(el.dataset, el);
});

// ---------- Serveur (administrateur) : consommation et saturation ----------
const SRV_LEVEL = {
    ok: ["green", "ลื่นไหล", "เซิร์ฟเวอร์ทำงานทันโดยไม่หน่วง: ตอบสนองแมตช์และดึงค่า EXP ตรงเวลา"],
    warning: ["amber", "โหลดสูง", "เซิร์ฟเวอร์เริ่มหน่วง ควรหลีกเลี่ยงการเพิ่ม Panel หรือแมตช์"],
    critical: ["red", "โหลดเกิน", "เซิร์ฟเวอร์ทำงานไม่ทัน: ตอบสนองแมตช์ล่าช้า EXP เข้าล่าช้าหรือสูญหาย"],
};
const fmtRate = v => v >= 1000 ? `${nf1.format(v / 1000)} k` : nf.format(Math.round(v || 0));
const fmtBytes = v => v >= 1048576 ? `${nf1.format(v / 1048576)} MB` : v >= 1024 ? `${nf1.format(v / 1024)} KB` : `${nf.format(Math.round(v || 0))} B`;

/** Courbe SVG sans dépendance : aire + ligne, lignes de seuil optionnelles. Valeurs affichées hors SVG (texte net). */
function srvChart(points, key, { color = "var(--gold)", unit = "", max = null, lines = [], fmt = v => nf.format(Math.round(v)) } = {}) {
    const vals = points.map(p => Number(p[key]) || 0);
    if (vals.length < 2) return `<div class="srv-chart-empty">กำลังเก็บข้อมูล…</div>`;
    const top = Math.max(max || 0, ...vals, ...lines.map(l => l.v * 1.15), 1);
    const W = 600, H = 120, n = vals.length - 1;
    const xy = vals.map((v, i) => `${(i / n * W).toFixed(1)},${(H - v / top * H).toFixed(1)}`);
    const guides = lines.map(l => `<line x1="0" x2="${W}" y1="${(H - l.v / top * H).toFixed(1)}" y2="${(H - l.v / top * H).toFixed(1)}" class="srv-guide ${l.cls}"/>`).join("");
    const last = vals[vals.length - 1], peak = Math.max(...vals);
    return `<div class="srv-chart-vals"><span><b>${fmt(last)}</b> ${unit}</span><span class="faint">สูงสุด ${fmt(peak)} ${unit}</span></div>
        <svg class="srv-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="--c:${color}" aria-hidden="true">
            ${guides}
            <polygon points="0,${H} ${xy.join(" ")} ${W},${H}" class="srv-area"/>
            <polyline points="${xy.join(" ")}" class="srv-line"/>
        </svg>
        <div class="srv-chart-axis faint"><span>${points.length > 1 ? fmtTime(points[0].t) : ""}</span><span>${fmtTime(points[points.length - 1].t)}</span></div>`;
}

VIEWS.server = {
    span: "5m",
    actions() {
        return `<button class="btn icon ghost" data-act="srv-refresh" title="รีเฟรช">${ic("refresh")}</button>`;
    },
    mount(el) {
        el.innerHTML = `
            <div id="srv-banner"></div>
            <div class="kpis srv-kpis" id="srv-kpis"></div>
            <div class="section-head srv-head"><h2>แนวโน้ม</h2><span class="spacer"></span>
                <div class="seg" id="srv-span"><button data-s="5m">5 นาที</button><button data-s="1h">1 ชั่วโมง</button></div></div>
            <div class="srv-grid" id="srv-charts"></div>
            <div class="card diag-card" id="srv-diag">${empty("clock", "กำลังโหลดข้อมูลการตรวจหาข้อผิดพลาด…")}</div>
            <div class="srv-grid">
                <div class="card" id="srv-workers"></div>
                <div class="card" id="srv-udp"></div>
                <div class="card" id="srv-guard"></div>
                <div class="card" id="srv-sys"></div>
            </div>`;
        $$("#srv-span button", el).forEach(b => b.onclick = () => { this.span = b.dataset.s; this.load(); });
        clearInterval(S.srvTimer);
        this._diagAt = 0;
        S.srvTimer = setInterval(() => { if (S.view === "server" && !document.hidden) this.load(); else if (S.view !== "server") clearInterval(S.srvTimer); }, 2000);
        this.load();
    },
    async load() {
        let m;
        try { m = await api("GET", `/api/metrics?span=${this.span}`); }
        catch (e) { setHTML($("#srv-banner"), `<div class="notice">${ic("alert")}<span>ไม่สามารถโหลดข้อมูลการวัดได้: ${esc(e.message)}</span></div>`); return; }
        if (S.view !== "server" || !$("#srv-kpis")) return;
        this.render(m);
        if (Date.now() - (this._diagAt || 0) >= 5000) this.loadDiag();
    },
    /** ตรวจหาข้อผิดพลาด : journal de diagnostic (ffbot/diag.py), rechargé toutes les 5 s. */
    async loadDiag() {
        this._diagAt = Date.now();
        let d;
        try { d = await api("GET", "/api/admin/diagnostics?recent=30"); }
        catch (e) { setHTML($("#srv-diag"), `<div class="notice">${ic("alert")}<span>โหลดข้อมูลการตรวจหาข้อผิดพลาดไม่ได้: ${esc(e.message)}</span></div>`); return; }
        if (S.view !== "server" || !$("#srv-diag")) return;
        setHTML($("#srv-diag"), this.renderDiag(d));
    },
    renderDiag(d) {
        const live = d.live || {}, login = live.login || {}, slots = live.slots || {};
        const stateChips = Object.entries(live.states || {}).sort((a, b) => b[1] - a[1])
            .map(([k, n]) => `<span class="chip">${esc(L.run[k] || k)} <b>${fmtN(n)}</b></span>`).join("");
        const liveRow = `<div class="diag-live">
            <span class="chip">${ic("gamepad")}บัญชีที่ทำงาน <b>${fmtN(live.runners || 0)}</b></span>${stateChips}
            ${slots ? `<span class="chip">${ic("crosshair")}แมตช์ <b>${fmtN(slots.matches)}</b>${slots.capacity ? ` / ${fmtN(slots.capacity)}` : ""}</span>
            <span class="chip">กำลังหาแมตช์ <b>${fmtN(slots.searching)}</b></span>
            ${slots.starved ? `<span class="chip">รอแมตช์แรก <b>${fmtN(slots.starved)}</b></span>` : ""}` : ""}
            <span class="chip">${ic("key")}คิวเข้าสู่ระบบ <b>${fmtN(login.waiting || 0)}</b>${login.cooling_s ? ` · พัก ${fmtN(Math.round(login.cooling_s))} วิ (HTTP 429)` : ""}</span></div>`;
        const lastCell = p => `<div class="diag-last">${p.last_ctx ? `<b>${esc(p.last_ctx)}</b> · ` : ""}${esc(p.last_msg || "—")}
            <small class="faint"> ${fmtTime(p.last_ts)}</small></div>`;
        const problems = (d.problems || []).slice(0, 40);
        const probTable = problems.length ? `<div class="table-wrap srv-table"><table><thead><tr><th>ขั้นตอน</th><th>รหัส / ความหมาย</th>
                <th class="num">5 นาที</th><th class="num">1 ชม.</th><th class="num">ทั้งหมด</th><th>ล่าสุด</th></tr></thead><tbody>
            ${problems.map(p => `<tr><td>${esc(p.stage_label)}<div class="faint mono" style="font-size:11px">${esc(p.name)}</div></td>
                <td><span class="diag-code lv-${p.level}">${esc(p.code || "—")}</span><div class="sub">${esc(p.label || "")}</div></td>
                <td class="num">${p.m5 ? `<b>${fmtN(p.m5)}</b>` : "—"}</td><td class="num">${fmtN(p.h1)}</td><td class="num">${fmtN(p.total)}</td>
                <td>${lastCell(p)}</td></tr>`).join("")}
            </tbody></table></div>` : empty("check", "ยังไม่พบข้อผิดพลาดตั้งแต่เริ่มระบบ");
        const ends = d.match_end || [];
        const endTotal = ends.reduce((a, x) => a + x.h1, 0) || 1;
        const endTable = ends.length ? `<div class="table-wrap srv-table"><table><thead><tr><th>สาเหตุ</th><th class="num">5 นาที</th><th class="num">1 ชม.</th><th class="num">%</th><th class="num">ทั้งหมด</th></tr></thead><tbody>
            ${ends.map(x => `<tr class="${x.ok ? "diag-ok" : "diag-bad"}"><td>${x.ok ? "✔" : "✖"} ${esc(x.label || x.code)}<div class="diag-code">${esc(x.code)}</div></td>
                <td class="num">${fmtN(x.m5)}</td><td class="num">${fmtN(x.h1)}</td><td class="num">${nf1.format(x.h1 / endTotal * 100)}</td><td class="num">${fmtN(x.total)}</td></tr>`).join("")}
            </tbody></table></div>` : `<p class="hint">ยังไม่มีแมตช์ที่จบ</p>`;
        const ms = v => v >= 60000 ? `${nf1.format(v / 60000)} นาที` : v >= 1000 ? `${nf1.format(v / 1000)} วิ` : `${fmtN(v)} ms`;
        const timings = (d.timings || []).filter(t => t.count);
        const timeTable = timings.length ? `<div class="table-wrap srv-table"><table><thead><tr><th>ขั้นตอน</th><th class="num">ครั้ง</th><th class="num">ปกติ (p50)</th><th class="num">ช้า (p95)</th><th class="num">สูงสุด</th></tr></thead><tbody>
            ${timings.map(t => `<tr><td>${esc(t.stage_label)} <span class="faint mono" style="font-size:11px">${esc(t.name)}</span></td><td class="num">${fmtN(t.count)}</td>
                <td class="num">${ms(t.p50)}</td><td class="num">${ms(t.p95)}</td><td class="num">${ms(t.max)}</td></tr>`).join("")}
            </tbody></table></div>` : `<p class="hint">ยังไม่มีข้อมูล</p>`;
        const recent = (d.recent || []).slice(0, 30);
        const recentList = recent.length ? `<div class="diag-recent">${recent.map(r => `<div><time>${fmtTime(r.ts)}</time>
            <div><span class="lv-${r.level}"><b>${esc(r.stage)}</b> · ${esc(r.code || r.name)}</span> ${r.ctx ? `· ${esc(r.ctx)}` : ""}
            <small>${esc(r.label ? `${r.label} — ` : "")}${esc(r.msg || "")}</small></div></div>`).join("")}</div>` : empty("check", "ไม่มีคำเตือน");
        const c = d.counts || {};
        return `<div class="card-head"><h3>${ic("search")} ตรวจหาข้อผิดพลาด</h3>
                <span class="hint">${d.enabled ? `บันทึกทุกขั้นตอนที่ <span class="mono">${esc(d.dir)}</span> · ระดับ ${esc(d.level)}` : "ปิดการบันทึกไฟล์อยู่ (DEBUG_LOG=0)"}
                    · คำเตือน ${fmtN(c.warnings || 0)} · ข้อผิดพลาด ${fmtN(c.errors || 0)} ตั้งแต่ ${fmtTime(d.since)}</span>
                <span class="spacer"></span>
                ${d.enabled ? `<button class="btn sm" data-act="diag-log" data-kind="errors">${ic("file")}errors.log</button>
                <button class="btn sm ghost" data-act="diag-log" data-kind="debug">${ic("file")}debug.log</button>` : ""}</div>
            ${liveRow}
            <div class="diag-sec">ข้อผิดพลาดแยกตามขั้นตอน<small>เรียงตามจำนวนใน 1 ชั่วโมง · ช่อง “ล่าสุด” คือบัญชีและข้อความครั้งล่าสุด</small></div>
            ${probTable}
            <div class="diag-grid">
                <div><div class="diag-sec">สาเหตุที่แมตช์จบ<small>✔ จบปกติ · ✖ ล้มเหลว</small></div>${endTable}</div>
                <div><div class="diag-sec">เวลาที่ใช้ในแต่ละขั้นตอน<small>1 ชั่วโมงล่าสุด</small></div>${timeTable}</div>
            </div>
            <div class="diag-sec">คำเตือนและข้อผิดพลาดล่าสุด</div>${recentList}`;
    },
    async openLog(kind = "errors", q = "") {
        let d;
        try { d = await api("GET", `/api/admin/diagnostics/log?kind=${kind}&lines=${q ? 2000 : 400}&q=${encodeURIComponent(q)}`); }
        catch (e) { toast(e.message, true); return; }
        const lines = d.lines || [];
        const body = lines.length ? lines.map(l => {
            const cls = /\sERROR\s/.test(l) ? "e" : /\sWARN\s/.test(l) ? "w" : /^\s+\|/.test(l) ? "t" : "";
            return cls ? `<span class="${cls}">${esc(l)}</span>` : esc(l);
        }).join("\n") : (q ? `(ไม่พบ “${esc(q)}” ใน log ของวันนี้)` : "(ยังไม่มีบรรทัดในไฟล์ของวันนี้)");
        const opened = $(".log-tail");
        if (opened) closeModal(opened.closest(".modal-backdrop"));     // changement errors <-> debug : une seule fenêtre
        const switcher = `<span class="spacer"></span><div class="btn-row">
                <button class="btn sm ${kind === "errors" ? "primary" : ""}" data-act="diag-log" data-kind="errors" data-q="${esc(q)}">errors</button>
                <button class="btn sm ${kind === "debug" ? "primary" : ""}" data-act="diag-log" data-kind="debug" data-q="${esc(q)}">debug</button>
                <button class="btn sm ghost" data-act="diag-log" data-kind="${kind}" data-q="${esc(q)}" title="โหลดใหม่">${ic("refresh")}</button></div>`;
        const m = openModal(`${modalHead(`${ic("file", "lg")} ${kind === "debug" ? "debug" : "errors"} log · ${fmtN(lines.length)} บรรทัด${q ? "" : "ล่าสุด"}`, switcher)}
            <form class="input-btn" id="log-q" style="margin-bottom:8px"><input name="q" value="${esc(q)}" placeholder="ค้นหาใน log: UID / ID เกม / รหัสข้อผิดพลาด เช่น NET_SEM_TIMEOUT">
                <button class="btn">${ic("search")}ค้นหา</button></form>
            <p class="hint" style="margin-top:0">ไฟล์: <span class="mono">${esc(d.path || "—")}</span> · ส่งไฟล์นี้ให้ผู้ดูแลเพื่อช่วยหาสาเหตุได้</p>
            <pre class="log-tail">${body}</pre>`, { wide: true });
        $("#log-q", m).onsubmit = e => { e.preventDefault(); this.openLog(kind, e.target.q.value.trim()); };
        const pre = $(".log-tail", m);
        if (pre) pre.scrollTop = pre.scrollHeight;
    },
    render(m) {
        $$("#srv-span button").forEach(b => b.classList.toggle("active", b.dataset.s === this.span));
        const [color, label, text] = SRV_LEVEL[m.level] || SRV_LEVEL.ok;
        const u = m.udp || {}, g = u.guard || {}, r = m.rates || {};
        const guardTxt = g.active ? `<span class="pill amber"><i></i>ระบบป้องกันทำงาน: พักแมตช์ใหม่ไว้ก่อน</span>` : "";
        setHTML($("#srv-banner"), `<div class="banner srv-banner lvl-${color}">${ic(m.level === "ok" ? "check" : "alert")}
            <div><b>${label}</b><span>${text}</span></div><span class="spacer"></span>${guardTxt}
            <span class="pill ${color}"><i></i>หน่วง ${nf1.format(m.loop_lag_ms.avg)} ms</span></div>`);

        const apiFail = (r.api_timeouts || 0) + (r.api_errors || 0);
        const kpi = (icon, cls, v, l, s) => `<div class="kpi"><div class="kpi-ic ${cls}">${ic(icon)}</div><div><div class="v">${v}</div><div class="l">${l}</div>${s ? `<div class="s">${s}</div>` : ""}</div></div>`;
        const lagCls = m.level === "critical" ? "red" : m.level === "warning" ? "amber" : "green";
        setHTML($("#srv-kpis"), [
            kpi("zap", m.cpu_percent > 90 ? "red" : m.cpu_percent > 70 ? "amber" : "green", fmtPct(m.cpu_percent), "CPU โปรเซสหลัก", "% ของ 1 คอร์ · 100% = โหลดเกิน · worker ดูด้านล่าง"),
            kpi("clock", lagCls, `${nf1.format(m.loop_lag_ms.avg)} ms`, "ความหน่วงของเซิร์ฟเวอร์", `สูงสุด ${nf1.format(m.loop_lag_ms.max)} ms · ควรต่ำกว่า 100 ms`),
            kpi("database", "blue", m.memory_mb != null ? `${nf.format(Math.round(m.memory_mb))} MB` : "—", "หน่วยความจำ", "ที่เซิร์ฟเวอร์ใช้"),
            kpi("crosshair", "violet", fmtN(u.matches), "แมตช์ที่กำลังเล่น", g.server_max_matches ? `ขีดจำกัด ${fmtN(g.server_max_matches)}` : "ไม่มีขีดจำกัดตายตัว"),
            kpi("activity", "cyan", `${fmtRate(r.udp_packets)}/s`, "แพ็กเก็ตที่ได้รับ", `${fmtBytes(r.udp_bytes)}/s · แพ็กเก็ตควบคุม ${fmtRate(r.udp_control)}/s`),
            kpi("trend", apiFail ? "amber" : "green", `${nf1.format((r.api_ok || 0) * 60)}/นาที`, "การดึงค่า EXP ที่สำเร็จ", apiFail ? `ล้มเหลว ${nf1.format(apiFail * 60)}/นาที` : "ไม่มีรายการล้มเหลว"),
        ].join(""));

        const h = m.history || [];
        const card = (title, hint, body) => `<div class="card srv-card"><div class="card-head"><h3>${title}</h3><span class="hint">${hint}</span></div>${body}</div>`;
        setHTML($("#srv-charts"), [
            card("ความหน่วงของเซิร์ฟเวอร์", "ms · เกณฑ์ 100 / 250", srvChart(h, "lag", { color: "var(--amber)", unit: "ms", lines: [{ v: 100, cls: "warn" }, { v: 250, cls: "crit" }], fmt: v => nf1.format(v) })),
            card("CPU", "% ของ 1 คอร์", srvChart(h, "cpu", { color: "var(--gold)", unit: "%", max: 100, lines: [{ v: 100, cls: "crit" }] })),
            card("แมตช์ที่กำลังเล่น", "แมตช์ UDP ทั้งหมด", srvChart(h, "matches", { color: "var(--violet)" })),
            card("แพ็กเก็ตที่ได้รับ", "ต่อวินาที", srvChart(h, "udp_packets", { color: "var(--cyan)", unit: "/s", fmt: fmtRate })),
        ].join(""));

        const cmds = Object.entries(u.by_cmd || {});
        const totalCtl = cmds.reduce((a, [, n]) => a + n, 0) || 1;
        setHTML($("#srv-udp"), `<div class="card-head"><h3>ทราฟฟิกของแมตช์</h3><span class="hint">ตั้งแต่เริ่มระบบ</span></div>
            <div class="kv">
                <div><small>แพ็กเก็ตที่ได้รับ</small><span>${fmtN(u.packets)}</span></div>
                <div><small>ปริมาณข้อมูล</small><span>${fmtBytes(u.bytes)}</span></div>
                <div><small>แพ็กเก็ตควบคุม</small><span>${fmtN(u.control)}</span></div>
                <div><small>ตอบกลับโดยตรง</small><span>${fmtN(u.fast_replies)}</span></div>
                <div><small>สูญหาย (คิวเต็ม)</small><span class="${u.dropped ? "neg" : ""}">${fmtN(u.dropped)}</span></div>
                <div><small>ส่งไม่สำเร็จ (เช่น WinError 10055)</small><span class="${u.send_errors ? "neg" : ""}">${fmtN(u.send_errors || 0)}</span></div>
                <div><small>การถอดรหัส</small><span>${u.tea_native ? "เนทีฟ (C)" : "Python (ช้า)"}</span></div>
            </div>
            ${cmds.length ? `<div class="table-wrap srv-table"><table><thead><tr><th>คำสั่ง</th><th class="num">แพ็กเก็ต</th><th class="bar-col">สัดส่วน</th></tr></thead><tbody>
                ${cmds.map(([name, n]) => `<tr><td class="mono">${esc(name)}</td><td class="num">${fmtN(n)}</td>
                    <td class="bar-col"><div class="pbar small"><span style="width:${(n / totalCtl * 100).toFixed(1)}%"></span></div></td></tr>`).join("")}
                </tbody></table></div>` : `<p class="hint">ยังไม่มีแพ็กเก็ตควบคุม</p>`}`);

        setHTML($("#srv-guard"), `<div class="card-head"><h3>ระบบป้องกันการโหลดเกิน</h3>
                <span class="pill ${!g.enabled ? "" : g.active ? "amber" : "green"}"><i></i>${!g.enabled ? "ปิดอยู่" : g.active ? "ทำงานอยู่" : "สแตนด์บาย"}</span></div>
            <p class="hint srv-p">เมื่อเซิร์ฟเวอร์โหลดเกิน แมตช์<b>ใหม่</b>จะต้องรอ ส่วนแมตช์ที่กำลังเล่นจะเล่นต่อไป (ไม่มีการทิ้งแมตช์)
                <button type="button" class="linkish" data-act="bo-goto-set" data-cat="server">ตั้งค่าได้ที่ หลังบ้าน → ตั้งค่าระบบ → เซิร์ฟเวอร์</button></p>
            <div class="kv">
                <div><small>พักแมตช์เมื่อเกิน</small><span>${g.enabled ? `${fmtN(g.lag_ms)} ms` : "—"}</span></div>
                <div><small>ปล่อยเมื่อต่ำกว่า</small><span>${g.enabled ? `${fmtN(g.resume_ms)} ms` : "—"}</span></div>
                <div><small>ขีดจำกัดแมตช์</small><span>${g.server_max_matches ? fmtN(g.server_max_matches) : "ไม่มี"}</span></div>
                <div><small>แมตช์ + กำลังหาแมตช์</small><span>${fmtN(g.busy)}</span></div>
                <div><small>จำนวนครั้งที่ทำงาน</small><span>${fmtN(g.trips)}</span></div>
                <div><small>ทำงานตั้งแต่</small><span>${g.active && g.since ? fmtTime(g.since) : "—"}</span></div>
            </div>`);

        const workers = u.workers || [], alive = workers.filter(w => w.alive);
        setHTML($("#srv-workers"), `<div class="card-head"><h3>แมตช์ UDP แยกคอร์ (worker)</h3>
                <span class="pill ${alive.length ? "green" : ""}"><i></i>${alive.length ? `${alive.length} worker` : "ปิดอยู่"}</span></div>
            <p class="hint srv-p">${alive.length
                ? "แต่ละแมตช์เล่นใน worker ที่ว่างที่สุด แต่ละ worker ใช้ CPU คนละคอร์ เพิ่ม Panel ได้โดยระบบไม่ช้าลง · จำนวน worker กำหนดตอนเปิดเซิร์ฟเวอร์"
                : "ทุกแมตช์เล่นในโปรเซสหลัก (คอร์เดียว) · จำนวน worker กำหนดตอนเปิดเซิร์ฟเวอร์"} (<span class="mono">UDP_WORKERS</span> มีผลหลังรีสตาร์ต)</p>
            ${workers.length ? `<div class="table-wrap srv-table"><table><thead><tr><th>#</th><th>สถานะ</th><th class="num">แมตช์</th><th class="num">CPU</th><th class="num">หน่วง</th><th class="num">รวม</th></tr></thead><tbody>
                ${workers.map(w => `<tr><td class="mono">${w.idx + 1}${w.pid ? ` <span class="faint">PID ${w.pid}</span>` : ""}</td>
                    <td>${w.alive ? pill("ทำงาน", "green") : pill("เริ่มใหม่…", "amber")}${w.restarts ? ` <span class="faint">รีสตาร์ท ${w.restarts}</span>` : ""}</td>
                    <td class="num">${fmtN(w.matches)}</td><td class="num">${fmtPct(w.cpu)}</td>
                    <td class="num">${nf1.format(w.lag_ms)} ms</td><td class="num">${fmtN(w.total)}</td></tr>`).join("")}
                </tbody></table></div>` : ""}`);

        const sys = m.system || {};
        setHTML($("#srv-sys"), `<div class="card-head"><h3>ระบบ</h3></div>
            <div class="kv">
                <div><small>ออนไลน์มาแล้ว</small><span>${fmtDur(m.uptime)}</span></div>
                <div><small>แพลตฟอร์ม</small><span>${esc(sys.platform)}</span></div>
                <div><small>Python</small><span>${esc(sys.python)} · ${esc(sys.event_loop)}</span></div>
                <div><small>คอร์</small><span>${fmtN(sys.cpu_count)} (ใช้ ${fmtN(1 + alive.length)})</span></div>
                <div><small>Panel ที่ทำงานอยู่</small><span>${fmtN(m.panels_running)}</span></div>
                <div><small>บัญชีที่กำลังเล่น</small><span>${fmtN(m.runners)}</span></div>
                <div><small>เบราว์เซอร์ที่เชื่อมต่อ</small><span>${fmtN(m.live_clients)}</span></div>
                <div><small>การดึงค่า EXP</small><span>สำเร็จ ${fmtN(m.game_api?.ok)} · ล้มเหลว ${fmtN((m.game_api?.timeouts || 0) + (m.game_api?.errors || 0))}</span></div>
            </div>`);
    },
};

// ============================================================
// Navigation, temps réel, démarrage
// ============================================================
/** Barre latérale groupée (bureau / rail tablette) et barre du bas mobile : 4 destinations + « เมนู » (le reste). */
/** Menu de l'espace en cours : หน้าบ้าน (งานเลเวล, ร้านค้า ; un administrateur a en plus l'entrée « หลังบ้าน ») ou
 *  หลังบ้าน (pages d'administration seulement, puis « กลับหน้าบ้าน »). */
function buildNav() {
    const admin = inAdminArea();
    S.navArea = admin ? "admin" : "front";
    // หลังบ้าน : ses onglets (ภาพรวม, สมาชิก…) comme entrées du menu = [vue, libellé, court, icône, accès, groupe, onglet]
    const boTabs = admin && typeof BO_TABS !== "undefined" ? BO_TABS.map(([k, l, i]) => ["backoffice", l, l, i, "admin", "bo", k]) : [];
    const staff = admin ? ADMIN_AREA.filter(v => v !== "backoffice").map(v => NAV.find(n => n[0] === v)).filter(n => n && navAllowed(n)) : [];
    const items = admin ? [...boTabs, ...staff] : NAV.filter(n => n[5] && n[5] !== "staff" && navAllowed(n));
    const navBtn = ([v, label, short, icon, , , tab]) => {
        const text = v === "backoffice" && !tab ? short : label;      // « หลังบ้าน » dans le menu, titre complet dans l'en-tête
        return `<button class="nav-item" data-view="${v}"${tab ? ` data-bo-tab="${tab}"` : ""} title="${esc(text)}">${ic(icon, "lg")}<span>${text}</span><span class="count" data-count="${tab ? `bo-${tab}` : v}"></span></button>`;
    };
    const groups = admin ? [["หลังบ้าน", boTabs], [NAV_GROUPS.staff, staff]]
        : Object.entries(NAV_GROUPS).filter(([g]) => g !== "staff").map(([g, title]) => [title, items.filter(n => n[5] === g)]);
    $("#nav").innerHTML = groups.map(([title, list]) => list.length
        ? `<div class="nav-group"><div class="nav-group-label">${title}</div>${list.map(navBtn).join("")}</div>` : "").join("")
        + (!isAdmin() ? "" : admin
            ? `<div class="nav-group nav-switch"><button class="nav-item" data-view="dashboard" title="กลับหน้าบ้าน">${ic("grid", "lg")}<span>กลับหน้าบ้าน</span></button></div>`
            : `<div class="nav-group nav-switch"><div class="nav-group-label">${NAV_GROUPS.staff}</div><button class="nav-item" data-view="backoffice" title="หลังบ้าน">${ic("settings", "lg")}<span>หลังบ้าน</span></button></div>`);
    // ordinateur, หน้าบ้าน : les mêmes pages en barre horizontale en haut (la barre latérale est masquée, voir CSS)
    $("#top-nav").innerHTML = admin ? "" : items.map(([v, label, , icon]) => `<button class="nav-item" data-view="${v}" title="${esc(label)}">${ic(icon)}<span>${label}</span><span class="count" data-count="${v}"></span></button>`).join("")
        + (isAdmin() ? `<button class="nav-item" data-view="backoffice" title="หลังบ้าน">${ic("settings")}<span>หลังบ้าน</span></button>` : "");
    $("#app-view").classList.toggle("front-top", !admin);
    const first = admin ? ["home", "members", "topups", "settings"].map(k => boTabs.find(n => n[6] === k)).filter(Boolean)
        : (BOTTOM_FIRST[isAdmin() ? "admin" : isClient() ? "client" : ""] || items.slice(0, 4).map(n => n[0]))
            .map(v => items.find(n => n[0] === v)).filter(Boolean).slice(0, 4);
    const rest = items.filter(n => !first.includes(n));
    S.moreItems = rest;
    // bouton rond du centre : la page des forfaits, au milieu des autres destinations ; « เมนู » : le reste, le profil
    // et la sortie (feuille du bas)
    const cta = first.find(n => n[0] === BOTTOM_CTA);
    const side = first.filter(n => n !== cta);
    const slots = side.map(([v, , short, icon, , , tab]) => `<button type="button" data-view="${v}"${tab ? ` data-bo-tab="${tab}"` : ""}>${ic(icon)}<span>${short}</span>${tab ? `<b class="bn-count" data-count="bo-${tab}"></b>` : ""}</button>`);
    if (cta) slots.splice(Math.ceil(slots.length / 2), 0, `<div class="bn-cta"><button type="button" data-view="${cta[0]}" aria-label="ซื้อหรือต่ออายุแพ็กเกจ" title="ซื้อหรือต่ออายุแพ็กเกจ">${ic("plus")}</button></div>`);
    slots.push(`<button type="button" data-more aria-haspopup="dialog">${ic("menu")}<span>เมนู</span></button>`);
    const bar = $("#bottom-nav");
    bar.innerHTML = slots.join("");
    bar.style.setProperty("--n", String(slots.length));
    // membre sans forfait : une seule page (les forfaits), pas de barre ; หลังบ้าน : pas la barre de หน้าบ้าน (téléphone :
    // tiroir + speed dial, FF.adminNav)
    bar.hidden = admin || !side.length;
    $("#app-view").classList.toggle("admin-area", admin);
    window.FF?.adminNav?.(admin);
    if (!buildNav._bound) {
        buildNav._bound = true;
        [$("#nav"), $("#bottom-nav"), $("#top-nav")].forEach(nav => nav.addEventListener("click", e => {
            if (e.target.closest("[data-more]")) { window.FF?.openMore?.(); return; }
            const b = e.target.closest("[data-view]");
            if (b?.dataset.boTab) openBackofficeTab(b.dataset.boTab);      // onglet de « หลังบ้าน »
            else if (b) switchView(b.dataset.view);
        }));
    }
}
function updateNavCounts() {
    const t = S.ov?.totals;
    if (!t) return;
    const set = (v, txt) => $$(`[data-count="${v}"]`).forEach(el => { el.textContent = txt; });     // menu latéral et barre du haut
    set("panels", t.panels_running ? `${t.panels_running}/${t.panels}` : t.panels);
    set("accounts", t.active_accounts ? fmtN(t.active_accounts) : "");
}
function switchView(view) {
    if (view === "access") { lsSet("ffp.botab", "members"); view = "backoffice"; }     // ancienne page « ผู้ใช้ »
    const navItem = NAV.find(n => n[0] === view);
    if (!VIEWS[view] || !navItem || !navAllowed(navItem)) view = homeView();
    const area = inAdminArea(view) ? "admin" : "front";
    S.view = view;
    if (S.navArea && S.navArea !== area) buildNav();     // หน้าบ้าน <-> หลังบ้าน : le menu change d'espace
    history.replaceState(null, "", `#${view}`);
    $$("[data-view]").forEach(b => { if (b.tagName === "BUTTON") b.classList.toggle("active", b.dataset.view === view); });
    // vue rangée dans « เมนู » (mobile) : le bouton เมนู s'allume
    $("#bottom-nav [data-more]")?.classList.toggle("active", (S.moreItems || []).some(n => n[0] === view));
    window.FF?.closeMenus?.();
    const nav = NAV.find(n => n[0] === view);
    $("#page-title").innerHTML = `<span class="t-long">${nav[1]}</span><span class="t-short">${nav[2]}</span>`;
    $("#top-actions").innerHTML = VIEWS[view].actions ? VIEWS[view].actions() : "";
    renderScopeBar();
    $$("#main .view").forEach(sec => {
        const on = sec.dataset.view === view;
        sec.hidden = !on;
        if (on) VIEWS[view].mount(sec);
        else sec.innerHTML = "";
    });
    window.scrollTo(0, 0);
}

function applyOverview(ov) {
    S.ov = ov;
    S.clockOffset = ov.server_time - Date.now() / 1000;
}
function onTick() {
    const view = VIEWS[S.view];
    const sec = $(`#main .view[data-view="${S.view}"]`);
    if (view && view.update && sec) view.update(sec);
    updateAccountLive();
    updatePanelLive();
    updateNavCounts();
}
async function refreshOverview() {
    const ov = await act(() => api("GET", "/api/overview"));
    if (ov) { applyOverview(ov); onTick(); }
}

function setLive(on) {
    ["#live-status", "#live-status-m"].forEach(sel => {
        const el = $(sel);
        el.className = "live " + (on ? "on" : "off") + (sel.endsWith("-m") ? " mobile-only" : "");
        const span = $("span", el);
        if (span) span.textContent = on ? "เรียลไทม์" : "ขาดการเชื่อมต่อ กำลังเชื่อมต่อใหม่…";
        el.title = on ? "เรียลไทม์" : "ขาดการเชื่อมต่อ";
    });
}
function connectWS() {
    if (S.ws) return;
    const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/ws?owner=${encodeURIComponent(S.scope || "me")}`);
    S.ws = ws;
    ws.onopen = () => setLive(true);
    ws.onmessage = e => {
        const msg = JSON.parse(e.data);
        if (msg.type === "expired") { showLogin(msg.message); return; }
        if (msg.type === "maintenance") { window.FF?.showMaintenance?.(); return; }
        if (msg.overview.scope !== (isAdmin() ? S.scope : msg.overview.scope)) return;   // réponse d'un espace précédent
        applyOverview(msg.overview);
        onTick();
    };
    ws.onclose = () => {
        S.ws = null;
        setLive(false);
        if (!S.me || S.maint) return;
        clearTimeout(S.wsRetry);
        S.wsRetry = setTimeout(async () => { try { await api("GET", "/api/auth/me"); connectWS(); } catch { /* login affiché */ } }, 2500);
    };
}

function hideBoot() { $("#boot").hidden = true; $("#boot-msg").hidden = true; }
/** Interface chargée. Moteur des bots en redémarrage (503 engine_down) : écran de chargement avec le message, nouvel
 *  essai toutes les 3 s (la session reste ouverte, rien à refaire). */
async function loadApp() {
    for (;;) {
        try { return showApp(await api("GET", "/api/bootstrap")); }
        catch (err) {
            if (!err.engineDown) throw err;
            const msg = $("#boot-msg");
            msg.textContent = err.message;
            msg.hidden = false;
            $("#boot").hidden = false;
            await new Promise(r => setTimeout(r, 3000));
        }
    }
}
function showLogin(message = "") {
    S.me = null;
    $("#login-error").textContent = message || "";
    if (S.ws) { S.ws.onclose = null; S.ws.close(); S.ws = null; }
    $("#modal-root").innerHTML = "";
    window.FF?.closeMenus?.();
    $("#app-view").hidden = true;
    $("#login-view").hidden = false;
    window.FF?.onLogin?.();          // écran de connexion / inscription (app-shop.js)
    hideBoot();
}
function showApp(data) {
    S.me = data.me;
    S.meta = data.meta;
    S.site = data.site || S.site || {};
    S.clients = data.clients || [];
    // « ปิดอัพเดทระบบ » : un membre ne voit que la page de fermeture (avec sa barre de profil) ; l'équipe, tout
    S.maint = false;
    $("#app-view").classList.remove("maint");
    $("#maint-view").hidden = true;
    if (S.site.maint_enabled && isClient() && window.FF?.showMaintenance) { FF.showMaintenance(); return; }
    if (!isAdmin() || !S.clients.some(c => c.id === S.scope)) S.scope = "me";   // utilisateur supprimé ou plus ouvert
    applyOverview(data.overview);
    $("#login-view").hidden = true;
    $("#app-view").hidden = false;
    hideBoot();
    if (isAdmin() && data.overview.scope !== S.scope) refreshOverview();
    buildNav();
    window.FF?.onApp?.();            // bouton du profil, nom du site (app-shop.js)
    connectWS();
    switchView(location.hash.slice(1) || homeView());
    updateNavCounts();
}

$("#login-form").onsubmit = async e => {
    e.preventDefault();
    const f = e.target;
    $("#login-error").textContent = "";
    if (!f.username.value.trim() || !f.password.value) { $("#login-error").textContent = "กรอกชื่อผู้ใช้และรหัสผ่าน"; return; }
    // « ยืนยันว่าไม่ใช่หุ่นยนต์ » (app-shop.js) : null = pas demandé, "" = pas encore validé
    const captcha = window.FF?.captchaToken?.("login");
    if (captcha === "") { $("#login-error").textContent = "กรุณายืนยันว่าไม่ใช่หุ่นยนต์"; return; }
    f.classList.add("busy");
    try {
        await api("POST", "/api/auth/login", { username: f.username.value.trim(), password: f.password.value, ...(captcha ? { captcha } : {}) });
        f.password.value = "";
        await loadApp();
    } catch (err) { $("#login-error").textContent = err.message; window.FF?.captchaReset?.("login"); }
    finally { f.classList.remove("busy"); }
};
async function logout() {
    await act(() => api("POST", "/api/auth/logout"));
    showLogin();
}

// ---------- thème (sombre par défaut ; appliqué avant l'affichage par index.html) ----------
function applyTheme(theme) {
    const dark = theme !== "light";
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    $("#meta-theme")?.setAttribute("content", dark ? "#030712" : "#ffffff");
    // bouton à côté du profil (Flowbite : soleil en sombre, lune en clair = le thème vers lequel on passe)
    const btn = $("#theme-btn");
    if (btn) {
        const label = dark ? "เปลี่ยนเป็นธีมสว่าง" : "เปลี่ยนเป็นธีมมืด";
        btn.innerHTML = ic(dark ? "sun" : "moon");
        btn.title = label;
        btn.setAttribute("aria-label", label);
    }
}
function toggleTheme() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    lsSet("ffp.theme", next);
    applyTheme(next);
}
applyTheme(document.documentElement.dataset.theme);
$("#theme-btn")?.addEventListener("click", toggleTheme);
setInterval(() => updateTimers(), 1000);

(async function boot() {
    try { await loadApp(); }
    catch { showLogin(); }
})();
