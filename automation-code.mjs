const st=state||{psu:{prev:{items:[]},etag:null},case:{prev:{items:[]},etag:null},monitor:{prev:{items:[]},etag:null},ram:{hist:[],hist32:[]}};
const money=function(n){return n.toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})};
const enU=function(s){return s.replace(/золотой сертификат 80 Plus/gi,'Gold 80 Plus').replace(/платиновый сертификат 80 Plus/gi,'Platinum 80 Plus').replace(/титановый сертификат 80 Plus/gi,'Titanium 80 Plus').replace(/серебряный сертификат 80 Plus/gi,'Silver 80 Plus').replace(/бронзовый сертификат 80 Plus/gi,'Bronze 80 Plus').replace(/базовый сертификат 80 Plus/gi,'Basic 80 Plus').replace(/золотой сертификат/gi,'Gold').replace(/платиновый сертификат/gi,'Platinum').replace(/титановый сертификат/gi,'Titanium').replace(/серебряный сертификат/gi,'Silver').replace(/бронзовый сертификат/gi,'Bronze').replace(/базовый сертификат/gi,'Basic').replace(/полумодульный/g,'semi-modular').replace(/модульный/g,'modular').replace(/вентилятор/g,'fan').replace(/без fanов/g,'no fans').replace(/черный/g,'black').replace(/белый/g,'white').replace(/серый/g,'gray').replace(/синий/g,'blue').replace(/красный/g,'red').replace(/зеленый/g,'green').replace(/желтый/g,'yellow').replace(/фиолетовый/g,'purple').replace(/розовый/g,'pink').replace(/голубой/g,'light blue').replace(/БП отсутствует/g,'PSU not included').replace(/для плат/g,'for boards').replace(/яркость/g,'brightness').replace(/нит/g,'nits').replace(/глубина/g,'depth').replace(/бит/g,'bit').replace(/изогнутый/g,'curved').replace(/кривизна/g,'curvature').replace(/рантайм/g,'runtime').replace(/модулей/g,'modules').replace(/модуля/g,'modules').replace(/модуль/g,'module').replace(/по (\d+)/g,'x$1').replace(/ГБ/g,'GB').replace(/ТБ/g,'TB').replace(/Вт/g,'W').replace(/МГц/g,'MHz').replace(/Гц/g,'Hz').replace(/МБайт\/с/g,'MB/s');};
const rgbRe=/RGB|ARGB|многоцветн/i;
const MIN_DISC=20;
const SUMMARY_MS=6*3600000-10*60000;
const URLS={psu:'https://catalog.onliner.by/sdapi/catalog.api/search/powersupply?power_sup%5Bfrom%5D=750&80plus_conform%5B0%5D=golden&80plus_conform%5B1%5D=platinum&80plus_conform%5B2%5D=titanium&price%5Bto%5D=300&order=discount%3Adesc&limit=30&page=1',case:'https://catalog.onliner.by/sdapi/catalog.api/search/chassis?formfactor%5B0%5D=atx&formfactor%5B1%5D=matx&material_window%5B0%5D=glass&price%5Bto%5D=200&fans_chassis=1&num_fun_chassis%5Bfrom%5D=2&order=discount%3Adesc&limit=30&page=1',monitor:'https://catalog.onliner.by/sdapi/catalog.api/search/display?diagonal%5Bfrom%5D=270&diagonal%5Bto%5D=270&matrix_type_d%5B0%5D=ips&resolution%5Bfrom%5D=2560x1440&disp_refreshrate%5Bfrom%5D=100hz&price%5Bto%5D=600&order=discount%3Adesc&limit=30&page=1'};
const CAPS={psu:300,case:200,monitor:600};
const NAMES={psu:'PSU',case:'Case',monitor:'Monitor'};
const KINDS=['psu','case','monitor'];
const deals=[];
const newStates={};
const notes=[];
for(const kind of KINDS){
  const cur=st[kind]||{prev:{items:[]},etag:null};
  const prevItems=cur.prev&&Array.isArray(cur.prev.items)?cur.prev.items:[];
  const sig=URLS[kind]+'|'+CAPS[kind]+'|'+MIN_DISC;
  const hd={'Accept':'application/json','User-Agent':'price-tracker/1.0 (personal use)'};
  if(cur.etag&&cur.sig===sig)hd['If-None-Match']=cur.etag;
  let items=null,etag=cur.sig===sig?cur.etag:null,ok=false;
  try{
    const r=await fetch(URLS[kind],{headers:hd});
    if(r.status===304){items=prevItems;etag=cur.etag;ok=true;}
    else if(r.status===200){
      let j;
      try{j=await r.json();}catch(e){j=null;}
      if(j&&Array.isArray(j.products)){
        items=j.products.map(function(p){
          if(!p||!p.prices||!p.prices.price_min)return null;
          const mfr=p.manufacturer&&p.manufacturer.name?p.manufacturer.name+' ':'';
          const name=p.name||'';
          const descList=Array.isArray(p.description_list)?p.description_list:[];
          return {id:String(p.id),n:enU((mfr+name).trim()),cfg:enU(descList.slice(0,3).join(' · ')),
            rgb:rgbRe.test(name+' '+descList.join(' ')),
            price:+p.prices.price_min.amount,offers:p.prices.offers&&p.prices.offers.count?p.prices.offers.count:0,
            disc:p.sale&&p.sale.discount?p.sale.discount:0,
            med:p.sale&&p.sale.min_prices_median?+p.sale.min_prices_median.amount:null,
            r:p.reviews&&p.reviews.rating?p.reviews.rating/10:0,rc:p.reviews&&p.reviews.count?p.reviews.count:0,u:p.html_url||''};
        }).filter(function(i){return i&&i.disc>=MIN_DISC&&i.price>0&&i.price<=CAPS[kind]&&!(kind==='case'&&i.rgb);});
        etag=r.headers.get('etag');ok=true;
      }
    }
  }catch(e){ok=false;}
  if(!ok){items=prevItems;notes.push(NAMES[kind]+' unavailable, showing last snapshot');}
  newStates[kind]={prev:{items:items},etag:etag,sig:sig};
  for(const i of items) deals.push({kind:kind,item:i});
}
deals.sort(function(a,b){return b.item.disc-a.item.disc||a.item.price-b.item.price;});

