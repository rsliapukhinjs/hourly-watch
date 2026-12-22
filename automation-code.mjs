const st=state||{ssd:{prev:{items:[]},etag:null},psu:{prev:{items:[]},etag:null},case:{prev:{items:[]},etag:null},monitor:{prev:{items:[]},etag:null},ram:{hist:[],hist32:[]}};
const money=function(n){return n.toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})};
const enU=function(s){return s.replace(/золотой сертификат 80 Plus/gi,'Gold 80 Plus').replace(/платиновый сертификат 80 Plus/gi,'Platinum 80 Plus').replace(/титановый сертификат 80 Plus/gi,'Titanium 80 Plus').replace(/серебряный сертификат 80 Plus/gi,'Silver 80 Plus').replace(/бронзовый сертификат 80 Plus/gi,'Bronze 80 Plus').replace(/базовый сертификат 80 Plus/gi,'Basic 80 Plus').replace(/золотой сертификат/gi,'Gold').replace(/платиновый сертификат/gi,'Platinum').replace(/титановый сертификат/gi,'Titanium').replace(/серебряный сертификат/gi,'Silver').replace(/бронзовый сертификат/gi,'Bronze').replace(/базовый сертификат/gi,'Basic').replace(/полумодульный/g,'semi-modular').replace(/модульный/g,'modular').replace(/вентилятор/g,'fan').replace(/без fanов/g,'no fans').replace(/черный/g,'black').replace(/белый/g,'white').replace(/серый/g,'gray').replace(/синий/g,'blue').replace(/красный/g,'red').replace(/зеленый/g,'green').replace(/желтый/g,'yellow').replace(/фиолетовый/g,'purple').replace(/розовый/g,'pink').replace(/голубой/g,'light blue').replace(/БП отсутствует/g,'PSU not included').replace(/для плат/g,'for boards').replace(/яркость/g,'brightness').replace(/нит/g,'nits').replace(/глубина/g,'depth').replace(/бит/g,'bit').replace(/изогнутый/g,'curved').replace(/кривизна/g,'curvature').replace(/рантайм/g,'runtime').replace(/модулей/g,'modules').replace(/модуля/g,'modules').replace(/модуль/g,'module').replace(/по (\d+)/g,'x$1').replace(/ГБ/g,'GB').replace(/ТБ/g,'TB').replace(/Вт/g,'W').replace(/МГц/g,'MHz').replace(/Гц/g,'Hz').replace(/МБайт\/с/g,'MB/s');};
const rgbRe=/RGB|ARGB|многоцветн/i;
const URLS={ssd:'https://catalog.onliner.by/sdapi/catalog.api/search/ssd?interface_ssd%5B0%5D=pcie40x4&interface_ssd%5B1%5D=pcie50x2&interface_ssd%5B2%5D=pcie5x4&volume_hdd%5Bfrom%5D=512gb&price%5Bto%5D=400&order=discount%3Adesc&limit=30&page=1',psu:'https://catalog.onliner.by/sdapi/catalog.api/search/powersupply?power_sup%5Bfrom%5D=750&80plus_conform%5B0%5D=golden&80plus_conform%5B1%5D=platinum&80plus_conform%5B2%5D=titanium&price%5Bto%5D=400&order=discount%3Adesc&limit=30&page=1',case:'https://catalog.onliner.by/sdapi/catalog.api/search/chassis?formfactor%5B0%5D=atx&formfactor%5B1%5D=matx&material_window%5B0%5D=glass&price%5Bto%5D=200&fans_chassis=1&num_fun_chassis%5Bfrom%5D=2&order=discount%3Adesc&limit=30&page=1',monitor:'https://catalog.onliner.by/sdapi/catalog.api/search/display?diagonal%5Bfrom%5D=270&diagonal%5Bto%5D=270&matrix_type_d%5B0%5D=ips&resolution%5Bfrom%5D=2560x1440&disp_refreshrate%5Bfrom%5D=100hz&price%5Bto%5D=600&order=discount%3Adesc&limit=30&page=1'};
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
    if(r.status===304){items=prevItems;etag=cur.etag;ok=true;}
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
        }).filter(function(i){return i.disc>=30&&i.price>0&&i.price<=CAPS[kind]&&!(kind==='case'&&i.rgb);});
        etag=r.headers.get('etag');ok=true;
      }
    }
  }catch(e){ok=false;}
  if(!ok){items=prevItems;notes.push(NAMES[kind]+' unavailable, showing last snapshot');}
  newStates[kind]={prev:{items:items},etag:etag};
  for(const i of items) deals.push({kind:kind,item:i});
}
deals.sort(function(a,b){return b.item.disc-a.item.disc||a.item.price-b.item.price;});

