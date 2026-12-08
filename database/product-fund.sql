-- Additive product-fund ledger. No changes to existing business tables or rows.
create table public.bz_product_fund_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  branch text not null check (branch in ('觀塘','中環','佐敦')),
  start_date date not null,
  opening_reserve numeric(14,2),
  points_per_cup numeric(10,4) not null default 2 check (points_per_cup > 0),
  estimated_cost_per_cup numeric(14,4) not null default 27 check (estimated_cost_per_cup > 0),
  refill_cups numeric(12,2) not null default 200 check (refill_cups > 0),
  created_at timestamptz not null default now(),
  unique(user_id, branch)
);
create table public.bz_product_fund_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  branch text not null check (branch in ('觀塘','中環','佐敦')),
  kind text not null check (kind in ('refill','snapshot','usage','allocation','adjustment','marketing')),
  record_date date not null,
  amount numeric(14,2),
  cups numeric(12,2) check (cups >= 0),
  vp numeric(14,4) check (vp >= 0),
  customer_points numeric(14,2) check (customer_points >= 0),
  stock_cups numeric(14,2) check (stock_cups >= 0),
  backend_cups numeric(14,2) check (backend_cups >= 0),
  period_month date,
  inquiries integer check (inquiries >= 0),
  linked_transaction_id uuid,
  note text not null default '',
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  void_reason text,
  check (coalesce((kind = 'refill' and amount > 0 and cups > 0) or
    (kind = 'allocation' and amount > 0 and linked_transaction_id is not null) or
    (kind = 'adjustment' and amount <> 0 and length(trim(note)) > 0) or
    (kind = 'usage' and cups is not null and period_month is not null and extract(day from period_month) = 1 and record_date = (period_month + interval '1 month - 1 day')::date) or
    (kind = 'snapshot' and (customer_points is not null or stock_cups is not null or backend_cups is not null)) or
    (kind = 'marketing' and amount >= 0 and inquiries is not null and period_month is not null and extract(day from period_month) = 1 and date_trunc('month',record_date)::date = period_month), false)),
  check (kind in ('refill','allocation') or linked_transaction_id is null),
  constraint bz_fund_void_requires_reason check ((voided_at is null and void_reason is null) or (voided_at is not null and void_reason is not null and length(trim(void_reason)) > 0))
);
create index bz_product_fund_entries_owner_date on public.bz_product_fund_entries(user_id, record_date desc, id);
create unique index bz_product_fund_entries_month_unique on public.bz_product_fund_entries(user_id, branch, kind, period_month) where kind in ('usage','marketing') and voided_at is null;
create unique index bz_product_fund_entries_link_unique on public.bz_product_fund_entries(user_id, linked_transaction_id) where linked_transaction_id is not null and voided_at is null;
alter table public.bz_product_fund_settings enable row level security;
alter table public.bz_product_fund_entries enable row level security;
revoke all on public.bz_product_fund_settings, public.bz_product_fund_entries from anon, authenticated;
grant select, insert, update on public.bz_product_fund_settings, public.bz_product_fund_entries to authenticated;
create policy fund_settings_read on public.bz_product_fund_settings for select to authenticated using ((select auth.uid()) = user_id);
create policy fund_settings_insert on public.bz_product_fund_settings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy fund_settings_update on public.bz_product_fund_settings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy fund_entries_read on public.bz_product_fund_entries for select to authenticated using ((select auth.uid()) = user_id);
create policy fund_entries_insert on public.bz_product_fund_entries for insert to authenticated with check ((select auth.uid()) = user_id);
create policy fund_entries_void on public.bz_product_fund_entries for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create function public.bz_validate_product_fund_entry() returns trigger language plpgsql security invoker set search_path = '' as $$
declare t public.transactions%rowtype;
begin
  if TG_OP = 'UPDATE' then
    if OLD.voided_at is not null or NEW.voided_at is null or
       (to_jsonb(NEW) - 'voided_at' - 'void_reason') is distinct from (to_jsonb(OLD) - 'voided_at' - 'void_reason') then
      raise exception '補貨紀錄只可作廢並保留原文；更正請新增一筆';
    end if;
    return NEW;
  end if;
  if NEW.voided_at is not null or NEW.record_date > (now() at time zone 'Asia/Hong_Kong')::date then
    raise exception '請記錄有效嘅實際日期';
  end if;
  if NEW.kind = 'usage' and NEW.period_month >= date_trunc('month', now() at time zone 'Asia/Hong_Kong')::date then
    raise exception '每月用杯只記錄已完結月份';
  end if;
  if NEW.linked_transaction_id is not null then
    select * into t from public.transactions where id = NEW.linked_transaction_id;
    if not found or t.user_id is distinct from NEW.user_id or t.branch is distinct from NEW.branch or
      (t.created_at at time zone 'Asia/Hong_Kong')::date <> NEW.record_date then
      raise exception '原交易不存在、日期／分店不符，或唔屬於呢個帳戶';
    end if;
    if NEW.kind = 'refill' and (t.type <> 'expense' or t.category <> '產品採購' or t.amount is distinct from NEW.amount) then
      raise exception '只可連結相同金額嘅產品採購支出';
    end if;
    if NEW.kind = 'allocation' and (t.type <> 'income' or t.category not in ('運動套票','運動')) then
      raise exception '產品預留只可連結套票收入';
    end if;
  end if;
  return NEW;
end;
$$;
revoke all on function public.bz_validate_product_fund_entry() from public, anon, authenticated;
create trigger bz_product_fund_entry_guard before insert or update on public.bz_product_fund_entries for each row execute function public.bz_validate_product_fund_entry();
