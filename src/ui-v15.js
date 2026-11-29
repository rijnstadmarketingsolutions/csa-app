/* =====================================================================
   v15 — LIVEGANG 1 JANUARI
   1. Koersen: aandelen nooit meer met een muntkoers (CVX, SHELL), en alle munten elke minuut ververst
   2. Coming soon: tot de launch alleen staff in de app; pre-signups zien een wachtscherm met aftelklok
   3. Na de launch: 10 dagen Ultimate gratis voor pre-signups, met een balk die laat zien tot wanneer
   4. Afrekenen in de taal van de app
   ===================================================================== */

/* ---------- 1. koersen ---------- */
const STOCK_CLASH15=new Set([...STOCKS.map(s=>s[0]),...ETFS.map(e=>e[0])]);
{const at=applyTicker;applyTicker=function(d,live){if(d&&d.market&&STOCK_CLASH15.has(String(d.market).split('-')[0]))return;return at(d,live)}}
for(const s of STOCK_CLASH15)S.crypto.delete(s);
{const lt=loadTickers;loadTickers=async function(){const r=await lt();for(const s of STOCK_CLASH15)S.crypto.delete(s);return r}}
setInterval(()=>{if(!document.hidden&&Boot.started)loadTickers()},60*1000);

/* ---------- 2. coming soon ---------- */
const LAUNCH15={
  info(){const F=(Api.h&&Api.h.features)||Api.features||{};return F.launch||null},
  pre(){const l=this.info();return !!(l&&Date.now()<l.at)},
  staff(){const u=Api.user||{};return !!(u.staff||u.admin||u.role)},
  dateText(t){return new Date(t).toLocaleDateString(I18N.lang==='nl'?'nl-NL':'en-GB',{day:'numeric',month:'long',year:'numeric'})}
};
function cd15(ms){ms=Math.max(0,ms);const d=Math.floor(ms/864e5),h=Math.floor(ms/36e5)%24,m=Math.floor(ms/6e4)%60,s=Math.floor(ms/1e3)%60;
  const u=I18N.lang==='nl'?['dagen','uur','min','sec']:['days','hours','min','sec'];
  return [d,h,m,s].map((v,i)=>`<div><b>${String(v).padStart(2,'0')}</b><small>${u[i]}</small></div>`).join('')}
