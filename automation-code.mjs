const st=state||{psu:{prev:{items:[]}},case:{prev:{items:[]}},monitor:{prev:{items:[]}}};
const money=function(n){return n.toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})};
const enU=function(s){return s.replace(/золотой сертификат 80 Plus/gi,'Gold 80 Plus').replace(/платиновый сертификат 80 Plus/gi,'Platinum 80 Plus').replace(/титановый сертификат 80 Plus/gi,'Titanium 80 Plus').replace(/серебряный сертификат 80 Plus/gi,'Silver 80 Plus').replace(/бронзовый сертификат 80 Plus/gi,'Bronze 80 Plus').replace(/базовый сертификат 80 Plus/gi,'Basic 80 Plus').replace(/золотой сертификат/gi,'Gold').replace(/платиновый сертификат/gi,'Platinum').replace(/титановый сертификат/gi,'Titanium').replace(/серебряный сертификат/gi,'Silver').replace(/бронзовый сертификат/gi,'Bronze').replace(/базовый сертификат/gi,'Basic').replace(/полумодульный/g,'semi-modular').replace(/модульный/g,'modular').replace(/вентилятор/g,'fan').replace(/без fanов/g,'no fans').replace(/черный/g,'black').replace(/белый/g,'white').replace(/серый/g,'gray').replace(/синий/g,'blue').replace(/красный/g,'red').replace(/зеленый/g,'green').replace(/желтый/g,'yellow').replace(/фиолетовый/g,'purple').replace(/розовый/g,'pink').replace(/голубой/g,'light blue').replace(/БП отсутствует/g,'PSU not included').replace(/для плат/g,'for boards').replace(/яркость/g,'brightness').replace(/нит/g,'nits').replace(/глубина/g,'depth').replace(/бит/g,'bit').replace(/изогнутый/g,'curved').replace(/кривизна/g,'curvature').replace(/рантайм/g,'runtime').replace(/модулей/g,'modules').replace(/модуля/g,'modules').replace(/модуль/g,'module').replace(/по (\d+)/g,'x$1').replace(/ГБ/g,'GB').replace(/ТБ/g,'TB').replace(/Вт/g,'W').replace(/МГц/g,'MHz').replace(/Гц/g,'Hz').replace(/МБайт\/с/g,'MB/s');};
const rgbRe=/RGB|ARGB|многоцветн|подсветк/i;
const plainBlackRe=/^\s*цвет\s+черный\s*$/i;
const nonBlackNameRe=/\bwhite\b|бел(?:ый|ая|ое)/i;
const atxPsuRe=/^ATX\b/i;

/* ---------- thresholds ---------- */
const MIN_DISC=15;          // Onliner discount (%) threshold
const MIN_DROP_PCT=0.10;    // per-product 30d low drop threshold (10%)
const CAPS={psu:300,case:200,monitor:600};
const RAM_CAPS={16:1000,32:1500};
const DROP_HOLD_DAYS=3;     // keep a fresh per-product 30d low visible while price holds
const SUMMARY_MS=6*3600000-10*60000;

const nowMs=new Date(now).getTime();
const isoDay=function(ms){return new Date(ms).toISOString().slice(0,10);};
const today=isoDay(nowMs);
const cutoff=isoDay(nowMs-30*86400000);
const dropHoldCutoff=isoDay(nowMs-DROP_HOLD_DAYS*86400000);
const sentCutoff=isoDay(nowMs-90*86400000);

// meaningful drop: at least 10% AND at least 10 BYN
const meaningfulDrop=function(prev,cur){return cur<=prev-Math.max(10,prev*MIN_DROP_PCT)+1e-9;};