/* ---------- RAM: cheapest 16 GB and 32 GB (1x32 or 2x16) across onliner, zeon, dns-shop, vs 30-day low; discounts on onliner ---------- */
const nowMs=new Date(now).getTime();
const isoDay=function(ms){return new Date(ms).toISOString().slice(0,10);};
const today=isoDay(nowMs);
const cutoff=isoDay(nowMs-30*86400000);
const RAM_MIN_HZ=5200;
const RAM_STORES=['onliner.by','zeon.by','dns-shop.by'];
const ramHd={'Accept':'application/json','User-Agent':'price-tracker/1.0 (personal use)'};
const htmlHd={'User-Agent':'price-tracker/1.0 (personal use)','Accept':'text/html,application/xhtml+xml','Accept-Language':'ru-BY,ru;q=0.9'};
const CYR='АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдежзийклмнопрстуфхцчшщъыьэюя';
const EXTRA={0xA0:' ',0xA8:'Ё',0xAB:'«',0xAD:'-',0xB0:'°',0xB8:'ё',0xB9:'№',0xBB:'»',0x96:'–',0x97:'—'};
function cp1251(buf){const b=new Uint8Array(buf);let o='';for(let i=0;i<b.length;i++){const c=b[i];if(c<0x80)o+=String.fromCharCode(c);else if(c>=0xC0)o+=CYR[c-0xC0];else o+=EXTRA[c]||'';}return o;}

// --- onliner.by (API) ---
const ramFeed=async function(qs,order){
  try{
    const r=await fetch('https://catalog.onliner.by/sdapi/catalog.api/search/dram?dramkit%5B0%5D=ddr5dimm&'+qs+'&order='+(order||'price%3Aasc')+'&limit=50&page=1',{headers:ramHd});
    if(r.status!==200)return null;
    let j=null;try{j=await r.json();}catch(e){}
    return j&&Array.isArray(j.products)?j.products:null;
  }catch(e){return null;}
};
const parseRam=function(p){
  const desc=p.description||'';
  const m=desc.match(/^([\d\s\u00a0]+)\s*ГБ,\s*(\d+)\s*модул/);
  if(!m||!p.prices)return null;
  return {store:'onliner.by',id:String(p.id),gb:parseInt(m[1].replace(/[\s\u00a0]/g,''),10),mods:+m[2],
    hz:+(desc.match(/(\d{4})\s*МГц/)||[])[1]||0,
    cl:+(desc.match(/CL\s*(\d+)/)||[])[1]||0,
    n:enU(p.full_name||p.name),
    price:+p.prices.price_min.amount,offers:p.prices.offers.count,
    disc:p.sale&&p.sale.discount?p.sale.discount:0,
    med:p.sale&&p.sale.min_prices_median?+p.sale.min_prices_median.amount:null,
    r:p.reviews.rating/10,rc:p.reviews.count,u:p.html_url};
};
const raw16=await ramFeed('volume_dram%5Bfrom%5D=16gb&volume_dram%5Bto%5D=16gb');
const raw32=await ramFeed('volume_dram%5Bfrom%5D=32gb&volume_dram%5Bto%5D=32gb');
const rawDisc16=await ramFeed('volume_dram%5Bfrom%5D=16gb&volume_dram%5Bto%5D=16gb','discount%3Adesc');
const rawDisc32=await ramFeed('volume_dram%5Bfrom%5D=32gb&volume_dram%5Bto%5D=32gb','discount%3Adesc');
const oList16=raw16?raw16.map(parseRam).filter(Boolean):null;
const oList32=raw32?raw32.map(parseRam).filter(Boolean):null;

