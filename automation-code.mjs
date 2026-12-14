const st=state||{ssd:{prev:{items:[]},etag:null},psu:{prev:{items:[]},etag:null},case:{prev:{items:[]},etag:null},monitor:{prev:{items:[]},etag:null},ram:{hist:[]}};
const money=function(n){return n.toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})};
const enU=function(s){return s.replace(/золотой сертификат 80 Plus/gi,'Gold 80 Plus').replace(/платиновый сертификат 80 Plus/gi,'Platinum 80 Plus').replace(/титановый сертификат 80 Plus/gi,'Titanium 80 Plus').replace(/серебряный сертификат 80 Plus/gi,'Silver 80 Plus').replace(/бронзовый сертификат 80 Plus/gi,'Bronze 80 Plus').replace(/базовый сертификат 80 Plus/gi,'Basic 80 Plus').replace(/золотой сертификат/gi,'Gold').replace(/платиновый сертификат/gi,'Platinum').replace(/титановый сертификат/gi,'Titanium').replace(/серебряный сертификат/gi,'Silver').replace(/бронзовый сертификат/gi,'Bronze').replace(/базовый сертификат/gi,'Basic').replace(/полумодульный/g,'semi-modular').replace(/модульный/g,'modular').replace(/вентилятор/g,'fan').replace(/без fanов/g,'no fans').replace(/черный/g,'black').replace(/белый/g,'white').replace(/серый/g,'gray').replace(/синий/g,'blue').replace(/красный/g,'red').replace(/зеленый/g,'green').replace(/желтый/g,'yellow').replace(/фиолетовый/g,'purple').replace(/розовый/g,'pink').replace(/голубой/g,'light blue').replace(/БП отсутствует/g,'PSU not included').replace(/для плат/g,'for boards').replace(/яркость/g,'brightness').replace(/нит/g,'nits').replace(/глубина/g,'depth').replace(/бит/g,'bit').replace(/изогнутый/g,'curved').replace(/кривизна/g,'curvature').replace(/рантайм/g,'runtime').replace(/модулей/g,'modules').replace(/модуля/g,'modules').replace(/модуль/g,'module').replace(/ГБ/g,'GB').replace(/ТБ/g,'TB').replace(/Вт/g,'W').replace(/МГц/g,'MHz').replace(/Гц/g,'Hz').replace(/МБайт\/с/g,'MB/s');};
const rgbRe=/RGB|ARGB|многоцветн/i;
const URLS={ssd:'https://catalog.onliner.by/sdapi/catalog.api/search/ssd?interface_ssd%5B0%5D=pcie40x4&interface_ssd%5B1%5D=pcie50x2&interface_ssd%5B2%5D=pcie5x4&volume_hdd%5Bfrom%5D=512gb&price%5Bto%5D=400&order=discount%3Adesc&limit=30&page=1',psu:'https://catalog.onliner.by/sdapi/catalog.api/search/powersupply?power_sup%5Bfrom%5D=750&80plus_conform%5B0%5D=golden&80plus_conform%5B1%5D=platinum&80plus_conform%5B2%5D=titanium&price%5Bto%5D=400&order=discount%3Adesc&limit=30&page=1',case:'https://catalog.onliner.by/sdapi/catalog.api/search/chassis?formfactor%5B0%5D=atx&formfactor%5B1%5D=matx&material_window%5B0%5D=glass&price%5Bto%5D=200&fans_chassis=1&num_fun_chassis%5Bfrom%5D=2&order=discount%3Adesc&limit=30&page=1',monitor:'https://catalog.onliner.by/sdapi/catalog.api/search/display?diagonal%5Bfrom%5D=270&diagonal%5Bto%5D=270&matrix_type_d%5B0%5D=ips&disp_refreshrate%5Bfrom%5D=100hz&price%5Bto%5D=600&order=discount%3Adesc&limit=30&page=1'};
const CAPS={ssd:400,psu:400,case:200,monitor:600};
const NAMES={ssd:'SSD',psu:'PSU',case:'Case',monitor:'Monitor'};
const KINDS=['ssd','psu','case','monitor'];
const deals=[];
const newStates={};
const notes=[];
for(const kind of KINDS){
  const cur=st[kind]||{prev:{items:[]},etag:null};
  const prevItems=cur.prev&&Array.isArray(cur.prev.items)?cur.prev.items:[];
  const hd={'Accept':'application/json','User-Agent':'price-tracker/1.0 (personal use)'};
  if(cur.etag)hd['If-None-Match']=cur.etag;
  let items=null,etag=cur.etag,ok=false;
  try{
    const r=await fetch(URLS[kind],{headers:hd});
    if(r.status===304&&prevItems.length){items=prevItems;etag=cur.etag;ok=true;}
    else if(r.status===200){
      let j;
      try{j=await r.json();}catch(e){j=null;}
      if(j&&j.products){
        items=j.products.map(function(p){
          return {id:String(p.id),n:enU(p.manufacturer.name+' '+p.name),cfg:enU((p.description_list||[]).slice(0,3).join(' · ')),
            rgb:rgbRe.test(p.name+' '+(p.description_list||[]).join(' ')),
            price:+p.prices.price_min.amount,offers:p.prices.offers.count,
            disc:p.sale&&p.sale.discount?p.sale.discount:0,
            med:p.sale&&p.sale.min_prices_median?+p.sale.min_prices_median.amount:null,
            r:p.reviews.rating/10,rc:p.reviews.count,u:p.html_url};
        }).filter(function(i){return i.disc>=50&&i.price>0&&i.price<=CAPS[kind]&&!(kind==='case'&&i.rgb);});
        etag=r.headers.get('etag');ok=true;
      }
    }
  }catch(e){ok=false;}
  if(!ok){items=prevItems;notes.push(NAMES[kind]+' unavailable'+(etag===undefined?'':'')+', showing last snapshot');}
  newStates[kind]={prev:{items:items},etag:etag};
  for(const i of items) deals.push({kind:kind,item:i});
}
deals.sort(function(a,b){return b.item.disc-a.item.disc||a.item.price-b.item.price;});