const BASE_URLS={
  psu:'https://catalog.onliner.by/sdapi/catalog.api/search/powersupply?power_sup%5Bfrom%5D=750&80plus_conform%5B0%5D=golden&80plus_conform%5B1%5D=platinum&80plus_conform%5B2%5D=titanium&price%5Bto%5D=300',
  case:'https://catalog.onliner.by/sdapi/catalog.api/search/chassis?formfactor%5B0%5D=atx&formfactor%5B1%5D=matx&material_window%5B0%5D=glass&price%5Bto%5D=200&fans_chassis=1&num_fun_chassis%5Bfrom%5D=2&color_shassis%5B0%5D=black&case_illuminat=0&case_illumctrl=0',
  monitor:'https://catalog.onliner.by/sdapi/catalog.api/search/display?diagonal%5Bfrom%5D=270&diagonal%5Bto%5D=270&matrix_type_d%5B0%5D=ips&resolution%5Bfrom%5D=2560x1440&disp_refreshrate%5Bfrom%5D=100hz&price%5Bto%5D=600'
};
const CASE_LIT_FANS=['multicolor','argb','rgbfix','white','blue','green','red','orange','magenta','dblue']
  .map(function(v,i){return 'coocolor_shassis%5B'+i+'%5D='+v;}).join('&');
const NAMES={psu:'PSU',case:'Case',monitor:'Monitor'};
const KINDS=['psu','case','monitor'];
const apiHd={'Accept':'application/json','User-Agent':'price-tracker/1.0 (personal use)'};

const fetchPages=async function(baseUrl,order,maxPages){
  const out=[];
  let okAny=false;
  for(let page=1;page<=maxPages;page++){
    try{
      const r=await fetch(baseUrl+'&order='+order+'&limit=50&page='+page,{headers:apiHd});
      if(r.status!==200)break;
      let j=null;try{j=await r.json();}catch(e){}
      if(!j||!Array.isArray(j.products))break;
      okAny=true;
      for(const p of j.products)out.push(p);
      const last=(j.page&&j.page.last)?j.page.last:1;
      if(page>=last||j.products.length===0)break;
    }catch(e){break;}
  }
  return okAny?out:null;
};

const parseHw=function(kind,p){
  if(!p||!p.prices||!p.prices.price_min)return null;
  const price=+p.prices.price_min.amount;
  if(!isFinite(price)||price<=0||price>CAPS[kind])return null;
  const mfr=p.manufacturer&&p.manufacturer.name?p.manufacturer.name+' ':'';
  const name=p.name||'';
  const descList=Array.isArray(p.description_list)?p.description_list:[];
  const rawDesc=descList.join(' ');
  const rgb=rgbRe.test(name+' '+rawDesc);
  if(kind==='case'){
    if(rgb||nonBlackNameRe.test(name))return null;
    const colorLine=descList.find(function(s){return /цвет/i.test(s);});
    if(colorLine&&!plainBlackRe.test(colorLine))return null;
  }
  if(kind==='psu'&&!atxPsuRe.test(descList[0]||''))return null;
  return {
    id:String(p.id),
    n:enU((mfr+name).trim()),
    cfg:enU(descList.slice(0,3).join(' · ')),
    price:price,
    offers:p.prices.offers&&p.prices.offers.count?p.prices.offers.count:0,
    disc:p.sale&&p.sale.discount?p.sale.discount:0,
    med:p.sale&&p.sale.min_prices_median?+p.sale.min_prices_median.amount:null,
    r:p.reviews&&p.reviews.rating?p.reviews.rating/10:0,
    rc:p.reviews&&p.reviews.count?p.reviews.count:0,
    u:p.html_url||''
  };
};

const notes=[];
const newStates={};
const pools={psu:null,case:null,monitor:null};

/* ---------- fetch full filtered pools per hardware department ---------- */
for(const kind of KINDS){
  let raw=null;
  if(kind==='case'){
    // Fetch plain black cases without case lighting/controller, and exclude any with lit fans
    const allBlack=await fetchPages(BASE_URLS.case,'price%3Aasc',6);
    const litFans=allBlack?await fetchPages(BASE_URLS.case+'&'+CASE_LIT_FANS,'price%3Aasc',6):null;
    if(allBlack&&litFans){
      const litIds=new Set();
      for(const p of litFans)if(p&&p.id!=null)litIds.add(String(p.id));
      raw=[];
      for(const p of allBlack){
        if(!p||p.id==null||litIds.has(String(p.id)))continue;
        raw.push(p);
      }
    }
  }else{
    // PSU (~53 items) and Monitor (~40 items) fit completely within 2x50 pages
    raw=await fetchPages(BASE_URLS[kind],'price%3Aasc',2);
  }
  if(raw){
    const list=[];
    const seen=new Set();
    for(const p of raw){
      const item=parseHw(kind,p);
      if(!item||seen.has(item.id))continue;
      seen.add(item.id);
      list.push(item);
    }
    pools[kind]=list;
  }else{
    notes.push(NAMES[kind]+' unavailable, showing last snapshot');
  }
}