// --- zeon.by (cp1251 HTML; solves hg-client-security JS challenge on datacenter IPs) ---
let zeonCookie='';
const zeonGet=async function(url){
  const hd={'User-Agent':'price-tracker/1.0 (personal use)','Accept':'text/html,application/xhtml+xml','Accept-Language':'ru-BY,ru;q=0.9'};
  const ask=async function(){
    const h=zeonCookie?Object.assign({},hd,{Cookie:zeonCookie}):hd;
    const r=await fetch(url,{headers:h});
    if(r.status!==200)return {ok:false,status:r.status};
    const t=cp1251(await r.arrayBuffer());
    return {ok:true,text:t,sc:r.headers.get('set-cookie')||''};
  };
  let a=await ask();
  if(!a.ok)return {ok:false,status:a.status};
  if(a.text.indexOf('catalog-item')===-1){
    const c1=(a.sc.match(/hg-client-security=([^;]+)/)||[])[1]||(zeonCookie.match(/hg-client-security=([^;]+)/)||[])[1]||'';
    const c2=(a.text.match(/hg-security=([^;";]+)/)||[])[1]||'';
    if(!c1||!c2)return {ok:false,status:'challenge'};
    zeonCookie='hg-client-security='+c1+'; hg-security='+c2;
    a=await ask();
    if(!a.ok)return {ok:false,status:a.status};
  }
  if(a.text.indexOf('catalog-item')===-1)return {ok:false,status:'challenge'};
  return {ok:true,text:a.text};
};
const zeonFeed=async function(vol){
  const base='https://www.zeon.by/kompyutery_i_seti/kompyutery_i_komplektuyuschie/operativnaya_pamyat/';
  const q='fp%5B3407%5D%5B%5D=ddr5%20dimm&fp%5B3406%5D%5B%5D='+vol+'&inorder=1';
  try{
    const a=await zeonGet(base+'?'+q);
    if(!a.ok)return null;
    const t=a.text;
    const out=[];
    for(const b of t.split('class="catalog-item"').slice(1)){
      const name=(b.match(/itemprop="name" content="([^"]+)"/)||[])[1]||'';
      if(!name||name.indexOf('Интернет-магазин')!==-1)continue;
      if(!/DDR5/i.test(name))continue;
      const price=parseFloat((b.match(/itemprop="price" content="([\d.]+)"/)||[])[1]||'0');
      if(!(price>0))continue;
      const url=(b.match(/class="catalog-item-title"><a href="([^"]+)"/)||[])[1]||'';
      out.push({name:name.replace('Оперативная память ',''),price,url});
    }
    return out;
  }catch(e){return null;}
};
const parseZeon=function(x){
  const s=x.name;
  let mods=1,per=0,total=0;
  const kit=s.match(/(\d+)\s*[xх×]\s*(\d+)\s*(?:ГБ|GB|Gb)/i);
  if(kit){mods=+kit[1];per=+kit[2];total=mods*per;}
  else{const m=s.match(/(\d+)\s*(?:ГБ|GB|Gb)/i);if(!m)return null;per=+m[1];total=per;}
  let hz=+(s.match(/(\d{3,4})\s*(?:МГц|MHz)/i)||[])[1]||0;
  if(!hz){const pc5=s.match(/PC5-(\d+)/i);if(pc5)hz=Math.round(+pc5[1]/8);}
  if(!hz||!total)return null;
  return {store:'zeon.by',id:(x.url.split('/product/')[1]||'').split('-')[0]||enU(s),n:enU(s),gb:total,mods,per,hz,cl:0,
    price:x.price,offers:1,r:0,rc:0,u:x.url||'https://www.zeon.by/'};
};
const rawZ16=await zeonFeed(16);
const rawZ32=await zeonFeed(32);
const zList16=rawZ16?rawZ16.map(parseZeon).filter(Boolean):null;
const zList32=rawZ32?rawZ32.map(parseZeon).filter(Boolean):null;

// --- dns-shop.by (DDR5 category HTML, all result pages) ---
const dnsFeed=async function(){
  try{
    const base='https://dns-shop.by/ru/category/v/4e4a9b02549e8ef4/ddr5/?group=avail&sort=price-asc';
    const r1=await fetch(base+'&page=1',{headers:htmlHd});
    if(r1.status!==200)return null;
    const t1=new TextDecoder('utf-8').decode(await r1.arrayBuffer());
    const pgl=t1.match(/js--ajax-pagination-data[^>]*>[\s\S]{0,200}?"pageLast":\s*(\d+)/);
    let pageLast=pgl?+pgl[1]:1;
    if(!(pageLast>=1)||pageLast>30)pageLast=1;
    const texts=[t1];
    for(let pg=2;pg<=pageLast;pg++){
      const r=await fetch(base+'&page='+pg,{headers:htmlHd});
      if(r.status!==200)return null;
      texts.push(new TextDecoder('utf-8').decode(await r.arrayBuffer()));
    }
    const raw=[];
    for(const tx of texts){
      for(const b of tx.split('js--product-list__product').slice(1)){
        const title=((b.match(/catalog-category-product__title"[^>]*>\s*([^<]+)</)||[])[1]||'').trim();
        const pm=(b.match(/current-price\s*">\s*([\d\s]+\.\d{2})/)||[])[1];
        const price=pm?parseFloat(pm.replace(/\s/g,'')):0;
        const url=((b.match(/href="(\/ru\/product\/[^"]+)"/)||[])[1])||'';
        if(title&&price)raw.push({title,price,url});
      }
    }
    return raw;
  }catch(e){return null;}
};
const parseDns=function(x){
  if(/SO.?DIMM/i.test(x.title))return null;
  const sm=x.title.match(/\[(\d+)\s*ГБ\s*[x×]\s*(\d+)\s*шт,\s*(\d{3,4})\s*МГц(?:,\s*CL([\d-]+))?/i);
  if(!sm)return null;
  const per=+sm[1],mods=+sm[2],hz=+sm[3];
  if(!per||!mods||!hz)return null;
  const base=x.title.replace(/\s*\[[^\]]*x\s*\d+\s*шт[^\]]*\]\s*$/,'').replace(/^Оперативная память\s+/,'');
  return {store:'dns-shop.by',id:(x.url.split('/')[3]||enU(base)),n:enU(base),gb:per*mods,mods,per,hz,cl:sm[4]?parseInt(sm[4],10):0,
    price:x.price,offers:1,r:0,rc:0,u:'https://dns-shop.by'+x.url};
};
const rawD=await dnsFeed();
const dList=rawD?rawD.map(parseDns).filter(Boolean):null;

const buildCap=function(gb,modsAllowed,lists){
  const stores={},fast=[],slow=[];
  for(const s of RAM_STORES){
    const arr=lists[s];
    if(arr==null){stores[s]={ok:false,min:null,slowMin:null};continue;}
    const match=arr.filter(function(x){return x.gb===gb&&modsAllowed.indexOf(x.mods)>=0&&x.price>0;}).sort(function(a,b){return a.price-b.price;});
    const f=match.filter(function(x){return x.hz>=RAM_MIN_HZ;});
    const sl=match.filter(function(x){return x.hz<RAM_MIN_HZ;});
    stores[s]={ok:true,min:f[0]||null,slowMin:sl[0]||null};
    for(const x of f)fast.push(x);
    for(const x of sl)slow.push(x);
  }
  fast.sort(function(a,b){return a.price-b.price;});
  slow.sort(function(a,b){return a.price-b.price;});
  return {best:fast[0]||null,stores:stores,slow:slow[0]||null};
};
const cap16=buildCap(16,[1],{'onliner.by':oList16,'zeon.by':zList16,'dns-shop.by':dList});
const cap32=buildCap(32,[1,2],{'onliner.by':oList32,'zeon.by':zList32,'dns-shop.by':dList});
const min16=cap16.best,min32=cap32.best;

// onliner-only RAM discounts (>=30%)
const ramDeals=[];
const ramSeen=new Set();
const collectRamDeals=function(prods,gb,modsAllowed){
  if(prods==null)return;
  for(const raw of prods){
    const x=parseRam(raw);
    if(!x||x.gb!==gb||modsAllowed.indexOf(x.mods)<0||x.hz<RAM_MIN_HZ||!x.price||x.price<=0)continue;
    if(x.disc<30)continue;
    if(ramSeen.has(x.id))continue;
    ramSeen.add(x.id);
    ramDeals.push({kind:'ram',item:x});
  }
};
collectRamDeals(rawDisc16,16,[1]);
collectRamDeals(rawDisc32,32,[1,2]);
ramDeals.sort(function(a,b){return b.item.disc-a.item.disc||a.item.price-b.item.price;});
const ramPrevItems=(st.ramDisc&&Array.isArray(st.ramDisc.items))?st.ramDisc.items:[];
const ramPrevMap=new Map(ramPrevItems.map(function(i){return [i.id,i];}));
newStates.ramDisc={items:ramDeals.map(function(d){return d.item;})};

const meaningfulDrop=function(prev,cur){return cur<=prev-Math.max(1,prev*0.01)+1e-9;};

const lowTrack=function(prevHist,min){
  const kept=(Array.isArray(prevHist)?prevHist:[]).filter(function(h){return h&&h.d&&h.d>=cutoff;}).map(function(h){return {d:h.d,p:+h.p};});
  const priorDays=kept.filter(function(h){return h.d!==today;});
  const todayPrev=kept.filter(function(h){return h.d===today;}).reduce(function(a,h){return a<h.p?a:h.p;},Infinity);
  // baseline = best of prior days AND earlier readings today; alert only on a meaningful drop (>=1% or >=1 BYN)
  let baseline=priorDays.reduce(function(a,h){return h.p<a?h.p:a;},Infinity);
  if(isFinite(todayPrev))baseline=Math.min(baseline,todayPrev);
  let isNew=false,priorMin=null;
  if(min&&isFinite(baseline)){
    priorMin=baseline;
    if(meaningfulDrop(baseline,min.price))isNew=true;
  }
  const hist=priorDays.slice(-61);
  const todayMin=min?Math.min(min.price,todayPrev):(isFinite(todayPrev)?todayPrev:null);
  if(todayMin!=null)hist.push({d:today,p:todayMin});
  return {hist:hist,isNew:isNew,priorMin:priorMin};
};
const t16=lowTrack(st.ram&&st.ram.hist,min16);
const t32=lowTrack(st.ram&&st.ram.hist32,min32);
newStates.ram={hist:t16.hist,hist32:t32.hist,last:min16?min16.price:null,last32:min32?min32.price:null};

/* ---------- render ---------- */
const stamp=new Date(now).toLocaleString('ru-RU',{timeZone:'Europe/Minsk',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const prevMaps={};
for(const k of KINDS){
  const pis=(st[k]&&st[k].prev&&Array.isArray(st[k].prev.items))?st[k].prev.items:[];
  prevMaps[k]=new Map(pis.map(function(i){return [i.id,i];}));
}
// notify each deal once; keep history across temporary disappearances
const sentPrev=(st.sent&&typeof st.sent==='object')?st.sent:{};
const sentNow=Object.assign({},sentPrev);
// hardware: re-notify on a higher discount or a meaningful (>=1% or >=1 BYN) price drop
const markHardware=function(i){
  const s=sentPrev[i.id];
  const isFresh=!s||i.disc>s.d||meaningfulDrop(s.p,i.price);
  if(isFresh)sentNow[i.id]={d:s?Math.max(s.d,i.disc):i.disc,p:s?Math.min(s.p,i.price):i.price};
  return isFresh;
};
// RAM discount deals: re-notify only when the discount percentage itself increases
const markRamDeal=function(i){
  const s=sentPrev[i.id];
  const isFresh=!s||i.disc>s.d;
  if(isFresh)sentNow[i.id]={d:s?Math.max(s.d,i.disc):i.disc,p:s?Math.min(s.p,i.price):i.price};
  return isFresh;
};
const freshDeals=deals.filter(function(d){return markHardware(d.item);});
const freshRamDeals=ramDeals.filter(function(d){return markRamDeal(d.item);});
newStates.sent=sentNow;
const goneBy={ssd:[],psu:[],case:[],monitor:[]};
for(const k of KINDS){
  const curIds=new Set(newStates[k].prev.items.map(function(i){return i.id;}));
  for(const pi of (prevMaps[k]?Array.from(prevMaps[k].values()):[])){
    if(!curIds.has(pi.id))goneBy[k].push(pi);
  }
}
const freshBy={},activeBy={};
for(const k of KINDS){
  freshBy[k]=freshDeals.filter(function(d){return d.kind===k;});
  activeBy[k]=deals.filter(function(d){return d.kind===k;});
}
const ramAlert=(t16&&t16.isNew)||(t32&&t32.isNew);
if(!freshDeals.length&&!freshRamDeals.length&&!ramAlert) return {state:newStates};

const shortName=function(n){return String(n).replace(/(\d+\s*MHz)\s+\S+$/,'$1');};
const changeLines=[];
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
const addLowChange=function(label,lo,t){
  if(!lo||!t||!t.isNew||t.priorMin==null)return;
  const drop=t.priorMin-lo.price;
  const pct=drop/t.priorMin*100;
  changeLines.push('NEW '+label+' RAM low: '+shortName(lo.n)+' — '+money(lo.price)+' BYN ('+lo.store+'), down '+money(drop)+' BYN ('+pct.toFixed(1).replace('.',',')+'%) from '+money(t.priorMin));
};
addLowChange('16 GB',min16,t16);
addLowChange('32 GB',min32,t32);

const cell=function(s){return String(s==null?'':s).replace(/\|/g,'/').replace(/\s*\n\s*/g,' ');};
const layoutTag=function(x){return x.mods===2?'2×16':('1×'+x.gb);};
const deltaOf=function(d){
  const i=d.item,pm=prevMaps[d.kind],o=pm.size?pm.get(i.id):undefined;
  if(pm.size&&!o)return '**new**';
  if(o&&i.price<o.price-0.005)return '↓ '+money(o.price-i.price);
  if(o&&i.price>o.price+0.005)return '↑ '+money(i.price-o.price);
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
out.push('| Capacity | Cheapest, BYN | Model | Layout | Shop | Stores | Rating | 30-day low | Link |');
out.push('|---|---:|---|---|---|---:|---|---|---|');
const ramRow=function(label,lo,t){
  if(!lo){
    out.push('| '+label+' | — | — | — | — | — | — | — | — |');
    return;
  }
  const lowTxt=t.isNew?'new low'+(t.priorMin!=null?' (prev '+money(t.priorMin)+')':''):(t.priorMin!=null?'low '+money(t.priorMin)+' BYN':'—');
  out.push('| '+label+' | '+money(lo.price)+' | '+cell(lo.n)+' | '+layoutTag(lo)+' | '+lo.store+' | '+lo.offers+' | '+ratingOf(lo)+' | '+lowTxt+' | [open]('+lo.u+') |');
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
  const cfg=(i.mods===2?'2×16':'1×'+i.gb)+' · '+i.hz+' MHz'+(i.cl?' · CL'+i.cl:'');
  out.push('| '+cell(i.n)+' | '+money(i.price)+' | −'+i.disc+'% | '+cfg+' | '+i.offers+' | '+ratingOf(i)+' | '+ramDeltaOf(d)+' | [open]('+i.u+') |');
}
return {state:newStates,send:{prompt:out.join('\n'),changes:changeLines}};