/* ---------- RAM: cheapest 16 GB stick (track 30-day low) + 32 GB kits on discount ---------- */
const ram={ok16:false,ok32:false,min16:null,kits32:[],hist:[]};
const nowMs=new Date(now).getTime();
const isoDay=function(ms){return new Date(ms).toISOString().slice(0,10);};
const today=isoDay(nowMs);
const cutoff=isoDay(nowMs-30*86400000);
const parseRam=function(p){
  const desc=p.description||'';
  const m=desc.match(/^([\d\s\u00a0]+)\s*ГБ,\s*(\d+)\s*модул/);
  if(!m||!p.prices)return null;
  return {id:String(p.id),gb:parseInt(m[1].replace(/[\s\u00a0]/g,''),10),mods:+m[2],
    hz:+(desc.match(/(\d{4})\s*МГц/)||[])[1]||0,
    n:enU(p.full_name||p.name),cfg:enU((p.description_list||[]).slice(0,2).join(' · ')).replace(/по (\d+)/g,'x$1'),
    price:+p.prices.price_min.amount,offers:p.prices.offers.count,
    disc:p.sale&&p.sale.discount?p.sale.discount:0,
    med:p.sale&&p.sale.min_prices_median?+p.sale.min_prices_median.amount:null,
    r:p.reviews.rating/10,rc:p.reviews.count,u:p.html_url};
};
const ramHd={'Accept':'application/json','User-Agent':'price-tracker/1.0 (personal use)'};
const RAM_BASE='https://catalog.onliner.by/sdapi/catalog.api/search/dram?dramkit%5B0%5D=ddr5dimm&limit=50&page=';
const ramPages=async function(order,pg){ // returns array of raw products or null
  try{
    const r=await fetch(RAM_BASE+pg+'&order='+order,{headers:ramHd});
    if(r.status!==200)return null;
    let j=null;try{j=await r.json();}catch(e){}
    if(!j||!Array.isArray(j.products))return null;
    return j.products;
  }catch(e){return null;}
};
// 16 GB single sticks, ascending price
const cands16=[];
for(let pg=1;pg<=3;pg++){
  const prods=await ramPages('price%3Aasc',pg);
  if(!prods)break;
  for(const raw of prods){const x=parseRam(raw);if(x&&x.mods===1&&x.gb===16&&x.hz>=5200&&x.price>0)cands16.push(x);}
  const lastp=prods[prods.length-1];
  const lp=lastp&&lastp.prices?+lastp.prices.price_min.amount:0;
  if(lp>1100||prods.length<50)break;
}
if(cands16.length){
  cands16.sort(function(a,b){return a.price-b.price;});
  ram.min16=cands16[0];ram.ok16=true;ram.cands16=cands16.slice(0,5);
}
// 32 GB (2x16) kits with a discount
for(let pg=1;pg<=2;pg++){
  const prods=await ramPages('discount%3Adesc',pg);
  if(!prods)break;
  for(const raw of prods){
    const x=parseRam(raw);
    if(x&&x.mods===2&&x.gb===32&&x.disc>=25&&x.price>0&&x.offers>0)ram.kits32.push(x);
  }
  const minD=prods.reduce(function(a,p){const d=p.sale&&p.sale.discount?p.sale.discount:0;return d<a?d:a;},100);
  if(minD<25||prods.length<50)break;
}
if(ram.kits32.length)ram.ok32=true;
ram.kits32.sort(function(a,b){return b.disc-a.disc||a.price-b.price;});
ram.kits32=ram.kits32.slice(0,8);