/* ---------- RAM: cheapest 16 GB (1x16 or 2x8) and cheapest 32 GB (1x32 or 2x16) on onliner.by, vs 30-day low ---------- */
const nowMs=new Date(now).getTime();
const isoDay=function(ms){return new Date(ms).toISOString().slice(0,10);};
const today=isoDay(nowMs);
const cutoff=isoDay(nowMs-30*86400000);
const sentCutoff=isoDay(nowMs-90*86400000);
const RAM_MIN_HZ=5200;
const ramHd={'Accept':'application/json','User-Agent':'price-tracker/1.0 (personal use)'};
const ramFeed=async function(qs,order){
  try{
    const r=await fetch('https://catalog.onliner.by/sdapi/catalog.api/search/dram?dramkit%5B0%5D=ddr5dimm&'+qs+'&order='+(order||'price%3Aasc')+'&limit=50&page=1',{headers:ramHd});
    if(r.status!==200)return null;
    let j=null;try{j=await r.json();}catch(e){}
    return j&&Array.isArray(j.products)?j.products:null;
  }catch(e){return null;}
};
const parseRam=function(p){
  if(!p||!p.prices||!p.prices.price_min)return null;
  const desc=p.description||'';
  const m=desc.match(/^([\d\s\u00a0]+)\s*ГБ,\s*(\d+)\s*модул/);
  if(!m)return null;
  return {id:String(p.id),gb:parseInt(m[1].replace(/[\s\u00a0]/g,''),10),mods:+m[2],
    hz:+(desc.match(/(\d{4})\s*МГц/)||[])[1]||0,
    cl:+(desc.match(/CL\s*(\d+)/)||[])[1]||0,
    n:enU(p.full_name||p.name||''),
    price:+p.prices.price_min.amount,offers:p.prices.offers&&p.prices.offers.count?p.prices.offers.count:0,
    disc:p.sale&&p.sale.discount?p.sale.discount:0,
    med:p.sale&&p.sale.min_prices_median?+p.sale.min_prices_median.amount:null,
    r:p.reviews&&p.reviews.rating?p.reviews.rating/10:0,rc:p.reviews&&p.reviews.count?p.reviews.count:0,u:p.html_url||''};
};
const raw16=await ramFeed('volume_dram%5Bfrom%5D=16gb&volume_dram%5Bto%5D=16gb');
const raw32=await ramFeed('volume_dram%5Bfrom%5D=32gb&volume_dram%5Bto%5D=32gb');
const rawDisc16=await ramFeed('volume_dram%5Bfrom%5D=16gb&volume_dram%5Bto%5D=16gb','discount%3Adesc');
const rawDisc32=await ramFeed('volume_dram%5Bfrom%5D=32gb&volume_dram%5Bto%5D=32gb','discount%3Adesc');
if(!raw16)notes.push('RAM 16 GB feed unavailable');
if(!raw32)notes.push('RAM 32 GB feed unavailable');
if(!rawDisc16)notes.push('RAM 16 GB discount feed unavailable');
if(!rawDisc32)notes.push('RAM 32 GB discount feed unavailable');
const pickRam=function(prods,gb,modsAllowed){
  if(prods==null)return null;
  const fast=[];
  for(const raw of prods){
    const x=parseRam(raw);
    if(!x||x.gb!==gb||modsAllowed.indexOf(x.mods)<0||x.hz<RAM_MIN_HZ||!x.price||x.price<=0)continue;
    fast.push(x);
  }
  fast.sort(function(a,b){return a.price-b.price;});
  return fast[0]||null;
};
const min16=pickRam(raw16,16,[1,2]);
const min32=pickRam(raw32,32,[1,2]);