/* ---------- Option 1: Per-product 30-day low tracking ---------- */
const itemLowPrev=(st.itemLow&&typeof st.itemLow==='object')?st.itemLow:{};
const itemLowNow={};
for(const id of Object.keys(itemLowPrev)){
  const e=itemLowPrev[id];
  if(!e||!e.t||e.t<cutoff)continue;
  itemLowNow[id]=Object.assign({},e);
}

// update one product's 30-day low state; reports whether a meaningful drop is fresh / still holding
const trackItemLow=function(i){
  const prev=itemLowPrev[i.id];
  let pLow=i.price,dLow=today,ref=i.price,rd=today;
  let dropFrom=null,dropAt=null,dropDay=null,freshDrop=false;
  if(prev&&prev.t&&prev.t>=cutoff){
    const validLow=prev.d&&prev.d>=cutoff&&isFinite(+prev.p);
    pLow=validLow?Math.min(+prev.p,i.price):i.price;
    dLow=(validLow&&+prev.p<=i.price)?prev.d:today;
    const validRef=prev.rd&&prev.rd>=cutoff&&isFinite(+prev.ref);
    ref=validRef?+prev.ref:pLow;
    rd=validRef?prev.rd:dLow;
    if(prev.dropDay&&prev.dropDay>=dropHoldCutoff&&isFinite(+prev.dropFrom)&&isFinite(+prev.dropAt)){
      dropFrom=+prev.dropFrom;
      dropAt=+prev.dropAt;
      dropDay=prev.dropDay;
    }
    if(meaningfulDrop(ref,i.price)){
      freshDrop=true;
      dropFrom=ref;
      dropAt=i.price;
      dropDay=today;
      ref=i.price;
      rd=today;
    }
  }
  const holdDrop=!!(dropDay&&dropDay>=dropHoldCutoff&&dropFrom!=null&&meaningfulDrop(dropFrom,i.price));
  const rec={p:pLow,d:dLow,ref:ref,rd:rd,t:today};
  if(holdDrop){rec.dropFrom=dropFrom;rec.dropAt=Math.min(dropAt!=null?dropAt:i.price,i.price);rec.dropDay=dropDay;}
  itemLowNow[i.id]=rec;
  return {freshDrop:freshDrop,isDrop:holdDrop,dropFrom:holdDrop?dropFrom:null,dropPct:holdDrop?(dropFrom-i.price)/dropFrom*100:0};
};
const dealOrder=function(a,b){
  return (b.isDrop?1:0)-(a.isDrop?1:0)||b.disc-a.disc||a.price-b.price;
};

const deals=[];
for(const kind of KINDS){
  const cur=st[kind]||{prev:{items:[]}};
  const prevItems=cur.prev&&Array.isArray(cur.prev.items)?cur.prev.items:[];
  let qualified;
  if(pools[kind]==null){
    qualified=prevItems;
  }else{
    qualified=[];
    for(const i of pools[kind]){
      const low=trackItemLow(i);
      const reasons=[];
      if(i.disc>=MIN_DISC)reasons.push('discount');
      if(low.isDrop)reasons.push('30d low');

      if(reasons.length){
        qualified.push({
          id:i.id,n:i.n,cfg:i.cfg,price:i.price,offers:i.offers,disc:i.disc,med:i.med,r:i.r,rc:i.rc,u:i.u,
          why:reasons,freshDrop:low.freshDrop,isDrop:low.isDrop,dropFrom:low.dropFrom,dropPct:low.dropPct
        });
      }
    }
    qualified.sort(dealOrder);
  }
  newStates[kind]={prev:{items:qualified}};
  for(const i of qualified)deals.push({kind:kind,item:i});
}
newStates.itemLow=itemLowNow;

