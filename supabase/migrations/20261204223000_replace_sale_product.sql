-- Correct the unit delivered at the original agreed price.
create function public.replace_sale_product(p_sale uuid, p_item uuid, p_previous uuid, p_product uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  sale public.sales;
  item public.sale_items;
  product public.devices;
begin
  select * into sale from public.sales where id = p_sale for update;
  if sale.id is null or not public.can_access(sale.store_id, array['admin','gerente']) then
    raise exception 'Sem permissão para corrigir os produtos desta venda.';
  end if;
  if sale.status <> 'Ativa' then raise exception 'A venda precisa estar ativa.'; end if;
  select * into item from public.sale_items
    where id = p_item and store_id = sale.store_id and sale_id = sale.id for update;
  if item.id is null then raise exception 'Item não encontrado na venda.'; end if;
  if item.device_id = p_product then return; end if;
  if item.device_id is distinct from p_previous then
    raise exception 'Este item mudou. Atualize a venda antes de continuar.';
  end if;
  perform id from public.devices where store_id = sale.store_id
    and id in (p_previous,p_product) order by id for update;
  select * into product from public.devices where id = p_product and store_id = sale.store_id;
  if product.id is null or product.status <> 'Disponível' then
    raise exception 'O produto escolhido não está disponível nesta loja.';
  end if;
  if not exists(select 1 from public.devices where id = p_previous and store_id = sale.store_id and status = 'Vendido') then
    raise exception 'Confira a situação do produto original no estoque.';
  end if;
  if exists(select 1 from public.warranty_terms where sale_item_id = p_item) then
    raise exception 'Este item possui garantia personalizada vinculada ao produto original.';
  end if;
  update public.sale_items set device_id = product.id,
    label = trim(concat_ws(' ',product.brand,product.model,product.storage)),
    imei = product.imei, cost_cents = product.purchase_cents + product.repair_cents,
    warranty_days = product.warranty_days, warranty_snapshot = true where id = item.id;
  update public.devices set status = 'Disponível' where id = p_previous;
  update public.devices set status = 'Vendido' where id = p_product;
end $$;
revoke all on function public.replace_sale_product(uuid,uuid,uuid,uuid) from public,anon;
grant execute on function public.replace_sale_product(uuid,uuid,uuid,uuid) to authenticated;
