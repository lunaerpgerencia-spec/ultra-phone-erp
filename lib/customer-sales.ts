import type {DataSet,Row} from './data';
export type CustomerSalesGroup={id:string;name:string;phone:string;sales:Row[];sold:number;received:number;balance:number};
export function groupCustomerSales(data:DataSet):CustomerSalesGroup[]{
 const groups=new Map<string,CustomerSalesGroup>();
 const customers=new Map(data.customers.map(c=>[c.id,c]));
 const receipts=data.receipts||[],payments=data.retail_payments||[];
 const paymentsById=new Map(payments.map(p=>[p.id,p]));
 const receiptById=new Map(receipts.map(r=>[r.id,r]));
 for(const sale of data.sales){
  const id=sale.customer_id?'customer:'+sale.customer_id:'sale:'+sale.id;
  const customer=customers.get(sale.customer_id)||sale.customer_snapshot||{};
  let g=groups.get(id);
  if(!g){g={id,name:String(customer.name||'Cliente não identificado'),phone:String(customer.phone||''),sales:[],sold:0,received:0,balance:0};groups.set(id,g)}
  g.sales.push(sale);
  if(sale.status!=='Ativa')continue;
  const rows=receipts.filter(r=>r.sale_id===sale.id);
  const total=Number(sale.total_cents||0),paid=rows.reduce((n,r)=>n+Number(r.amount_cents||0),0);
  g.sold+=total;g.balance+=Math.max(0,total-paid-Number(sale.trade_value_cents||0));
  g.received+=rows.reduce((n,r)=>{
   if(paymentsById.has(r.id)||r.method==='Programa de indicação'||receiptById.get(r.reversal_of)?.method==='Programa de indicação')return n;
   const reversed=paymentsById.get(r.reversal_of);
   return n+(reversed?(reversed.settled_date?-Number(reversed.net_cents||0):0):Number(r.amount_cents||0));
  },0)+payments.filter(p=>p.sale_id===sale.id&&p.settled_date).reduce((n,p)=>n+Number(p.net_cents||0),0);
 }
 for(const g of groups.values())g.sales.sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')));
 return [...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
}
