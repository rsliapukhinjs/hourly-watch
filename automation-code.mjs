const CYR='АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдежзийклмнопрстуфхцчшщъыьэюя';
const EXTRA={0xA0:' ',0xA8:'Ё',0xAB:'«',0xAD:'-',0xB0:'°',0xB8:'ё',0xB9:'№',0xBB:'»',0x96:'–',0x97:'—'};
function cp1251(buf){const b=new Uint8Array(buf);let o='';for(let i=0;i<b.length;i++){const c=b[i];if(c<0x80)o+=String.fromCharCode(c);else if(c>=0xC0)o+=CYR[c-0xC0];else o+=EXTRA[c]||'';}return o;}
function percent(s){let out='';for(const ch of s){const c=ch.codePointAt(0);let b;if(c<128)b=c;else if(ch==='Ё')b=0xA8;else if(ch==='ё')b=0xB8;else{const i=CYR.indexOf(ch);b=0xC0+i;}out+=(b>=48&&b<=57)||(b>=65&&b<=90)||(b>=97&&b<=122)?ch:'%'+b.toString(16).toUpperCase().padStart(2,'0');}return out;}
const money=n=>n.toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2});
const art=n=>{const m=n.match(/[A-Z0-9][A-Z0-9._\-]{5,}$/i);return (m?m[0]:n.toLowerCase().replace(/[^a-zа-я0-9]/g,'').slice(0,28)).replace(/[^A-Z0-9]/gi,'').toUpperCase();};
const store=n=>n==='onliner'?'onliner.by':(n==='zeon'?'zeon.by':'dns-shop.by');
async function getOnliner(cached, etag){
  const url='https://catalog.onliner.by/sdapi/catalog.api/search/dram?dramkit%5B0%5D=ddr5dimm&dramfeq%5Bfrom%5D=5200&volume_dram%5B0%5D=16gb&dramkitt%5B0%5D=singlechannel&dramkitt%5B1%5D=dualchannel&price%5Bto%5D=1000&order=price%3Aasc&limit=30&page=1';
  const hd={'Accept':'application/json','User-Agent':'price-tracker/1.0 (personal use)'};
  if(etag)hd['If-None-Match']=etag;
  try{
    const r=await fetch(url,{headers:hd});
    if(r.status===304)return {items:cached||[],etag:etag,ok:true};
    if(!r.ok)return {items:cached||[],etag:etag,ok:false,status:r.status};
    const j=await r.json();
    const d=(j.products||[]).map(function(p){const s=p.description||'';const cl=(s.match(/CL\s*(\d+)/)||[])[1];const fq=(s.match(/частота\s*(\d+)/)||[])[1];
      return {site:'onliner',id:String(p.id),name:p.manufacturer.name+' '+p.name,mhz:fq?+fq:null,cl:cl||null,
        price:+p.prices.price_min.amount,offers:p.prices.offers.count,r:p.reviews.rating/10,rc:p.reviews.count,u:p.html_url};});
    return {items:d,etag:r.headers.get('etag'),ok:true};
  }catch(e){return {items:cached||[],etag:etag,ok:false,status:'net'};}
}
async function getZeon(cached){
  const base='https://www.zeon.by/kompyutery_i_seti/kompyutery_i_komplektuyuschie/operativnaya_pamyat/';
  const q='fp%5B3407%5D%5B%5D='+percent('ddr5 dimm')+'&fp%5B3406%5D%5B%5D=16&priceTo=1000&inorder=1';
  try{
    const r=await fetch(base+'?'+q,{headers:{'User-Agent':'price-tracker/1.0 (personal use)'}});
    if(!r.ok)return {items:cached||[],ok:false,status:r.status};
    const t=cp1251(await r.arrayBuffer());
    if(t.indexOf('catalog-item')===-1&&(t.length<20000||/Verification|hg-client-security/i.test(t)))return {items:cached||[],ok:false,status:'challenge'};
    const out=[];
    for(const b of t.split('class="catalog-item"').slice(1)){
      const name=(b.match(/itemprop="name" content="([^"]+)"/)||[])[1]||'';
      if(!name||name.indexOf('Интернет-магазин')!==-1)continue;
      if(!/DDR5/i.test(name))continue;
      const m=name.match(/(\d+)\s*ГБ.*?(\d{3,4})\s*МГц/);
      if(!m||+m[2]<5200)continue;
      const price=parseFloat((b.match(/itemprop="price" content="([\d.]+)"/)||[])[1]||'0');
      if(!(price>0)||price>1000)continue;
      const url=(b.match(/class="catalog-item-title"><a href="([^"]+)"/)||[])[1]||'';
      out.push({site:'zeon',id:url.split('/product/')[1]?url.split('/product/')[1].split('-')[0]:name,mhz:+m[2],cl:null,
        name:name.replace('Оперативная память ',''),price,offers:1,u:url});
    }
    return {items:out,ok:true};
  }catch(e){return {items:cached||[],ok:false,status:'net'};}
}
async function getDns(cached){
  if(cached&&cached.at&&(now-cached.at)<55*60000)return {ok:true,items:cached.items,min:cached.min,at:cached.at,cached:true};
  const u='https://dns-shop.by/ru/category/v/4e4a9b02549e8ef4/ddr5/?group=avail&sort=price-asc';
  try{
    const r=await fetch(u,{headers:{'User-Agent':'price-tracker/1.0 (personal use)','Accept':'text/html'}});
    if(!r.ok)return {ok:false,status:r.status,items:[],min:null};
    const t=new TextDecoder('utf-8').decode(await r.arrayBuffer());
    const items=[];
    for(const b of t.split('js--product-list__product').slice(1)){
      const name=((b.match(/<img[^>]*alt="([^"]+)"/)||[])[1])||'';
      const url=((b.match(/href="(\/ru\/product\/[^"]+)"/)||[])[1])||'';
      const pm=(b.match(/current-price\s*">\s*([\d\s]+\.\d{2})/)||[])[1];
      const price=pm?parseFloat(pm.replace(/\s/g,'')):0;
      if(!name||!price)continue;
      const rm=(b.match(/Рейтинг товара:\s*([\d.]+)/)||[])[1];
      const cm=(b.match(/rating__count-delimiter">\|<\/span>\s*([\d\s]{1,9})/)||[])[1];
      const am=(b.match(/catalog-category-product__avail">\s*([^<]{2,40})/)||[])[1];
      items.push({site:'dns',id:(url.split('/')[3]||name),name:name.replace('Оперативная память ',''),
        price,r:rm?+rm:null,rc:cm?+cm.replace(/\s/g,''):null,avail:(am||'').trim(),u:'https://dns-shop.by'+url});
    }
    const six=items.filter(function(i){return /16 ГБ/.test(i.name);});
    return {ok:true,items:six,min:six.length?six[0]:null,at:now};
  }catch(e){return {ok:false,status:'net',items:[],min:null};}
}
async function discSection(kind, stS){
  const moneyS=function(n){return n.toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})};
  const enUS=function(s){return s.replace(/золотой сертификат 80 Plus/gi,'Gold 80 Plus').replace(/платиновый сертификат 80 Plus/gi,'Platinum 80 Plus').replace(/титановый сертификат 80 Plus/gi,'Titanium 80 Plus').replace(/серебряный сертификат 80 Plus/gi,'Silver 80 Plus').replace(/бронзовый сертификат 80 Plus/gi,'Bronze 80 Plus').replace(/базовый сертификат 80 Plus/gi,'Basic 80 Plus').replace(/золотой сертификат/gi,'Gold').replace(/платиновый сертификат/gi,'Platinum').replace(/титановый сертификат/gi,'Titanium').replace(/серебряный сертификат/gi,'Silver').replace(/бронзовый сертификат/gi,'Bronze').replace(/базовый сертификат/gi,'Basic').replace(/полумодульный/g,'semi-modular').replace(/модульный/g,'modular').replace(/вентилятор/g,'fan').replace(/без fanов/g,'no fans').replace(/черный/g,'black').replace(/белый/g,'white').replace(/серый/g,'gray').replace(/синий/g,'blue').replace(/красный/g,'red').replace(/зеленый/g,'green').replace(/желтый/g,'yellow').replace(/фиолетовый/g,'purple').replace(/розовый/g,'pink').replace(/голубой/g,'light blue').replace(/ГБ/g,'GB').replace(/ТБ/g,'TB').replace(/Вт/g,'W').replace(/МГц/g,'MHz').replace(/МБайт\/с/g,'MB/s').replace(/яркость/g,'brightness').replace(/нит/g,'nits').replace(/глубина/g,'depth').replace(/бит/g,'bit').replace(/изогнутый/g,'curved').replace(/кривизна/g,'curvature').replace(/Гц/g,'Hz').replace(/В/g,'V').replace(/А/g,'A');};
  const url = kind==='ssd'
    ? 'https://catalog.onliner.by/sdapi/catalog.api/search/ssd?interface_ssd%5B0%5D=pcie40x4&interface_ssd%5B1%5D=pcie50x2&interface_ssd%5B2%5D=pcie5x4&volume_hdd%5Bfrom%5D=256gb&price%5Bto%5D=300&order=discount%3Adesc&limit=30&page=1'
    : (kind==='psu' ? 'https://catalog.onliner.by/sdapi/catalog.api/search/powersupply?power_sup%5Bfrom%5D=650&80plus_conform%5B0%5D=golden&80plus_conform%5B1%5D=platinum&80plus_conform%5B2%5D=titanium&price%5Bto%5D=300&order=discount%3Adesc&limit=30&page=1' : (kind==='case' ? 'https://catalog.onliner.by/sdapi/catalog.api/search/chassis?formfactor%5B0%5D=atx&formfactor%5B1%5D=matx&material_window%5B0%5D=glass&price%5Bto%5D=200&fans_chassis=1&num_fun_chassis%5Bfrom%5D=2&order=discount%3Adesc&limit=30&page=1' : (kind==='monitor' ? 'https://catalog.onliner.by/sdapi/catalog.api/search/display?diagonal%5Bfrom%5D=270&diagonal%5Bto%5D=270&matrix_type_d%5B0%5D=ips&disp_refreshrate%5Bfrom%5D=100hz&price%5Bto%5D=600&order=discount%3Adesc&limit=30&page=1' : 'https://catalog.onliner.by/sdapi/catalog.api/search/dram?dramkit%5B0%5D=ddr5dimm&dramfeq%5Bfrom%5D=5200&volume_dram%5Bfrom%5D=16gb&dramkitt%5B0%5D=singlechannel&dramkitt%5B1%5D=dualchannel&price%5Bto%5D=1500&order=discount%3Adesc&limit=30&page=1')));
  const title = kind==='ssd' ? '**SSD ≤300 BYN discount**' : (kind==='psu' ? '**PSU ≤300 BYN discount**' : (kind==='case' ? '**Case ≤200 BYN discount**' : (kind==='monitor' ? '**Monitor ≤600 BYN discount**' : '**RAM ≤1500 BYN discount**')));
  const prev = stS&&stS.prev?stS.prev:{items:[]};
  const hd={'Accept':'application/json','User-Agent':'price-tracker/1.0 (personal use)'};
  if(stS&&stS.etag)hd['If-None-Match']=stS.etag;
  let r;
  try{r=await fetch(url,{headers:hd});}catch(e){return {lines:[title+' — unavailable (net)'],state:{prev:prev,etag:stS?stS.etag:null}};}
  let items, etag;
  if(r.status===304&&prev.items.length){
    items=prev.items; etag=stS.etag;
  }else{
    if(r.status!==200){return {lines:[title+' — unavailable ('+r.status+')'],state:{prev:prev,etag:null}};}
    let j;
    try{j=await r.json();}catch(e){return {lines:[title+' — unavailable (parse)'],state:{prev:prev,etag:null}};}
    items=(j.products||[]).map(function(p){
      let cfg=enUS((p.description_list||[]).slice(0,3).join(' · ')); if(kind==='ram'){const dd=p.description||''; const tot=parseFloat((dd.match(/^([\d.]+)\s*ГБ/)||[])[1]); const mods=+((dd.match(/(\d+)\s*модул/)||[])[1]||1); const fq=(dd.match(/частота\s*(\d+)/)||[])[1]; const cl=(dd.match(/CL\s*(\d+)/)||[])[1]; cfg=(mods===1?'1×'+tot:mods+'×'+(tot/mods))+' · '+(fq||'—')+(cl?' · CL'+cl:'');}
      return {id:String(p.id), n:enUS(p.manufacturer.name+' '+p.name), cfg:cfg, rgb:/RGB|ARGB|многоцветн/i.test(p.name+' '+(p.description_list||[]).join(' ')),
        price:+p.prices.price_min.amount, offers:p.prices.offers.count,
        disc:p.sale&&p.sale.discount?p.sale.discount:0,
        med:p.sale&&p.sale.min_prices_median?+p.sale.min_prices_median.amount:null,
        r:p.reviews.rating/10, rc:p.reviews.count, u:p.html_url};
    }).filter(function(i){return i.disc>=30&&i.price>0&&i.price<=(kind==='monitor'?600:(kind==='case'?200:(kind==='ram'?1500:300)))&&!(kind==='case'&&i.rgb);});
    etag=r.headers.get('etag');
  }
  const stamp=new Date(now).toLocaleString('ru-RU',{timeZone:'Europe/Minsk',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
  const pm=prev.items&&prev.items.length?new Map(prev.items.map(function(i){return [i.id,i];})):null;
  const cm=new Map(items.map(function(i){return [i.id,i];}));
  const gone=pm?prev.items.filter(function(i){return !cm.has(i.id);}):[];
  let changed=0;
  const rows=items.slice(0,10).map(function(i,k){
    const o=pm?pm.get(i.id):undefined;
    let dd='—';
    if(pm&&!o){dd='**new**';changed++;}
    else if(o&&i.price<o.price-0.005){dd='↓ '+moneyS(o.price-i.price);changed++;}
    else if(o&&i.price>o.price+0.005){dd='↑ '+moneyS(i.price-o.price);changed++;}
    const rt=i.rc>0?i.r.toFixed(1).replace('.',',')+' ('+i.rc+')':'—';
    const disc=i.disc>0?'−'+i.disc+'%':'—';
    return '| '+(k+1)+' | '+i.n.replace(/\|/g,'/')+' | '+moneyS(i.price)+' | '+disc+' | '+i.cfg+' | '+i.offers+' | onliner.by | '+rt+' | '+dd+' | [open]('+i.u+') |';
  });
  const head=title+' — '+stamp+' · models: '+items.length+' (onliner)'+(pm?', changes: '+(changed+gone.length):' (start)');
  const tbl=items.length?[head,'','| # | Model | Price, BYN | Discount | Config | Stores | Shop | Rating | Δ | Link |','|---|---|---|---|---|---|---|---|---|---|'].concat(rows):[head];
  if(items.length){
    let mn=items[0], mx=items[0];
    for(const i of items){ if(i.price<mn.price)mn=i; if(i.disc>mx.disc)mx=i; }
    tbl.push('','Minimum price: **'+moneyS(mn.price)+' BYN** — '+mn.n+' (onliner.by)');
    tbl.push('Biggest discount: **−'+mx.disc+'%** — '+mx.n+', '+moneyS(mx.price)+' BYN'+(mx.med?' (median '+moneyS(mx.med)+' BYN)':''));
    tbl.push('Shown: '+Math.min(10,items.length)+' of '+items.length);
  }
  if(gone.length)tbl.push('','Gone: '+gone.slice(0,5).map(function(g){return g.n+' (was '+moneyS(g.price)+')';}).join(' · '));
  return {lines:tbl,state:{prev:{items:items},etag:etag},items:items,kind:kind};
}

const st=state||{dns:null,zblock:null,o:null,z:null,etag:null,best:{"KS5600D5P11016G":843,"KS5200D5P11016G":894.78,"AGI560016UD238":897.72,"KS5600D5P12516G":891.5,"FL5600D5U4616G":869.6,"PSP516G560081H1":910,"FL16G2CPKH":892.2,"R5516G5600U1SU":863.3,"PSD516G560081":903.4,"NTBSD5P56SP16":927.4,"KVR56U46BS816":922.7,"CMK16GX5M1B5600C40":950,"M323R2GA3EB0CWMOL":950.4,"EX298029RUS":906.7,"AD5U560016GS":947.9,"AX5U5600C4616GSLABBK":962.84,"EX300352RUS":959.8,"BL9BWWA422":908.4,"TED516G5600C4601":975.16,"M323R2GA3EB0CWMOD":980.08,"CT16G56C46U5":931.1,"PSD516G56002":938.8,"KS6000D5P12516G":935.7,"PSD516G5600K":944.7,"PVV516G560C40K":986.3,"DGMAD55200016S":950.8,"KF560C40BBK216":999,"CP16G56C46U5":933,"DGMAD55600016S":965.1,"AX5U5600C4616GCNKRBK":971.8,"AH5U16G56C522NWAA1":978.4,"PVV516G56C36":986.4,"PVVR516G56C36":987.4,"KCP556US816":994.6},fails:0,ssd:{prev:{items:[{"id":"5041173","n":"Apacer AS2280Q4L 256GB AP256GAS2280Q4L","cfg":"256 GB · M.2 2280 · PCI Express 4.0 x4","rgb":false,"price":169.8,"offers":35,"disc":31,"med":246.32,"r":5,"rc":1,"u":"https://catalog.onliner.by/ssd/apacer/ap256gas2280q4l"}],etag:null}},psu:{prev:{items:[],etag:null}},case:{prev:{items:[],etag:null}},monitor:{prev:{items:[],etag:null}},ramDeals:{prev:{items:[{"id":"5138893","n":"Crucial Pro 16GB DDR5 5600 MHz CP16G56C46U5","cfg":"1×16 · 5600 · CL46","rgb":false,"price":1001.54,"offers":17,"disc":47,"med":1886.62,"r":0,"rc":0,"u":"https://catalog.onliner.by/dram/crucial/cp16g56c46u5"},{"id":"5126640","n":"Crucial Pro Overclocking Edition 16GB DDR5 6000 MHz CP16G60C36U5B","cfg":"1×16 · 6000 · CL36","rgb":false,"price":1104.14,"offers":21,"disc":42,"med":1887.92,"r":5,"rc":1,"u":"https://catalog.onliner.by/dram/crucial/cp16g60c36u5b"},{"id":"4393182","n":"Samsung 16GB DDR5 5600 MHz M323R2GA3DB0-CWM","cfg":"1×16 · 5600 · CL46","rgb":false,"price":1212.99,"offers":2,"disc":32,"med":1789.91,"r":0,"rc":0,"u":"https://catalog.onliner.by/dram/samsung/m323r2ga3db0cwm"}],etag:null}}};
const o=await getOnliner(st.o,st.etag);
let z;
if(!st.zblock||now>st.zblock){z=await getZeon(st.z);}
else{z={items:st.z||[],ok:false,status:'backoff'};}
const d=await getDns(st.dns);
const zblock=z.ok?null:(z.status==='backoff'?st.zblock:now+3*3600000);
const all=z.ok?o.items.concat(z.items):o.items.slice();
const best={};
for(const i of all){const k=art(i.name);if(!best[k]||i.price<best[k].price)best[k]=i;}
const oMap={};for(const i of o.items)oMap[art(i.name)]=i;
const rows=Object.keys(best).map(function(k){return {k:k,best:best[k],ref:oMap[k]||null};}).sort(function(a,b){return a.best.price-b.best.price;});
const prevBest=st.best||null;
let changed=0;
const body=rows.slice(0,10).map(function(row,n){
  const i=row.best, o2=row.ref;
  let dd='—';
  const p=prevBest?prevBest[row.k]:undefined;
  if(prevBest&&p===undefined){dd='**new**';changed++;}
  else if(p!==undefined&&i.price<p-0.005){dd='↓ '+money(p-i.price);changed++;}
  else if(p!==undefined&&i.price>p+0.005){dd='↑ '+money(i.price-p);changed++;}
  const nm=(o2?o2.name:i.name);
  const kit=/2[xх]8/.test(nm)?'2×8':'1×16';
  const mhz=(o2&&o2.mhz)||i.mhz||null;
  const cl=(o2&&o2.cl)||i.cl||null;
  const cfg=kit+' · '+(mhz||'—')+(cl?' · CL'+cl:'');
  const rt=o2&&o2.rc>0?o2.r.toFixed(1).replace('.',',')+' ('+o2.rc+')':'—';
  const off=(o2&&o2.offers)||i.offers||1;
  return '| '+(n+1)+' | '+nm.replace(/ГБ/g,'GB').replace(/МГц/g,'MHz').replace(/\|/g,'/')+' | '+money(i.price)+' | '+cfg+' | '+off+' | '+store(i.site)+' | '+rt+' | '+dd+' | [open]('+i.u+') |';
});
const stamp=new Date(now).toLocaleString('ru-RU',{timeZone:'Europe/Minsk',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const notes=[];
if(!o.ok)notes.push('onliner unavailable'+(o.status?' ('+o.status+')':''));
if(!z.ok)notes.push(z.status==='challenge'?'zeon: anti-bot check shown, excluded from RAM table until it passes':(z.status==='backoff'?'zeon: paused after check':'zeon unavailable'+(z.status?' ('+z.status+')':'')));
if(!d.ok)notes.push('dns unavailable'+(d.status?' ('+d.status+')':''));
const head='**RAM ≤1000 BYN** — '+stamp+' · models: '+rows.length+' (onliner '+Object.keys(oMap).length+', zeon '+new Set(z.items.map(function(i){return art(i.name);})).size+')'+(prevBest?', changes: '+changed:' (start)');
const tbl=[head,'','| # | Model | Price, BYN | Config | Stores | Shop | Rating | Δ | Link |','|---|---|---|---|---|---|---|---|---|'].concat(body);
if(rows.length){
  const both=rows.filter(function(r){return r.ref;}), zWin=both.filter(function(r){return r.best.site==='zeon';}).length;
  tbl.push('','Minimum: **'+money(rows[0].best.price)+' BYN** — '+rows[0].best.name.replace(/ГБ/g,'GB').replace(/МГц/g,'MHz')+' ('+store(rows[0].best.site)+')');
  tbl.push('Common models: '+both.length+' · cheaper at zeon.by: '+zWin+', at onliner.by: '+(both.length-zWin));
    if(!z.ok)tbl.push('zeon excluded from RAM table while blocked');
  tbl.push('Shown: '+Math.min(10,rows.length)+' of '+rows.length);
}
if(d.ok&&d.min){
  const r0=d.min.r?d.min.r.toFixed(1).replace('.',',')+(d.min.rc?' · '+d.min.rc+' reviews':''):'no ratings';
  const under=d.items.filter(function(i){return i.price<=1000;});
  tbl.push('','DNS: 16 GB DDR5 from **'+money(d.min.price)+' BYN** ('+r0+') — '+(under.length?under.length+' items ≤1000':'above 1000 threshold')+(d.cached?' · measured '+new Date(d.at).toLocaleString('ru-RU',{timeZone:'Europe/Minsk',hour:'2-digit',minute:'2-digit'}):''));
  if(under.length)tbl.push('↳ '+under.slice(0,3).map(function(i){return i.name.replace(/ГБ/g,'GB')+' — '+money(i.price)+' BYN '+i.u;}).join(' · '));
}
if(notes.length)tbl.push('','⚠️ '+notes.join('; '));
const nb={};for(const k of Object.keys(best))nb[k]=best[k].price;
const ssdSec=await discSection('ssd',st.ssd);
const psuSec=await discSection('psu',st.psu);
const caseSec=await discSection('case',st.case);
const ramSec=await discSection('ram',st.ramDeals);
const monSec=await discSection('monitor',st.monitor);
const ssdState=ssdSec.state;
const psuState=psuSec.state;
const caseState=caseSec.state;
const monitorState=monSec.state;
const ramDealsState=ramSec.state;
const deptNames={ram:'RAM',ssd:'SSD',psu:'PSU',case:'Case',monitor:'Monitor'};
const cntSec=function(sec){return sec.items?sec.items.length:0;};
const allDeals=[];
for(const sec of [ramSec,ssdSec,psuSec,caseSec,monSec]){ if(sec.items) for(const i of sec.items) allDeals.push({kind:sec.kind,item:i}); }
allDeals.sort(function(a,b){return b.item.disc-a.item.disc||a.item.price-b.item.price;});
const prevByKind={ssd:st.ssd&&st.ssd.prev?st.ssd.prev.items:[],psu:st.psu&&st.psu.prev?st.psu.prev.items:[],case:st.case&&st.case.prev?st.case.prev.items:[],monitor:st.monitor&&st.monitor.prev?st.monitor.prev.items:[],ram:st.ramDeals&&st.ramDeals.prev?st.ramDeals.prev.items:[]};
const prevMaps={};
for(const k of ['ram','ssd','psu','case','monitor']) prevMaps[k]=new Map((prevByKind[k]||[]).map(function(i){return [i.id,i];}));
let dealChanged=0;
const dealRows=allDeals.map(function(d,n){
  const i=d.item;
  const pm=prevMaps[d.kind];
  const o=pm.size?pm.get(i.id):undefined;
  let dd='—';
  if(pm.size&&!o){dd='**new**';dealChanged++;}
  else if(o&&i.price<o.price-0.005){dd='↓ '+money(o.price-i.price);dealChanged++;}
  else if(o&&i.price>o.price+0.005){dd='↑ '+money(i.price-o.price);dealChanged++;}
  const rt=i.rc>0?i.r.toFixed(1).replace('.',',')+' ('+i.rc+')':'—';
  return '| '+(n+1)+' | '+deptNames[d.kind]+' | '+i.n.replace(/\|/g,'/')+' | '+money(i.price)+' | −'+i.disc+'% | '+i.cfg+' | '+i.offers+' | onliner.by | '+rt+' | '+dd+' | [open]('+i.u+') |';
});
const dealGone=[];
for(const k of ['ram','ssd','psu','case','monitor']){
  const curIds=new Set(allDeals.filter(function(d){return d.kind===k;}).map(function(d){return d.item.id;}));
  for(const pi of (prevByKind[k]||[])){ if(!curIds.has(pi.id)) dealGone.push({kind:k,item:pi}); }
}
dealChanged+=dealGone.length;
tbl.push('','---','');
tbl.push('**Deals (RAM/SSD/PSU/Case/Monitor)** — '+stamp+' · models: '+allDeals.length+' (onliner: RAM '+cntSec(ramSec)+' · SSD '+cntSec(ssdSec)+' · PSU '+cntSec(psuSec)+' · Case '+cntSec(caseSec)+' · Monitor '+cntSec(monSec)+'), changes: '+dealChanged);
if(allDeals.length){
  tbl.push('','| # | Department | Model | Price, BYN | Discount | Config | Stores | Shop | Rating | Δ | Link |','|---|---|---|---|---|---|---|---|---|---|---|');
  tbl.push.apply(tbl,dealRows);
  let mn=allDeals[0].item, mnKind=allDeals[0].kind;
  for(const d of allDeals){ if(d.item.price<mn.price){mn=d.item;mnKind=d.kind;} }
  tbl.push('','Minimum price: **'+money(mn.price)+' BYN** — '+deptNames[mnKind]+' '+mn.n+' (onliner.by)');
  tbl.push('Biggest discount: **−'+allDeals[0].item.disc+'%** — '+deptNames[allDeals[0].kind]+' '+allDeals[0].item.n+', '+money(allDeals[0].item.price)+' BYN'+(allDeals[0].item.med?' (median '+money(allDeals[0].item.med)+' BYN)':''));
  tbl.push('Shown: '+allDeals.length+' of '+allDeals.length);
}
if(dealGone.length)tbl.push('','Gone: '+dealGone.slice(0,5).map(function(g){return deptNames[g.kind]+' '+g.item.n+' (was '+money(g.item.price)+')';}).join(' · '));
for(const sec of [ramSec,ssdSec,psuSec,caseSec,monSec]){ if(!sec.items&&sec.lines&&sec.lines[0])tbl.push(sec.lines[0]); }
return {state:{o:o.items,z:z.ok?z.items:[],etag:o.etag,best:nb,fails:0,dns:d.ok?{at:d.at,items:d.items,min:d.min}:st.dns,zblock:zblock,ssd:ssdState,psu:psuState,case:caseState,monitor:monitorState,ramDeals:ramDealsState},send:{prompt:tbl.join('\n')}};