// alert only on new entrants / bigger discount / lower price, not on every run
const prevK32=new Map(((st.ram&&Array.isArray(st.ram.k32))?st.ram.k32:[]).map(function(k){return [String(k.id),k];}));
const freshK32=ram.kits32.filter(function(k){
  const o=prevK32.get(String(k.id));
  return !o||k.disc>o.disc+0.5||k.price<o.price-0.005;
});

const prevHist=(st.ram&&Array.isArray(st.ram.hist))?st.ram.hist:[];
const keptHist=prevHist.filter(function(h){return h&&h.d&&h.d>=cutoff;}).map(function(h){return {d:h.d,p:+h.p};});
const priorHist=keptHist.filter(function(h){return h.d!==today;});
let newLow=false,priorLow=null;
if(ram.min16&&priorHist.length){
  priorLow=priorHist.reduce(function(a,h){return h.p<a?h.p:a;},Infinity);
  if(isFinite(priorLow)&&ram.min16.price<priorLow-0.005)newLow=true;
}
ram.hist=priorHist.filter(function(h){return h.d!==today;});
if(ram.min16)ram.hist.push({d:today,p:ram.min16.price});
newStates.ram={hist:ram.hist.slice(-62),last:ram.min16?ram.min16.price:null,
  k32:ram.kits32.map(function(k){return {id:k.id,disc:k.disc,price:k.price};})};

