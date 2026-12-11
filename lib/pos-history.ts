import type {Row} from './data';
export type PosLocation = 'Loja' | 'Rua';
export type PosLocationFilter = 'Todos' | PosLocation;
const dayFormat = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
export function posSaleDay(value: string): string {
 const date=new Date(value);
 return Number.isFinite(date.getTime())?dayFormat.format(date):'';
}
export function posSales(rows:Row[],today:string,history:boolean,location:PosLocationFilter='Todos',date=''){
 return rows.filter(s=>{
  const day=posSaleDay(s.created_at);
  return !!day&&(history?(!date||day===date):day===today)&&(location==='Todos'||s.sale_location===location);
 }).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));
}
