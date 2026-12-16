import type {Row} from './data';
// These sections share the existing non-IMEI category accepted by the database.
export const retailStockSections=['Artigos infantis','Maquiagem','Perfumes','Artigos de casa'];
export const nonImeiSections=['Relógios','Acessórios','Moto elétrica',...retailStockSections,'Produtos sem IMEI'];
export const stockSections=['iPhone','Samsung','Motorola','Xiaomi','HOTWAV','Tablets',...nonImeiSections,'Outros'];
const clean=(v:unknown)=>String(v||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ');
const key=(v:unknown)=>clean(v).toLowerCase().replace(/[^a-z0-9]/g,'');
export const nonImeiSection=(value:unknown)=>nonImeiSections.find(s=>key(s)===key(value));
/** Stable per-unit IDs for an atomic, retry-safe purchase of identical non-IMEI products. */
export function quantityBatch(request:string,quantity:number){
 if(!Number.isInteger(quantity)||quantity<1||quantity>50)throw Error('Informe uma quantidade inteira entre 1 e 50.');
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(request))throw Error('Solicitação inválida.');
 return Array.from({length:quantity},(_,i)=>({request:request.slice(0,-4)+(parseInt(request.slice(-4),16)^i).toString(16).padStart(4,'0'),device:i===0?{}:{imei:null,imei2:'',serial:''}}));
}
export function deviceSection(d:Row){
 const explicit=String(d.specs?.stock_section||'').trim();
 if(explicit==='Produtos sem IMEI'&&retailStockSections.includes(d.specs?.retail_category))return d.specs.retail_category as string;
 if(explicit){return stockSections.find(s=>key(s)===key(explicit))||explicit;}
 if(nonImeiSection(d.product_type))return nonImeiSection(d.product_type)!;
 const model=clean(d.model).toLowerCase(),brand=clean(d.brand).toLowerCase();
 if(/ipad|tablet|\bpad\s*\d/.test(model))return 'Tablets';
 if(/hotwav/.test(model+' '+brand))return 'HOTWAV';
 if(/i\s*phone/.test(model))return 'iPhone';
 if(/samsung|galaxy/.test(model+' '+brand))return 'Samsung';
 if(/motorola|\bmoto\b/.test(model+' '+brand))return 'Motorola';
 if(/xiaomi|redmi|\bpoco\b/.test(model+' '+brand))return 'Xiaomi';
 if(brand==='apple'&&/^\d/.test(model))return 'iPhone';
 return 'Outros';
}
export function stockModelName(d:Row){
 let model=String(d.model||'Modelo sem nome').trim().replace(/^apple\s+/i,'');
 if(deviceSection(d)==='iPhone')model=model.replace(/^i\s*phone\s*/i,'iPhone ').replace(/^(\d)/,'iPhone $1');
 return !['iPhone','Outros','Tablets',...nonImeiSections].includes(deviceSection(d))&&!key(model).startsWith(key(deviceSection(d)))?deviceSection(d)+' '+model:model;
}
/** Optional promotional cash price, separate from regular and financed prices. */
export function promotionPrice(d:Row):number|null{
 const promo=d.specs?.promotion_price_cents,regular=Number(d.price_cents);
 return typeof promo==='number'&&Number.isSafeInteger(promo)&&promo>0&&promo<regular?promo:null;
}
export type StockGroup={id:string;section:string;model:string;units:Row[]};
/** Keep serialized units individual and collect interchangeable retail stock. */
export function stockRows(group:StockGroup):Row[][]{
 const rows=new Map<string,Row[]>();
 for(const unit of group.units){
  const individual=!nonImeiSection(group.section)||unit.imei||unit.imei2||unit.serial;
  const id=individual?unit.id:JSON.stringify([
   clean(unit.model).toLowerCase(),clean(unit.brand).toLowerCase(),unit.barcode||'',unit.storage||'',
   unit.color||'',unit.condition||'',unit.status||'',unit.price_cents,promotionPrice(unit),
   unit.credit_price_cents??unit.price_cents,unit.book_price_cents??unit.price_cents
  ]);
  const existing=rows.get(id);
  if(existing)existing.push(unit);
  else rows.set(id,[unit]);
 }
 return [...rows.values()];
}
export type CustomerProduct={id:string;unitIds:string[];section:string;model:string;storage:string;color:string;condition:string;quantity:number;price_cents:number;promotion_price_cents?:number;credit_price_cents:number;book_price_cents:number;warranty_days:number};
export function customerProducts(devices:Row[]){
 const result=new Map<string,CustomerProduct>();
 for(const d of devices.filter(d=>d.status==='Disponível')){
  const section=deviceSection(d),model=stockModelName(d),price=Number(d.price_cents),promo=promotionPrice(d),credit=Number(d.credit_price_cents??d.price_cents),book=Number(d.book_price_cents??d.price_cents);
  const id=JSON.stringify([section,key(model),clean(d.storage).toLowerCase(),clean(d.color).toLowerCase(),d.condition,price,promo,credit,book,Number(d.warranty_days||0)]);
  const existing=result.get(id);if(existing){existing.quantity++;existing.unitIds.push(d.id);continue;}
  result.set(id,{id:d.id,unitIds:[d.id],section,model,storage:String(d.storage||''),color:String(d.color||''),condition:String(d.condition||''),quantity:1,price_cents:price,...(promo!==null?{promotion_price_cents:promo}:{}),credit_price_cents:credit,book_price_cents:book,warranty_days:Number(d.warranty_days||0)});
 }
 return [...result.values()].sort((a,b)=>a.section.localeCompare(b.section,'pt-BR')||a.model.localeCompare(b.model,'pt-BR',{numeric:true})||a.storage.localeCompare(b.storage));
}
export function groupDeviceStock(devices:Row[],query=''){
 const groups=new Map<string,StockGroup>(),q=clean(query).toLowerCase();
 for(const d of devices){
  const section=deviceSection(d),model=stockModelName(d);
  if(q&&![section,model,d.brand,d.model,d.color,d.storage,d.imei,d.imei2,d.serial,d.barcode,d.condition,d.status,...Object.values(d.specs||{})].some(v=>clean(v).toLowerCase().includes(q)))continue;
  const id=JSON.stringify([key(section),key(model)]);
  const group=groups.get(id)||{id,section,model,units:[]};group.units.push(d);groups.set(id,group);
 }
 return [...groups.values()].sort((a,b)=>{const ai=stockSections.indexOf(a.section),bi=stockSections.indexOf(b.section);return (ai<0?99:ai)-(bi<0?99:bi)||a.section.localeCompare(b.section,'pt-BR')||a.model.localeCompare(b.model,'pt-BR',{numeric:true});});
}
