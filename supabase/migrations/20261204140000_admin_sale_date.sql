create or replace function public.checkout_retail_dated(p_sale_date date, p_store uuid, p_customer uuid, p_items jsonb, p_discount bigint, p_payments jsonb, p_seller text, p_tendered bigint, p_request uuid, p_expenses jsonb DEFAULT '[]'::jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  sale_id uuid;
begin
  if not public.can_access(p_store, array['admin']) then
    raise exception 'Somente o administrador pode escolher a data da venda.';
  end if;
  if p_sale_date is null or not isfinite(p_sale_date) or p_sale_date > (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'Informe uma data de venda até hoje.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
  if exists(select 1 from public.sales where id=p_request and store_id=p_store) then
    return p_request;
  end if;
  sale_id := public.checkout_retail(p_store, p_customer, p_items, p_discount, p_payments, p_seller, p_tendered, p_request, p_expenses);
  update public.sales
    set created_at=(p_sale_date + (created_at at time zone 'America/Sao_Paulo')::time) at time zone 'America/Sao_Paulo'
    where id=sale_id and store_id=p_store;
  return sale_id;
end $$;
revoke all on function public.checkout_retail_dated(date, uuid, uuid, jsonb, bigint, jsonb, text, bigint, uuid, jsonb) from public, anon;
grant execute on function public.checkout_retail_dated(date, uuid, uuid, jsonb, bigint, jsonb, text, bigint, uuid, jsonb) to authenticated;

create or replace function public.make_sale_exchange_dated(p_sale_date date, p_store uuid, p_customer uuid, p_devices uuid[], p_discount bigint, p_entry bigint, p_count integer, p_first_due date, p_method text, p_notes text, p_request uuid, p_interest numeric, p_entry_method text, p_period text, p_trade_device text, p_trade_imei text, p_trade_value bigint)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  sale_id uuid;
begin
  if not public.can_access(p_store, array['admin']) then
    raise exception 'Somente o administrador pode escolher a data da venda.';
  end if;
  if p_sale_date is null or not isfinite(p_sale_date) or p_sale_date > (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'Informe uma data de venda até hoje.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
  if exists(select 1 from public.sales where id=p_request and store_id=p_store) then
    return p_request;
  end if;
  sale_id := public.make_sale_exchange(p_store, p_customer, p_devices, p_discount, p_entry, p_count, p_first_due, p_method, p_notes, p_request, p_interest, p_entry_method, p_period, p_trade_device, p_trade_imei, p_trade_value);
  update public.sales
    set created_at=(p_sale_date + (created_at at time zone 'America/Sao_Paulo')::time) at time zone 'America/Sao_Paulo'
    where id=sale_id and store_id=p_store;
  return sale_id;
end $$;
revoke all on function public.make_sale_exchange_dated(date, uuid, uuid, uuid[], bigint, bigint, integer, date, text, text, uuid, numeric, text, text, text, text, bigint) from public, anon;
grant execute on function public.make_sale_exchange_dated(date, uuid, uuid, uuid[], bigint, bigint, integer, date, text, text, uuid, numeric, text, text, text, text, bigint) to authenticated;