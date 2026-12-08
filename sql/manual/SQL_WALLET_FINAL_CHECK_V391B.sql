-- =====================================================================================
-- V391b — تأیید نهایی در یک ردیف (فقط خواندن؛ هیچ چیزی را تغییر نمی‌دهد)
-- اجرا: Supabase → SQL Editor → کل فایل. خروجی یک ردیف است؛ همان را کپی و بفرستید.
--
-- انتظار:
--   سفارش_باز_جبران‌شده = 0
--   اختلاف_موجودی_با_دفتر = 0
--   پرداخت_بدون_ردیف_دفتر = 0
-- =====================================================================================
select
  (select count(*)
     from public.wallet_payment_orders o
    where o.status in ('pending', 'requested', 'verifying')
      and exists (select 1 from public.wallet_tx t
                  where t.reason = 'compensation_failed_order:' || o.id))          as سفارش_باز_جبران‌شده,

  (select count(*)
     from public.wallet_tx t
    where t.reason like 'compensation_failed_order:%')                              as تعداد_جبران,

  (select coalesce(sum(t.amount), 0)
     from public.wallet_tx t
    where t.reason like 'compensation_failed_order:%')                              as جمع_جبران_تومان,

  (select count(*)
     from public.wallets w
     join lateral (select balance_after from public.wallet_tx x
                   where x.user_id = w.user_id
                   order by x.created_at desc limit 1) t on true
    where t.balance_after is not null and w.balance <> t.balance_after)             as اختلاف_موجودی_با_دفتر,

  (select count(*)
     from public.wallet_payment_orders o
    where o.status = 'paid'
      and o.created_at > now() - interval '60 days'
      and not exists (select 1 from public.wallet_tx t
                      where t.operation_key = o.operation_id
                         or t.reason = 'compensation_failed_order:' || o.id))      as پرداخت_بدون_ردیف_دفتر;
