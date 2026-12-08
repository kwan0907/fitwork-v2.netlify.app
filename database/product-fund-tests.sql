-- All fixtures are rolled back; existing business data is never changed.
begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"01010101-0101-4101-8101-010101010101","role":"authenticated","email":"fund-test@example.invalid"}',true);
insert into public.bz_product_fund_settings(branch,start_date,opening_reserve) values ('觀塘',current_date,10000);
insert into public.bz_product_fund_entries(id,branch,kind,record_date,amount,cups)
 values ('02020202-0202-4202-8202-020202020202','觀塘','refill',current_date,5200,200);
do $$ begin
  if (select count(*) from public.bz_product_fund_entries) <> 1 then raise exception 'own rows unreadable'; end if;
  begin
    insert into public.bz_product_fund_entries(user_id,branch,kind,record_date,amount,cups)
    values ('03030303-0303-4303-8303-030303030303','觀塘','refill',current_date,1,1);
    raise exception 'cross-owner insert accepted';
  exception when insufficient_privilege then null; end;
  begin
    update public.bz_product_fund_entries set amount=1 where id='02020202-0202-4202-8202-020202020202';
    raise exception using errcode='XX000',message='in-place edit accepted';
  exception when raise_exception then null; end;
  begin
    insert into public.bz_product_fund_entries(branch,kind,record_date,cups) values ('觀塘','refill',current_date,200);
    raise exception 'missing amount accepted';
  exception when check_violation then null; end;
  begin
    insert into public.bz_product_fund_entries(branch,kind,record_date,amount,cups,linked_transaction_id)
    values ('觀塘','refill',current_date,1,1,'03030303-0303-4303-8303-030303030303');
    raise exception using errcode='XX000',message='unowned transaction link accepted';
  exception when raise_exception then null; end;
  begin
    delete from public.bz_product_fund_entries;
    raise exception 'delete accepted';
  exception when insufficient_privilege then null; end;
end $$;
update public.bz_product_fund_entries set voided_at=now(),void_reason='test correction' where id='02020202-0202-4202-8202-020202020202';
insert into public.bz_product_fund_entries(branch,kind,record_date,amount,inquiries,period_month)
 values ('觀塘','marketing',current_date,2800,35,date_trunc('month',current_date)::date);
do $$ begin
  if not exists(select 1 from public.bz_product_fund_entries where void_reason='test correction' and amount=5200) then raise exception 'void erased source'; end if;
  begin
    insert into public.bz_product_fund_entries(branch,kind,record_date,amount,inquiries,period_month)
    values ('觀塘','marketing',current_date,2800,35,date_trunc('month',current_date)::date);
    raise exception 'duplicate monthly summary accepted';
  exception when unique_violation then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"03030303-0303-4303-8303-030303030303","role":"authenticated"}',true);
do $$ begin
  if exists(select 1 from public.bz_product_fund_entries) or exists(select 1 from public.bz_product_fund_settings) then raise exception 'cross-owner read'; end if;
end $$;
set local role anon;
do $$ begin
  begin
    perform 1 from public.bz_product_fund_entries;
    raise exception 'anonymous read accepted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'PASS: own insert/read, cross-owner isolation, append-only edits, void history, duplicate month, anonymous denial, no delete' as verified;
rollback;