/* ---------- render ---------- */
const stamp=new Date(now).toLocaleString('ru-RU',{timeZone:'Europe/Minsk',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const cnt=function(k){return newStates[k].prev.items.length;};
const prevMaps={};
for(const k of KINDS){
  const pis=(st[k]&&st[k].prev&&Array.isArray(st[k].prev.items))?st[k].prev.items:[];
  prevMaps[k]=new Map(pis.map(function(i){return [i.id,i];}));
}
let changed=0;
const rows=deals.map(function(d,n){
  const i=d.item,pm=prevMaps[d.kind],o=pm.size?pm.get(i.id):undefined;
  let dd='—';
  if(pm.size&&!o){dd='**new**';changed++;}
  else if(o&&i.price<o.price-0.005){dd='↓ '+money(o.price-i.price);changed++;}
  else if(o&&i.price>o.price+0.005){dd='↑ '+money(i.price-o.price);changed++;}
  const rt=i.rc>0?i.r.toFixed(1).replace('.',',')+' ('+i.rc+')':'—';
  return '| '+(n+1)+' | '+NAMES[d.kind]+' | '+i.n.replace(/\|/g,'/')+' | '+money(i.price)+' | −'+i.disc+'% | '+i.cfg+' | '+i.offers+' | onliner.by | '+rt+' | '+dd+' | [open]('+i.u+') |';
});
const gone=[];
for(const k of KINDS){
  const curIds=new Set(newStates[k].prev.items.map(function(i){return i.id;}));
  for(const pi of (prevMaps[k]?Array.from(prevMaps[k].values()):[])){ if(!curIds.has(pi.id)) gone.push({kind:k,item:pi}); }
}
changed+=gone.length;

const ramBits=[];
if(!ram.ok16)ramBits.push('⚠️ RAM 16 GB feed unavailable');
if(!ram.ok32)ramBits.push('⚠️ RAM 32 GB feed unavailable');

const ramLines=[];
if(ram.ok16||ram.ok32||ramBits.length){
  ramLines.push('');
  ramLines.push('**RAM** — 16 GB sticks: cheapest on the market · 32 GB kits: discounts ≥25%');
}
if(ram.ok16){
  const lo=ram.min16;
  const rt=lo.rc>0?' · rating '+lo.r.toFixed(1).replace('.',',')+' ('+lo.rc+')':'';
  ramLines.push('');
  ramLines.push((newLow?'🔥 **New 30-day low** — ':'16 GB lowest: ')+'**'+money(lo.price)+' BYN** — '+lo.n+', '+lo.cfg+' · '+lo.offers+' offers'+rt+(newLow&&priorLow?' (previous low '+money(priorLow)+')':'')+' — [open]('+lo.u+')');
  if(ram.cands16&&ram.cands16.length>1){
    const alt=ram.cands16.slice(1,4).map(function(c){return c.n.split(' ').slice(0,2).join(' ')+' '+money(c.price);});
    ramLines.push('Next cheapest: '+alt.join(' · '));
  }
}
if(ram.ok32&&ram.kits32.length){
  ramLines.push('');
  ramLines.push('| # | Kit | Price, BYN | Median, BYN | Discount | Config | Stores | Rating | Link |');
  ramLines.push('|---|---|---:|---:|---|---|---:|---|');
  ram.kits32.forEach(function(k,n){
    const rt=k.rc>0?k.r.toFixed(1).replace('.',',')+' ('+k.rc+')':'—';
    const mark=prevK32.size>0&&freshK32.some(function(f){return f.id===k.id;})?' 🔥':'';
    ramLines.push('| '+(n+1)+' | '+k.n.replace(/\|/g,'/')+mark+' | '+money(k.price)+' | '+(k.med?money(k.med):'—')+' | −'+k.disc+'% | '+k.cfg+' | '+k.offers+' | '+rt+' | [open]('+k.u+') |');
  });
}else if(ram.ok32){
  ramLines.push('');
  ramLines.push('32 GB kits: none at ≥25% discount right now.');
}
if(ramBits.length)ramLines.push('','⚠️ '+ramBits.join('; '));

// 32 GB alert = a kit newly qualifies or its discount/price improved; 16 GB alert = new 30-day low
const ramAlert=newLow||(ram.kits32.length>0&&(prevK32.size===0||freshK32.length>0));

if(!deals.length&&!ramAlert) return {state:newStates};

const out=[];
if(deals.length){
  out.push('**Deals ≥50% (SSD/PSU/Case/Monitor)** — '+stamp+' · models: '+deals.length+' (onliner: SSD '+cnt('ssd')+' · PSU '+cnt('psu')+' · Case '+cnt('case')+' · Monitor '+cnt('monitor')+'), changes: '+changed);
  out.push('');
  out.push('| # | Department | Model | Price, BYN | Discount | Config | Stores | Shop | Rating | Δ | Link |');
  out.push('|---|---|---|---|---|---|---|---|---|---|---|');
  out.push.apply(out,rows);
  let mn=deals[0].item,mnk=deals[0].kind;
  for(const d of deals){ if(d.item.price<mn.price){mn=d.item;mnk=d.kind;} }
  out.push('');
  out.push('Minimum price: **'+money(mn.price)+' BYN** — '+NAMES[mnk]+' '+mn.n+' (onliner.by)');
  out.push('Biggest discount: **−'+deals[0].item.disc+'%** — '+NAMES[deals[0].kind]+' '+deals[0].item.n+', '+money(deals[0].item.price)+' BYN'+(deals[0].item.med?' (median '+money(deals[0].item.med)+' BYN)':''));
  out.push('Shown: '+deals.length+' of '+deals.length);
  if(gone.length)out.push('','Gone: '+gone.slice(0,5).map(function(g){return NAMES[g.kind]+' '+g.item.n+' (was '+money(g.item.price)+')';}).join(' · '));
}else{
  out.push('**Hardware deals ≥50%** — '+stamp+' · nothing at the threshold (price caps: SSD 400 · PSU 400 · Case 200 · Monitor 600)');
  if(gone.length)out.push('','Gone: '+gone.slice(0,5).map(function(g){return NAMES[g.kind]+' '+g.item.n+' (was '+money(g.item.price)+')';}).join(' · '));
}
out.push.apply(out,ramLines);
if(notes.length)out.push('','⚠️ '+notes.join('; '));
return {state:newStates,send:{prompt:out.join('\n')}};
