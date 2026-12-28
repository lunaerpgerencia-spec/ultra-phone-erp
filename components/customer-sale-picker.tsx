'use client';
import type {DataSet,Row} from '@/lib/data';
import {customerSaleKey,groupCustomerSales,saleProducts,selectedCustomerSale} from '@/lib/customer-sales';
import {dateLabel,money} from '@/lib/domain';

export function CustomerSalePicker({data,sales,value,onChange,onlySales=false}:{data:DataSet;sales:Row[];value:string;onChange:(saleId:string)=>void;onlySales?:boolean}){
 const groups=groupCustomerSales(data,sales),selected=selectedCustomerSale(data,sales,value);
 const group=groups.find(g=>selected&&g.key===customerSaleKey(selected));
 if(!group||!selected)return null;
 return <div className="form-grid" style={{padding:'12px 0',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%, 240px),1fr))'}}>
 {!onlySales&&<label className="field"><span>Cliente</span><select value={group.key} onChange={e=>{const next=groups.find(g=>g.key===e.target.value);if(next)onChange(String(next.sales[0].id))}}>{groups.map(g=><option key={g.key} value={g.key}>{g.name}{groups.filter(other=>other.name===g.name).length>1?' · '+(g.contact||g.key.slice(-8)):''} ({g.sales.length} {g.sales.length===1?'compra':'compras'})</option>)}</select></label>}
 <label className="field"><span>Compra / produto</span><select value={String(selected.id)} onChange={e=>onChange(e.target.value)}>{group.sales.map(s=><option key={s.id} value={String(s.id)}>{saleProducts(data,s)} · Venda #{s.number} · {dateLabel(s.created_at)} · {money(Number(s.total_cents)||0)}{s.status==='Cancelada'?' · Cancelada':''}</option>)}</select></label>
 </div>;
}