/* ---------- RAM: 16 GB (1x16 or 2x8, <=1000 BYN) and 32 GB (1x32 or 2x16, <=1500 BYN), >= 5200 MHz ---------- */
const RAM_MIN_HZ=5200;
const ramUrl=function(gb){
  return 'https://catalog.onliner.by/sdapi/catalog.api/search/dram?dramkit%5B0%5D=ddr5dimm&volume_dram%5Bfrom%5D='+gb+'gb&volume_dram%5Bto%5D='+gb+'gb&price%5Bto%5D='+RAM_CAPS[gb];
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
// every priced kit of one capacity under its price cap
const ramPool=async function(gb){
  const cap=RAM_CAPS[gb];
  const raw=await fetchPages(ramUrl(gb),'price%3Aasc',10);
  if(!raw){
    notes.push('RAM '+gb+' GB feed unavailable, showing last snapshot');
    return null;
  }
  const list=[],seen=new Set();
  for(const p of raw){
    const x=parseRam(p);
    if(!x||x.gb!==gb||(x.mods!==1&&x.mods!==2)||x.hz<RAM_MIN_HZ||!(x.price>0)||x.price>cap||seen.has(x.id))continue;
    seen.add(x.id);
    list.push(x);
  }
  return list;
};
const ramPools={16:await ramPool(16),32:await ramPool(32)};

const ramPrevItems=(st.ramDisc&&Array.isArray(st.ramDisc.items))?st.ramDisc.items:[];
const ramPrevMap=new Map(ramPrevItems.map(function(i){return [i.id,i];}));
const ramItems=[];
for(const gb of [16,32]){
  if(ramPools[gb]==null){
    for(const i of ramPrevItems)if(i.gb===gb&&i.price<=RAM_CAPS[gb])ramItems.push(i);
    continue;
  }
  for(const x of ramPools[gb]){
    const low=trackItemLow(x);
    const reasons=[];
    if(x.disc>=MIN_DISC)reasons.push('discount');
    if(low.isDrop)reasons.push('30d low');
    if(reasons.length)ramItems.push(Object.assign({},x,low,{why:reasons}));
  }
}
ramItems.sort(dealOrder);
const ramDeals=ramItems.map(function(i){return {kind:'ram',item:i};});
newStates.ramDisc={items:ramDeals.map(function(d){return d.item;})};

/* ---------- notifications & deduplication ---------- */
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
// announce once; re-notify on higher discount or meaningful (>=10% and >=10 BYN) price drop
const markDeal=function(i){
  const s=sentPrev[i.id];
  const isFresh=!s||i.disc>s.d||meaningfulDrop(s.p,i.price);
  if(isFresh)sentNow[i.id]={d:s?Math.max(s.d,i.disc):i.disc,p:s?Math.min(s.p,i.price):i.price,t:today};
  else if(sentNow[i.id])sentNow[i.id].t=today;
  return isFresh;
};
const freshDeals=deals.filter(function(d){return markDeal(d.item);});
const freshRamDeals=ramDeals.filter(function(d){return markDeal(d.item);});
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

const hasAlert=freshDeals.length>0||freshRamDeals.length>0;
const lastSent=typeof st.lastSent==='number'&&isFinite(st.lastSent)?st.lastSent:0;
const summaryDue=!lastSent||(nowMs-lastSent>=SUMMARY_MS);
if(!hasAlert&&!summaryDue){
  newStates.lastSent=lastSent;
  return {state:newStates,notes:notes};
}
newStates.lastSent=nowMs;

/* ---------- render caption bullets & markdown tables ---------- */
const shortName=function(n){return String(n).replace(/(\d+\s*MHz)\s+\S+$/,'$1');};
const whyParts=function(i){
  const w=Array.isArray(i.why)?i.why:[];
  const parts=[];
  if(w.indexOf('30d low')>=0)parts.push('30d low'+(i.dropPct?' (−'+i.dropPct.toFixed(1).replace('.',',')+'%)':''));
  if(w.indexOf('discount')>=0||w.indexOf('disc')>=0)parts.push('discount');
  return parts;
};
const whyTag=function(i){
  const parts=whyParts(i);
  return parts.length?parts.join(' · '):'discount';
};
const changeLines=[];
if(!hasAlert){
  const counts=['RAM '+ramDeals.length].concat(KINDS.map(function(k){return NAMES[k]+' '+activeBy[k].length;}));
  changeLines.push('6h summary (no new alerts): '+counts.join(' · '));
}
for(const d of freshRamDeals.concat(freshDeals)){
  const i=d.item,s=sentPrev[i.id],label=d.kind==='ram'?'RAM':NAMES[d.kind];
  const tag=whyTag(i);
  if(!s){
    const discTxt=i.disc>0?', −'+i.disc+'%':'';
    const dropTxt=i.isDrop&&i.dropFrom!=null?' (down from '+money(i.dropFrom)+')':'';
    changeLines.push('NEW '+label+' ['+tag+']: '+shortName(i.n)+' — '+money(i.price)+' BYN'+discTxt+dropTxt);
  }else{
    const reasons=[];
    if(i.disc>s.d)reasons.push('discount −'+s.d+'% → −'+i.disc+'%');
    if(meaningfulDrop(s.p,i.price))reasons.push('price '+money(s.p)+' → '+money(i.price)+' BYN');
    if(!reasons.length)reasons.push('now '+money(i.price)+' BYN'+(i.disc>0?', −'+i.disc+'%':''));
    changeLines.push('UPDATED '+label+' ['+tag+']: '+shortName(i.n)+' — '+reasons.join('; '));
  }
}
for(const pi of goneRam){
  changeLines.push('GONE RAM deal: '+shortName(pi.n)+' (was '+money(pi.price)+' BYN)');
}
for(const k of KINDS){
  for(const pi of goneBy[k])changeLines.push('GONE '+NAMES[k]+' deal: '+shortName(pi.n)+' (was '+money(pi.price)+' BYN)');
}

const cell=function(s){return String(s==null?'':s).replace(/\|/g,'/').replace(/\s*\n\s*/g,' ');};
const layoutTag=function(x){return x.mods+'×'+(x.gb/x.mods);};
const deltaFrom=function(curPrice,prevPrice){
  if(curPrice<prevPrice-0.005)return '↓ '+money(prevPrice-curPrice);
  if(curPrice>prevPrice+0.005)return '↑ '+money(curPrice-prevPrice);
  return '—';
};
const deltaOf=function(d){
  const i=d.item,pm=prevMaps[d.kind],o=pm.get(i.id);
  if(!o)return '**new**';
  return deltaFrom(i.price,o.price);
};
const ramDeltaOf=function(i){
  const o=ramPrevMap.get(i.id);
  if(!o)return '**new**';
  return deltaFrom(i.price,o.price);
};
const ratingOf=function(i){return i.rc>0?i.r.toFixed(1).replace('.',',')+' ('+i.rc+')':'—';};

const out=[];
out.push('## RAM');
out.push('');
out.push('| Model | Price, BYN | Discount | Signal | Config | Stores | Rating | Δ | Link |');
out.push('|---|---:|---:|---|---|---:|---|---|---|');
for(const d of ramDeals){
  const i=d.item;
  const cfg=layoutTag(i)+' · '+i.hz+' MHz'+(i.cl?' · CL'+i.cl:'');
  out.push('| '+cell(i.n)+' | '+money(i.price)+' | '+(i.disc>0?'−'+i.disc+'%':'—')+' | '+cell(whyTag(i))+' | '+cfg+' | '+i.offers+' | '+ratingOf(i)+' | '+ramDeltaOf(i)+' | [open]('+i.u+') |');
}

for(const k of KINDS){
  out.push('');
  out.push('## '+NAMES[k]);
  out.push('');
  out.push('| Model | Price, BYN | Discount | Signal | Config | Stores | Rating | Δ | Link |');
  out.push('|---|---:|---:|---|---|---:|---|---|---|');
  for(const d of activeBy[k]){
    const i=d.item;
    const discCol=i.disc>0?'−'+i.disc+'%':'—';
    out.push('| '+cell(i.n)+' | '+money(i.price)+' | '+discCol+' | '+cell(whyTag(i))+' | '+cell(i.cfg)+' | '+i.offers+' | '+ratingOf(i)+' | '+deltaOf(d)+' | [open]('+i.u+') |');
  }
}
return {state:newStates,notes:notes,send:{prompt:out.join('\n'),changes:changeLines}};
