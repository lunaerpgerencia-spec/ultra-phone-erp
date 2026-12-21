import type {DataSet,Row} from './data';
import {deviceSection,groupDeviceStock,stockRows,nonImeiSection} from './device-stock.ts';
import {reportDay,type ReportRange} from './period-report.ts';
import {paymentReminders} from './payment-reminders.ts';

export const businesses=['Ultra Phone','Luna','Utilidades','Não classificado'] as const;
export type Business=typeof businesses[number];
export function businessFor(d?:Row):Business {
 if(!d)return 'Não classificado';
 const section=deviceSection(d);
 if(section==='Artigos de casa')return 'Utilidades';
 if(['Maquiagem','Perfumes','Artigos infantis'].includes(section))return 'Luna';
 if(section==='Outros'||section==='Produtos sem IMEI')return 'Não classificado';
 return 'Ultra Phone';
}
const num=(v:unknown)=>Number.isFinite(Number(v))?Number(v):0;
const dateDays=(a:string,b:string)=>Math.round((Date.parse(a+'T12:00:00Z')-Date.parse(b+'T12:00:00Z'))/86400000);
export const validDate=(value:unknown):value is string=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;
const inRange=(date:unknown,range:ReportRange)=>{const day=reportDay(date);return !!day&&day>=range.start&&day<=range.end};
export function allocate(total:number,weights:number[]){
 const sum=weights.reduce((a,b)=>a+b,0);
 if(!weights.length)return [];
 const normalized=sum>0?weights:weights.map(()=>1),denominator=sum||weights.length;
 let cumulative=0,previous=0;
 return normalized.map(w=>{cumulative+=w;const next=Math.round(total*cumulative/denominator);const result=next-previous;previous=next;return result});
}
export function sectorResults(data:DataSet,range:ReportRange){
 const sectors=businesses.map(name=>({name,sold:0,cost:0,fees:0,expenses:0,stock:0,units:0,incomplete:false,profit:0}));
 const lookup=new Map(sectors.map(s=>[s.name,s]));
 const products=new Map((data.devices||[]).map(d=>[d.id,d]));
 const items=new Map<string,Row[]>(),fees=new Map<string,number>(),expenses=new Map<string,number>();
 for(const i of data.sale_items||[]){const list=items.get(i.sale_id)||[];list.push(i);items.set(i.sale_id,list)}
 for(const p of data.retail_payments||[])fees.set(p.sale_id,(fees.get(p.sale_id)||0)+num(p.gross_cents)-num(p.net_cents));
 let generalExpenses=0;
 for(const e of data.work_expenses||[]){if(e.deleted||!inRange(e.expense_date,range))continue;if(e.sale_id)expenses.set(e.sale_id,(expenses.get(e.sale_id)||0)+num(e.amount_cents));else generalExpenses+=num(e.amount_cents)}
 const active=new Set<string>();
 for(const s of data.sales||[]){if(s.status!=='Ativa'||!inRange(s.created_at,range))continue;active.add(s.id);const actual=items.get(s.id)||[],lines=actual.length?actual:[{}];const w=lines.map(i=>Math.max(0,num(i.price_cents)));
  const gross=allocate(num(s.total_cents),w),fee=allocate(fees.get(s.id)||0,w),expense=allocate(expenses.get(s.id)||0,w);
  lines.forEach((i,index)=>{const sector=lookup.get(businessFor(products.get(i.device_id)))!;sector.sold+=gross[index];sector.cost+=num(i.cost_cents);sector.fees+=fee[index];sector.expenses+=expense[index];sector.units+=i.id?1:0;if(i.cost_cents==null)sector.incomplete=true});
 }
 // Spending on other-period sales cannot be attributed to this period's sales.
 for(const [saleId,amount] of expenses)if(!active.has(saleId))generalExpenses+=amount;
 for(const d of data.devices||[])if(d.status==='Disponível')lookup.get(businessFor(d))!.stock+=num(d.purchase_cents)+num(d.repair_cents);
 for(const s of sectors)s.profit=s.sold-s.cost-s.fees-s.expenses;
 return {sectors,generalExpenses,totalProfit:sectors.reduce((n,s)=>n+s.profit,0)-generalExpenses};
}
export function stockInsights(devices:Row[],today:string,threshold=2){
 return groupDeviceStock(devices).map(group=>{
  const available=group.units.filter(d=>d.status==='Disponível');
  const age=available.map(d=>{const date=reportDay(d.created_at);return validDate(date)?dateDays(today,date):null}).filter((x):x is number=>x!==null);
  const expiry=available.filter(d=>validDate(d.specs?.expiry_date)).map(d=>d.specs.expiry_date as string).sort();
  const expirySoon=expiry.filter(date=>dateDays(date,today)<=30).length;
  const skuRows=stockRows({...group,units:available});
  return {id:group.id,model:group.model,section:group.section,business:businessFor(group.units[0]),quantity:available.length,stockValue:available.reduce((n,d)=>n+num(d.purchase_cents)+num(d.repair_cents),0),low:available.length<=threshold,oldCount:age.filter(a=>a>=30).length,oldest:age.length?Math.max(...age):null,expirySoon,earliestExpiry:expiry[0]||'',expired:expiry.filter(date=>date<today).length,skuCount:skuRows.length,serialized:!nonImeiSection(group.section)};
 });
}
export function collectionForecast(data:DataSet,today:string){
 const rows=paymentReminders(data,today),end=new Date(today+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+30);const limit=end.toISOString().slice(0,10);
 const sum=(subset:typeof rows)=>subset.reduce((n,r)=>n+r.balance,0);
 return {today:sum(rows.filter(r=>r.status==='today')),overdue:sum(rows.filter(r=>r.status==='overdue')),next30:sum(rows.filter(r=>r.status==='upcoming'&&r.due<=limit)),total:sum(rows),customers:new Set(rows.map(r=>r.customerId)).size};
}
export function supplierHistory(data:DataSet,range:ReportRange){
 const map=new Map<string,{supplier:string,count:number,total:number,pending:number}>();
 for(const p of data.purchases||[]){if(!inRange(p.created_at,range))continue;const supplier=String(p.seller||'Não informado').trim()||'Não informado';const key=supplier.toLocaleLowerCase('pt-BR');const entry=map.get(key)||{supplier,count:0,total:0,pending:0};entry.count++;entry.total+=num(p.amount_cents);if(!p.paid)entry.pending+=num(p.amount_cents);map.set(key,entry)}
 return [...map.values()].sort((a,b)=>b.total-a.total);
}
export function parseIntake(command:string){
 const match=command.trim().match(/^(?:jarvis[,: ]+)?(?:cadastre|cadastrar|adicione)\s+(\d+)\s+(.+?)\s*[,;]\s*custo(?:\s+de)?\s*(?:r\$\s*)?(\d+(?:[,.]\d{1,2})?)\s*(?:e|[,;])\s*(?:venda|preço)(?:\s+de)?\s*(?:r\$\s*)?(\d+(?:[,.]\d{1,2})?)\s*\.?$/i);
 if(!match)return null;
 const quantity=Number(match[1]),purchase=Number(match[3].replace(',','.')),price=Number(match[4].replace(',','.')),model=match[2].trim();
 if(!Number.isSafeInteger(quantity)||quantity<1||quantity>50||purchase<0||price<=0||!model)return null;
 return {quantity:String(quantity),model,purchase:purchase.toFixed(2),price:price.toFixed(2),credit_price:price.toFixed(2),book_price:price.toFixed(2)};
}
