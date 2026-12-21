'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {getClient} from '@/lib/data';
import {availableUnits,dayInBrazil,offlineArgs,queueSale,readOffline,updateOffline,type OfflineState,type Draft,type Unit} from '@/lib/offline-pos';
import './offline.css';
const money=(v:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(v/100);
async function cacheShell(){
 if(!('serviceWorker'in navigator))throw Error('Este navegador não oferece suporte ao PDV offline.');
 await navigator.serviceWorker.register('/offline-sw.js',{scope:'/offline'});
 const registration=await navigator.serviceWorker.ready;
 if(!registration.active)throw Error('O aplicativo ainda está sendo preparado. Tente novamente.');
 const urls=performance.getEntriesByType('resource').map(r=>r.name).filter(u=>new URL(u).origin===location.origin&&new URL(u).pathname.startsWith('/_next/static/'));
 await new Promise<void>((resolve,reject)=>{const ch=new MessageChannel();const timer=setTimeout(()=>reject(Error('Não foi possível confirmar o cache do aplicativo.')),20000);ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();if(e.data.ok)resolve();else reject(Error('Não foi possível guardar os arquivos do aplicativo.'))};registration.active!.postMessage({type:'PREPARE',urls},[ch.port2])});
}
export default function OfflinePage(){
 const [state,setState]=useState<OfflineState>(),[online,setOnline]=useState(true),[search,setSearch]=useState(''),[cart,setCart]=useState<Unit[]>([]),[payment,setPayment]=useState<'Dinheiro'|'PIX'>('Dinheiro'),[where,setWhere]=useState<'Loja'|'Rua'>('Rua'),[tender,setTender]=useState(''),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[last,setLast]=useState<Draft>(),[install,setInstall]=useState<any>(null);
 const running=useRef(false),saving=useRef(false);
 const sync=useCallback(async()=>{
  if(running.current||!navigator.onLine)return;
  running.current=true;
  try{
   let local=await readOffline();if(!local?.pending.length)return;
   const client=await getClient();if(!client)throw Error('Banco não configurado.');
   const {data:{user},error}=await client.auth.getUser();if(error||user?.id!==local.owner)throw Error('Entre no ERP com a mesma conta que preparou este aparelho.');
   for(const sale of local.pending){
    const {data,error}=await client.rpc('checkout_offline_retail',offlineArgs(local,sale));
    const currentId=local.session;
    local=await updateOffline(s=>{if(!s||s.session!==currentId)throw Error('O caixa local mudou.');if(error||data!==sale.id)return {...s,pending:s.pending.map(p=>p.id===sale.id?{...p,error:error?.message||'Confirmação inesperada do servidor.'}:p)};
     const draft=s.pending.find(p=>p.id===sale.id);return !draft?s:{...s,pending:s.pending.filter(p=>p.id!==sale.id),sent:[...s.sent,{...draft,error:undefined}]}});
    setState(local);
   }
   setNotice(local.pending.length?'Há vendas pendentes. Confira os avisos antes de fechar o caixa.':'Todas as vendas locais foram sincronizadas.');
  }catch(e){setNotice((e as Error).message)}finally{running.current=false}
 },[]);
 useEffect(()=>{
  let alive=true;
  const net=()=>{setOnline(navigator.onLine);if(navigator.onLine)void sync()};
  const installPrompt=(e:Event)=>{e.preventDefault();setInstall(e)};
  window.addEventListener('online',net);window.addEventListener('offline',net);window.addEventListener('beforeinstallprompt',installPrompt);
  setOnline(navigator.onLine);void readOffline().then(s=>{if(alive)setState(s);if(s?.pending.length)void sync()}).catch(e=>setNotice(String(e)));
  const timer=setInterval(()=>{void sync();void readOffline().then(s=>{if(alive)setState(s)}).catch(()=>{})},15000);
  return()=>{alive=false;clearInterval(timer);window.removeEventListener('online',net);window.removeEventListener('offline',net);window.removeEventListener('beforeinstallprompt',installPrompt)};
 },[sync]);
 async function prepare(){
  if(saving.current||running.current)return;
  saving.current=true;setBusy(true);setNotice('');
  try{
    const prior=await readOffline();if(prior?.pending.length)throw Error('Sincronize as vendas pendentes antes de atualizar o estoque.');
    if(!window.confirm('Preparar apenas neste aparelho de confiança? A lista de estoque ficará disponível localmente até a próxima preparação.'))return;
    const client=await getClient();if(!client)throw Error('Banco não configurado.');
    const {data:{user},error}=await client.auth.getUser();if(error||!user)throw Error('Entre no ERP pela internet antes de preparar o PDV.');
    const wanted=new URLSearchParams(location.search).get('store')||prior?.store;
    const {data:stores,error:storesError}=await client.from('stores').select('id').order('created_at');
    if(storesError)throw storesError;const store=wanted?stores?.find(s=>s.id===wanted)?.id:stores?.[0]?.id;if(!store)throw Error('Loja não encontrada.');
    const {data:member,error:memberError}=await client.from('members').select('role').eq('store_id',store).eq('user_id',user.id).single();
    if(memberError||!['admin','gerente','vendedor'].includes(member?.role))throw Error('Seu usuário não está autorizado a vender.');
    const {data:session,error:sessionError}=await client.from('cash_sessions').select('id').eq('store_id',store).eq('operator_id',user.id).is('closed_at',null).single();
    if(sessionError||!session)throw Error('Abra o caixa online antes de preparar o PDV offline.');
    // Probe the new RPC using an intentionally invalid request; it cannot create a sale.
    const probe=await client.rpc('checkout_offline_retail',{p_store:store,p_session:session.id,p_day:null,p_location:'Loja',p_items:[],p_method:'Dinheiro',p_total:0,p_tendered:0,p_request:crypto.randomUUID(),p_seller:''});
    if(!probe.error?.message.includes('Venda de outro dia'))throw Error('A sincronização offline ainda não está habilitada no banco.');
    const units:Unit[]=[];
    for(let offset=0;;offset+=500){
     const {data,error}=await client.from('devices').select('id,brand,model,storage,color,imei,serial,price_cents').eq('store_id',store).eq('status','Disponível').order('id').range(offset,offset+499);
     if(error)throw error;
     for(const d of data||[])units.push({id:d.id,label:[d.brand,d.model,d.storage,d.color].filter(Boolean).join(' '),code:d.imei||d.serial||'',price:Number(d.price_cents)});
     if(!data||data.length<500)break;
    }
    for(let offset=0;;offset+=500){
     const {data,error}=await client.from('device_specs').select('id,barcode').eq('store_id',store).order('id').range(offset,offset+499);if(error)throw error;
     const barcodes=new Map(data?.map(d=>[d.id,d.barcode])||[]);for(const u of units)if(barcodes.get(u.id))u.code=[u.code,barcodes.get(u.id)].filter(Boolean).join(' / ');
     if(!data||data.length<500)break;
    }
    await cacheShell();
    const persistent=await navigator.storage?.persist?.().catch(()=>false);
    const next:OfflineState={store,owner:user.id,session:session.id,seller:user.email||'Operador',day:dayInBrazil(),prepared:new Date().toISOString(),units,pending:[],sent:[]};
    setState(await updateOffline(current=>{if(current?.pending.length)throw Error('Há novas vendas pendentes; sincronize primeiro.');return next}));setCart([]);setNotice('PDV pronto. Você pode desconectar. Mantenha o caixa original aberto até enviar todas as vendas.'+(persistent?'':' O navegador não garantiu armazenamento persistente: não limpe os dados do site.'));
  }catch(e){setNotice((e as Error).message)}finally{saving.current=false;setBusy(false)}
 }
 async function finish(){
  if(!state||saving.current||busy)return;saving.current=true;setBusy(true);setNotice('');
  try{
   if(!confirmed)throw Error('Confirme o recebimento do pagamento.');
   const total=cart.reduce((n,u)=>n+u.price,0),tendered=payment==='Dinheiro'?Math.round(Number((tender||'').replace(',','.'))*100):0;
   const draft:Draft={id:crypto.randomUUID(),created:new Date().toISOString(),day:dayInBrazil(),location:where,items:cart,method:payment,total,tendered};
   const next=await updateOffline(s=>{if(!s||s.session!==state.session||s.owner!==state.owner)throw Error('A preparação do PDV mudou. Atualize a página.');return queueSale(s,draft)});
   setState(next);setLast(draft);setCart([]);setTender('');setConfirmed(false);setNotice('Venda salva neste aparelho. Guarde a referência até sincronizar.');void sync();
  }catch(e){setNotice((e as Error).message)}finally{saving.current=false;setBusy(false)}
 }
 const choices=state?availableUnits(state).filter(u=>!cart.some(c=>c.id===u.id)&&[u.label,u.code].join(' ').toLowerCase().includes(search.toLowerCase())):[];
 const groups=new Map<string,{unit:Unit;count:number}>();for(const u of choices){const k=u.label+'|'+u.price;const g=groups.get(k);if(g)g.count++;else groups.set(k,{unit:u,count:1})}
 const total=cart.reduce((n,u)=>n+u.price,0);
 function exportPending(){if(!state?.pending.length)return;const blob=new Blob([JSON.stringify({store:state.store,session:state.session,sales:state.pending},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='ultra-vendas-pendentes.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 return <main className="offline-pos"><header><div><h1>Ultra Phone · PDV offline</h1><span className={online?'off-online':'off-warn'}>{online?'Conectado':'Sem internet'} · {state?.pending.length||0} pendente(s)</span></div><a href="/">ERP online</a></header>
 <p>Prepare o estoque enquanto estiver conectado e com o caixa aberto. Use um único aparelho por caixa e sincronize as vendas no mesmo dia e não feche o caixa antes da sincronização. Neste modo, são aceitos dinheiro e Pix já confirmado, sem cadastro de clientes.</p>
 <div className="off-actions"><button disabled={!online||busy||!!state?.pending.length} onClick={prepare}>{state?'Atualizar estoque':'Preparar PDV offline'}</button><button disabled={!online||!state?.pending.length} onClick={()=>void sync()}>Sincronizar agora</button>{install&&<button onClick={()=>{void install.prompt();setInstall(null)}}>Instalar aplicativo</button>}</div>
 {notice&&<p className="off-notice" role="status">{notice}</p>}
 {state&&<><p>Estoque preparado em {new Date(state.prepared).toLocaleString('pt-BR')} · {availableUnits(state).length} unidades disponíveis localmente.</p>
 {state.day!==dayInBrazil()&&<p className="off-notice">Prepare o PDV para hoje antes de registrar novas vendas. Pendências de outro dia exigem conferência do administrador.</p>}
 <div className="off-grid"><section><h2>Produtos</h2><input placeholder="Buscar produto, IMEI ou código de barras" value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&choices.length===1){setCart(c=>[...c,choices[0]]);setSearch('')}}}/><div className="off-products">{Array.from(groups,([key,{unit,count}])=><button key={key} onClick={()=>{setCart(c=>c.some(i=>i.id===unit.id)?c:[...c,unit]);setSearch('')}}><strong>{unit.label}</strong><small>{count} disponível(is)</small><b>{money(unit.price)}</b></button>)}</div></section>
 <section><h2>Venda atual</h2>{cart.map(u=><div className="off-line" key={u.id}><span>{u.label} · {money(u.price)}</span><button onClick={()=>setCart(c=>c.filter(i=>i.id!==u.id))}>Remover</button></div>)}
 <h2>{money(total)}</h2><label>Local<select value={where} onChange={e=>setWhere(e.target.value as 'Loja'|'Rua')}><option>Rua</option><option>Loja</option></select></label><label>Pagamento<select value={payment} onChange={e=>{setPayment(e.target.value as 'Dinheiro'|'PIX');setConfirmed(false)}}><option>Dinheiro</option><option>PIX</option></select></label>
 {payment==='Dinheiro'&&<label>Dinheiro recebido (R$)<input inputMode="decimal" value={tender} onChange={e=>setTender(e.target.value)}/></label>}
 <label className="off-check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Confirmo que recebi o pagamento. Pix deve ser confirmado externamente.</label><button disabled={busy||!cart.length||!confirmed||state.day!==dayInBrazil()} onClick={finish}>Salvar venda no aparelho</button></section></div>
 <section><h2>Vendas pendentes de sincronização</h2>{state.pending.length>0&&<button onClick={exportPending}>Salvar cópia das pendências</button>}{!state.pending.length&&<p>Nenhuma venda pendente.</p>}{state.pending.map(s=><div className="off-line" key={s.id}><div><strong>{money(s.total)} · {s.method}</strong><p>{s.created} · {s.id}</p>{s.items.map(u=><p key={u.id}>{u.label} · {u.code} · {money(u.price)}</p>)}<button onClick={()=>setLast(s)}>Ver comprovante</button>{s.error&&<p className="off-warn">{s.error} Não lance novamente sem conferir esta referência.</p>}</div></div>)}</section>
 {state.sent.length>0&&<section><h2>Vendas sincronizadas neste preparo</h2>{state.sent.map(s=><div key={s.id} className="off-line"><span>{money(s.total)} · {s.method}</span><button onClick={()=>setLast(s)}>Ver comprovante</button></div>)}</section>}{last&&<section className="off-receipt"><h2>Comprovante provisório de venda</h2><p>ULTRA PHONE · {new Date(last.created).toLocaleString('pt-BR')}</p><p>Referência {last.id}</p>{last.items.map(u=><p key={u.id}>{u.label} · {money(u.price)}</p>)}<strong>{money(last.total)} · {last.method}</strong><p>{state.sent.some(s=>s.id===last.id)?'Sincronizada':'Pendente de sincronização'} · Documento não fiscal.</p><button onClick={()=>window.print()}>Imprimir comprovante</button></section>}
 </>}
 </main>;
}
