// Offline front-of-cash data. Never persist customer profiles or authentication tokens.
export type Unit = {id:string;label:string;code:string;price:number};
export type Draft = {id:string;created:string;day:string;location:'Loja'|'Rua';items:Unit[];method:'Dinheiro'|'PIX';total:number;tendered:number;error?:string};
export type OfflineState = {store:string;owner:string;session:string;seller:string;day:string;prepared:string;units:Unit[];pending:Draft[];sent:Draft[]};
export const dayInBrazil=(d=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo'}).format(d);
export function availableUnits(state:OfflineState) {
 const occupied=new Set([...state.pending,...state.sent].flatMap(s=>s.items.map(u=>u.id)));
 return state.units.filter(u=>!occupied.has(u.id));
}
export function queueSale(state:OfflineState,sale:Draft) {
 if(state.pending.some(s=>s.id===sale.id)||state.sent.some(s=>s.id===sale.id))return state;
 if(sale.day!==state.day)throw Error('Prepare novamente o PDV para a data de hoje.');
 const available=new Map(availableUnits(state).map(u=>[u.id,u]));
 if(!sale.items.length||sale.items.length>50||new Set(sale.items.map(u=>u.id)).size!==sale.items.length||
 sale.items.some(u=>!available.has(u.id)||u.price!==available.get(u.id)?.price||!Number.isSafeInteger(u.price)||u.price<=0))
 throw Error('Produto indisponível no estoque local. Confira o carrinho.');
 if(!Number.isSafeInteger(sale.total)||sale.total<=0||sale.total!==sale.items.reduce((n,u)=>n+u.price,0)||!Number.isSafeInteger(sale.tendered)||sale.tendered<(sale.method==='Dinheiro'?sale.total:0))throw Error('Confira os valores do pagamento.');
 return {...state,pending:[...state.pending,sale]};
}
export function offlineArgs(state:OfflineState,sale:Draft) {
 return {p_store:state.store,p_session:state.session,p_day:sale.day,p_location:sale.location,p_items:sale.items.map(u=>({id:u.id,price_cents:u.price})),p_method:sale.method,p_total:sale.total,p_tendered:sale.method==='Dinheiro'?sale.tendered:0,p_request:sale.id,p_seller:state.seller};
}
function openDb():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{const r=indexedDB.open('ultra-offline-pos-v1',1);
 r.onupgradeneeded=()=>r.result.createObjectStore('state');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Feche outras abas do PDV offline.'));});
}
export async function readOffline():Promise<OfflineState|undefined>{
 const db=await openDb();try{return await new Promise((resolve,reject)=>{const r=db.transaction('state').objectStore('state').get('device');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}finally{db.close()}
}
// Read and update in the same IndexedDB transaction: multiple tabs cannot reserve the same unit.
export async function updateOffline(change:(current:OfflineState|undefined)=>OfflineState):Promise<OfflineState>{
 const db=await openDb();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('state','readwrite');const os=tx.objectStore('state');let next:OfflineState;let problem:unknown;
 const r=os.get('device');r.onsuccess=()=>{try{next=change(r.result);os.put(next,'device')}catch(e){problem=e;tx.abort()}};
 tx.oncomplete=()=>resolve(next);tx.onabort=()=>reject(problem||tx.error||Error('Não foi possível salvar no aparelho.'));tx.onerror=()=>reject(tx.error);
 })}finally{db.close()}
}
