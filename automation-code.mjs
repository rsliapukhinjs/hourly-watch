const st=state||{ssd:{prev:{items:[]},etag:null},psu:{prev:{items:[]},etag:null},case:{prev:{items:[]},etag:null},monitor:{prev:{items:[{"id":"3974109","n":"Machenike MK27QG170S2RU","cfg":"27\", 2560x1440, 16:9 · IPS, 170 Hz · brightness 400 nits","rgb":false,"price":600,"offers":21,"disc":28,"med":839,"r":0,"rc":0,"u":"https://catalog.onliner.by/display/machenike/mk27qg170s2ru"}]},etag:null}};
const money=function(n){return n.toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})};
const enU=function(s){return s.replace(/золотой сертификат 80 Plus/gi,'Gold 80 Plus').replace(/платиновый сертификат 80 Plus/gi,'Platinum 80 Plus').replace(/титановый сертификат 80 Plus/gi,'Titanium 80 Plus').replace(/серебряный сертификат 80 Plus/gi,'Silver 80 Plus').replace(/бронзовый сертификат 80 Plus/gi,'Bronze 80 Plus').replace(/базовый сертификат 80 Plus/gi,'Basic 80 Plus').replace(/золотой сертификат/gi,'Gold').replace(/платиновый сертификат/gi,'Platinum').replace(/титановый сертификат/gi,'Titanium').replace(/серебряный сертификат/gi,'Silver').replace(/бронзовый сертификат/gi,'Bronze').replace(/базовый сертификат/gi,'Basic').replace(/полумодульный/g,'semi-modular').replace(/модульный/g,'modular').replace(/вентилятор/g,'fan').replace(/без fanов/g,'no fans').replace(/черный/g,'black').replace(/белый/g,'white').replace(/серый/g,'gray').replace(/синий/g,'blue').replace(/красный/g,'red').replace(/зеленый/g,'green').replace(/желтый/g,'yellow').replace(/фиолетовый/g,'purple').replace(/розовый/g,'pink').replace(/голубой/g,'light blue').replace(/БП отсутствует/g,'PSU not included').replace(/для плат/g,'for boards').replace(/яркость/g,'brightness').replace(/нит/g,'nits').replace(/глубина/g,'depth').replace(/бит/g,'bit').replace(/изогнутый/g,'curved').replace(/кривизна/g,'curvature').replace(/ГБ/g,'GB').replace(/ТБ/g,'TB').replace(/Вт/g,'W').replace(/МГц/g,'MHz').replace(/Гц/g,'Hz').replace(/МБайт\/с/g,'MB/s').replace(/В/g,'V').replace(/А/g,'A');};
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
        }).filter(function(i){return i.disc>=25&&i.price>0&&i.price<=CAPS[kind]&&!(kind==='case'&&i.rgb);});
        etag=r.headers.get('etag');ok=true;
      }
    }
  }catch(e){ok=false;}
  if(!ok){items=prevItems;notes.push(NAMES[kind]+' unavailable'+(etag===undefined?'':'')+', showing last snapshot');}
  newStates[kind]={prev:{items:items},etag:etag};
  for(const i of items) deals.push({kind:kind,item:i});
}
deals.sort(function(a,b){return b.item.disc-a.item.disc||a.item.price-b.item.price;});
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
const head='**Deals ≥25% (SSD/PSU/Case/Monitor)** — '+stamp+' · models: '+deals.length+' (onliner: SSD '+cnt('ssd')+' · PSU '+cnt('psu')+' · Case '+cnt('case')+' · Monitor '+cnt('monitor')+'), changes: '+changed;
const tbl=[head];
if(deals.length){
  tbl.push('');
  tbl.push('| # | Department | Model | Price, BYN | Discount | Config | Stores | Shop | Rating | Δ | Link |');
  tbl.push('|---|---|---|---|---|---|---|---|---|---|---|');
  tbl.push.apply(tbl,rows);
  let mn=deals[0].item,mnk=deals[0].kind;
  for(const d of deals){ if(d.item.price<mn.price){mn=d.item;mnk=d.kind;} }
  tbl.push('');
  tbl.push('Minimum price: **'+money(mn.price)+' BYN** — '+NAMES[mnk]+' '+mn.n+' (onliner.by)');
  tbl.push('Biggest discount: **−'+deals[0].item.disc+'%** — '+NAMES[deals[0].kind]+' '+deals[0].item.n+', '+money(deals[0].item.price)+' BYN'+(deals[0].item.med?' (median '+money(deals[0].item.med)+' BYN)':''));
  tbl.push('Shown: '+deals.length+' of '+deals.length);
}else{
  tbl.push('');
  tbl.push('No deals meet the filters right now (≥25% discount, price caps: SSD 400 · PSU 400 · Case 200 · Monitor 600).');
}
if(gone.length)tbl.push('','Gone: '+gone.slice(0,5).map(function(g){return NAMES[g.kind]+' '+g.item.n+' (was '+money(g.item.price)+')';}).join(' · '));
if(notes.length)tbl.push('','⚠️ '+notes.join('; '));
return {state:newStates,send:{prompt:tbl.join('\n')}};