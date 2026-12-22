/* Lumiblox account page (v2.5.54) — owner Blox-logo tag, email-first 2FA, separate tab views,
   everything changeable, corrupt-number repair. (c) Jeffery.
   Same Firebase account as Blox / Lumilox / the launcher
   (project blox-b273c) over the public Firebase REST APIs.
   The password is sent once to the sign-in service, cleared from
   the form, and never stored, shown or logged. The session kept
   in this browser is the refresh token (like the Firebase SDK
   itself keeps), so Refresh/sign-out work without re-typing. */
(function () {
"use strict";
var API_KEY = "AIzaSyDW9ldFmSiKIUZBcLt_BX79cXw9KwrkpgM"; /* public project key, same as the Blox page */
var PROJECT = "blox-b273c";
var OWNER_UID = "EXv0LjIOjJXGydYtXxMyJLDYda42";
var STORE_KEY = "lumibloxAccount49";
var GAMES = {
 "bloxnite-ch2s2": ["Bloxnite: Top Secret", 250], "bloxnite": ["Bloxnite", 150],
 "summit-legends-arena": ["Summit Legends Arena", 100], "emberfall-online": ["Emberfall Online", 100],
 "astra-frontier": ["Astra Frontier", 75], "breakout-zone": ["Breakout Zone", 75],
 "tumble-beans": ["Tumble Beans", 0], "valor-arena": ["Valor Arena", 0],
 "star-dungeon": ["Star Dungeon", 0], "apex-drift": ["Apex Drift", 0],
 "realm-racers": ["Realm Racers", 0], "dungeon-delvers": ["Dungeon Delvers", 0],
 "mech-league": ["Mech League", 0], "pirate-tides": ["Pirate Tides", 0],
 "zombie-outbreak": ["Zombie Outbreak", 0], "exile-realms": ["Exile Realms", 0],
 "turbo-rocket-cars": ["Turbo Rocket Cars", 0], "driftbreath": ["Driftbreath", 0],
 "deadbound-rails": ["Deadbound Rails", 0], "lumicode": ["Lumicode", 0]
};
function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
  return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function showErr(id, msg) { var e = $(id); if (!e) return; e.hidden = !msg; e.textContent = msg || ""; }

/* Firestore REST value decoding (only the shapes profiles use). */
function dec(v) {
  if (!v || typeof v !== "object") return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue === true;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return Date.parse(v.timestampValue) || 0;
  if ("arrayValue" in v) return ((v.arrayValue && v.arrayValue.values) || []).map(dec);
  if ("mapValue" in v) { var o = {}, f = (v.mapValue && v.mapValue.fields) || {};
    for (var k in f) o[k] = dec(f[k]); return o; }
  return null;
}
function decDoc(doc) { var o = {}, f = (doc && doc.fields) || {};
  for (var k in f) o[k] = dec(f[k]); return o; }


/* v2.5.51 corrupt-number repair: a profile field can come back as a
   huge float (e.g. coins 6.501458707140651e+37). Number.isInteger()
   is true for it and String() gives e-notation, which Firestore
   rejects as an int64 ("Invalid value integer_value ...e+37").
   Every encoder clamps integers to the JS safe range and never
   emits e-notation; coins/Plus/spendLog are rebuilt clean on
   read/write instead of copying the raw stored map back. */
var SAFE_INT51 = 9007199254740991; /* Number.MAX_SAFE_INTEGER */
var PLUS_THEMES51 = ["violet", "gold", "ocean", "rose", "mint"];
function safeInt51(v) { var n = Number(v); if (!isFinite(n)) return null;
  n = Math.trunc(n); return Math.max(-SAFE_INT51, Math.min(SAFE_INT51, n)); }
function cleanCoins51(v) { var n = Number(v); if (!isFinite(n)) return 0;
  return Math.max(0, Math.min(999999999, Math.floor(n))); }
function plausibleTs51(v) { var n = Number(v); if (!isFinite(n)) return 0;
  n = Math.floor(n);
  return (n >= 1577836800000 && n < 4102444800000) ? n : 0; } /* 2020..2100 */
function cleanPlus51(raw) {
  var p = (raw && typeof raw === "object" && !Array.isArray(raw)) ? raw : {};
  var hue = Number(p.profileHue);
  var out = { active: p.active === true, cancelled: p.cancelled === true,
    startedAt: plausibleTs51(p.startedAt), renewsAt: plausibleTs51(p.renewsAt),
    lastGrantAt: plausibleTs51(p.lastGrantAt),
    theme: PLUS_THEMES51.indexOf(p.theme) >= 0 ? p.theme : "violet",
    profileHue: isFinite(hue) ? Math.max(0, Math.min(359, Math.floor(hue))) : 262 };
  /* Active but the renew date is corrupt/missing: repair it to a
     month from now instead of locking Plus saving forever. */
  if (out.active && !out.renewsAt) out.renewsAt = Date.now() + 30 * 864e5;
  return out;
}
function cleanSpendLog51(raw, cap) {
  if (!Array.isArray(raw)) return [];
  var out = [];
  for (var i = 0; i < raw.length && out.length < (cap || 500); i++) {
    var e = raw[i]; if (!e || typeof e !== "object") continue;
    var price = Number(e.price);
    out.push({ name: String(e.name || "Coins").slice(0, 120),
      price: isFinite(price) ? Math.max(0, Math.min(1000000000, Math.floor(price))) : 0,
      at: plausibleTs51(e.at) });
  }
  return out;
}

function plusState(p, uid) {
  var plus = cleanPlus51(p && p.lumibloxPlus);
  var renewsAt = plus.renewsAt;
  /* Owner pays for Plus too: a free owner record with no Plus
     charge in the spend log is not active (same rule as launcher). */
  var paid = uid !== OWNER_UID ||
    cleanSpendLog51(p && p.spendLog).some(function (e) { return /Lumiblox Plus/.test(e.name); });
  return { active: paid && plus.active === true && renewsAt > Date.now(),
    renewsAt: renewsAt, cancelled: plus.cancelled === true,
    theme: plus.theme, profileHue: plus.profileHue };
}
function plusIcon() {
  return '<span class="plus-icon" role="img" aria-label="Lumiblox Plus" title="Lumiblox Plus">' +
    '<img src="assets/logo.svg" alt=""><b>+</b></span>';
}
/* v2.5.54: owner tag is the Blox logo icon only (Jeffery) — no
   visible words; tooltip/aria carry "Owner". */
function ownerIcon() {
  return '<span class="owner-icon" role="img" aria-label="Owner" title="Owner"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g transform="rotate(12 12 12)"><rect x="3" y="3" width="18" height="18" rx="4" fill="#fff" stroke="#cfd6e4"/><rect x="8.5" y="8.5" width="7" height="7" rx="1.8" fill="#0a0f1e"/></g></svg></span>';
}
function color(v, def) { return /^#[0-9a-fA-F]{3,8}$/.test(String(v || "")) ? v : def; }
var STATE50={profile:null,priv:null,privLoaded:false,recovery:null,idToken:"",securityUnlocked:false,pendingSecret:""};
function msg(id,text,bad){var e=$(id);if(!e)return;e.textContent=text||"";e.classList.toggle("bad",!!bad);}
function enc(v){
 if(v===null||v===undefined)return{nullValue:null};
 if(typeof v==="string")return{stringValue:v};
 if(typeof v==="boolean")return{booleanValue:v};
 if(typeof v==="number"){if(!isFinite(v))return{nullValue:null};
  return Number.isInteger(v)?{integerValue:String(safeInt51(v))}:{doubleValue:v};}
 if(Array.isArray(v))return{arrayValue:{values:v.map(enc)}};
 var f={};Object.keys(v).forEach(function(k){f[k]=enc(v[k]);});return{mapValue:{fields:f}};
}
function docUrl(coll){return "https://firestore.googleapis.com/v1/projects/"+PROJECT+"/databases/(default)/documents/"+coll+"/"+encodeURIComponent(session.uid);}
function getDoc(coll){return fetch(docUrl(coll),{headers:{Authorization:"Bearer "+STATE50.idToken}}).then(function(r){
 if(r.status===404)return{};return r.json().then(function(j){if(!r.ok)throw new Error("load "+r.status);return decDoc(j);});});}
function patchDoc(coll,fields){
 fields=Object.assign({},fields);
 if(coll==="profiles"){
  if("coins" in fields)fields.coins=cleanCoins51(fields.coins);
  if("lumibloxPlus" in fields)fields.lumibloxPlus=cleanPlus51(fields.lumibloxPlus);
  if("spendLog" in fields)fields.spendLog=cleanSpendLog51(fields.spendLog,500);
 }
 var mask=Object.keys(fields).map(function(k){return "updateMask.fieldPaths="+encodeURIComponent(k);}).join("&");
 var body={fields:{}};Object.keys(fields).forEach(function(k){body.fields[k]=enc(fields[k]);});
 return fetch(docUrl(coll)+"?"+mask,{method:"PATCH",headers:{Authorization:"Bearer "+STATE50.idToken,"Content-Type":"application/json"},body:JSON.stringify(body)})
 .then(function(r){return r.json().catch(function(){return{};}).then(function(j){if(!r.ok)throw new Error((j.error&&j.error.message)||("save "+r.status));return j;});});
}
function deleteDoc(coll){return fetch(docUrl(coll),{method:"DELETE",headers:{Authorization:"Bearer "+STATE50.idToken}}).then(function(r){if(!r.ok&&r.status!==404)throw new Error("delete "+r.status);});}
function addMonths(ts,n){var d=new Date(ts),day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);var last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();d.setDate(Math.min(day,last));return d.getTime();}
function totpOn(){return !!(STATE50.priv&&STATE50.priv.totpEnabled&&STATE50.priv.totpSecret);}
function email2faOn(){return !!(STATE50.priv&&STATE50.priv.email2faEnabled);}
function smsPhone52(){return String((STATE50.priv&&STATE50.priv.smsPhone)||"");}
function any2faOn(){return totpOn()||email2faOn();}
function requireSecondFactor52(code){
 if(!STATE50.privLoaded)return Promise.reject(new Error("Security settings have not loaded yet — refresh and try again."));
 if(totpOn())return requireTotp(code);
 if(email2faOn()&&!STATE50.securityUnlocked)return Promise.reject(new Error("Unlock security settings with the email link first — this change requires 2FA."));
 return Promise.resolve(true);
}
/* Email 2FA: Firebase itself emails a sign-in link (sendOobCode
   EMAIL_SIGNIN) — a real email from the auth service, no code is
   invented or shown here. Opening the link returns with oobCode;
   signInWithEmailLink proves control of the inbox. */
function sendEmailLink52(){
 if(!session||!session.email)return Promise.reject(new Error("Sign in first."));
 try{localStorage.setItem("lumibloxEmail2fa52",session.email);}catch(e){}
 var cont=location.origin+location.pathname+"#security";
 return fetch("https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key="+API_KEY,{method:"POST",headers:{"Content-Type":"application/json"},
  body:JSON.stringify({requestType:"EMAIL_SIGNIN",email:session.email,continueUrl:cont,canHandleCodeInApp:true})})
 .then(function(r){return r.json().catch(function(){return{};}).then(function(j){
  if(!r.ok)throw new Error("Email link could not be sent ("+((j.error&&j.error.message)||r.status)+"). The site domain may need adding to Firebase authorized domains.");
  return true;});});
}
/* v2.5.53 email-first: when the lock screen opens and email 2FA is
   on, automatically email the sign-in link (once per lock episode,
   2-minute resend cooldown so reloads cannot spam the inbox). */
function maybeAutoSendEmail53(){
 if(!email2faOn()||STATE50.securityUnlocked||STATE50.emailAutoSent53)return;
 if(!session||!session.email)return;
 var last=0;try{last=Number(localStorage.getItem("lumibloxEmail2faSent53")||0);}catch(e){}
 if(Date.now()-last<120000){STATE50.emailAutoSent53=true;
  msg("msg-unlock-email","📧 A sign-in link was already emailed to "+session.email+" — check your inbox (and spam), or resend below.");
  $("btn-unlock-email").textContent="📧 Resend sign-in link";return;}
 STATE50.emailAutoSent53=true;
 msg("msg-unlock-email","📧 Sending a sign-in link to "+session.email+"…");
 sendEmailLink52().then(function(){
  try{localStorage.setItem("lumibloxEmail2faSent53",String(Date.now()));}catch(e){}
  msg("msg-unlock-email","✅ Sign-in link emailed to "+session.email+" — open it to unlock. Check spam if you don't see it.");
  $("btn-unlock-email").textContent="📧 Resend sign-in link";})
 .catch(function(err){STATE50.emailAutoSent53=false;msg("msg-unlock-email",err.message,true);});
}
function handleEmailLinkReturn52(){
 var q=new URLSearchParams(location.search);
 if(q.get("mode")!=="signIn"||!q.get("oobCode"))return false;
 var email="";try{email=localStorage.getItem("lumibloxEmail2fa52")||(session&&session.email)||"";}catch(e){}
 if(!email)return false;
 fetch("https://identitytoolkit.googleapis.com/v1/accounts:signInWithEmailLink?key="+API_KEY,{method:"POST",headers:{"Content-Type":"application/json"},
  body:JSON.stringify({email:email,oobCode:q.get("oobCode")})})
 .then(function(r){return r.json().then(function(j){if(!r.ok||!j.idToken)throw new Error("link failed");return j;});})
 .then(function(j){
  if(session&&j.localId!==session.uid)throw new Error("That link was for a different account.");
  saveSession({uid:j.localId,email:j.email||email,refreshToken:j.refreshToken});
  STATE50.securityUnlocked=true;
  try{history.replaceState(null,"",location.pathname+"#security");}catch(e){}
  return loadAccount(j.idToken).then(function(){showView52("security");
   msg("msg-unlock-email","✅ Email verified — security settings unlocked.");});
 }).catch(function(){showErr("acct-err","That email sign-in link did not work — it may have expired. Sign in and send a new one.");});
 return true;
}
/* v2.5.52 tab views: one account section at a time. */
var VIEW_ALIAS52={"":"overview",overview:"overview",profile:"profile","edit-profile":"profile",
 privacy:"privacy",plus:"plus","plus-manage":"plus",library:"library",transactions:"transactions",
 recovery:"recovery",security:"security",danger:"danger"};
function showView52(name){
 var view=VIEW_ALIAS52[name]||"overview";
 document.querySelectorAll(".acct-view").forEach(function(el){
  el.hidden=el.getAttribute("data-view")!==view;});
 document.querySelectorAll(".acct-nav a").forEach(function(a){
  var on=a.getAttribute("data-view")===view;
  a.classList.toggle("active",on);a.setAttribute("aria-selected",on?"true":"false");});
 if(view==="security")maybeAutoSendEmail53();
 return view;
}
function viewFromHash52(){return showView52(String(location.hash||"").replace(/^#/,""));}
window.addEventListener("hashchange",viewFromHash52);
var B32="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function b32enc(bytes){var out="",bits=0,val=0;for(var i=0;i<bytes.length;i++){val=(val<<8)|bytes[i];bits+=8;while(bits>=5){out+=B32[(val>>>(bits-5))&31];bits-=5;}}if(bits>0)out+=B32[(val<<(5-bits))&31];return out;}
function b32dec(secret){var clean=String(secret||"").toUpperCase().replace(/[\s\-=]/g,""),out=[],bits=0,val=0;
 for(var i=0;i<clean.length;i++){var idx=B32.indexOf(clean[i]);if(idx<0)return null;val=(val<<5)|idx;bits+=5;if(bits>=8){out.push((val>>>(bits-8))&255);bits-=8;}}return new Uint8Array(out);}
function totpCode(secret,timeMs){var key=b32dec(secret);if(!key||!key.length||!crypto.subtle)return Promise.resolve(null);
 var counter=Math.floor(timeMs/30000),buf=new ArrayBuffer(8),dv=new DataView(buf);
 dv.setUint32(0,Math.floor(counter/4294967296));dv.setUint32(4,counter>>>0);
 return crypto.subtle.importKey("raw",key,{name:"HMAC",hash:"SHA-1"},false,["sign"]).then(function(k){return crypto.subtle.sign("HMAC",k,buf);})
 .then(function(sig){var b=new Uint8Array(sig),o=b[19]&15;var n=((b[o]&127)<<24)|((b[o+1]&255)<<16)|((b[o+2]&255)<<8)|(b[o+3]&255);
  return String(n%1000000).padStart(6,"0");}).catch(function(){return null;});}
function verifyTotp(secret,code){code=String(code||"").replace(/\D/g,"");if(code.length!==6)return Promise.resolve(false);
 var now=Date.now();return Promise.all([totpCode(secret,now-30000),totpCode(secret,now),totpCode(secret,now+30000)])
 .then(function(codes){return codes.indexOf(code)>=0;});}
function requireTotp(code){
 if(!STATE50.privLoaded)return Promise.reject(new Error("Security settings have not loaded yet — refresh and try again."));
 if(!totpOn())return Promise.resolve(true);
 return verifyTotp(STATE50.priv.totpSecret,code).then(function(ok){
  if(!ok)throw new Error("Enter a current 6-digit authenticator code — this change requires 2FA.");return true;});
}
function reauth(password){
 if(!password)return Promise.reject(new Error("Enter your current password."));
 return fetch("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key="+API_KEY,{method:"POST",headers:{"Content-Type":"application/json"},
  body:JSON.stringify({email:session.email,password:password,returnSecureToken:true})})
 .then(function(r){return r.json().then(function(j){if(!r.ok||!j.idToken)throw new Error(authError((j.error&&j.error.message)||""));
  STATE50.idToken=j.idToken;session.refreshToken=j.refreshToken||session.refreshToken;saveSession(session);return j;});});
}
function sha256Hex(text){return crypto.subtle.digest("SHA-256",new TextEncoder().encode(text)).then(function(buf){
 return Array.from(new Uint8Array(buf)).map(function(b){return b.toString(16).padStart(2,"0");}).join("");});}
function usernameTaken(name){
 return fetch("https://firestore.googleapis.com/v1/projects/"+PROJECT+"/databases/(default)/documents:runQuery",{method:"POST",
  headers:{Authorization:"Bearer "+STATE50.idToken,"Content-Type":"application/json"},
  body:JSON.stringify({structuredQuery:{from:[{collectionId:"profiles"}],where:{fieldFilter:{field:{fieldPath:"username"},op:"EQUAL",value:{stringValue:name}}},limit:1}})})
 .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error("username check failed");
  return Array.isArray(j)&&j.some(function(x){return x.document&&!/profiles\//.test("")&&x.document.name.split("/").pop()!==session.uid;});});});
}


function render(profile, email, uid) {
  var p = profile || {}; STATE50.profile=p;
  var name = typeof p.username === "string" && p.username ? p.username : "Blox player";
  var plus = plusState(p, uid);
  var c = (p.colors && typeof p.colors === "object") ? p.colors : {};
  $("acct-avatar").innerHTML =
    '<i class="hd" style="background:' + color(c.head, "#f5cd30") + '"></i>' +
    '<i class="to" style="background:' + color(c.torso, "#0b7fd4") + '"></i>' +
    '<i class="al" style="background:' + color(c.arms, "#f5cd30") + '"></i>' +
    '<i class="ar" style="background:' + color(c.arms, "#f5cd30") + '"></i>' +
    '<i class="ll" style="background:' + color(c.legs, "#a4bd47") + '"></i>' +
    '<i class="lr" style="background:' + color(c.legs, "#a4bd47") + '"></i>';
  $("acct-name").innerHTML = esc(name) + (uid === OWNER_UID ? " " + ownerIcon() : "") + (plus.active ? " " + plusIcon() : "");
  $("acct-email-show").textContent = email || "";
  $("acct-badges").innerHTML = ""; /* owner tag is the Blox logo beside the name (v2.5.54) */
  $("acct-coins").textContent = cleanCoins51(p.coins).toLocaleString("en-US") + " Coins";
  $("acct-friends").textContent = Array.isArray(p.friends) ? String(p.friends.length) : "0";
  var when = plus.renewsAt ? new Date(plus.renewsAt).toLocaleDateString() : "";
  $("acct-plus").innerHTML = plus.active
    ? '<p class="acct-plus-on">' + plusIcon() + " Active</p><p class=\"acct-note\">" +
      (plus.cancelled ? "Active until " + esc(when) + ", then stops. No more charges."
        : "Renews " + esc(when) + " for 1,000 Coins (+100 monthly grant).") +
      " 25% off launcher games, free private-server lobbies, extra customization.</p>"
    : '<p class="acct-plus-off">Not subscribed</p><p class="acct-note">' +
      "1,000 Coins/month: +100 Coins monthly grant, 25% off launcher games, " +
      "free private-server lobbies, extra customization and the Plus icon by your username. " +
      "The owner pays for Plus too.</p>";
  var owned = Array.isArray(p.ownedLauncherGames) ? p.ownedLauncherGames.filter(function (x) { return typeof x === "string"; }) : [];
  $("acct-library").innerHTML = owned.length ? owned.map(function (id) {
      var g = GAMES[id] || [id, 0];
      return '<div class="acct-row"><span><b>' + esc(g[0]) + "</b>" +
        (g[1] ? "<small>Premium · " + g[1] + " Coins</small>" : "<small>Free</small>") +
        '</span><span><span class="acct-owned">OWNED</span> <button class="acct-remove" type="button" data-remove-game="'+esc(id)+'">Remove</button></span></div>';
    }).join("")
    : '<p class="acct-empty">No premium launcher games owned yet — free games are in the launcher Store.</p>';
  var tx = cleanSpendLog51(p.spendLog, 100);
  $("acct-tx").innerHTML = tx.length ? tx.map(function (t) {
      var at = t.at ? new Date(t.at).toLocaleString() : "";
      return '<div class="acct-row"><span><b>' + esc(t.name) + "</b>" +
        (at ? "<small>" + esc(at) + "</small>" : "") + '</span>' +
        '<span class="acct-price">-' + esc(t.price.toLocaleString("en-US")) + " Coins</span></div>";
    }).join("")
    : '<p class="acct-empty">No transactions yet — buying a launcher game or Lumiblox Plus will show up here.</p>';
  fillForms50(p,plus); viewFromHash52(); $("acct-signin").hidden = true;
  $("acct-main").hidden = false;
}
function showSignIn() { $("acct-main").hidden = true; $("acct-signin").hidden = false; }

var session = null;
try { session = JSON.parse(localStorage.getItem(STORE_KEY) || "null"); } catch (e) { session = null; }
function saveSession(s) { session = s;
  try { if (s) localStorage.setItem(STORE_KEY, JSON.stringify(s));
        else localStorage.removeItem(STORE_KEY); } catch (e) {} }

function fetchProfile(uid, idToken) {
  return fetch("https://firestore.googleapis.com/v1/projects/" + PROJECT +
      "/databases/(default)/documents/profiles/" + encodeURIComponent(uid),
      { headers: { Authorization: "Bearer " + idToken } })
    .then(function (r) { if (!r.ok) throw new Error("profile " + r.status); return r.json(); })
    .then(decDoc);
}
function loadAccount(idToken) {
  STATE50.idToken=idToken;
  return fetchProfile(session.uid, idToken).then(function (profile) {
    return Promise.all([
      getDoc("accountPrivate98").then(function(d){STATE50.priv=d||{};STATE50.privLoaded=true;}).catch(function(){STATE50.priv=null;STATE50.privLoaded=false;}),
      getDoc("recovery90").then(function(d){STATE50.recovery=d||{};}).catch(function(){STATE50.recovery=null;})
    ]).then(function(){ showErr("acct-err2", ""); render(profile, session.email, session.uid); });
  });
}
function refreshSession() {
  if (!session || !session.refreshToken) return Promise.reject(new Error("no session"));
  return fetch("https://securetoken.googleapis.com/v1/token?key=" + API_KEY, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(session.refreshToken)
  }).then(function (r) { return r.json().then(function (j) {
      if (!r.ok || !j.id_token) throw new Error("refresh failed");
      session.refreshToken = j.refresh_token || session.refreshToken;
      session.uid = j.user_id || session.uid; saveSession(session);
      return j.id_token; }); });
}
function authError(code) {
  if (/INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND/.test(code))
    return "That email or password is not right. Check both and try again.";
  if (/TOO_MANY_ATTEMPTS/.test(code)) return "Too many tries — wait a bit, then sign in again.";
  if (/USER_DISABLED/.test(code)) return "This account is disabled.";
  if (/INVALID_EMAIL/.test(code)) return "That email does not look right.";
  return "Sign-in failed. Check your connection and try again.";
}

$("acct-form").addEventListener("submit", function (e) {
  e.preventDefault();
  var email = $("acct-email").value.trim(), pass = $("acct-pass").value;
  var btn = $("acct-submit"); btn.disabled = true; btn.textContent = "Signing in…";
  showErr("acct-err", "");
  fetch("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + API_KEY, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email, password: pass, returnSecureToken: true })
  }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
  .then(function (res) {
    $("acct-pass").value = ""; /* never keep the password around */
    if (!res.ok || !res.j.idToken) throw new Error((res.j.error && res.j.error.message) || "sign-in failed");
    saveSession({ uid: res.j.localId, email: res.j.email || email, refreshToken: res.j.refreshToken });
    return loadAccount(res.j.idToken);
  }).catch(function (err) {
    $("acct-pass").value = "";
    showErr("acct-err", authError(String(err && err.message || err)));
  }).then(function () { btn.disabled = false; btn.textContent = "Sign in"; });
});
$("acct-signout").addEventListener("click", function () { saveSession(null); showSignIn(); });
$("acct-refresh").addEventListener("click", function () {
  refreshSession().then(loadAccount).catch(function () {
    saveSession(null); showSignIn();
    showErr("acct-err", "Your saved sign-in expired — sign in again."); });
});

/* ---- v2.5.50 editable account ---- */
function setVal(id,v){var e=$(id);if(e)e.value=v==null?"":v;}
function fillForms50(p,plus){
 var c=(p.colors&&typeof p.colors==="object")?p.colors:{};
 setVal("f-username",p.username||"");setVal("f-bio",p.bio||"");
 setVal("f-head",color(c.head,"#f5cd30"));setVal("f-torso",color(c.torso,"#0b7fd4"));
 setVal("f-arms",color(c.arms,"#f5cd30"));setVal("f-legs",color(c.legs,"#a4bd47"));
 setVal("f-profile-bg",color(p.profileBg78,"#7c5cff"));setVal("f-theme",p.theme70==="dark"?"dark":"light");
 var rawPlus=cleanPlus51(p.lumibloxPlus);
 setVal("f-plus-theme",rawPlus.theme);setVal("f-profile-hue",rawPlus.profileHue);
 setVal("f-msg-from",p.msgFrom||"everyone");setVal("f-friend-req",p.friendReqFrom||"everyone");
 var np=(p.notifPrefs70&&typeof p.notifPrefs70==="object")?p.notifPrefs70:{};
 $("f-notif-friends").checked=np.friendRequests!==false;$("f-notif-trades").checked=np.tradeOffers!==false;$("f-notif-daily").checked=np.dailyReward!==false;
 var priv=STATE50.priv||{};
 setVal("f-first",priv.firstName||"");setVal("f-last",priv.lastName||"");
 setVal("f-recovery-email",priv.recoveryEmail||priv.recoveryEmail88||"");setVal("f-sec-q",priv.securityQuestion||"");
 var nameUntil=Math.max(plausibleTs51(p.usernameChangedAt88),plausibleTs51(priv.displayNameChangedAt));
 $("username-cooldown").textContent=nameUntil&&nameUntil+14*864e5>Date.now()?
  "Username changes are once every 2 weeks — next change "+new Date(nameUntil+14*864e5).toLocaleDateString()+".":
  "Username changes are once every 2 weeks. Letters, numbers, spaces and _ only.";
 var emailUntil=plausibleTs51(priv.emailChangedAt)?addMonths(plausibleTs51(priv.emailChangedAt),3):0;
 $("email-cooldown").textContent=emailUntil&&emailUntil>Date.now()?
  "Email changes are once every 3 months — next change "+new Date(emailUntil).toLocaleDateString()+".":
  "Email changes are once every 3 months and need confirmation from the new address.";
 /* Plus actions */
 var pa=$("plus-actions");
 if(plus.active&&!plus.cancelled)pa.innerHTML='<button class="acct-ghost" id="btn-plus-cancel" type="button">Cancel Plus</button>';
 else if(plus.active&&plus.cancelled)pa.innerHTML='<button class="bigbtn acct-submit" id="btn-plus-restart" type="button">Restart Plus</button>';
 else pa.innerHTML='<button class="bigbtn acct-submit" id="btn-plus-sub" type="button">Get Plus — 1,000 Coins/month</button>';
 var sub=$("btn-plus-sub"),can=$("btn-plus-cancel"),re=$("btn-plus-restart");
 if(sub)sub.onclick=function(){plusChange50("sub");};
 if(can)can.onclick=function(){if(confirm("Cancel Lumiblox Plus? It stays active until the month ends."))plusChange50("cancel");};
 if(re)re.onclick=function(){plusChange50("restart");};
 /* Security gate: access to 2FA settings requires 2FA when enabled */
 var on=totpOn(),eon=email2faOn(),locked=any2faOn()&&!STATE50.securityUnlocked;
 $("security-status").textContent=!STATE50.privLoaded?"Couldn't load security settings — refresh before changing email, password or 2FA.":
  any2faOn()?"✅ 2FA is ON ("+[eon?"email (first choice)":null,on?"authenticator":null].filter(Boolean).join(" + ")+"). Email/password changes and 2FA settings require 2FA.":
     "2FA is off. Turn on email 2FA below (first choice) to protect email, password and 2FA settings.";
 $("security-lock").hidden=!locked;
 $("security-body").hidden=locked;
 $("form-unlock").hidden=!on;
 $("unlock-email").hidden=false;
 $("btn-unlock-email").disabled=!eon;
 if(!eon)$("unlock-email-note").textContent="Email 2FA is off. Unlock with your authenticator code below, then turn on \u201cUse email as my first-choice 2FA method\u201d and email becomes the first choice.";
 else if(session&&session.email)$("unlock-email-note").textContent="A sign-in link is emailed to "+session.email+" automatically when this lock screen opens. Check your inbox (and spam), then open the link.";
 if(locked&&location.hash==="#security")maybeAutoSendEmail53();
 $("f-email2fa").checked=eon;
 setVal("f-sms-phone",smsPhone52());
 $("twofa-status").textContent="Email (first choice): "+(eon?"ON":"off")+" · Authenticator: "+(on?"ON":"off")+
  " · SMS: "+(smsPhone52()?"number saved, pending a texting provider":"not set up (pending a texting provider)");
 document.querySelectorAll(".totp-field").forEach(function(e){e.hidden=!on;});
 $("totp-manage").innerHTML=on?'<p class="acct-plus-on">✅ 2FA is ON</p>':
  '<p class="acct-plus-off">2FA is off</p><button class="bigbtn acct-submit" id="btn-totp-start" type="button">Set up 2FA</button>';
 var start=$("btn-totp-start");if(start)start.onclick=startTotp50;
 $("btn-totp-disable").hidden=!on;
 var hashes=STATE50.recovery&&Array.isArray(STATE50.recovery.hashes)?STATE50.recovery.hashes:[];
 var activeCodes=hashes.filter(function(h){return h&&!h.usedAt;}).length;
 $("codes-status").textContent=activeCodes?activeCodes+" recovery code(s) active. Regenerating cancels the old ones.":
  "No recovery codes yet. Regenerate to make 8 one-time codes.";
}
function reload50(){return refreshSession().then(loadAccount);}
function plusChange50(action){
 var p=STATE50.profile||{},coins=cleanCoins51(p.coins);
 var raw=cleanPlus51(p.lumibloxPlus); /* never copy the raw stored map back */
 var fields={},now=Date.now();
 if(action==="sub"){
  if(coins<1000){msg("msg-plus","You need 1,000 Coins for Plus — you have "+coins+". Earn Coins by playing.",true);return;}
  raw.active=true;raw.cancelled=false;raw.startedAt=now;raw.lastGrantAt=now;raw.renewsAt=now+30*864e5;
  var log=cleanSpendLog51(p.spendLog,499);
  log.unshift({name:"Lumiblox Plus (1 month)",price:1000,at:now});
  fields={coins:cleanCoins51(coins-1000+100),lumibloxPlus:raw,spendLog:log};
 }else if(action==="cancel"){raw.cancelled=true;fields={coins:coins,lumibloxPlus:raw,spendLog:cleanSpendLog51(p.spendLog,500)};}
 else{raw.cancelled=false;raw.active=true;if(!raw.renewsAt||raw.renewsAt<=now)raw.renewsAt=now+30*864e5;
  fields={coins:coins,lumibloxPlus:raw,spendLog:cleanSpendLog51(p.spendLog,500)};}
 msg("msg-plus","Saving…");
 patchDoc("profiles",fields).then(reload50).then(function(){
  msg("msg-plus",action==="sub"?"✅ Plus is on — 1,000 Coins charged, +100 monthly grant added.":
   action==="cancel"?"Plus cancelled — it stays active until the month ends.":"✅ Plus restarted.");})
 .catch(function(e){msg("msg-plus","Could not save Plus: "+e.message,true);});
}
function startTotp50(){
 var bytes=new Uint8Array(20);crypto.getRandomValues(bytes);
 STATE50.pendingSecret=b32enc(bytes);
 $("totp-key").textContent=STATE50.pendingSecret;
 $("totp-uri").textContent="otpauth://totp/Lumiblox:"+encodeURIComponent(session.email||"account")+"?secret="+STATE50.pendingSecret+"&issuer=Lumiblox";
 $("totp-enroll").hidden=false;
}
$("form-unlock").addEventListener("submit",function(e){e.preventDefault();
 requireTotp($("f-unlock-code").value).then(function(){
  STATE50.securityUnlocked=true;$("f-unlock-code").value="";msg("msg-unlock","");
  render(STATE50.profile,session.email,session.uid);
 }).catch(function(err){msg("msg-unlock",err.message,true);});});
$("form-profile").addEventListener("submit",function(e){e.preventDefault();
 var p=STATE50.profile||{},name=$("f-username").value.trim(),fields={
  bio:$("f-bio").value.trim().slice(0,140),
  colors:{head:$("f-head").value,torso:$("f-torso").value,arms:$("f-arms").value,legs:$("f-legs").value},
  profileBg78:$("f-profile-bg").value,theme70:$("f-theme").value};
 var raw=cleanPlus51(p.lumibloxPlus);
 raw.theme=PLUS_THEMES51.indexOf($("f-plus-theme").value)>=0?$("f-plus-theme").value:"violet";
 var hue51=Number($("f-profile-hue").value);
 raw.profileHue=isFinite(hue51)?Math.max(0,Math.min(359,Math.floor(hue51))):262;
 fields.lumibloxPlus=raw;
 var nameChange=name&&name!==p.username;
 var chain=Promise.resolve();
 if(nameChange){
  if(name.length<3||name.length>16||!/^[a-zA-Z0-9_ ]+$/.test(name)){msg("msg-profile","Username: 3–16 letters, numbers, spaces or _.",true);return;}
  var until=Math.max(plausibleTs51(p.usernameChangedAt88),plausibleTs51((STATE50.priv||{}).displayNameChangedAt));
  if(until&&until+14*864e5>Date.now()){msg("msg-profile","Username changes are once every 2 weeks — next change "+new Date(until+14*864e5).toLocaleDateString()+".",true);return;}
  chain=usernameTaken(name).then(function(taken){if(taken)throw new Error("That username is taken.");
   fields.username=name;fields.usernameChangedAt88=Date.now();});
 }
 msg("msg-profile","Saving…");
 chain.then(function(){return patchDoc("profiles",fields);})
 .then(function(){if(nameChange)return patchDoc("accountPrivate98",{displayNameChangedAt:fields.usernameChangedAt88,username:name}).catch(function(){});})
 .then(reload50).then(function(){msg("msg-profile","✅ Profile saved.");})
 .catch(function(err){msg("msg-profile","Could not save profile: "+err.message,true);});});
$("form-privacy").addEventListener("submit",function(e){e.preventDefault();
 var np={friendRequests:$("f-notif-friends").checked===true,
  tradeOffers:$("f-notif-trades").checked===true,dailyReward:$("f-notif-daily").checked===true};
 patchDoc("profiles",{msgFrom:$("f-msg-from").value,friendReqFrom:$("f-friend-req").value,notifPrefs70:np})
 .then(reload50).then(function(){msg("msg-privacy","✅ Privacy saved.");})
 .catch(function(err){msg("msg-privacy","Could not save privacy: "+err.message,true);});});
$("acct-library").addEventListener("click",function(e){
 var b=e.target.closest("[data-remove-game]");if(!b)return;var id=b.getAttribute("data-remove-game");
 if(!confirm("Remove "+((GAMES[id]||[id])[0])+" from your owned library? No Coins are refunded."))return;
 var owned=(STATE50.profile.ownedLauncherGames||[]).filter(function(x){return x!==id;});
 patchDoc("profiles",{ownedLauncherGames:owned}).then(reload50)
 .then(function(){msg("msg-library","Removed from your library.");})
 .catch(function(err){msg("msg-library","Could not remove: "+err.message,true);});});
$("form-recovery").addEventListener("submit",function(e){e.preventDefault();
 var first=$("f-first").value.trim(),last=$("f-last").value.trim(),rec=$("f-recovery-email").value.trim(),
 q=$("f-sec-q").value.trim(),a=$("f-sec-a").value;
 if((first&&!last)||(!first&&last)){msg("msg-recovery","Put both first and last name.",true);return;}
 if(rec&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(rec)){msg("msg-recovery","That recovery email doesn't look right.",true);return;}
 if(a.trim()&&!q){msg("msg-recovery","Write the security question too.",true);return;}
 var fields={firstName:first,lastName:last,recoveryEmail:rec,recoveryEmail88:rec,securityQuestion:q,username:(STATE50.profile||{}).username||""};
 var chain=a.trim()?sha256Hex(session.uid+":"+a.trim().toLowerCase().replace(/\s+/g," ")).then(function(h){fields.securityAnswerHash="v1:"+h;}):Promise.resolve();
 if(!q)fields.securityAnswerHash="";
 msg("msg-recovery","Saving…");
 chain.then(function(){return patchDoc("accountPrivate98",fields);}).then(reload50)
 .then(function(){$("f-sec-a").value="";msg("msg-recovery","✅ Recovery details saved. Your answer is stored scrambled.");})
 .catch(function(err){msg("msg-recovery","Could not save recovery details: "+err.message,true);});});
$("form-email").addEventListener("submit",function(e){e.preventDefault();
 var newEmail=$("f-new-email").value.trim(),pass=$("f-email-pass").value,code=$("f-email-code").value;
 var until=plausibleTs51((STATE50.priv||{}).emailChangedAt)?addMonths(plausibleTs51(STATE50.priv.emailChangedAt),3):0;
 if(until&&until>Date.now()){msg("msg-email","Email changes are once every 3 months — next change "+new Date(until).toLocaleDateString()+".",true);return;}
 if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(newEmail)){msg("msg-email","That new email doesn't look right.",true);return;}
 msg("msg-email","Verifying it's you…");
 requireSecondFactor52(code).then(function(){return reauth(pass);}).then(function(){
  return fetch("https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key="+API_KEY,{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({requestType:"VERIFY_AND_CHANGE_EMAIL",idToken:STATE50.idToken,newEmail:newEmail})});
 }).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(authError((j.error&&j.error.message)||"Email change failed."));});})
 .then(function(){return patchDoc("accountPrivate98",{emailChangedAt:Date.now(),username:(STATE50.profile||{}).username||""}).catch(function(){});})
 .then(function(){$("f-email-pass").value="";$("f-email-code").value="";
  msg("msg-email","✅ Confirmation sent to "+newEmail+" — open it to finish. Your old email signs you in until then.");return reload50();})
 .catch(function(err){$("f-email-pass").value="";msg("msg-email",err.message,true);});});
$("form-password").addEventListener("submit",function(e){e.preventDefault();
 var cur=$("f-cur-pass").value,nw=$("f-new-pass").value,nw2=$("f-new-pass2").value,code=$("f-pass-code").value;
 if(nw.length<6){msg("msg-password","New password needs at least 6 characters.",true);return;}
 if(nw!==nw2){msg("msg-password","New passwords don't match.",true);return;}
 msg("msg-password","Verifying it's you…");
 requireSecondFactor52(code).then(function(){return reauth(cur);}).then(function(){
  return fetch("https://identitytoolkit.googleapis.com/v1/accounts:update?key="+API_KEY,{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({idToken:STATE50.idToken,password:nw,returnSecureToken:true})});
 }).then(function(r){return r.json().then(function(j){if(!r.ok||!j.idToken)throw new Error(authError((j.error&&j.error.message)||"Password change failed."));
  STATE50.idToken=j.idToken;session.refreshToken=j.refreshToken||session.refreshToken;saveSession(session);});})
 .then(function(){$("f-cur-pass").value="";$("f-new-pass").value="";$("f-new-pass2").value="";$("f-pass-code").value="";
  msg("msg-password","✅ Password changed. Use the new password next time you sign in.");})
 .catch(function(err){$("f-cur-pass").value="";msg("msg-password",err.message,true);});});
$("form-totp-confirm").addEventListener("submit",function(e){e.preventDefault();
 var pass=$("f-enroll-pass").value,code=$("f-enroll-code").value;
 if(!STATE50.pendingSecret){msg("msg-totp","Start 2FA setup first.",true);return;}
 /* Accessing/changing 2FA settings requires current code (the new one here) + password */
 verifyTotp(STATE50.pendingSecret,code).then(function(ok){
  if(!ok)throw new Error("That code doesn't match — check your authenticator app. 2FA is NOT on yet.");
  return reauth(pass);})
 .then(function(){return patchDoc("accountPrivate98",{totpSecret:STATE50.pendingSecret,totpEnabled:true,username:(STATE50.profile||{}).username||""});})
 .then(function(){STATE50.pendingSecret="";$("totp-key").textContent="";$("totp-uri").textContent="";$("totp-enroll").hidden=true;
  $("f-enroll-pass").value="";$("f-enroll-code").value="";STATE50.securityUnlocked=true;return reload50();})
 .then(function(){msg("msg-totp","✅ 2FA is ON. Now regenerate recovery codes and save them somewhere safe.");})
 .catch(function(err){$("f-enroll-pass").value="";msg("msg-totp",err.message,true);});});
$("btn-totp-disable").addEventListener("click",function(){
 var pass=$("f-totp-pass").value,code=$("f-totp-code").value;
 if(!confirm("Turn off 2FA? Email, password and 2FA settings will no longer ask for an authenticator code."))return;
 requireTotp(code).then(function(){return reauth(pass);})
 .then(function(){return patchDoc("accountPrivate98",{totpEnabled:false,totpSecret:"",username:(STATE50.profile||{}).username||""});})
 .then(function(){$("f-totp-pass").value="";$("f-totp-code").value="";STATE50.securityUnlocked=false;return reload50();})
 .then(function(){msg("msg-totp","2FA is off.");})
 .catch(function(err){$("f-totp-pass").value="";msg("msg-totp",err.message,true);});});
$("btn-codes").addEventListener("click",function(){
 var pass=$("f-totp-pass").value,code=$("f-totp-code").value;
 if(!confirm("Regenerate recovery codes? Old codes stop working right away."))return;
 var alpha="0123456789ABCDEFGHJKMNPQRSTVWXYZ",codes=[],entries=[];
 requireTotp(code).then(function(){return reauth(pass);}).then(function(){
  var chain=Promise.resolve();
  for(var i=0;i<8;i++){var a=new Uint8Array(10);crypto.getRandomValues(a);
   codes.push(Array.from(a).map(function(b){return alpha[b&31];}).join(""));}
  codes.forEach(function(c){chain=chain.then(function(){
   var saltBytes=new Uint8Array(16);crypto.getRandomValues(saltBytes);
   var salt=Array.from(saltBytes).map(function(b){return b.toString(16).padStart(2,"0");}).join("");
   return sha256Hex(salt+":"+c+":"+session.uid).then(function(hash){entries.push({salt:salt,hash:hash,usedAt:0});});});});
  return chain;})
 .then(function(){return patchDoc("recovery90",{hashes:entries,createdAt:Date.now(),codeCount:entries.length});})
 .then(function(){$("f-totp-pass").value="";$("f-totp-code").value="";
  var list=$("codes-list");list.hidden=false;
  list.textContent=codes.map(function(c){return c.slice(0,5)+"-"+c.slice(5);}).join("\n");
  msg("msg-totp","✅ New recovery codes made — save them now, they are shown only once.");codes=[];return reload50();})
 .catch(function(err){$("f-totp-pass").value="";codes=[];msg("msg-totp",err.message,true);});});
$("form-delete").addEventListener("submit",function(e){e.preventDefault();
 var pass=$("f-delete-pass").value,code=$("f-delete-code").value;
 if($("f-delete-confirm").value.trim()!=="DELETE"){msg("msg-delete","Type DELETE to confirm.",true);return;}
 if(!confirm("Delete your account forever? This cannot be undone."))return;
 msg("msg-delete","Verifying it's you…");
 requireSecondFactor52(code).then(function(){return reauth(pass);})
 .then(function(){return Promise.all([
   patchDoc("profiles",{deactivated:true}).catch(function(){}),
   deleteDoc("accountPrivate98").catch(function(){}),
   deleteDoc("recovery90").catch(function(){})]);})
 .then(function(){return fetch("https://identitytoolkit.googleapis.com/v1/accounts:delete?key="+API_KEY,{method:"POST",headers:{"Content-Type":"application/json"},
  body:JSON.stringify({idToken:STATE50.idToken})});})
 .then(function(r){return r.json().catch(function(){return{};}).then(function(j){
  if(!r.ok)throw new Error(authError((j.error&&j.error.message)||"Delete failed."));});})
 .then(function(){saveSession(null);showSignIn();showErr("acct-err","Your account has been deleted.");})
 .catch(function(err){$("f-delete-pass").value="";msg("msg-delete",err.message,true);});});

$("btn-unlock-email").addEventListener("click",function(){
 if(!email2faOn()){msg("msg-unlock-email","Email 2FA is off — unlock with your authenticator code, then turn email 2FA on.",true);return;}
 msg("msg-unlock-email","Sending…");
 sendEmailLink52().then(function(){STATE50.emailAutoSent53=true;
  try{localStorage.setItem("lumibloxEmail2faSent53",String(Date.now()));}catch(e){}
  $("btn-unlock-email").textContent="📧 Resend sign-in link";
  msg("msg-unlock-email","✅ Link sent to "+session.email+" — open it to unlock.");})
 .catch(function(err){msg("msg-unlock-email",err.message,true);});});
$("btn-email2fa-test").addEventListener("click",function(){
 msg("msg-email2fa","Sending…");
 sendEmailLink52().then(function(){msg("msg-email2fa","✅ Test link sent to "+session.email+".");})
 .catch(function(err){msg("msg-email2fa",err.message,true);});});
$("btn-email2fa-save").addEventListener("click",function(){
 var want=$("f-email2fa").checked;
 patchDoc("accountPrivate98",{email2faEnabled:want,username:(STATE50.profile||{}).username||""})
 .then(reload50).then(function(){msg("msg-email2fa",want?"✅ Email 2FA is ON as your first choice — locked security settings will email you a sign-in link automatically.":"Email 2FA is off.");})
 .catch(function(err){msg("msg-email2fa","Could not save email 2FA: "+err.message,true);});});
$("form-sms2fa").addEventListener("submit",function(e){e.preventDefault();
 var phone=$("f-sms-phone").value.trim();
 if(phone&&!/^\+?[0-9][0-9 \-()]{6,19}$/.test(phone)){msg("msg-sms2fa","That number doesn't look right — include country code, like +1 208 555 0123.",true);return;}
 patchDoc("accountPrivate98",{smsPhone:phone,sms2faEnabled:false,username:(STATE50.profile||{}).username||""})
 .then(reload50).then(function(){msg("msg-sms2fa",phone?"✅ Number saved. SMS codes stay pending until a texting provider is connected — no texts are sent yet.":"Number removed.");})
 .catch(function(err){msg("msg-sms2fa","Could not save number: "+err.message,true);});});

/* Returning visit: refresh the saved session, else show sign-in. */
viewFromHash52();
if (handleEmailLinkReturn52()) { /* email 2FA link return handles sign-in */ }
else if (session && session.refreshToken) {
  refreshSession().then(loadAccount).catch(function () { saveSession(null); showSignIn(); });
}
/* Test hook for the screenshot harness (renders given profile data). */
window.__lumibloxAccountTest = { render: render, decDoc: decDoc, plusState: plusState, enc:enc, totpCode:totpCode, verifyTotp:verifyTotp, state:STATE50, setSession:function(x){session=x;},
 showView:showView52, sendEmailLink:sendEmailLink52, maybeAutoSendEmail:maybeAutoSendEmail53, email2faOn:email2faOn, cleanCoins:cleanCoins51, cleanPlus:cleanPlus51, cleanSpendLog:cleanSpendLog51, plusChange:plusChange50, patchDoc:patchDoc };
})();