const ramDeals=[];
const ramSeen=new Set();
const collectRamDeals=function(prods,gb,modsAllowed){
  if(prods==null)return;
  for(const raw of prods){
    const x=parseRam(raw);
    if(!x||x.gb!==gb||modsAllowed.indexOf(x.mods)<0||x.hz<RAM_MIN_HZ||!x.price||x.price<=0)continue;
    if(x.disc<MIN_DISC)continue;
    if(ramSeen.has(x.id))continue;
    ramSeen.add(x.id);
    ramDeals.push({kind:'ram',item:x});
  }
};
collectRamDeals(rawDisc16,16,[1,2]);
collectRamDeals(rawDisc32,32,[1,2]);
ramDeals.sort(function(a,b){return b.item.disc-a.item.disc||a.item.price-b.item.price;});
const ramPrevItems=(st.ramDisc&&Array.isArray(st.ramDisc.items))?st.ramDisc.items:[];
const ramPrevMap=new Map(ramPrevItems.map(function(i){return [i.id,i];}));
newStates.ramDisc={items:ramDeals.map(function(d){return d.item;})};

// meaningful drop: at least 5% AND at least 10 BYN
const meaningfulDrop=function(prev,cur){return cur<=prev-Math.max(10,prev*0.05)+1e-9;};

const lowTrack=function(prevHist,prevRef,min){
  const kept=(Array.isArray(prevHist)?prevHist:[]).filter(function(h){return h&&h.d&&h.d>=cutoff;}).map(function(h){return {d:h.d,p:+h.p};});
  const priorDays=kept.filter(function(h){return h.d!==today;});
  const todayPrev=kept.filter(function(h){return h.d===today;}).reduce(function(a,h){return a<h.p?a:h.p;},Infinity);
  // anchor = last notified low (or 30-day min on init / window expiry); does not silently ratchet down on un-alerted steps
  let ref=(prevRef&&prevRef.d&&prevRef.d>=cutoff&&isFinite(+prevRef.p))?{d:prevRef.d,p:+prevRef.p}:null;
  if(!ref&&kept.length){
    ref=kept.reduce(function(best,h){return !best||h.p<best.p?h:best;},null);
    if(ref)ref={d:ref.d,p:ref.p};
  }
  let isNew=false,priorMin=null;
  if(min){
    if(ref){
      if(meaningfulDrop(ref.p,min.price)){
        isNew=true;
        priorMin=ref.p;
        ref={d:today,p:min.price};
      }
    }else{
      ref={d:today,p:min.price};
    }
  }
  const hist=priorDays.slice();
  const todayMin=min?Math.min(min.price,todayPrev):(isFinite(todayPrev)?todayPrev:null);
  if(todayMin!=null)hist.push({d:today,p:todayMin});
  const low30=hist.reduce(function(a,h){return h.p<a?h.p:a;},Infinity);
  return {hist:hist,ref:ref,isNew:isNew,priorMin:isNew?priorMin:(isFinite(low30)?low30:null)};
};
const t16=lowTrack(st.ram&&st.ram.hist,st.ram&&st.ram.ref,min16);
const t32=lowTrack(st.ram&&st.ram.hist32,st.ram&&st.ram.ref32,min32);
newStates.ram={hist:t16.hist,hist32:t32.hist,ref:t16.ref,ref32:t32.ref,last:min16?min16.price:null,last32:min32?min32.price:null};

