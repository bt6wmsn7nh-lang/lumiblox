/* Lumiblox top-bar profile (next to Download) + dropdown menu.
   Signed in: avatar + username + Plus icon; click opens
   Account / Transactions / Lumiblox Plus / Library / Settings /
   Sign out. Signed out: a Sign in button in the same spot.
   There is no Account link in the top bar anymore.
   Uses the same browser session the account page saves
   (lumibloxAccount49) and reads the public profile. Passwords
   are never touched here. (c) Jeffery. */
(function () {
"use strict";
var API_KEY = "AIzaSyDW9ldFmSiKIUZBcLt_BX79cXw9KwrkpgM"; /* public project key, same as account page */
var PROJECT = "blox-b273c";
var OWNER_UID = "EXv0LjIOjJXGydYtXxMyJLDYda42";
var STORE_KEY = "lumibloxAccount49";
var CACHE_KEY = "lumibloxProfileCache1";

function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
  return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function color(v, def) { return /^#[0-9a-fA-F]{3,8}$/.test(String(v || "")) ? v : def; }
function plusIcon() {
  return '<span class="plus-icon" role="img" aria-label="Lumiblox Plus" title="Lumiblox Plus">' +
    '<img src="assets/logo.svg" alt=""><b>+</b></span>';
}
/* v2.5.54: owner tag is the Blox logo icon only (Jeffery) — no
   visible words; tooltip/aria carry "Owner". */
function ownerIcon() {
  return '<span class="owner-icon" role="img" aria-label="Owner" title="Owner"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g transform="rotate(12 12 12)"><rect x="3" y="3" width="18" height="18" rx="4" fill="#fff" stroke="#cfd6e4"/><rect x="8.5" y="8.5" width="7" height="7" rx="1.8" fill="#0a0f1e"/></g></svg></span>';
}
function avatarHtml(c) {
  c = c || {};
  return '<span class="lb-mini-avatar" aria-hidden="true">' +
    '<i class="hd" style="background:' + color(c.head, "#f5cd30") + '"></i>' +
    '<i class="to" style="background:' + color(c.torso, "#0b7fd4") + '"></i>' +
    '<i class="al" style="background:' + color(c.arms, "#f5cd30") + '"></i>' +
    '<i class="ar" style="background:' + color(c.arms, "#f5cd30") + '"></i>' +
    '<i class="ll" style="background:' + color(c.legs, "#a4bd47") + '"></i>' +
    '<i class="lr" style="background:' + color(c.legs, "#a4bd47") + '"></i></span>';
}
function session() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY) || "null"); }
  catch (e) { return null; }
}
function cache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || "null"); }
  catch (e) { return null; }
}
function saveCache(p) {
  try {
    if (p) localStorage.setItem(CACHE_KEY, JSON.stringify(p));
    else localStorage.removeItem(CACHE_KEY);
  } catch (e) {}
}
function plusActive(p, uid) {
  var plus = (p && p.lumibloxPlus && typeof p.lumibloxPlus === "object") ? p.lumibloxPlus : {};
  var paid = uid !== OWNER_UID || (Array.isArray(p && p.spendLog) &&
    p.spendLog.some(function (e) { return e && /Lumiblox Plus/.test(String(e.name || "")); }));
  return paid && plus.active === true &&
    typeof plus.renewsAt === "number" && plus.renewsAt > Date.now();
}

/* Firestore REST decode (same shapes as the account page). */
function dec(v) {
  if (!v || typeof v !== "object") return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue === true;
  if ("arrayValue" in v) return ((v.arrayValue && v.arrayValue.values) || []).map(dec);
  if ("mapValue" in v) { var o = {}, f = (v.mapValue && v.mapValue.fields) || {};
    for (var k in f) o[k] = dec(f[k]); return o; }
  return null;
}

var wrap = null;
function mount() {
  var right = document.querySelector(".topbar .topright");
  if (!right || document.getElementById("lb-profile")) return;
  wrap = document.createElement("div");
  wrap.className = "lb-profile-wrap";
  wrap.id = "lb-profile";
  /* Profile sits right next to the Download button. */
  var dl = right.querySelector(".dlbtn");
  if (dl) right.insertBefore(wrap, dl); else right.appendChild(wrap);
  render();
}

