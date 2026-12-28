import type {DataSet,Row} from './data';

export function customerSaleKey(sale:Row):string {
 return sale.customer_id ? 'customer:'+String(sale.customer_id) : 'sale:'+String(sale.id);
}
export function saleProducts(data:DataSet,sale:Row):string {
 return data.sale_items.filter(item=>item.sale_id===sale.id).map(item=>String(item.label||'Produto')).join(' · ') || 'Produtos não informados';
}
export type CustomerSaleGroup={key:string;name:string;contact:string;sales:Row[]};
export function groupCustomerSales(data:DataSet,sales:Row[]):CustomerSaleGroup[] {
 const groups=new Map<string,CustomerSaleGroup>();
 const customers=new Map(data.customers.map(c=>[c.id,c]));
 for(const sale of [...sales].sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||''))||String(b.number||'').localeCompare(String(a.number||''),'pt-BR',{numeric:true}))){
  const key=customerSaleKey(sale),customer=customers.get(sale.customer_id);
  if(!groups.has(key))groups.set(key,{key,name:String(customer?.name||sale.customer_snapshot?.name||'Cliente não identificado'),contact:String(customer?.phone||customer?.document||sale.customer_snapshot?.phone||''),sales:[]});
  groups.get(key)!.sales.push(sale);
 }
 return [...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')||a.key.localeCompare(b.key));
}
export function selectedCustomerSale(data:DataSet,sales:Row[],selected:string):Row|undefined {
 return sales.find(s=>String(s.id)===selected)||groupCustomerSales(data,sales)[0]?.sales[0];
}
export function customerSaleMatches(data:DataSet,sale:Row,query:string):boolean {
 const customer=data.customers.find(c=>c.id===sale.customer_id);
 const normalize=(v:unknown)=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
 return normalize([customer?.name,customer?.phone,sale.customer_snapshot?.name,sale.number,saleProducts(data,sale)].join(' ')).includes(normalize(query.trim()));
}