/* ---------- render ---------- */
const prevMaps={};
for(const k of KINDS){
  const pis=(st[k]&&st[k].prev&&Array.isArray(st[k].prev.items))?st[k].prev.items:[];
  prevMaps[k]=new Map(pis.map(function(i){return [i.id,i];}));
}
// notify each deal once; keep history across temporary disappearances (prune after 90 days unseen)
const sentPrev=(st.sent&&typeof st.sent==='object')?st.sent:{};
const sentNow={};
for(const id of Object.keys(sentPrev)){
  const s=sentPrev[id];
  if(!s)continue;
  const seen=s.t||today;
  if(seen>=sentCutoff)sentNow[id]={d:s.d,p:s.p,t:seen};
}
// hardware: re-notify on a higher discount or a meaningful (>=5% and >=10 BYN) price drop
const markHardware=function(i){
  const s=sentPrev[i.id];
  const isFresh=!s||i.disc>s.d||meaningfulDrop(s.p,i.price);
  if(isFresh)sentNow[i.id]={d:s?Math.max(s.d,i.disc):i.disc,p:s?Math.min(s.p,i.price):i.price,t:today};
  else if(sentNow[i.id])sentNow[i.id].t=today;
  return isFresh;
};
// RAM discount deals: re-notify only when the discount percentage itself increases
const markRamDeal=function(i){
  const s=sentPrev[i.id];
  const isFresh=!s||i.disc>s.d;
  if(isFresh)sentNow[i.id]={d:s?Math.max(s.d,i.disc):i.disc,p:s?Math.min(s.p,i.price):i.price,t:today};
  else if(sentNow[i.id])sentNow[i.id].t=today;
  return isFresh;
};
const freshDeals=deals.filter(function(d){return markHardware(d.item);});
const freshRamDeals=ramDeals.filter(function(d){return markRamDeal(d.item);});
newStates.sent=sentNow;
const goneBy={psu:[],case:[],monitor:[]};
for(const k of KINDS){
  const curIds=new Set(newStates[k].prev.items.map(function(i){return i.id;}));
  for(const pi of (prevMaps[k]?Array.from(prevMaps[k].values()):[])){
    if(!curIds.has(pi.id))goneBy[k].push(pi);
  }
}
const curRamIds=new Set(ramDeals.map(function(d){return d.item.id;}));
const goneRam=ramPrevItems.filter(function(pi){return !curRamIds.has(pi.id);});
const activeBy={};
for(const k of KINDS){
  activeBy[k]=deals.filter(function(d){return d.kind===k;});
}
const ramAlert=(t16&&t16.isNew)||(t32&&t32.isNew);
const hasAlert=freshDeals.length>0||freshRamDeals.length>0||ramAlert;
const lastSent=typeof st.lastSent==='number'&&isFinite(st.lastSent)?st.lastSent:0;
const summaryDue=!lastSent||(nowMs-lastSent>=SUMMARY_MS);
if(!hasAlert&&!summaryDue){
  newStates.lastSent=lastSent;
  return {state:newStates,notes:notes};
}
newStates.lastSent=nowMs;

const shortName=function(n){return String(n).replace(/(\d+\s*MHz)\s+\S+$/,'$1');};
const changeLines=[];
if(!hasAlert){
  const counts=KINDS.map(function(k){return NAMES[k]+' '+activeBy[k].length;}).concat(['RAM deals '+ramDeals.length]);
  changeLines.push('6h summary (no new alerts): '+counts.join(' · '));
  const ramParts=[];
  if(min16)ramParts.push('16 GB '+money(min16.price)+' BYN');
  if(min32)ramParts.push('32 GB '+money(min32.price)+' BYN');
  if(ramParts.length)changeLines.push('RAM cheapest: '+ramParts.join(' · '));
}
for(const d of freshDeals){
  const i=d.item,s=sentPrev[i.id],label=NAMES[d.kind];
  if(!s){
    changeLines.push('NEW '+label+' deal: '+shortName(i.n)+' — '+money(i.price)+' BYN, −'+i.disc+'%');
  }else{
    const reasons=[];
    if(i.disc>s.d)reasons.push('discount −'+s.d+'% → −'+i.disc+'%');
    if(meaningfulDrop(s.p,i.price))reasons.push('price '+money(s.p)+' → '+money(i.price)+' BYN');
    if(!reasons.length)reasons.push('now '+money(i.price)+' BYN, −'+i.disc+'%');
    changeLines.push('UPDATED '+label+' deal: '+shortName(i.n)+' — '+reasons.join('; '));
  }
}
for(const d of freshRamDeals){
  const i=d.item,s=sentPrev[i.id];
  if(!s){
    changeLines.push('NEW RAM discount: '+shortName(i.n)+' — '+money(i.price)+' BYN, −'+i.disc+'%');
  }else{
    changeLines.push('HIGHER RAM discount: '+shortName(i.n)+' — −'+s.d+'% → −'+i.disc+'%, now '+money(i.price)+' BYN');
  }
}
for(const k of KINDS){
  for(const pi of goneBy[k])changeLines.push('GONE '+NAMES[k]+' deal: '+shortName(pi.n)+' (was '+money(pi.price)+' BYN)');
}
for(const pi of goneRam){
  changeLines.push('GONE RAM discount: '+shortName(pi.n)+' (was '+money(pi.price)+' BYN)');
}
const addLowChange=function(label,lo,t){
  if(!lo||!t||!t.isNew||t.priorMin==null)return;
  const drop=t.priorMin-lo.price;
  const pct=drop/t.priorMin*100;
  changeLines.push('NEW '+label+' RAM low: '+shortName(lo.n)+' — '+money(lo.price)+' BYN, down '+money(drop)+' BYN ('+pct.toFixed(1).replace('.',',')+'%) from '+money(t.priorMin));
};
addLowChange('16 GB',min16,t16);
addLowChange('32 GB',min32,t32);