function gate15(){
  const l=LAUNCH15.info();const authed=Api.authed&&Api.user;const u=Api.user||{};const days=l.promoDays||10;
  const coming=[
    [L('Vantis AI die voor je handelt','Vantis AI that trades for you'),L('Zet de autopilot aan en de AI koopt en verkoopt voor je op basis van het Vantis-model, met oefengeld en echte koersen.','Switch on the autopilot and the AI buys and sells for you based on the Vantis model, with practice money at real prices.')],
    [L('De Vantis Academy','The Vantis Academy'),L('Van je eerste les tot je eigen handelsplan, met certificaten.','From your first lesson to your own trading plan, with certificates.')],
    [L('Waarom beweegt het?','Why is it moving?'),L('Bij elke marktbeweging: wat er gebeurt, waarom en hoe zeker dat is.','For every market move: what is happening, why, and how certain that is.')],
    [L('Oefenen zonder risico','Practise without risk'),L('Handel in crypto en aandelen met € 10.000 oefengeld.','Trade crypto and stocks with € 10.000 in practice money.')]];
  const inv=((Api.h&&Api.h.features)||Api.features||{}).discordInvite;
  const box=document.createElement('div');box.id='gate15';box.className='gate15';
  box.innerHTML=`<div class="g15in">
    <span class="vfull g15logo" role="img" aria-label="Vantis"></span>
    <div class="g15kick">${authed?L('Je staat op de lijst','You\'re on the list'):L('Binnenkort','Coming soon')}</div>
    <h1>${authed?L(`Welkom${u.username?', @'+esc(u.username):''}. Vantis opent op ${LAUNCH15.dateText(l.at)}.`,`Welcome${u.username?', @'+esc(u.username):''}. Vantis opens on ${LAUNCH15.dateText(l.at)}.`):L(`Vantis opent op ${LAUNCH15.dateText(l.at)}.`,`Vantis opens on ${LAUNCH15.dateText(l.at)}.`)}</h1>
    <div class="g15cd" id="g15cd">${cd15(l.at-Date.now())}</div>
    <div class="g15gift"><b>${L(`${days} dagen Vantis Ultimate gratis`,`${days} days of Vantis Ultimate free`)}</b><span>${authed?L(`Jouw ${days} dagen beginnen de eerste keer dat je Vantis opent vanaf de launch. Geen betaalgegevens nodig.`,`Your ${days} days start the first time you open Vantis from launch day. No payment details needed.`):L(`Meld je nu aan en krijg bij de launch ${days} dagen Ultimate gratis, zonder betaalgegevens.`,`Sign up now and get ${days} days of Ultimate free at launch, no payment details needed.`)}</span></div>
    ${authed?'':`<div class="g15cta"><button class="btn" id="g15reg">${L('Nu aanmelden','Pre-sign up now')}</button><button class="btn ghost" id="g15log">${L('Inloggen','Log in')}</button></div>`}
    <div class="g15list">${coming.map(([t,d])=>`<div><b>${esc(t)}</b><span>${esc(d)}</span></div>`).join('')}</div>
    <div class="g15foot">${inv?`<a class="btn ghost sm" href="${esc(inv)}" target="_blank" rel="noopener">${L('Kom alvast in de Discord','Join the Discord now')}</a>`:''}<a class="lnk" href="/">${L('Naar de website','To the website')}</a>${authed?`<button class="lnk" id="g15out">${L('Uitloggen','Log out')}</button>`:''}</div>
    <p class="g15disc">${L('Vantis geeft marktinformatie, analyse en educatie, geen financieel advies. Handelen in de app gebeurt met oefengeld.','Vantis provides market information, analysis and education, not financial advice. Trading in the app uses practice money.')}</p>
  </div>`;
  document.body.appendChild(box);document.documentElement.classList.add('gated15');
  const t=setInterval(()=>{const left=l.at-Date.now();const c=$('#g15cd');if(c)c.innerHTML=cd15(left);if(left<=0){clearInterval(t);location.reload()}},1000);
  const r=$('#g15reg');if(r)r.onclick=()=>{try{sessionStorage.removeItem('vantis.guest')}catch(e){}location.href='/app?start=register'+(I18N.lang==='nl'?'&lang=nl':'')};
  const lg=$('#g15log');if(lg)lg.onclick=()=>{try{sessionStorage.removeItem('vantis.guest')}catch(e){}location.href='/app'+(I18N.lang==='nl'?'?lang=nl':'')};
  const o=$('#g15out');if(o)o.onclick=()=>Auth.logout();
}
{const en=Auth.enter;Auth.enter=async function(){
  if(LAUNCH15.pre()){
    if(Api.authed&&Api.user&&Api.user.staff===undefined){try{const me=await Api.call('/api/me');Api.setSession(Api.token,me.user)}catch(e){}}
    if(!(Api.authed&&LAUNCH15.staff())){$('#login').classList.add('hidden');if(!$('#gate15'))gate15();return}
  }
  return en.call(this)}}
/* "Rondkijken zonder account" pas na de launch */
{const lb=v14LoginBtn;v14LoginBtn=function(){if(LAUNCH15.pre())return;return lb()}}
/* registreren vóór de launch heet "aanmelden" en noemt het cadeau */
{const tr=$('#toreg');if(tr)tr.addEventListener('click',()=>setTimeout(()=>{if(!LAUNCH15.pre()||!Auth.reg)return;const l=LAUNCH15.info();const sub=$('#s1sub');if(sub)sub.textContent=L(`Meld je aan voor Vantis. Bij de launch op ${LAUNCH15.dateText(l.at)} krijg je ${l.promoDays||10} dagen Ultimate gratis. Je beveiligt je account direct met een authenticator-app.`,`Pre-sign up for Vantis. At launch on ${LAUNCH15.dateText(l.at)} you get ${l.promoDays||10} days of Ultimate free. You secure your account straight away with an authenticator app.`)},0))}

/* ---------- 3. gratis periode na de launch ---------- */
function promo15(){const u=Api.user||{};if(!u.promoUntil||u.promoUntil<Date.now()||$('#promo15'))return;const m=$('.main');if(!m)return;
  const d=new Date(u.promoUntil).toLocaleDateString(I18N.lang==='nl'?'nl-NL':'en-GB',{day:'numeric',month:'long'});
  m.insertAdjacentHTML('afterbegin',`<div class="promo15" id="promo15"><span>${ico('check')}<b>${L('Vantis Ultimate gratis','Vantis Ultimate free')}</b> ${L(`tot ${d}: alles van Vantis staat voor je open.`,`until ${d}: everything in Vantis is open to you.`)}</span><a class="btn sm ghost" href="#premium">${L('Abonnement kiezen','Choose a plan')}</a></div>`)}
{const bs=Boot.start;Boot.start=async function(){const r=bs.apply(this,arguments);setTimeout(promo15,300);return r}}

/* ---------- 4. afrekenen in de taal van de app ---------- */
{const ac=Api.call.bind(Api);Api.call=function(path,opt){if(path==='/api/billing/checkout'&&opt&&opt.body&&typeof opt.body==='object')opt={...opt,body:{...opt.body,lang:I18N.lang}};return ac(path,opt)}}
