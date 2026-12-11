-- Preserve existing sales with unknown location; classify each new PDV sale atomically.
alter table public.sales add column if not exists sale_location text check (sale_location in ('Loja','Rua'));

create function public.pos_sale_location_insert() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.sale_location := coalesce(new.sale_location, nullif(current_setting('ultra.sale_location',true),''));
  return new;
end $$;
revoke all on function public.pos_sale_location_insert() from public, anon, authenticated;
create trigger pos_sale_location_insert before insert on public.sales
for each row execute function public.pos_sale_location_insert();

create function public.checkout_retail_located(p_location text, p_store uuid, p_customer uuid, p_items jsonb, p_discount bigint, p_payments jsonb, p_seller text, p_tendered bigint, p_request uuid, p_expenses jsonb, p_sale_date date default null)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare sale_id uuid;
begin
  if p_location is null or p_location not in ('Loja','Rua') then raise exception 'Selecione Loja ou Rua.'; end if;
  perform set_config('ultra.sale_location',p_location,true);
  if p_sale_date is null then
    sale_id := public.checkout_retail(p_store,p_customer,p_items,p_discount,p_payments,p_seller,p_tendered,p_request,p_expenses);
  else
    sale_id := public.checkout_retail_dated(p_sale_date,p_store,p_customer,p_items,p_discount,p_payments,p_seller,p_tendered,p_request,p_expenses);
  end if;
  perform set_config('ultra.sale_location','',true);
  return sale_id;
end $$;
revoke all on function public.checkout_retail_located(text,uuid,uuid,jsonb,bigint,jsonb,text,bigint,uuid,jsonb,date) from public,anon;
grant execute on function public.checkout_retail_located(text,uuid,uuid,jsonb,bigint,jsonb,text,bigint,uuid,jsonb,date) to authenticated;

create function public.make_sale_exchange_located(p_location text, p_store uuid, p_customer uuid, p_devices uuid[], p_discount bigint, p_entry bigint, p_count integer, p_first_due date, p_method text, p_notes text, p_request uuid, p_interest numeric, p_entry_method text, p_period text, p_trade_device text, p_trade_imei text, p_trade_value bigint, p_sale_date date default null)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare sale_id uuid;
begin
  if p_location is null or p_location not in ('Loja','Rua') then raise exception 'Selecione Loja ou Rua.'; end if;
  perform set_config('ultra.sale_location',p_location,true);
  if p_sale_date is null then
    sale_id := public.make_sale_exchange(p_store,p_customer,p_devices,p_discount,p_entry,p_count,p_first_due,p_method,p_notes,p_request,p_interest,p_entry_method,p_period,p_trade_device,p_trade_imei,p_trade_value);
  else
    sale_id := public.make_sale_exchange_dated(p_sale_date,p_store,p_customer,p_devices,p_discount,p_entry,p_count,p_first_due,p_method,p_notes,p_request,p_interest,p_entry_method,p_period,p_trade_device,p_trade_imei,p_trade_value);
  end if;
  perform set_config('ultra.sale_location','',true);
  return sale_id;
end $$;
revoke all on function public.make_sale_exchange_located(text,uuid,uuid,uuid[],bigint,bigint,integer,date,text,text,uuid,numeric,text,text,text,text,bigint,date) from public,anon;
grant execute on function public.make_sale_exchange_located(text,uuid,uuid,uuid[],bigint,bigint,integer,date,text,text,uuid,numeric,text,text,text,text,bigint,date) to authenticated;