const cell=function(s){return String(s==null?'':s).replace(/\|/g,'/').replace(/\s*\n\s*/g,' ');};
const layoutTag=function(x){return x.mods+'×'+(x.gb/x.mods);};
const deltaOf=function(d){
  const i=d.item,pm=prevMaps[d.kind],o=pm.get(i.id);
  if(!o)return '**new**';
  if(i.price<o.price-0.005)return '↓ '+money(o.price-i.price);
  if(i.price>o.price+0.005)return '↑ '+money(i.price-o.price);
  return '—';
};
const ramDeltaOf=function(d){
  const i=d.item,o=ramPrevMap.get(i.id);
  if(!o)return '**new**';
  if(i.price<o.price-0.005)return '↓ '+money(o.price-i.price);
  if(i.price>o.price+0.005)return '↑ '+money(i.price-o.price);
  return '—';
};
const ratingOf=function(i){return i.rc>0?i.r.toFixed(1).replace('.',',')+' ('+i.rc+')':'—';};
const out=[];
for(const k of KINDS){
  out.push('');
  out.push('## '+NAMES[k]);
  out.push('');
  out.push('| Model | Price, BYN | Discount | Config | Stores | Rating | Δ | Link |');
  out.push('|---|---:|---:|---|---:|---|---|---|');
  for(const d of activeBy[k]){
    const i=d.item;
    out.push('| '+cell(i.n)+' | '+money(i.price)+' | −'+i.disc+'% | '+cell(i.cfg)+' | '+i.offers+' | '+ratingOf(i)+' | '+deltaOf(d)+' | [open]('+i.u+') |');
  }
}

out.push('');
out.push('## RAM');
out.push('');
out.push('| Capacity | Cheapest, BYN | Model | Layout | Stores | Rating | 30-day low | Link |');
out.push('|---|---:|---|---|---:|---|---|---|');
const ramRow=function(label,lo,t){
  if(!lo){
    out.push('| '+label+' | — | — | — | — | — | — | — |');
    return;
  }
  const lowTxt=t.isNew?'new low'+(t.priorMin!=null?' (prev '+money(t.priorMin)+')':''):(t.priorMin!=null?'low '+money(t.priorMin)+' BYN':'—');
  out.push('| '+label+' | '+money(lo.price)+' | '+cell(lo.n)+' | '+layoutTag(lo)+' | '+lo.offers+' | '+ratingOf(lo)+' | '+lowTxt+' | [open]('+lo.u+') |');
};
ramRow('16 GB',min16,t16);
ramRow('32 GB',min32,t32);

out.push('');
out.push('## Discounted RAM');
out.push('');
out.push('| Model | Price, BYN | Discount | Config | Stores | Rating | Δ | Link |');
out.push('|---|---:|---:|---|---:|---|---|---|');
for(const d of ramDeals){
  const i=d.item;
  const cfg=layoutTag(i)+' · '+i.hz+' MHz'+(i.cl?' · CL'+i.cl:'');
  out.push('| '+cell(i.n)+' | '+money(i.price)+' | −'+i.disc+'% | '+cfg+' | '+i.offers+' | '+ratingOf(i)+' | '+ramDeltaOf(d)+' | [open]('+i.u+') |');
}
return {state:newStates,notes:notes,send:{prompt:out.join('\n'),changes:changeLines}};
