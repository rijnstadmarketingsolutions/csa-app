/* =====================================================================
   v14 — Vantis voor iedereen
   - eigen, rustige koersgrafiek (zoals Trading212) in plaats van TradingView
   - drie niveaus: helemaal nieuw (eenvoudige weergave), basis, ervaren
   - "Begrijp deze markt", "Waarom deze score?", Waarom? in drie delen
   - rondkijken zonder account, oefengeld overal duidelijk gemarkeerd
   ===================================================================== */
const L=(nl,en)=>I18N.lang==='en'?en:nl;
IC.info='<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.4"/>';
const LOC=()=>I18N.lang==='en'?'en-GB':'nl-NL';
const simple=()=>S.settings.mode==='new';
const eurD=v=>v==null||!isFinite(v)?'—':Math.abs(v)>=1?'€ '+nlN(v,2):eur(v);
const v14Migrate=()=>{if(S.settings.v14)return false;S.settings.v14=1;if(S.settings.mode!=='pro')S.settings.mode='new';saveSettings();return true};
let mig14=v14Migrate();
const LEVELS=[['new',['Helemaal nieuw','Totally new'],['Eenvoudige weergave: alles in gewone taal, minder cijfers en een rustig menu.','Simple view: everything in plain language, fewer numbers and a calm menu.']],
  ['beginner',['Ik ken de basis','I know the basics'],['Alle functies, met uitleg bij moeilijke begrippen (tik op het i-teken).','All features, with explanations of difficult terms (tap the i icon).']],
  ['pro',['Ervaren','Experienced'],['Alle functies en cijfers, zonder extra uitleg.','All features and figures, without extra explanations.']]];

/* ---------------- woorden in plaats van procenten ---------------- */
const W14={
  move(ch){if(ch==null||!isFinite(ch))return null;const a=Math.abs(ch),up=ch>0,i=a<.5?-1:a<2?0:a<5?1:a<10?2:3;
    if(i<0)return L('bijna gelijk gebleven','stayed almost the same');
    return up?L(['een beetje gestegen','gestegen','flink gestegen','heel hard gestegen'][i],['gone up a little','gone up','gone up a lot','shot up'][i]):L(['een beetje gedaald','gedaald','flink gedaald','heel hard gedaald'][i],['gone down a little','gone down','gone down a lot','dropped sharply'][i])},
  arrow(ch){return ch>0?'▲':ch<0?'▼':'•'},
  diff(a,ch){if(a.price==null||ch==null)return null;return a.price-a.price/(1+ch/100)},
  normal(a){const z=a.m&&a.m.z24;if(z==null||!isFinite(z))return null;const x=Math.abs(z);
    return x<1?L(`Voor ${a.name} is dat een normale beweging.`,`For ${a.name} that is a normal move.`):x<2?L(`Voor ${a.name} is dat iets meer dan normaal.`,`For ${a.name} that is a bit more than usual.`):L(`Voor ${a.name} is dat een ongewoon grote beweging.`,`For ${a.name} that is an unusually large move.`)},
  wild(v){if(v==null||!isFinite(v))return null;return v<1.5?L('rustig','calm'):v<3.5?L('gemiddeld','average'):v<6?L('beweeglijk','lively'):L('erg wild','very wild')},
  busy(r){if(r==null||!isFinite(r))return null;return r<.7?L('rustiger dan normaal','quieter than usual'):r<1.3?L('normaal','normal'):r<2?L('drukker dan normaal','busier than usual'):L('veel drukker dan normaal','much busier than usual')},
  trend(d){if(d==null||!isFinite(d))return null;return d>2?L('omhoog','up'):d<-2?L('omlaag','down'):L('zijwaarts','sideways')},
  mood(l){return ({'Bullish':L('Positief','Positive'),'Slightly Bullish':L('Licht positief','Slightly positive'),'Neutral':L('Neutraal','Neutral'),'Slightly Bearish':L('Licht negatief','Slightly negative'),'Bearish':L('Negatief','Negative')})[l]||l}
};
/* sentimentlabels in gewone taal in de eenvoudige weergave */
{const s0=senti;senti=function(s,score){const h=s0(s,score);if(!simple()||!s||!s.l)return h;return h.replace('>'+esc(s.l),'>'+esc(W14.mood(s.l)))}}

/* =====================================================================
   1. EIGEN KOERSGRAFIEK — rustig, één lijn, periodes eronder
   ===================================================================== */
tvChart=function(){};   /* de TradingView-grafiek met alle tekenopties is vervangen */
const VC={cache:{},hist:{},sel:{crypto:'1D',stock:'1M'},
  P:{crypto:[['1D','15m',96],['1W','1h',168],['1M','4h',180],['3M','1d',90],['1J','1d',365],['Max','1d',1440]],stock:[['1W',7],['1M',31],['3M',92],['1J',366],['5J',1830]]},
  lab:r=>r==='1J'?L('1J','1Y'):r==='5J'?L('5J','5Y'):r==='1D'?L('1D','1D'):r==='1W'?L('1W','1W'):r==='1M'?L('1M','1M'):r,
  word:r=>({'1D':L('afgelopen 24 uur','past 24 hours'),'1W':L('afgelopen week','past week'),'1M':L('afgelopen maand','past month'),'3M':L('afgelopen 3 maanden','past 3 months'),'1J':L('afgelopen jaar','past year'),'5J':L('afgelopen 5 jaar','past 5 years'),'Max':L('hele periode','whole period')})[r]||'',
  live(a){if(a.kind==='crypto')return a.price;const q=PT.px(a.sym,'stock');return q&&q.p!=null?q.p:null},
  async data(a,r){const k=a.kind+':'+a.sym+':'+r,c=this.cache[k];if(c&&Date.now()-c.t<(r==='1D'?2*MIN:10*MIN))return c.d;let d;
    if(a.kind==='crypto'){const p=this.P.crypto.find(x=>x[0]===r);d=parseC(await bv(`/${a.market||a.sym+'-EUR'}/candles?interval=${p[1]}&limit=${p[2]}`)).map(x=>({t:x.t,c:x.c,h:x.h,l:x.l}))}
    else{if(!this.hist[a.sym]){if(!Api.on)throw new Error('offline');this.hist[a.sym]=(await Api.call('/api/history?sym='+encodeURIComponent(a.sym))).d||[]}
      const days=this.P.stock.find(x=>x[0]===r)[1],cut=Date.now()-days*DAY;d=this.hist[a.sym].filter(x=>x[0]>=cut).map(x=>({t:x[0],c:x[1],h:x[1],l:x[1]}))}
    this.cache[k]={t:Date.now(),d};return d},
  fmtT(t,r){const o=r==='1D'?{weekday:'short',hour:'2-digit',minute:'2-digit'}:r==='1W'?{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}:{day:'numeric',month:'short',year:'numeric'};return new Date(t).toLocaleString(LOC(),o)}
};
function vcHTML(a){const P=VC.P[a.kind==='crypto'?'crypto':'stock'];const r=VC.sel[a.kind==='crypto'?'crypto':'stock'];
  return `<div class="vc" data-vc="${esc(a.sym)}"><div class="vch"><div class="vcp num" aria-live="polite">${a.price!=null?eur(VC.live(a)??a.price):'—'}</div><div class="vcc num"></div></div>
    <div class="vcbox" role="img" aria-label="${esc(L('Koersgrafiek van '+a.name,'Price chart of '+a.name))}"><div class="vcsvg">${skel(1,'h260')}</div><i class="vcl hidden"></i><b class="vcd hidden"></b><span class="vcmax"></span><span class="vcmin"></span></div>
    <div class="vcfoot"><div class="vcr" role="tablist">${P.map(([k])=>`<button type="button" role="tab" data-vr="${k}" class="${k===r?'on':''}" aria-selected="${k===r}">${VC.lab(k)}</button>`).join('')}</div>${S.settings.mode==='pro'&&a.kind==='crypto'?`<button type="button" class="vcadvb" data-vadv aria-pressed="false">${L('Niveaus en gebeurtenissen','Levels and events')}</button>`:''}</div>
    <div class="vcadv hidden"></div>
    <div class="vcs"><div><small>${L('Hoogste in deze periode','Highest in this period')}</small><b class="num" data-vs="hi">—</b></div><div><small>${L('Laagste in deze periode','Lowest in this period')}</small><b class="num" data-vs="lo">—</b></div><div><small>${L('Prijs aan het begin','Price at the start')}</small><b class="num" data-vs="op">—</b></div></div>
    <div class="vcsrc src"></div></div>`}
