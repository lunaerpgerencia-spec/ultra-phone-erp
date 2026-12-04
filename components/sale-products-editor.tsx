'use client';
import {useState, type FormEvent} from 'react';
import {rpc, type Row, type DataSet} from '@/lib/data';
import {money} from '@/lib/domain';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';

export function SaleProductsEditor({sale,data,onClose,onSaved}:{
  sale:Row; data:DataSet; onClose:()=>void; onSaved:()=>Promise<void>
}) {
  const items=data.sale_items.filter(i=>i.sale_id===sale.id);
  const [itemId,setItemId]=useState<string>(items[0]?.id||'');
  const [product,setProduct]=useState('');
  const [search,setSearch]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const item=items.find(i=>i.id===itemId);
  const label=(d:Row)=>[d.brand,d.model,d.storage,d.color,d.imei||d.barcode||d.serial||d.id].filter(Boolean).join(' · ');
  const available=data.devices.filter(d=>d.store_id===sale.store_id && d.status==='Disponível' && label(d).toLowerCase().includes(search.trim().toLowerCase()));
  async function save(e:FormEvent) {
    e.preventDefault();
    if (!item || !product || busy) return;
    setBusy(true);
    setError('');
    try {
      await rpc('replace_sale_product',{p_sale:sale.id,p_item:item.id,p_previous:item.device_id,p_product:product});
      await onSaved();
      onClose();
    } catch (err) {setError((err as Error).message)} finally {setBusy(false)}
  }
  return <Dialog open onOpenChange={open=>{if(!open&&!busy)onClose()}}>
    <DialogContent className="erp-dialog"><DialogHeader><DialogTitle>Editar produtos da venda #{sale.number}</DialogTitle>
      <DialogDescription>Corrija uma unidade por vez. O produto anterior volta ao estoque e o escolhido fica vendido pelo valor original do item.</DialogDescription></DialogHeader>
      <form onSubmit={save}><fieldset disabled={busy} className="installment-editor-fields">
        <label className="field"><span>Produto lançado na venda</span>
          <select value={itemId} onChange={e=>setItemId(e.target.value)} required>{items.map(i=><option key={i.id} value={i.id}>{i.label} · {i.imei||i.device_id} · {money(i.price_cents)}</option>)}</select></label>
        <label className="field"><span>Buscar por produto ou IMEI</span><input value={search} onChange={e=>{setSearch(e.target.value);setProduct('')}}/></label>
        <label className="field"><span>Produto correto do estoque</span>
          <select value={product} onChange={e=>setProduct(e.target.value)} required><option value="">Selecione o produto</option>
            {available.map(d=><option key={d.id} value={d.id}>{label(d)}</option>)}</select></label>
        {!available.length&&<p>Nenhum produto disponível para essa busca.</p>}
      </fieldset>{error&&<p className="error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="btn secondary" disabled={busy} onClick={onClose}>Voltar</button>
        <button className="btn primary" disabled={busy||!item||!product}>{busy?'Salvando…':'Confirmar troca de produto'}</button></div></form>
    </DialogContent></Dialog>;
}
