/* Lumiblox site app. (c) Jeffery. */
(function(){
"use strict";
var G=window.LUMIBLOX_GAMES, DL=window.LUMIBLOX_DOWNLOAD;
function art(g,w,h){var shapes={
 train:'<rect x="30" y="150" width="240" height="60" rx="10" fill="#222"/><rect x="200" y="105" width="55" height="55" fill="#333"/><circle cx="80" cy="225" r="22" fill="#111"/><circle cx="220" cy="225" r="22" fill="#111"/><rect x="0" y="248" width="300" height="8" fill="#0009"/><circle cx="255" cy="60" r="30" fill="#ffe9a8"/>',
 bus:'<rect x="55" y="120" width="190" height="80" rx="18" fill="#2b2b3a"/><rect x="75" y="140" width="150" height="30" rx="8" fill="#9fd8ff"/><path d="M40 120 L150 45 L260 120 Z" fill="#ffcf4d"/><circle cx="95" cy="210" r="18" fill="#111"/><circle cx="210" cy="210" r="18" fill="#111"/>',
 car:'<path d="M35 200 Q60 145 130 140 L190 105 Q250 110 268 200 Z" fill="#e33"/><circle cx="90" cy="205" r="26" fill="#111"/><circle cx="225" cy="205" r="26" fill="#111"/><circle cx="150" cy="80" r="42" fill="#fff"/><path d="M120 55 L180 55 L150 105 Z" fill="#222"/>',
 peak:'<path d="M0 300 L110 90 L175 190 L225 70 L300 300 Z" fill="#223"/><path d="M225 70 L248 115 L202 115 Z" fill="#fff"/><circle cx="55" cy="55" r="26" fill="#ffe9a8"/>',
 ember:'<path d="M150 40 Q215 140 185 215 Q160 270 105 235 Q55 200 95 120 Q120 75 150 40Z" fill="#ff7a1a"/><path d="M150 120 Q185 175 160 220 Q130 245 112 205 Q100 165 150 120Z" fill="#ffd23f"/>',
 zone:'<circle cx="150" cy="150" r="105" fill="none" stroke="#7dff9a" stroke-width="14"/><circle cx="150" cy="150" r="12" fill="#fff"/><path d="M150 45 L150 255 M45 150 L255 150" stroke="#7dff9a55" stroke-width="6"/>',
 star:'<path d="M150 35 L182 118 L270 122 L200 178 L224 265 L150 215 L76 265 L100 178 L30 122 L118 118Z" fill="#ffd6f2"/><circle cx="60" cy="60" r="7" fill="#fff"/><circle cx="250" cy="80" r="5" fill="#fff"/>',
 pod:'<circle cx="150" cy="150" r="82" fill="#dfe9ff"/><circle cx="150" cy="150" r="52" fill="#274b8f"/><path d="M60 240 Q150 200 240 240" stroke="#fff" stroke-width="10" fill="none"/><circle cx="55" cy="60" r="6" fill="#fff"/><circle cx="255" cy="45" r="8" fill="#fff"/>',
 block:'<path d="M150 45 L255 105 L150 165 L45 105Z" fill="#35b6ff"/><path d="M45 105 L150 165 L150 275 L45 215Z" fill="#0b7fd4"/><path d="M255 105 L150 165 L150 275 L255 215Z" fill="#3f9e4d"/>',
 moon:'<path d="M205 40 A115 115 0 1 0 205 260 A90 90 0 1 1 205 40Z" fill="#ffe9a8"/><path d="M150 120 L205 152 L150 184 L95 152Z" fill="#35b6ff"/><path d="M95 152 L150 184 L150 240 L95 208Z" fill="#0b7fd4"/><path d="M205 152 L150 184 L150 240 L205 208Z" fill="#7c5cff"/>'};
 return '<svg class="art" viewBox="0 0 300 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="g'+g.id+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl('+g.hue+',75%,42%)"/><stop offset="1" stop-color="hsl('+g.hue2+',80%,20%)"/></linearGradient></defs><rect width="300" height="300" fill="url(#g'+g.id+')"/>'+(shapes[g.art]||shapes.block)+'</svg>';}
function card(g){return '<a class="card" href="#game/'+g.id+'"><div class="cover">'+art(g)+'<span class="name">'+g.name+'</span></div><div class="meta"><div class="cat">'+g.cat+' · '+g.players+'</div><div class="price"><span class="free">FREE</span></div></div></a>';}
var cats=["All"];G.forEach(function(g){if(cats.indexOf(g.cat)<0)cats.push(g.cat);});
var cat="All",query="";
document.getElementById("cats").innerHTML=cats.map(function(c){return '<button data-cat="'+c+'"'+(c==="All"?' class="on"':'')+'>'+c+'</button>';}).join("");
document.getElementById("featured").innerHTML=G.filter(function(g){return g.featured;}).map(card).join("");
document.getElementById("libgrid").innerHTML=G.map(card).join("");
function renderGrid(){var list=G.filter(function(g){return (cat==="All"||g.cat===cat)&&(g.name+" "+g.cat).toLowerCase().indexOf(query)>=0;});
 document.getElementById("grid").innerHTML=list.map(card).join("");
 document.getElementById("empty").hidden=list.length>0;
 document.getElementById("alltitle").textContent=query?('Results for "'+query+'"'):(cat==="All"?"All games":cat);}
renderGrid();
document.getElementById("cats").addEventListener("click",function(e){if(e.target.dataset.cat){cat=e.target.dataset.cat;
 [].forEach.call(this.children,function(b){b.classList.toggle("on",b.dataset.cat===cat);});renderGrid();}});
document.getElementById("search").addEventListener("input",function(){query=this.value.trim().toLowerCase();location.hash="#store";renderGrid();});
var feats=G.filter(function(g){return g.featured;}),hi=0,timer;
function hero(){var g=feats[hi];document.getElementById("hero").innerHTML=art(g)+'<div class="shade"></div><div class="inner"><p class="kicker">FEATURED · FREE</p><h1>'+g.name+'</h1><p>'+g.tag+' '+g.desc+'</p><a class="bigbtn" href="#game/'+g.id+'">View game</a> <a class="bigbtn" style="background:#ffffff22" href="#download">Download Lumiblox</a></div>';
 document.getElementById("herodots").innerHTML=feats.map(function(_,i){return '<button data-i="'+i+'" class="'+(i===hi?"on":"")+'" aria-label="Featured '+(i+1)+'"></button>';}).join("");}
hero();timer=setInterval(function(){hi=(hi+1)%feats.length;hero();},6000);
document.getElementById("herodots").addEventListener("click",function(e){if(e.target.dataset.i){hi=+e.target.dataset.i;hero();clearInterval(timer);}});
document.getElementById("dlmain").href=DL;
function detail(g){document.getElementById("view-detail").innerHTML=
 '<div class="detailhero">'+art(g)+'<div class="shade" style="position:absolute;inset:0;background:linear-gradient(90deg,#000c,#0003)"></div><div style="position:relative"><p class="kicker">'+g.cat.toUpperCase()+' · FREE</p><h1 style="font-size:52px;margin:4px 0">'+g.name+'</h1><p>'+g.tag+'</p></div></div>'+
 '<div class="detailgrid"><div><h2>About</h2><p class="sub">'+g.desc+'</p><p class="sub">Players: '+g.players+'. Earn Coins by playing. Same account, avatar and friends across Blox, Lumilox and Lumiblox.</p></div>'+
 '<aside class="buybox"><span class="free">FREE</span><a class="bigbtn" href="'+(g.link||"#download")+'">'+(g.link?"Play in browser":"Download in Lumiblox")+'</a><p class="sub" style="font-size:14px">Download the launcher, then download this game inside it to play.</p></aside></div>';}
var views=["store","detail","library","lumicode","download","support"];
function route(){var h=location.hash.replace("#","")||"store",view=h.split("/")[0];
 if(view==="game"){var g=G.filter(function(x){return x.id===h.split("/")[1];})[0];if(g){detail(g);view="detail";}else view="store";}
 if(views.indexOf(view)<0)view="store";
 views.forEach(function(v){document.getElementById("view-"+v).hidden=v!==view;});
 [].forEach.call(document.querySelectorAll("[data-nav]"),function(a){a.classList.toggle("on",a.dataset.nav===view||(view==="detail"&&a.dataset.nav==="store"));});
 window.scrollTo(0,0);}
window.addEventListener("hashchange",route);route();
})();