const VChart={
  mount(box,a){if(!box||!a)return;box.innerHTML=vcHTML(a);const k=a.kind==='crypto'?'crypto':'stock';
    const adv=box.querySelector('[data-vadv]'),av=box.querySelector('.vcadv');
    const advDraw=()=>{av.innerHTML=skel(1,'h300');const m={'1D':'24u','1W':'7d','1M':'30d'}[VC.sel.crypto]||'90d';chartData(a,m).then(d=>{if(av.isConnected)v14DrawAdv(av,a,d)}).catch(()=>{av.innerHTML=`<div class="vcmsg">${L('Kon niet laden.','Could not load.')}</div>`})};
    box.querySelector('.vcr').onclick=e=>{const b=e.target.closest('[data-vr]');if(!b)return;VC.sel[k]=b.dataset.vr;box.querySelectorAll('[data-vr]').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-selected',x===b)});this.draw(box,a);if(adv&&adv.getAttribute('aria-pressed')==='true')advDraw()};
    if(adv)adv.onclick=()=>{const on=adv.getAttribute('aria-pressed')!=='true';adv.setAttribute('aria-pressed',on);adv.classList.toggle('on',on);box.querySelector('.vcbox').classList.toggle('hidden',on);av.classList.toggle('hidden',!on);if(on)advDraw()};
    this.draw(box,a)},
  async draw(box,a){const k=a.kind==='crypto'?'crypto':'stock',r=VC.sel[k];box.dataset.r=r;const sv=box.querySelector('.vcsvg');
    try{const d=await VC.data(a,r);if(!box.isConnected||box.dataset.r!==r)return;this.render(box,a,d,r)}
    catch(e){if(!box.isConnected)return;sv.innerHTML=`<div class="vcmsg">${a.kind==='stock'&&!Api.on?L('De koershistorie van aandelen komt via de Vantis-server, die nu niet bereikbaar is.','Stock price history comes from the Vantis server, which is not reachable right now.'):L('De grafiek kon niet laden.','The chart could not load.')} <button type="button" class="lnk" data-vretry>${L('Opnieuw proberen','Try again')}</button></div>`;const b=sv.querySelector('[data-vretry]');if(b)b.onclick=()=>{sv.innerHTML=skel(1,'h260');this.draw(box,a)}}},
  render(box,a,d,r){const sv=box.querySelector('.vcsvg');const live=VC.live(a);
    const pts=d.filter(x=>x.c!=null&&isFinite(x.c)).map(x=>[x.t,x.c]);
    if(live!=null&&pts.length&&Date.now()>pts[pts.length-1][0])pts.push([Date.now(),live]);
    if(pts.length<2){sv.innerHTML=`<div class="vcmsg">${L('Nog geen koershistorie voor deze periode.','No price history for this period yet.')}</div>`;return}
    const base=(r==='1D'&&a.kind==='crypto'&&a.ch24!=null&&live!=null)?live/(1+a.ch24/100):pts[0][1];
    const his=d.map(x=>x.h).concat(live!=null?[live]:[]).filter(isFinite),los=d.map(x=>x.l).concat(live!=null?[live]:[]).filter(isFinite);
    if(r==='1D'&&a.kind==='crypto'){if(a.high!=null)his.push(a.high);if(a.low!=null)los.push(a.low)}
    const hi=Math.max(...his),lo=Math.min(...los),ps=pts.map(p=>p[1]),mx=Math.max(...ps,base),mn=Math.min(...ps,base),pad=(mx-mn)*.1||mx*.01||1;
    const t0=pts[0][0],t1=pts[pts.length-1][0],W=1000,H=260,X=t=>(t-t0)/(t1-t0||1)*W,Y=v=>H-(v-(mn-pad))/((mx+pad)-(mn-pad))*H;
    const last=pts[pts.length-1][1],up=last>=base,col=up?'var(--up)':'var(--down)';
    const path=pts.map((p,i)=>`${i?'L':'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(' ');const gid='vcg'+Math.random().toString(36).slice(2,7);
    sv.innerHTML=`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".22"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
      <line x1="0" x2="${W}" y1="${Y(base).toFixed(1)}" y2="${Y(base).toFixed(1)}" stroke="var(--ink3)" stroke-opacity=".55" stroke-dasharray="2 6" vector-effect="non-scaling-stroke"/>
      <path d="${path} L${W} ${H} L0 ${H} Z" fill="url(#${gid})"/><path d="${path}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
    const vb=box.querySelector('.vcbox'),vl=box.querySelector('.vcl'),vd=box.querySelector('.vcd'),cp=box.querySelector('.vcp'),cc=box.querySelector('.vcc');
    vd.style.setProperty('--vc',col);box.querySelector('.vcmax').textContent=eur(mx);box.querySelector('.vcmax').style.top=(Y(mx)/H*100)+'%';box.querySelector('.vcmin').textContent=eur(mn);box.querySelector('.vcmin').style.top=(Y(mn)/H*100)+'%';
    const head=(p,t)=>{const dv=p-base,pc=base?dv/base*100:0;cp.textContent=eur(p);cc.className='vcc num '+(dv>0?'up':dv<0?'down':'');cc.innerHTML=`${W14.arrow(dv)} ${esc(eurD(Math.abs(dv)))} (${esc(pct(pc))}) <span>${esc(t)}</span>`};
    const rest=()=>{if(box._vc)box._vc.hover=false;head(last,VC.word(r));vl.classList.add('hidden');vd.classList.add('hidden')};rest();
    const near=x=>{const t=t0+x*(t1-t0);let b=pts[0];for(const p of pts)if(Math.abs(p[0]-t)<Math.abs(b[0]-t))b=p;return b};
    const move=e=>{if(box._vc)box._vc.hover=true;const R=vb.getBoundingClientRect(),f=clamp((e.clientX-R.left)/R.width,0,1),p=near(f),x=X(p[0])/W*100,y=Y(p[1])/H*100;
      vl.style.left=x+'%';vd.style.left=x+'%';vd.style.top=y+'%';vl.classList.remove('hidden');vd.classList.remove('hidden');head(p[1],p===pts[pts.length-1]?L('nu','now'):VC.fmtT(p[0],r))};
    vb.onpointermove=move;vb.onpointerdown=move;vb.onpointerleave=rest;vb.onpointerup=e=>{if(e.pointerType!=='mouse')rest()};vb.onpointercancel=rest;
    box.querySelector('[data-vs="hi"]').textContent=eur(hi);box.querySelector('[data-vs="lo"]').textContent=eur(lo);box.querySelector('[data-vs="op"]').textContent=eur(base);
    box.querySelector('.vcsrc').textContent=a.kind==='crypto'?L(`Bron: Bitvavo · koersen in euro · laatste punt is de actuele prijs (${hhmm(Date.now())})`,`Source: Bitvavo · prices in euros · last point is the current price (${hhmm(Date.now())})`):L('Slotkoersen per dag, omgerekend naar euro · laatste punt is de actuele prijs','Daily closing prices, converted to euros · last point is the current price');
    box._vc={a,r,pts,base,last,hover:false,at:Date.now()}},
  /* live bijwerken zonder opnieuw te laden: alleen het laatste punt */
  tick(box){const s=box&&box._vc;if(!s||s.hover||Date.now()-s.at<4000)return;const p=VC.live(s.a);if(p==null||p===s.last)return;const k=s.a.kind+':'+s.a.sym+':'+s.r,c=VC.cache[k];if(c)this.render(box,s.a,c.d,s.r)}
};
function v14DrawAdv(box,a,d){drawChart(box,a,d)}

/* Assetpagina: eigen grafiek, knop "Begrijp deze markt" */
{const ah=Pages.asset.html,am=Pages.asset.mount,al=Pages.asset.live;
  Pages.asset.html=function(arg){let h=ah.call(this,arg);const a=getAsset(arg);if(!a)return h;
    h=h.replace('<div class="card flush chartcard">','<div class="card flush chartcard v14c"><div id="vc14"></div>');
    h=h.replace(/(<button class="btn gobuy" id="abuy">)/,`<button class="btn ghost und14" data-und="${esc(a.sym)}">${ico('learn')}${L('Begrijp deze markt','Understand this market')}</button>$1`);
    if(simple())h=h.replace(/(<div class="src" id="dsrc"[^>]*><\/div>)/,`$1<div class="card ik14" id="ik14"></div>`);
    return h};
  Pages.asset.mount=function(el,arg){am.call(this,el,arg);const a=getAsset(arg);if(!a)return;VChart.mount($('#vc14',el),a);
    if(simple()){const det=document.createElement('details');det.className='adv14';det.innerHTML=`<summary>${L('Meer details en cijfers','More details and figures')}<small>${L('Voor als je verder wilt kijken','For when you want to look further')}</small></summary><div class="grid adv14b"></div>`;const b=det.querySelector('.adv14b');
      const mv=[$('#dm',el),$('#ds',el)&&$('#ds',el).closest('.card'),$('.aiasset',el),$('#dsc',el)&&$('#dsc',el).closest('.card'),$('#de',el)&&$('#de',el).closest('.grid')].filter(Boolean);
      if(mv.length){mv.forEach(n=>b.appendChild(n));const disc=$('.disc',el);disc?el.insertBefore(det,disc):el.appendChild(det)}}
    this.live14(el,a)};
  Pages.asset.live14=function(el,a){const ik=$('#ik14',el);if(ik)ik.innerHTML=ikHTML(a)};
  Pages.asset.live=function(el,arg,kind){al&&al.call(this,el,arg,kind);const a=getAsset(arg);if(!a)return;VChart.tick($('#vc14 .vc',el)&&$('#vc14',el));if(kind==='calc')this.live14(el,a)};
}
/* "In het kort" bovenaan een assetpagina (eenvoudige weergave) */
function ikHTML(a){const ch=a.ch24,m=a.m||{},dv=W14.diff(a,ch),w=W14.move(ch);
  if(ch==null)return `<p class="muted" style="margin:0">${L('Nog geen koersdata.','No price data yet.')}</p>`;
  const when=a.kind==='crypto'?L('in de afgelopen 24 uur','in the past 24 hours'):L('vandaag','today');
  const chips=[[L('Schommelingen','Swings'),W14.wild(m.vol)],[L('Drukte','Trading activity'),W14.busy(m.volRatio)],[L('Richting','Direction'),W14.trend(m.devSma)]].filter(x=>x[1]);
  return `<div class="ik14h">${ab(a,1)}<div><div class="kicker" style="margin:0">${L('In het kort','In short')}</div><p class="ik14s">${esc(L(`${a.name} is ${when} ${w}`,`${a.name} has ${w} ${when}`))}${dv!=null&&Math.abs(ch)>=.5?`: <b class="${cls(ch)}">${esc((ch>0?'+':'−')+eurD(Math.abs(dv)))}</b> ${esc(L('per munt','per coin'))} (${esc(pct(ch))})`:''}. ${esc(W14.normal(a)||'')}</p></div></div>
    ${chips.length?`<div class="ik14c">${chips.map(([k,v])=>`<span><small>${esc(k)}</small><b>${esc(v)}</b></span>`).join('')}</div>`:''}
    <div class="ik14a"><button type="button" class="btn sm" data-und="${esc(a.sym)}">${ico('learn')}${L('Leg het me uit','Explain it to me')}</button><a class="btn sm ghost" href="#waarom-${a.sym.toLowerCase()}">${ico('why')}${L('Waarom beweegt het?','Why is it moving?')}</a></div>`}

/* Overzicht: koersgrafiek-blok met de nieuwe grafiek (periode en cijfers horen bij elkaar) */
if(typeof OV!=='undefined'&&OV.B&&OV.B.chart){OV.B.chart={...OV.B.chart,d:L('Grafiek van een crypto naar keuze, met periodes van een dag tot alles.','Chart of a crypto of your choice, with periods from one day to all-time.'),
  html:()=>`<div class="card flush ovc14"><div id="ovc14"></div></div>`,
  mount(el){const a=ovA(OV.cfg().chart)||S.crypto.get('BTC');const b=$('#ovc14',el);if(!b)return;if(a&&a.price!=null){b.dataset.sym=a.sym;VChart.mount(b,a);ovcName(b,a)}},
  live(el,kind){const a=ovA(OV.cfg().chart)||S.crypto.get('BTC');const b=$('#ovc14',el);if(!b||!a||a.price==null)return;if(b.dataset.sym!==a.sym){b.dataset.sym=a.sym;VChart.mount(b,a);ovcName(b,a)}else VChart.tick(b)}}}
function ovcName(b,a){const h=b.querySelector('.vch');if(h&&!h.querySelector('.vcn'))h.insertAdjacentHTML('afterbegin',`<a class="vcn" href="#asset-${a.sym.toLowerCase()}">${ab(a)}<b>${esc(a.name)}</b></a>`)}

/* =====================================================================
   2. BEGRIJP DEZE MARKT — uitleg in gewone taal, berekend uit de data
   ===================================================================== */
function understand(a){if(!a)return;const m=a.m||{},ch=a.ch24,btc=S.crypto.get('BTC'),isC=a.kind==='crypto';const sec=[];
  const sx=(t,b,x)=>sec.push(`<section class="u14"><h3>${esc(t)}</h3>${b}${x?`<p class="u14x">${ico('learn')}<span>${x}</span></p>`:''}</section>`);
  const P=t=>`<p>${t}</p>`;
  if(ch==null){sx(L('Wat gebeurt er nu?','What is happening now?'),P(esc(L('Er is nog geen koersdata. Vantis verzint geen cijfers; probeer het zo nog eens.','There is no price data yet. Vantis never makes up figures; try again in a moment.'))))}
  else{const dv=W14.diff(a,ch);let t=esc(L(`${a.name} kost nu ${eur(VC.live(a)??a.price)}.`,`${a.name} now costs ${eur(VC.live(a)??a.price)}.`))+' ';
    t+=esc(L(`De prijs is ${isC?'in de afgelopen 24 uur':'vandaag'} ${W14.move(ch)}`,`The price has ${W14.move(ch)} ${isC?'in the past 24 hours':'today'}`))+(dv!=null&&Math.abs(ch)>=.5?` (<b class="${cls(ch)}">${esc((ch>0?'+':'−')+eurD(Math.abs(dv)))}</b>, ${esc(pct(ch))})`:'')+'.';
    const more=[];if(m.ch7!=null)more.push(L(`over een week ${W14.move(m.ch7)} (${pct(m.ch7,1)})`,`over a week it has ${W14.move(m.ch7)} (${pct(m.ch7,1)})`));if(m.ch30!=null)more.push(L(`over een maand ${W14.move(m.ch30)} (${pct(m.ch30,1)})`,`over a month it has ${W14.move(m.ch30)} (${pct(m.ch30,1)})`));
    sx(L('Wat gebeurt er nu?','What is happening now?'),P(t)+(more.length?P(esc(L('Verder terug: ','Looking further back: ')+more.join(L(' en ',' and '))+'.')):''),esc(L('Een procent is een deel van honderd. +5% betekent: van elke € 100 is € 105 gemaakt.','A percentage is a part of a hundred. +5% means: every € 100 became € 105.')));
    const n=W14.normal(a);if(n)sx(L('Is dit normaal?','Is this normal?'),P(esc(n)+' '+esc(L('Vantis vergelijkt de beweging van vandaag met een gewone dag in de afgelopen 30 dagen.','Vantis compares today\'s move with an ordinary day over the past 30 days.'))))}
  if(m.vol!=null){const per100='€ '+nlN(m.vol,2);let t=L(`Op een gewone dag gaat de prijs van ${a.name} ongeveer ${nlN(m.vol,1)}% op of neer. Heb je voor € 100 gekocht, dan schommelt dat dus zo'n ${per100} per dag. Dat is ${W14.wild(m.vol)}.`,`On an ordinary day the price of ${a.name} moves up or down by about ${nlN(m.vol,1)}%. If you bought € 100 worth, that swings by roughly ${per100} a day. That is ${W14.wild(m.vol)}.`);
    if(btc&&btc!==a&&btc.m&&btc.m.vol)t+=' '+L(`Ter vergelijking: ${a.name} beweegt ongeveer ${nlN(m.vol/btc.m.vol,1)}× zo sterk als Bitcoin.`,`For comparison: ${a.name} moves about ${nlN(m.vol/btc.m.vol,1)}× as much as Bitcoin.`);
    sx(L('Hoe wild beweegt de prijs?','How wildly does the price move?'),P(esc(t)),esc(L('Dit heet volatiliteit. Hoe hoger, hoe groter de kans op snelle winst én op snel verlies.','This is called volatility. The higher it is, the bigger the chance of quick gains and of quick losses.')))}
  if(a.volQ!=null&&isC){let t=L(`In de afgelopen 24 uur is er voor ${big(a.volQ)} aan ${a.name} gekocht en verkocht op Bitvavo.`,`In the past 24 hours, ${big(a.volQ)} worth of ${a.name} was bought and sold on Bitvavo.`);
    if(m.volRatio!=null)t+=' '+L(`Dat is ${W14.busy(m.volRatio)} (${nlN(m.volRatio,1)}× een gewone dag).`,`That is ${W14.busy(m.volRatio)} (${nlN(m.volRatio,1)}× an ordinary day).`);
    sx(L('Hoeveel wordt er gehandeld?','How much is being traded?'),P(esc(t)),esc(L('Dit heet volume. Beweegt de prijs terwijl er veel gehandeld wordt, dan doen veel mensen mee en is de beweging meestal serieuzer.','This is called volume. If the price moves while a lot is traded, many people are taking part and the move is usually more meaningful.')))}
  if(m.devSma!=null){let t=L(`De prijs ligt ${nlN(Math.abs(m.devSma),1)}% ${m.devSma>=0?'boven':'onder'} het gemiddelde van de laatste 20 dagen. De richting is nu: ${W14.trend(m.devSma)}.`,`The price is ${nlN(Math.abs(m.devSma),1)}% ${m.devSma>=0?'above':'below'} its average of the last 20 days. The direction right now: ${W14.trend(m.devSma)}.`);
    if(m.hi30!=null&&m.lo30!=null&&m.hi30>m.lo30){const pos=(a.price-m.lo30)/(m.hi30-m.lo30);t+=' '+L(`In de afgelopen 30 dagen lag de prijs tussen ${eur(m.lo30)} en ${eur(m.hi30)}; nu zit hij ${pos>.8?'dicht bij de bovenkant':pos<.2?'dicht bij de onderkant':'ergens in het midden'}.`,`Over the past 30 days the price moved between ${eur(m.lo30)} and ${eur(m.hi30)}; it is now ${pos>.8?'close to the top':pos<.2?'close to the bottom':'somewhere in the middle'}.`)}
    sx(L('Welke kant gaat het op?','Which way is it heading?'),P(esc(t)),esc(L('Gaat de prijs over een langere tijd steeds hoger, dan heet dat een uptrend. Gaat hij steeds lager, dan is het een downtrend.','If the price keeps getting higher over a longer time, that is called an uptrend. If it keeps getting lower, it is a downtrend.')))}
  if(ch!=null){const w=whyMoving(a);sx(L('Waarom beweegt het?','Why is it moving?'),P(esc(w.summary))+`<p><a class="lnk" href="#waarom-${a.sym.toLowerCase()}">${L('Lees de hele uitleg met bronnen →','Read the full explanation with sources →')}</a></p>`)}
  sx(L('Wat betekent dit voor jou?','What does this mean for you?'),P(esc(L('Vantis geeft uitleg, geen advies. Wat er gisteren gebeurde, zegt weinig over wat er morgen gebeurt. Wil je oefenen? Koop en verkoop met oefengeld: er gaat geen echt geld om.','Vantis explains, it does not advise. What happened yesterday says little about what happens tomorrow. Want to practise? Buy and sell with practice money: no real money is involved.'))));
  drawer(L(`${a.name} in gewone taal`,`${a.name} in plain language`),`<div class="u14w">${sec.join('')}<div class="u14b"><a class="btn" href="#leren-${isC?'basis':'aandelen'}">${ico('learn')}${L('Leer de basis','Learn the basics')}</a><button type="button" class="btn ghost" id="u14ai">${ico('spark')}${L('Vraag het Vantis AI','Ask Vantis AI')}</button></div><p class="src" style="margin-top:14px">${esc(L(`Berekend uit koersdata van ${isC?'Bitvavo':'de Vantis-server'} · ${hhmm(Date.now())}`,`Calculated from price data from ${isC?'Bitvavo':'the Vantis server'} · ${hhmm(Date.now())}`))}</p></div>`,b=>{
    const q=$('#u14ai',b);if(q)q.onclick=()=>{closeOverlay();if(typeof AI==='undefined')return;AI.open=true;AI.tab='chat';aiRender();aiAsk(L(`Leg in simpele woorden uit wat er nu met ${a.name} gebeurt.`,`Explain in simple words what is happening with ${a.name} right now.`))};
    b.querySelectorAll('a[href^="#"]').forEach(x=>x.addEventListener('click',()=>closeOverlay()))})}
document.addEventListener('click',e=>{const b=e.target.closest('[data-und]');if(!b)return;e.preventDefault();e.stopPropagation();understand(getAsset(b.dataset.und))},true);

/* =====================================================================
   3. NIVEAUS EN EENVOUDIGE WEERGAVE
   ===================================================================== */
const NAV14={main:[['overzicht',['Home','Home'],'home'],['markten',['Markten','Markets'],'markets'],['leren',['Leren','Learn'],'learn'],['handel',['Oefenen','Practise'],'trade'],['watchlist',['Mijn lijst','My list'],'star']],
  help:[['waarom',['Waarom beweegt het?','Why is it moving?'],'why'],['meldingen',['Meldingen','Notifications'],'bell'],['instellingen',['Instellingen','Settings'],'settings']],
  tabs:[['overzicht',['Home','Home'],'home'],['markten',['Markten','Markets'],'markets'],['leren',['Leren','Learn'],'learn'],['handel',['Oefenen','Practise'],'trade'],['more',['Meer','More'],'more']]};
const navA=(k,l,i)=>`<a href="#${k}" data-p="${k}">${ico(i)}<span>${l}</span></a>`;
function v14Nav(){const nav=$('#nav'),tb=$('#tabbar');if(!nav)return;
  if(!simple()){nav.innerHTML=NAV.map(([k,l,i])=>k==='grp'?`<div class="grp">${l}</div>`:navA(k,l,i)).join('');
    tb.innerHTML=[['overzicht','Overzicht','home'],['markten','Markten','markets'],['waarom','Waarom?','why'],['impact','Impact','impact'],['more','Meer','more']].map(([k,l,i])=>`<a href="${k==='more'?'javascript:void 0':'#'+k}" data-p="${k}">${ico(i)}<span>${l}</span></a>`).join('')}
  else{const used=new Set([...NAV14.main,...NAV14.help].map(x=>x[0]));const rest=NAV.filter(([k])=>k!=='grp'&&!used.has(k)&&Pages[k]);
    nav.innerHTML=`<div class="grp">${L('Begin hier','Start here')}</div>${NAV14.main.filter(([k])=>Pages[k]).map(([k,l,i])=>navA(k,L(...l),i)).join('')}<div class="grp">${L('Hulp','Help')}</div>${NAV14.help.map(([k,l,i])=>navA(k,L(...l),i)).join('')}
      <details class="navmore"${S.settings.navmore?' open':''}><summary>${L('Meer functies','More features')}<small>${rest.length}</small></summary>${rest.map(([k,l,i])=>navA(k,l,i)).join('')}</details>`;
    const d=$('.navmore',nav);d.ontoggle=()=>{S.settings.navmore=d.open;saveSettings()};
    tb.innerHTML=NAV14.tabs.map(([k,l,i])=>`<a href="${k==='more'?'javascript:void 0':'#'+k}" data-p="${k}">${ico(i)}<span>${L(...l)}</span></a>`).join('')}
  const mo=$('#tabbar [data-p="more"]');if(mo)mo.onclick=v14More;v14Mark()}
function v14Mark(){const p=UI.cur;const tabs=$$('#tabbar a').map(a=>a.dataset.p);$$('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.p===p));$$('#tabbar a').forEach(a=>a.classList.toggle('on',a.dataset.p===p||(a.dataset.p==='more'&&!tabs.includes(p))))}
function v14More(){const tabs=$$('#tabbar a').map(a=>a.dataset.p);const L0=simple()?[...NAV14.main,...NAV14.help].filter(([k])=>!tabs.includes(k)).map(([k,l,i])=>[k,L(...l),i]):[];
  const rest=NAV.filter(([k])=>k!=='grp'&&!tabs.includes(k)&&!L0.some(x=>x[0]===k));
  $('#overlay').innerHTML=`<div class="scrim" id="scrim" style="align-items:flex-end"><div class="sheet sheet14"><div class="sh14m">${modeSeg()}</div>${L0.map(([k,l,i])=>navA(k,l,i)).join('')}${simple()&&rest.length?`<div class="grp" style="grid-column:1/-1">${L('Meer functies','More features')}</div>`:''}${rest.map(([k,l,i])=>navA(k,l.replace('Opportunity ',''),i)).join('')}</div></div>`;
  $('#scrim').onclick=e=>{if(e.target.id==='scrim'||e.target.closest('a'))closeOverlay()};bindModeSeg($('#scrim'))}
const modeSeg=()=>`<div class="seg mode14" role="group" aria-label="${esc(L('Weergave','View'))}"><button type="button" data-mode14="new" class="${simple()?'on':''}">${L('Eenvoudig','Simple')}</button><button type="button" data-mode14="full" class="${simple()?'':'on'}">${L('Uitgebreid','Full')}</button></div>`;
function bindModeSeg(root){root.querySelectorAll('[data-mode14]').forEach(b=>b.onclick=e=>{e.stopPropagation();setMode14(b.dataset.mode14==='new'?'new':(S.settings.mode==='pro'?'pro':'beginner'))})}
function setMode14(m){if(S.settings.mode===m)return;S.settings.mode=m;saveSettings();try{Sync.schedule()}catch(e){}closeOverlay();v14Nav();v14Top();UI.route();
  UI.toast({title:m==='new'?L('Eenvoudige weergave staat aan','Simple view is on'):L('Uitgebreide weergave staat aan','Full view is on'),body:m==='new'?L('Alles in gewone taal, met een rustig menu.','Everything in plain language, with a calm menu.'):L('Alle functies en cijfers zijn zichtbaar.','All features and figures are visible.')})}
function v14Top(){let w=$('#mode14top');if(!w){const r=$('.tb-right');if(!r)return;r.insertAdjacentHTML('afterbegin','<span id="mode14top"></span>');w=$('#mode14top')}w.innerHTML=modeSeg();bindModeSeg(w);
  /* Vantis AI in de bovenbalk in plaats van een zwevende knop die inhoud bedekt */
  if(!$('#ai14top')&&typeof AI!=='undefined'){const bell=$('#bell');if(bell)bell.insertAdjacentHTML('beforebegin',`<button class="ai14top" id="ai14top" aria-label="Vantis AI">${ico('spark')}<span>Vantis AI</span></button>`);const b=$('#ai14top');if(b)b.onclick=()=>{AI.open=!AI.open;aiRender()}}}
{const r0=UI.route;UI.route=function(){r0.call(this);v14Mark();document.body.classList.toggle('simple14',simple())}}
{const bs=Boot.start;Boot.start=function(){const p=bs.call(this);v14Nav();v14Top();document.body.classList.toggle('simple14',simple());return p}}
/* voorkeuren van de server: één keer omzetten naar de eenvoudige weergave */
{const sp=Sync.pull;Sync.pull=async function(){const before=S.settings.mode;if(mig14&&Api.authed)delete S.settings.v14;mig14=false;await sp.call(this);const ch=v14Migrate();if(ch||S.settings.mode!==before){if(Boot.started){v14Nav();v14Top();UI.route()}}}}

/* onboarding: drie niveaus */
{const od=Onb.draw;Onb.draw=function(){od.call(this);const o=$('#overlay .onb-opts [data-mode]');if(!o)return;const box=o.closest('.onb-opts');if(this.data.mode!=='new'&&this.data.mode!=='beginner'&&this.data.mode!=='pro')this.data.mode='new';
  const h=box.previousElementSibling;if(h&&h.tagName==='P')h.textContent=L('Dan past Vantis de hoeveelheid uitleg aan jou aan. Je kunt dit altijd wijzigen.','Vantis then adjusts the amount of explanation to you. You can always change this.');
  box.innerHTML=LEVELS.map(([v,t,d])=>`<button type="button" class="opt ${this.data.mode===v?'on':''}" data-mode="${v}"><b>${esc(L(...t))}</b><span>${esc(L(...d))}</span></button>`).join('');
  box.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{this.data.mode=b.dataset.mode;this.draw()})};
  const of=Onb.finish;Onb.finish=function(skip){of.call(this,skip);v14Nav();v14Top();UI.route()}}
/* instellingen: niveau kiezen */
{const ih=Pages.instellingen.html,im=Pages.instellingen.mount;
  Pages.instellingen.mount=function(el,a){im&&im.call(this,el,a);const c=document.createElement('div');c.className='card lvl14';c.innerHTML=`<div class="chead"><h2>${L('Hoeveel uitleg wil je?','How much explanation do you want?')}</h2></div><div class="onb-opts">${LEVELS.map(([v,t,d])=>`<button type="button" class="opt ${S.settings.mode===v?'on':''}" data-lvl14="${v}"><b>${esc(L(...t))}</b><span>${esc(L(...d))}</span></button>`).join('')}</div>`;
    const h=$('.phead',el);h?h.after(c):el.prepend(c);c.querySelectorAll('[data-lvl14]').forEach(b=>b.onclick=()=>setMode14(b.dataset.lvl14))}}

/* ---------------- Home in gewone taal (eenvoudige weergave) ---------------- */
const SOV={coin:'BTC',pop:['BTC','ETH','SOL','XRP','ADA','DOGE']};
const rowW=a=>{const ch=a.ch24;return `<a class="r14" href="#asset-${a.sym.toLowerCase()}">${ab(a)}<span class="r14n"><b>${esc(a.name)}</b><small>${esc(a.sym)}</small></span><span class="r14p"><b class="num">${esc(money(a,a.price))}</b><small class="${cls(ch)}">${ch==null?'—':`${W14.arrow(ch)} ${esc(W14.move(ch))} · ${esc(pct(ch,1))}`}</small></span><button type="button" class="r14u" data-und="${esc(a.sym)}" aria-label="${esc(L('Leg '+a.name+' uit','Explain '+a.name))}">${L('Uitleg','Explain')}</button></a>`};
const steps14=()=>{const d=(()=>{try{return Object.keys(AC.done()).length>0}catch(e){return false}})();const tr=(()=>{try{const P=PT.P||(Api.authed?null:PT.loc());return !!(P&&((P.trades||[]).length||Object.keys(P.holdings||{}).length))}catch(e){return false}})();
  const ai=typeof AI!=='undefined'&&(AI.msgs||[]).some(x=>x.role==='user');
  return [[d,L('Volg je eerste les','Take your first lesson'),L('Wat is Bitcoin en hoe werkt het? 4 minuten.','What is Bitcoin and how does it work? 4 minutes.'),'#leren-basis','learn'],
    [S.watch.length>=3,L('Kies wat je wilt volgen','Choose what to follow'),L('Zet drie munten of aandelen op je lijst.','Put three coins or stocks on your list.'),'#markten','star'],
    [tr,L('Doe een oefenaankoop','Make a practice purchase'),L('Met € 10.000 oefengeld, zonder risico.','With € 10.000 in practice money, without risk.'),'#handel','trade'],
    [ai,L('Stel een vraag aan Vantis AI','Ask Vantis AI a question'),L('Bijvoorbeeld: wat betekent volume?','For example: what does volume mean?'),'ai','spark']]};
const ovHTML14=()=>`<div class="phead"><div><div class="kicker">${new Date().toLocaleDateString(LOC(),{weekday:'long',day:'numeric',month:'long'})} · <span class="dot live" style="display:inline-block"></span> live</div><h1>${greet()}${uname()?', '+esc(uname()):''}</h1><p>${L('Zo staat de markt ervoor, in gewone taal.','Here is how the market is doing, in plain language.')}</p></div></div>
  <section class="card today14" id="s14t">${waitBox()}</section>
  <section class="card start14 hidden" id="s14s"></section>
  <div class="grid g2" style="margin-top:16px"><div class="card flush"><div class="pick14" id="s14p"></div><div id="s14c"></div></div>
    <div class="card"><div class="chead"><h2>${L('Populaire munten','Popular coins')}</h2><a class="lnk" href="#markten">${L('Alle munten →','All coins →')}</a></div><div id="s14l"></div></div></div>
  <div class="grid g2" style="margin-top:16px"><div class="card"><div class="chead"><h2>${L('Opvallend vandaag','Notable today')}</h2></div><div id="s14m"></div></div>
    <div class="card"><div class="chead"><h2>${L('Wat moet ik hiermee?','What should I do with this?')}</h2></div><p class="muted" style="margin-top:0">${L('Niets, als je dat niet wilt. Koersen gaan altijd op en neer; dat hoort bij beleggen. Vantis laat zien wat er gebeurt en waarom, zodat je het leert begrijpen. Oefenen doe je met oefengeld, zonder risico.','Nothing, if you don\'t want to. Prices always go up and down; that is part of investing. Vantis shows what is happening and why, so you learn to understand it. You practise with practice money, without risk.')}</p><div class="ik14a"><a class="btn sm" href="#leren">${ico('learn')}${L('Naar de lessen','Go to the lessons')}</a><a class="btn sm ghost" href="#handel">${ico('trade')}${L('Oefenen','Practise')}</a></div></div></div>
  <p class="disc">${L('Vantis geeft uitleg en marktinformatie, geen financieel advies. Beleggen brengt risico\'s met zich mee; je kunt (een deel van) je inleg verliezen.','Vantis provides explanations and market information, not financial advice. Investing involves risk; you can lose some or all of your money.')}</p>`;
function ovMount14(el){
  const pk=$('#s14p',el);const coins=[['BTC','Bitcoin'],['ETH','Ethereum'],['SOL','Solana']];pk.innerHTML=`<div class="seg">${coins.map(([c,n])=>`<button type="button" data-c14="${c}" class="${SOV.coin===c?'on':''}">${n}</button>`).join('')}</div>`;
  pk.onclick=e=>{const b=e.target.closest('[data-c14]');if(!b)return;SOV.coin=b.dataset.c14;pk.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));$('#s14c',el).dataset.sym='';ovLive14(el,'calc')};
  el.addEventListener('click',e=>{const s=e.target.closest('[data-s14]');if(s&&s.dataset.s14==='ai'){e.preventDefault();if(typeof AI!=='undefined'){AI.open=true;AI.tab='chat';aiRender()}}
    if(e.target.closest('#s14hide')){S.settings.s14hide=1;saveSettings();$('#s14s',el).classList.add('hidden')}})}
function ovLive14(el,kind){const btc=S.crypto.get('BTC'),mk=S.market;const t=$('#s14t',el);if(!t)return;
  if(!btc||btc.price==null){t.innerHTML=noData();return}
  const vw=mk&&mk.n?mk.vw:btc.ch24,up=mk&&mk.n?Math.round(mk.breadth*mk.n):null;
  const head=vw>1.5?L('De cryptomarkt stijgt vandaag','The crypto market is rising today'):vw>.3?L('De cryptomarkt staat vandaag licht hoger','The crypto market is slightly higher today'):vw<-1.5?L('De cryptomarkt daalt vandaag','The crypto market is falling today'):vw<-.3?L('De cryptomarkt staat vandaag licht lager','The crypto market is slightly lower today'):L('De cryptomarkt is vandaag rustig','The crypto market is calm today');
  const dv=W14.diff(btc,btc.ch24),o=S.senti&&S.senti.overall;
  t.innerHTML=`<div class="t14"><span class="t14i ${vw>.3?'up':vw<-.3?'down':''}">${vw>.3?'▲':vw<-.3?'▼':'•'}</span><div><h2>${esc(head)}.</h2>
    <p>${up!=null?esc(L(`Van de ${mk.n} grootste munten zijn er ${up} gestegen en ${mk.n-up} gedaald.`,`Of the ${mk.n} largest coins, ${up} went up and ${mk.n-up} went down.`))+' ':''}${esc(L(`Bitcoin, de grootste munt, kost nu ${eur(btc.price)}`,`Bitcoin, the largest coin, now costs ${eur(btc.price)}`))}${dv!=null&&Math.abs(btc.ch24)>=.1?esc(L(`: ${eurD(Math.abs(dv))} ${dv>0?'meer':'minder'} dan 24 uur geleden (${pct(btc.ch24)}).`,`: ${eurD(Math.abs(dv))} ${dv>0?'more':'less'} than 24 hours ago (${pct(btc.ch24)}).`)):'.'} ${esc(W14.normal(btc)||'')}</p>
    <div class="ik14a">${o&&o.l?`<span class="tag ${o.score>15?'up':o.score<-15?'down':''}">${esc(L('Stemming','Mood'))}: ${esc(W14.mood(o.l))}</span>`:''}<a class="btn sm" href="#waarom-btc">${ico('why')}${L('Waarom?','Why?')}</a><button type="button" class="btn sm ghost" data-und="BTC">${ico('learn')}${L('Leg Bitcoin uit','Explain Bitcoin')}</button></div></div></div>`;
  const st=steps14(),n=st.filter(x=>x[0]).length,ss=$('#s14s',el);
  if(ss){const show=!S.settings.s14hide&&n<st.length;ss.classList.toggle('hidden',!show);if(show&&(kind==='calc'||!ss.dataset.f)){ss.dataset.f=1;ss.innerHTML=`<div class="chead"><div><h2>${L('Zo begin je','How to get started')}</h2><span class="src">${esc(L(`${n} van ${st.length} gedaan`,`${n} of ${st.length} done`))}</span></div><button type="button" class="lnk" id="s14hide">${L('Verbergen','Hide')}</button></div><div class="kbar" style="margin-bottom:12px"><i style="width:${n/st.length*100}%;background:var(--up)"></i></div>
    <div class="st14">${st.map(([d,ti,sub,href,ic],i)=>`<a class="${d?'done':''}" href="${href==='ai'?'javascript:void 0':href}" ${href==='ai'?'data-s14="ai"':''}><span class="n">${d?ico('check'):i+1}</span><span><b>${esc(ti)}</b><small>${esc(sub)}</small></span></a>`).join('')}</div>`}}
  const c=$('#s14c',el),a=getAsset(SOV.coin)||btc;if(c.dataset.sym!==a.sym){c.dataset.sym=a.sym;VChart.mount(c,a)}else VChart.tick(c);
  if(kind==='calc'||!$('#s14l',el).dataset.f){$('#s14l',el).dataset.f=1;$('#s14l',el).innerHTML=SOV.pop.map(getAsset).filter(x=>x&&x.price!=null).map(rowW).join('')||waitBox()}
  else SOV.pop.forEach(s=>{const x=getAsset(s),r=$(`#s14l a[href="#asset-${s.toLowerCase()}"] .r14p b`,el);if(x&&r)r.textContent=money(x,x.price)});
  if(kind==='calc'||!$('#s14m',el).dataset.f){const L1=deepList().filter(x=>x.ch24!=null);if(L1.length){$('#s14m',el).dataset.f=1;const s=L1.slice().sort((x,y)=>y.ch24-x.ch24),hi=s[0],lo=s[s.length-1],vo=L1.slice().sort((x,y)=>(y.m&&y.m.volRatio||0)-(x.m&&x.m.volRatio||0))[0];
    const li=(a,t)=>`<a class="n14" href="#asset-${a.sym.toLowerCase()}">${ab(a)}<span>${t}</span><span class="lnk">→</span></a>`;
    $('#s14m',el).innerHTML=li(hi,esc(L(`${hi.name} steeg het meest: ${pct(hi.ch24,1)} in 24 uur.`,`${hi.name} rose the most: ${pct(hi.ch24,1)} in 24 hours.`)))+li(lo,esc(L(`${lo.name} daalde het meest: ${pct(lo.ch24,1)} in 24 uur.`,`${lo.name} fell the most: ${pct(lo.ch24,1)} in 24 hours.`)))+(vo&&vo.m&&vo.m.volRatio>1.3&&vo.m.volRatio<100?li(vo,esc(L(`Bij ${vo.name} wordt ${nlN(vo.m.volRatio,1)}× zoveel gehandeld als normaal.`,`${vo.name} is being traded ${nlN(vo.m.volRatio,1)}× as much as usual.`))):'')}}}
{const oh=Pages.overzicht.html,om=Pages.overzicht.mount,ol=Pages.overzicht.live;
  Pages.overzicht.html=function(a){return simple()?ovHTML14():oh.call(this,a)};
  Pages.overzicht.mount=function(el,a){if(simple())return ovMount14(el);return om&&om.call(this,el,a)};
  Pages.overzicht.live=function(el,a,k){if(simple())return ovLive14(el,k);return ol&&ol.call(this,el,a,k)};
  const ot=Pages.overzicht.title;Pages.overzicht.title=function(a){return simple()?L('Home','Home'):ot.call(this,a)}}

/* ---------------- Markten in gewone taal ---------------- */
const SMK={q:'',n:40};
{const mh=Pages.markten.html,mm=Pages.markten.mount,ml=Pages.markten.live;
  Pages.markten.html=function(arg){if(!simple())return mh.call(this,arg);const st=arg==='aandelen';
    return `<div class="phead"><div><h1>${L('Markten','Markets')}</h1><p>${st?L('Aandelen van grote bedrijven. Een aandeel is een klein stukje van een bedrijf.','Shares of large companies. A share is a small piece of a company.'):L('Alle munten die je kunt volgen, met de prijs in euro en wat er in de afgelopen 24 uur gebeurde. Tik op "Uitleg" voor een uitleg in gewone taal.','All coins you can follow, with the price in euros and what happened in the past 24 hours. Tap "Explain" for an explanation in plain language.')}</p></div></div>
      <div class="mk14t"><div class="seg"><a class="${st?'':'on'}" href="#markten">${L('Crypto','Crypto')}</a><a class="${st?'on':''}" href="#markten-aandelen">${L('Aandelen','Stocks')}</a></div><input class="inp" id="mk14q" placeholder="${esc(L('Zoek op naam, bijv. Bitcoin','Search by name, e.g. Bitcoin'))}" value="${esc(SMK.q)}" autocomplete="off"></div>
      <div class="card flush"><div id="mk14l"></div></div>`};
  Pages.markten.mount=function(el,arg){if(!simple())return mm&&mm.call(this,el,arg);const q=$('#mk14q',el);q.oninput=()=>{SMK.q=q.value;this.live(el,arg,'calc')};
    el.addEventListener('click',e=>{if(e.target.closest('#mk14more')){SMK.n+=40;this.live(el,arg,'calc')}})};
  Pages.markten.live=function(el,arg,kind){if(!simple())return ml&&ml.call(this,el,arg,kind);const box=$('#mk14l',el);if(!box)return;const st=arg==='aandelen';
    if(kind!=='calc'&&box.dataset.f){$$('.r14',box).forEach(r=>{const a=getAsset(r.getAttribute('href').slice(7));const b=r.querySelector('.r14p b');if(a&&b)b.textContent=money(a,a.price)});return}
    let A=allAssets().filter(a=>a.kind===(st?'stock':'crypto')&&a.price!=null&&!(CFG.STABLE&&CFG.STABLE.has(a.sym)));
    if(!A.length){box.innerHTML=st?`<div class="empty">${L('Aandelenkoersen zijn nu niet beschikbaar. Vantis toont geen verzonnen koersen.','Stock prices are not available right now. Vantis never shows made-up prices.')}</div>`:noData();return}
    box.dataset.f=1;const q=SMK.q.trim().toLowerCase();if(q)A=A.filter(a=>a.name.toLowerCase().includes(q)||a.sym.toLowerCase().includes(q));
    A.sort((x,y)=>st?(x.name>y.name?1:-1):((x.rank||999)-(y.rank||999))||((y.volQ||0)-(x.volQ||0)));
    box.innerHTML=A.length?A.slice(0,SMK.n).map(rowW).join('')+(A.length>SMK.n?`<div style="padding:14px;text-align:center"><button type="button" class="btn ghost sm" id="mk14more">${L('Meer tonen','Show more')}</button></div>`:''):`<div class="empty">${L('Niets gevonden.','Nothing found.')}</div>`}}

/* =====================================================================
   4. WAAROM BEWEEGT HET? — data, mogelijke oorzaken en wat niet zeker is
   ===================================================================== */
function moveHour(a){const h=(a.hr||[]).filter(x=>Date.now()-x.t<25*HOUR);if(h.length<3||a.ch24==null)return null;const sg=Math.sign(a.ch24)||1;let b=null;
  for(const x of h){const d=(x.c-x.o)*sg;if(d>0&&(!b||d>b.d))b={t:x.t,d,pc:(x.c/x.o-1)*100}}if(!b)return null;const tot=Math.abs(a.price-a.price/(1+a.ch24/100));b.share=tot?clamp(b.d/tot,0,1):null;return b}
function why3(a,w){const m=a.m||{},ch=a.ch24,isC=a.kind==='crypto',mk=S.market,btc=S.crypto.get('BTC');const facts=[],unsure=[],checks=[];const mh=isC?moveHour(a):null;
  const dv=W14.diff(a,ch);facts.push(L(`${a.name} is ${isC?'in 24 uur':'vandaag'} ${W14.move(ch)}: ${pct(ch)}${dv!=null?` (${eurD(Math.abs(dv))} per munt)`:''}.`,`${a.name} has ${W14.move(ch)} ${isC?'in 24 hours':'today'}: ${pct(ch)}${dv!=null?` (${eurD(Math.abs(dv))} per coin)`:''}.`));
  const n=W14.normal(a);if(n)facts.push(n);
  if(isC&&m.volRatio!=null)facts.push(L(`Er wordt ${W14.busy(m.volRatio)} gehandeld: ${nlN(m.volRatio,1)}× een gewone dag.`,`Trading is ${W14.busy(m.volRatio)}: ${nlN(m.volRatio,1)}× an ordinary day.`));
  if(isC&&mk&&mk.n){const up=Math.round(mk.breadth*mk.n);facts.push(L(`${up} van de ${mk.n} grootste munten staan hoger; de markt als geheel ${pct(mk.vw)}.`,`${up} of the ${mk.n} largest coins are higher; the market as a whole ${pct(mk.vw)}.`))}
  if(mh)facts.push(L(`Het grootste deel van de beweging gebeurde tussen ${hhmm(mh.t)} en ${hhmm(mh.t+HOUR)}${mh.share!=null?` (ongeveer ${Math.round(mh.share*100)}% van de beweging)`:''}.`,`The biggest part of the move happened between ${hhmm(mh.t)} and ${hhmm(mh.t+HOUR)}${mh.share!=null?` (about ${Math.round(mh.share*100)}% of the move)`:''}.`));
  const causes=(w.causes||[]).map(c=>({k:c.k,d:c.d,sh:c.share||0,lvl:(c.share||0)>=.5?L('Waarschijnlijk','Likely'):(c.share||0)>=.25?L('Mogelijk','Possible'):L('Klein deel','Small part')}));
  const mkt=isC&&btc&&a!==btc&&btc.ch24!=null&&Math.sign(btc.ch24)===Math.sign(ch)&&Math.abs(btc.ch24)>=Math.abs(ch)*.6;
  const news=(w.causes||[]).flatMap(c=>c.src||[]);const seen=new Set();
  for(const c of news){if(!c||seen.has(c.title))continue;seen.add(c.title);let v,ok;
    const tone=c.tone>.15?1:c.tone<-.15?-1:0,fits=tone===0?null:tone===Math.sign(ch);
    if(mh&&c.t>mh.t+HOUR){ok=false;v=L(`Verscheen om ${hhmm(c.t)}, ná het grootste deel van de beweging. Het verklaart de beweging dus waarschijnlijk niet; het kan er juist een reactie op zijn.`,`Published at ${hhmm(c.t)}, after most of the move. So it probably does not explain the move; it may be a reaction to it.`)}
    else if(mh){ok=fits!==false;v=L(`Verscheen om ${hhmm(c.t)}, vóór of tijdens de grootste beweging. ${fits===false?'Maar de toon past niet bij de richting van de beweging.':fits?'De toon past bij de richting, dus het kan een oorzaak zijn.':'De toon is neutraal.'}`,`Published at ${hhmm(c.t)}, before or during the biggest move. ${fits===false?'But its tone does not match the direction of the move.':fits?'Its tone matches the direction, so it may be a cause.':'Its tone is neutral.'}`)}
    else{ok=fits!==false;v=L(`Verscheen om ${hhmm(c.t)}. Vantis weet niet precies wanneer de beweging begon, dus het verband is niet zeker.`,`Published at ${hhmm(c.t)}. Vantis does not know exactly when the move started, so the link is not certain.`)}
    if(mkt)v+=' '+L('Bitcoin en de hele markt bewegen ongeveer even hard mee; dat maakt dit nieuws minder waarschijnlijk de hoofdoorzaak.','Bitcoin and the whole market are moving about as much; that makes this news less likely to be the main cause.');
    checks.push({t:c.title,src:c.sources?[...c.sources].slice(0,3).join(', '):'',ok,v})}
  const macro=Radar.all().filter(e=>e.t<Date.now()&&Date.now()-e.t<26*HOUR&&e.type!=='EARN');
  for(const e of macro){const after=mh&&e.t>mh.t+HOUR;checks.push({t:e.title,src:e.src||'',ok:!after,v:after?L(`Gepubliceerd om ${hhmm(e.t)}, ná de grootste beweging: waarschijnlijk niet de oorzaak.`,`Published at ${hhmm(e.t)}, after the biggest move: probably not the cause.`):mh?L(`Gepubliceerd om ${hhmm(e.t)}, vóór of tijdens de grootste beweging: kan meespelen.`,`Published at ${hhmm(e.t)}, before or during the biggest move: may play a part.`):L(`Gepubliceerd om ${hhmm(e.t)}. Of het de beweging verklaart, is niet te zeggen zonder exact tijdstip van de beweging.`,`Published at ${hhmm(e.t)}. Whether it explains the move cannot be said without the exact time of the move.`)})}
  for(const c of (w.checks||[]).filter(c=>c.st==='u'))unsure.push(`<b>${esc(c.q)}</b> <span>${esc(c.d)}</span>`);
  if(!unsure.some(x=>/iquidati/.test(x)))unsure.push(esc(L('Liquidaties (gedwongen verkopen) en on-chain data zijn nog niet gekoppeld; die kunnen ook een rol spelen.','Liquidations (forced selling) and on-chain data are not connected yet; they may also play a part.')));
  if(!causes.length||w.unknown)unsure.unshift(esc(L('De oorzaak is nog onbekend. Vantis vult dat niet in met een gok.','The cause is still unknown. Vantis does not fill that in with a guess.')));
  unsure.push(esc(L('Twee dingen die tegelijk gebeuren, hoeven niet met elkaar te maken te hebben.','Two things happening at the same time are not necessarily related.')));
  return {facts,causes,checks,unsure}}
function why3HTML(a,w){const r=why3(a,w);
  return `<div class="why14"><div class="card"><div class="chead"><h2>${ico('check')}${L('Wat de data laat zien','What the data shows')}</h2><span class="src">${L('Gemeten, geen mening','Measured, not an opinion')}</span></div><ul>${r.facts.map(f=>`<li>${esc(f)}</li>`).join('')}</ul></div>
    <div class="card"><div class="chead"><h2>${ico('why')}${L('Mogelijke oorzaken','Possible causes')}</h2><span class="src">${L('Hoe sterk het bewijs is','How strong the evidence is')}</span></div>${r.causes.length?r.causes.map(c=>`<div class="c14"><span class="tag ${c.sh>=.5?'up':''}">${esc(c.lvl)}</span><div><b>${esc(c.k)}</b><p>${esc(c.d)}</p></div></div>`).join(''):`<p class="muted" style="margin:0">${L('Geen oorzaak aangetoond.','No cause shown.')}</p>`}
      ${r.checks.length?`<h3 class="h14">${L('Verklaart het nieuws de beweging?','Does the news explain the move?')}</h3>${r.checks.map(c=>`<div class="c14"><span class="tag ${c.ok?'':'down'}">${c.ok?L('Kan','Could be'):L('Waarschijnlijk niet','Probably not')}</span><div><b>${esc(c.t)}</b>${c.src?`<small class="src"> · ${esc(c.src)}</small>`:''}<p>${esc(c.v)}</p></div></div>`).join('')}`:''}</div>
    <div class="card"><div class="chead"><h2>${ico('info')}${L('Wat niet zeker is','What is not certain')}</h2></div><ul>${r.unsure.map(f=>`<li>${f}</li>`).join('')}</ul></div></div>`}
{const wl=Pages.waarom.live;Pages.waarom.live=function(el,arg,kind){const had=$('#wbody',el)&&$('#wbody',el).dataset.f;wl.call(this,el,arg,kind);if(had&&kind!=='calc')return;const b=$('#wbody',el);if(!b||!this.a||!this.w||$('.why14',b))return;
  const first=b.firstElementChild;if(first)first.insertAdjacentHTML('afterend',why3HTML(this.a,this.w));else b.insertAdjacentHTML('afterbegin',why3HTML(this.a,this.w))}}

/* =====================================================================
   5. IMPACT SCORE — "Waarom deze score?"
   ===================================================================== */
const IMP14={M:[['Hoe groot en onverwacht','How big and unexpected'],['Hoeveel groter de beweging of verrassing is dan normaal.','How much bigger the move or surprise is than usual.']],
  B:[['Hoe breed','How broad'],['Hoeveel van de markt dezelfde kant op beweegt, of hoeveel munten en aandelen het raakt.','How much of the market moves the same way, or how many coins and stocks it affects.']],
  V:[['Hoeveel er gehandeld wordt','How much is traded'],['Het handelsvolume vergeleken met een gewone dag.','Trading volume compared with an ordinary day.']],
  R:[['Hoe belangrijk','How important'],['Hoe groot de munt of het aandeel is, of hoe belangrijk dit soort nieuws is voor crypto en aandelen.','How big the coin or stock is, or how important this kind of news is for crypto and stocks.']],
  S:[['Hoe snel','How fast'],['Hoeveel van de beweging in de laatste 3 uur gebeurde.','How much of the move happened in the last 3 hours.']],
  H:[['Wat het vroeger deed','What it did before'],['Hoe sterk dit soort gebeurtenissen de markt eerder liet bewegen (bijv. een Fed-besluit meer dan een klein bericht).','How strongly this type of event moved the market before (e.g. a Fed decision more than a small news item).']],
  Q:[['Hoe betrouwbaar','How reliable'],['Beursdata en officiële bronnen tellen volledig; nieuws van één bron minder, van meerdere bronnen meer.','Exchange data and official sources count in full; news from one source less, from several sources more.']]};
const lvl4=v=>v>=.75?L('zeer hoog','very high'):v>=.5?L('hoog','high'):v>=.25?L('gemiddeld','medium'):v>0?L('laag','low'):L('geen','none');
function whyScore(e){if(!e||!e.I)return;const P=e.I.parts.map(p=>({...p,pt:Math.round(p.v*p.w*100),max:Math.round(p.w*100)})).sort((x,y)=>y.pt-x.pt);
  const sum=P.reduce((s,p)=>s+p.pt,0);const lab=e.score>=80?L('zeer hoge','very high'):e.score>=60?L('hoge','high'):e.score>=40?L('gemiddelde','medium'):e.score>=20?L('lage','low'):L('minimale','minimal');
  drawer(L(`Waarom ${e.score}/100?`,`Why ${e.score}/100?`),`<div class="ws14"><p class="ws14t"><b>${esc(e.title)}</b></p>
    <p>${esc(L(`Vantis telt zeven dingen bij elkaar op. Elk onderdeel kan een vast aantal punten opleveren; samen maximaal 100. Deze gebeurtenis haalt ${e.score} punten: een ${lab} marktimpact.`,`Vantis adds up seven things. Each part can earn a fixed number of points; together at most 100. This event scores ${e.score} points: a ${lab} market impact.`))}</p>
    <div class="ws14l">${P.map(p=>{const t=IMP14[p.k]||[[p.n,p.n],['','']];return `<div class="ws14r"><div class="ws14h"><b>${esc(L(...t[0]))}</b><span class="num">${p.pt} / ${p.max}</span></div><div class="tr"><i style="width:${p.max?Math.round(p.pt/p.max*100):0}%"></i></div><small>${esc(L(...t[1]))} ${esc(L('Hier:','Here:'))} <b>${esc(lvl4(p.v))}</b>.</small></div>`}).join('')}</div>
    <p class="ws14s num">${P.filter(p=>p.pt).map(p=>p.pt).join(' + ')||0} ${sum===e.score?'=':'≈'} <b>${e.score}</b>${sum!==e.score?` <span class="faint">(${L('punten per onderdeel zijn afgerond','points per part are rounded')})</span>`:''}</p>
    <div class="callout"><b>${L('Wat de score níet zegt','What the score does not say')}</b><br>${esc(L('Of de koers stijgt of daalt. De score zegt hoe groot de mogelijke invloed is, niet welke kant op. De mogelijke richting staat er los bij.','Whether the price goes up or down. The score says how big the possible influence is, not which way. The possible direction is shown separately.'))}</div>
    <p class="src" style="margin-top:14px">${esc(L('Gebruikte data','Data used'))}: ${esc((e.src||[]).join(', ')||'Bitvavo')} · ${esc(L('gemeten om','measured at'))} ${hhmm(e.first||Date.now())}${(e.assets||[]).length?' · '+esc((e.assets||[]).slice(0,6).join(', ')):''}</p>
    <p style="margin-top:10px"><a class="lnk" href="#leren-impactscore">${L('Les: werken met de Impact Score →','Lesson: working with the Impact Score →')}</a></p></div>`,b=>b.querySelectorAll('a[href^="#"]').forEach(x=>x.addEventListener('click',()=>closeOverlay())))}
{const ir=impRow;impRow=function(e,open){const h=ir(e,open);return h.replace(/(<div class="meta">)/,`<button type="button" class="ws14b" data-ws="${esc(e.id)}">${ico('info')}${L('Waarom deze score?','Why this score?')}</button>$1`)}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ws]');if(!b)return;e.preventDefault();e.stopPropagation();const ev=S.events.get?S.events.get(b.dataset.ws):[...S.events.values()].find(x=>x.id===b.dataset.ws);whyScore(ev)},true);

/* =====================================================================
   6. VANTIS AI ALS UITLEGHULP VOOR BEGINNERS
   ===================================================================== */
{const ap=aiPanelHTML;aiPanelHTML=function(){const h=ap();if(S.settings.mode==='pro')return h;
  const q=I18N.lang==='en'?['Why is Bitcoin moving?','What is an uptrend?','What does volume mean?','What does today\'s market move mean?']:['Waarom beweegt Bitcoin?','Wat is een uptrend?','Wat betekent volume?','Wat betekent de marktbeweging van vandaag?'];
  return h.replace(/<div class="aisug">[\s\S]*?<\/div>/,`<div class="aisug">${q.map(s=>`<button class="chip" data-aisug="${esc(s)}">${esc(s)}</button>`).join('')}</div>`)}}
{const aa=aiAutoHTML;aiAutoHTML=function(){return `<div class="sim14 sm">${ico('trade')}<b>${L('OEFENGELD','PRACTICE MONEY')}</b><span>${L('De autopilot handelt alleen met oefengeld.','The autopilot only trades with practice money.')}</span></div>`+aa()}}

/* =====================================================================
   7. OEFENGELD OVERAL DUIDELIJK
   ===================================================================== */
const simBadge=()=>`<div class="sim14">${ico('trade')}<b>${L('OEFENGELD','PRACTICE MONEY')}</b><span>${L('Je handelt met nepgeld tegen echte koersen. Er gaat geen echt geld om en er worden geen echte orders geplaatst.','You trade with pretend money at real prices. No real money is involved and no real orders are placed.')}</span></div>`;
{const hh=Pages.handel.html;Pages.handel.html=function(a){return hh.call(this,a).replace(/<div class="kicker">Oefenen met virtueel geld<\/div>/,'').replace(/(<div class="phead">)/,simBadge()+'$1')}}
{const ah=Pages.asset.html;Pages.asset.html=function(arg){return ah.call(this,arg).replace(/(<h2>Handelen<\/h2>)/,`$1<span class="tag sim">${L('Oefengeld','Practice money')}</span>`)}}

/* =====================================================================
   8. RONDKIJKEN ZONDER ACCOUNT
   ===================================================================== */
const G14={on(){try{return sessionStorage.getItem('vantis.guest')==='1'}catch(e){return false}},set(v){try{v?sessionStorage.setItem('vantis.guest','1'):sessionStorage.removeItem('vantis.guest')}catch(e){}},
  reg(){this.set(false);location.href='/app?start=register'+(I18N.lang==='nl'?'&lang=nl':'')}};
if(/[?&]start=try\b/.test(location.search)){G14.set(true);try{history.replaceState(null,'',location.pathname+location.hash)}catch(e){}}
function guestWall(title,body){dlg(`<h2>${esc(title)}</h2><p class="muted">${esc(body)}</p><div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap"><button class="btn" id="gw14">${L('Gratis account maken','Create a free account')}</button><button class="btn ghost" id="gw14n">${L('Verder rondkijken','Keep looking around')}</button></div>`,c=>{$('#gw14',c).onclick=()=>G14.reg();$('#gw14n',c).onclick=closeOverlay})}
function v14Guest(){S.guest=true;document.body.classList.add('isguest14');if(!$('#guest14')){const m=$('.main');if(m)m.insertAdjacentHTML('afterbegin',`<div class="guest14" id="guest14"><span>${ico('info')}${L('Je kijkt rond zonder account. Wat je doet, blijft alleen in deze browser.','You are looking around without an account. What you do stays in this browser only.')}</span><button type="button" class="btn sm" id="g14reg">${L('Gratis account maken','Create a free account')}</button></div>`);$('#g14reg').onclick=()=>G14.reg()}
  const av=$('#avatar');if(av){av.textContent='?';av.onclick=e=>{e.preventDefault();guestWall(L('Je hebt nog geen account','You don\'t have an account yet'),L('Met een gratis account bewaar je je voortgang, oefenportefeuille en instellingen op al je apparaten.','With a free account you keep your progress, practice portfolio and settings on all your devices.'))}}}
{const ai0=Auth.init;Auth.init=async function(){if(!(Api.on&&Api.token)&&G14.on()){$('#login').classList.add('hidden');this.enter();v14Guest();return}const r=await ai0.call(this);v14LoginBtn();return r}}
function v14LoginBtn(){const s1=$('#step1');if(!s1||$('#guest14b'))return;const p=document.createElement('div');p.className='try14';p.innerHTML=`<span>${L('Eerst kijken hoe het werkt?','Want to see how it works first?')}</span><button type="button" class="btn ghost" id="guest14b">${L('Rondkijken zonder account','Look around without an account')}</button>`;
  const rl=$('#regline');(rl||s1.lastElementChild).after(p);$('#guest14b').onclick=()=>{G14.set(true);Auth.enter();v14Guest()}}
{const ak=aiAsk;aiAsk=function(q){if(S.guest){guestWall(L('Vantis AI met een gratis account','Vantis AI with a free account'),L('Vragen stellen aan Vantis AI kan met een gratis account. Uitleg in gewone taal ("Begrijp deze markt") werkt ook zonder account.','Asking Vantis AI questions works with a free account. Plain-language explanations ("Understand this market") also work without an account.'));return}return ak(q)}}
for(const k of ['vrienden','beheer'])if(Pages[k]){const P=Pages[k],h=P.html,m=P.mount,l=P.live;P.html=function(a){return S.guest?`<div class="phead"><div><h1>${esc(P.title?P.title(a):k)}</h1></div></div><div class="card"><p class="muted" style="margin-top:0">${L('Hiervoor heb je een gratis account nodig.','You need a free account for this.')}</p><button class="btn" id="g14p">${L('Gratis account maken','Create a free account')}</button></div>`:h.call(this,a)};
  P.mount=function(el,a){if(S.guest){$('#g14p',el).onclick=()=>G14.reg();return}return m&&m.call(this,el,a)};P.live=function(el,a,kd){if(S.guest)return;return l&&l.call(this,el,a,kd)}}

/* =====================================================================
   9. ABONNEMENTEN: 1-op-1 coaching los van Ultimate
   ===================================================================== */
PLANF.ultimate=[L('Alles van Elite','Everything in Elite'),L('Ultimate-lounge in Discord','Ultimate lounge in Discord'),L('Vantis AI: 5× zoveel vragen per dag','Vantis AI: 5× as many questions per day'),L('Alle stijlen direct vrijgespeeld','All styles unlocked straight away'),L('Als eerste nieuwe functies testen','Be first to test new features')];
PLANF.black=[L('Alles van Ultimate','Everything in Ultimate'),L('1-op-1 coaching','1-on-1 coaching'),L('Onbeperkt Vantis AI','Unlimited Vantis AI'),L('Vantis Black-rol in Discord','Vantis Black role in Discord')];
{const ph=Pages.premium.html;Pages.premium.html=function(){return ph.call(this).replace(/Leer traden met de Vantis Academy vanaf Plus, haal certificaten met Pro, krijg begeleiding met Elite en 1-op-1 coaching met Ultimate\./,L('Leer traden met de Vantis Academy vanaf Plus, haal certificaten met Pro en krijg begeleiding met Elite.','Learn to trade with the Vantis Academy from Plus, earn certificates with Pro and get guidance with Elite.'))}
  const pl=Pages.premium.live;Pages.premium.live=function(el,a,k){pl.call(this,el,a,k);const bc=$('.blackcard',el);if(bc&&!$('.coach14',el))bc.insertAdjacentHTML('afterend',`<div class="card coach14"><div><b>${L('1-op-1 coaching','1-on-1 coaching')}</b><p class="muted" style="margin:4px 0 0">${L('Persoonlijke sessies met een coach zitten niet in een abonnement. Die boek je los; de prijs volgt.','Personal sessions with a coach are not part of a subscription. You book them separately; pricing to follow.')}</p></div></div>`)}}
