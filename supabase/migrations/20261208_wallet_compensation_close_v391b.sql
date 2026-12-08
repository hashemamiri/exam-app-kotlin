-- =====================================================================================
-- V391b — بستن سفارش‌های پرداختی که با SQL دستی «جبران» شده‌اند
--
-- چرا: در ۲۰۲۶-۱۲-۰۸ چهارده سفارشِ پرداخت‌ناموفق برای کاربران جبران شد
-- (wallet_tx.reason = 'compensation_failed_order:<order_id>'، جمعاً ۱٬۹۰۰٬۰۰۰ تومان).
-- اگر آن سفارش‌ها در وضعیت باز بمانند، اولین verify درگاه مبلغ را بار دوم واریز می‌کند.
-- این مایگریشن همان بستن را به‌صورت idempotent و قابل تکرار انجام می‌دهد.
--
-- امنیت: هیچ مبلغی جابه‌جا نمی‌شود؛ فقط وضعیت سفارش به paid و ref_id به 'comp-<id>'
-- تغییر می‌کند تا verify بعدی پاسخ «قبلاً ثبت شده» بدهد. تکرار این فایل بی‌خطر است.
-- =====================================================================================

update public.wallet_payment_orders o
set status     = 'paid',
    ref_id     = 'comp-' || o.id,
    paid_at    = coalesce(o.paid_at, now()),
    error_code = null
where exists (
        select 1 from public.wallet_tx t
        where t.reason = 'compensation_failed_order:' || o.id
      )
  and o.status <> 'paid'
  and not exists (
        select 1 from public.wallet_payment_orders x
        where x.ref_id = 'comp-' || o.id and x.id <> o.id
      );

-- بررسی پس از اجرا (باید 0 باشد):
--   select count(*) from public.wallet_payment_orders o
--   where o.status in ('pending','requested','verifying')
--     and exists (select 1 from public.wallet_tx t
--                 where t.reason = 'compensation_failed_order:' || o.id);
