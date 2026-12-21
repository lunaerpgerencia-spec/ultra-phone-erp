-- Use the existing transactional checkout; never assign an offline receipt to a different cash session/day.
create or replace function public.checkout_offline_retail(
 p_store uuid,p_session uuid,p_day date,p_location text,p_items jsonb,p_method text,
 p_total bigint,p_tendered bigint,p_request uuid,p_seller text
) returns uuid language plpgsql security invoker set search_path='' as $$
declare sale_id uuid;
begin
 if not public.can_access(p_store,array['admin','gerente','vendedor']) or p_request is null then
   raise exception 'Sem permissão para sincronizar.';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 -- If the response was lost, confirm the original request rather than creating a new sale.
 if exists(select 1 from public.sales s where s.id=p_request and s.store_id=p_store) then return p_request; end if;
 if p_day is distinct from (now() at time zone 'America/Sao_Paulo')::date then
   raise exception 'Venda de outro dia: confira com o administrador antes de lançar.';
 end if;
 perform 1 from public.cash_sessions s where s.id=p_session and s.store_id=p_store and s.operator_id=auth.uid() and s.closed_at is null for update;
 if not found then raise exception 'O caixa original não está mais aberto. Confira com o administrador.'; end if;
 if p_method is null or p_method not in ('Dinheiro','PIX') then raise exception 'Forma de pagamento offline inválida.'; end if;
 sale_id:=public.checkout_retail_located(p_location,p_store,null,p_items,0,
 jsonb_build_array(jsonb_build_object('method',p_method,'gross_cents',p_total,'net_cents',p_total,
 'expected_date',p_day,'settled_date',p_day,'account_label',case when p_method='Dinheiro' then 'Caixa físico' else 'Conta bancária' end)),
 p_seller,p_tendered,p_request,'[]'::jsonb);
 return sale_id;
end $$;
revoke all on function public.checkout_offline_retail(uuid,uuid,date,text,jsonb,text,bigint,bigint,uuid,text) from public,anon;
grant execute on function public.checkout_offline_retail(uuid,uuid,date,text,jsonb,text,bigint,bigint,uuid,text) to authenticated;