function render() {
  if (!wrap) return;
  var s = session();
  if (!s || !s.refreshToken || !s.uid) {
    saveCache(null);
    wrap.innerHTML = '<a class="lb-signin" href="account.html">Sign in</a>';
    return;
  }
  var c = cache();
  var known = c && c.uid === s.uid ? c : null;
  var name = known && known.username ? known.username : "Account";
  var colors = known ? known.colors : null;
  var plus = !!(known && known.plus);
  var owner = s.uid === OWNER_UID;
  var coins = known && typeof known.coins === "number" && isFinite(known.coins)
    ? Math.max(0, Math.min(999999999, Math.floor(known.coins))) : null;
  wrap.innerHTML =
    '<button class="lb-profile-btn" id="lb-profile-btn" type="button" ' +
      'aria-haspopup="menu" aria-expanded="false" aria-label="Your profile menu">' +
      avatarHtml(colors) +
      '<span class="lb-profile-name">' + esc(name) + "</span>" +
      (owner ? ownerIcon() : "") +
      (plus ? plusIcon() : "") +
      '<span class="lb-profile-caret" aria-hidden="true">▾</span></button>' +
    '<div class="lb-menu" id="lb-menu" role="menu" hidden>' +
      '<div class="lb-menu-head">' + avatarHtml(colors) +
        '<div class="lb-menu-who"><b>' + esc(name) + (owner ? " " + ownerIcon() : "") + (plus ? " " + plusIcon() : "") + "</b>" +
        "<small>" + esc(s.email || "") + "</small>" +
        (coins !== null ? '<small class="lb-menu-coins">' + coins + " Coins</small>" : "") +
        "</div></div>" +
      '<a role="menuitem" href="account.html"><span class="lb-menu-ico">👤</span>Account</a>' +
      '<a role="menuitem" href="account.html#transactions"><span class="lb-menu-ico">🧾</span>Transactions</a>' +
      '<a role="menuitem" href="account.html#plus-manage"><span class="lb-menu-ico">✦</span>Lumiblox Plus</a>' +
      '<a role="menuitem" href="account.html#library"><span class="lb-menu-ico">🎮</span>Library</a>' +
      '<a role="menuitem" href="account.html#edit-profile"><span class="lb-menu-ico">⚙️</span>Settings</a>' +
      "<hr>" +
      '<button role="menuitem" class="lb-signout" id="lb-signout" type="button">' +
        '<span class="lb-menu-ico">↩</span>Sign out</button>' +
    "</div>";
  var btn = document.getElementById("lb-profile-btn");
  var menu = document.getElementById("lb-menu");
  btn.addEventListener("click", function (e) {
    e.stopPropagation();
    setOpen(menu.hidden);
  });
  menu.addEventListener("click", function (e) { e.stopPropagation(); });
  document.getElementById("lb-signout").addEventListener("click", signOut);
}
function setOpen(open) {
  var btn = document.getElementById("lb-profile-btn");
  var menu = document.getElementById("lb-menu");
  if (!btn || !menu) return;
  menu.hidden = !open;
  btn.setAttribute("aria-expanded", open ? "true" : "false");
}
document.addEventListener("click", function () { setOpen(false); });
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") setOpen(false);
});

function signOut() {
  try { localStorage.removeItem(STORE_KEY); } catch (e) {}
  saveCache(null);
  if (/account\.html$/.test(location.pathname)) location.href = "account.html";
  else render();
}

function refreshProfile() {
  var s = session();
  if (!s || !s.refreshToken || !s.uid) return;
  fetch("https://securetoken.googleapis.com/v1/token?key=" + API_KEY, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(s.refreshToken)
  }).then(function (r) { return r.json(); }).then(function (j) {
    if (!j || !j.id_token) throw new Error("session");
    if (j.refresh_token && j.refresh_token !== s.refreshToken) {
      s.refreshToken = j.refresh_token;
      try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch (e) {}
    }
    return fetch("https://firestore.googleapis.com/v1/projects/" + PROJECT +
      "/databases/(default)/documents/profiles/" + encodeURIComponent(s.uid),
      { headers: { Authorization: "Bearer " + j.id_token } });
  }).then(function (r) { return r.ok ? r.json() : null; }).then(function (doc) {
    if (!doc) return;
    var p = {}, f = doc.fields || {};
    for (var k in f) p[k] = dec(f[k]);
    saveCache({
      uid: s.uid,
      username: typeof p.username === "string" && p.username ? p.username : "Blox player",
      colors: (p.colors && typeof p.colors === "object") ? p.colors : null,
      plus: plusActive(p, s.uid),
      coins: typeof p.coins === "number" && isFinite(p.coins)
        ? Math.max(0, Math.min(999999999, Math.floor(p.coins))) : 0
    });
    var wasOpen = !(document.getElementById("lb-menu") || { hidden: true }).hidden;
    render();
    if (wasOpen) setOpen(true);
  }).catch(function () { /* keep cached profile; account page handles errors */ });
}

/* Stay in sync if the account page signs out / clears a bad
   session, or another tab signs in or out. */
var lastUid = (session() || {}).uid || "";
setInterval(function () {
  var uid = (session() || {}).uid || "";
  if (uid !== lastUid) { lastUid = uid; render(); refreshProfile(); }
}, 1000);
window.addEventListener("storage", function () {
  lastUid = (session() || {}).uid || ""; render(); refreshProfile();
});

if (document.readyState === "loading")
  document.addEventListener("DOMContentLoaded", function () { mount(); refreshProfile(); });
else { mount(); refreshProfile(); }

/* Test hook (same pattern as the account page). */
window.__lumibloxProfileTest = { render: render, mount: mount, signOut: signOut,
  plusActive: plusActive };
})();
