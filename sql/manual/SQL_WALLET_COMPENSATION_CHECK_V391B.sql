-- =====================================================================================
-- V391b — بررسی «جبران» انجام‌شده و پیشگیری از واریز دوباره
--
-- زمینه: در خروجی بخش ۲.۵ (آخرین تراکنش‌های کیف پول) ۱۴ ردیف با این شکل دیده شد:
--
--     compensation_failed_order:<order_id>      جمعاً ۱٬۹۰۰٬۰۰۰ تومان — ۱۴ کاربر — ۱۸:۲۳ امروز
--
-- یعنی پول این کاربران یک‌بار «جبران» شده است. اما جبرانِ دفتری، به‌تنهایی کافی نیست:
-- اگر سفارشِ همان پرداخت در جدول wallet_payment_orders هنوز در وضعیت باز
-- (pending / requested / verifying) بماند، اولین verify درگاه (بازکردن کیف پول در اپ V391،
-- صفحهٔ بازگشت، یا دکمهٔ بررسی دوباره) مبلغ را **بار دوم** واریز می‌کند.
--
-- این فایل: (۱)(۲)(۳) فقط می‌خوانند؛ (۴) تنها بخشی است که می‌نویسد و با احتیاط اجرا می‌شود.
-- اجرا: Supabase → SQL Editor (کل فایل یک‌جا).
-- =====================================================================================

-- ---------------------------------------------------------------- ۱) وضعیت سفارش‌های جبران‌شده
-- اگر ستون «وضعیت» چیزی جز paid باشد، خطر واریز دوباره وجود دارد.
select t.reason                                              as ردیف_جبران,
       nullif(split_part(t.reason, ':', 2), '')::bigint                  as order_id,
       o.status                                              as وضعیت_سفارش,
       o.amount_toman                                        as مبلغ_سفارش,
       t.amount                                              as مبلغ_جبران,
       o.authority                                           as شناسه_درگاه,
       o.ref_id                                              as شماره_پیگیری,
       t.balance_after                                       as موجودی_پس_از_جبران,
       w.balance                                             as موجودی_فعلی_کیف_پول,
       t.created_at                                          as زمان_جبران
from public.wallet_tx t
join public.wallet_payment_orders o on o.id = nullif(split_part(t.reason, ':', 2), '')::bigint
left join public.wallets w on w.user_id = t.user_id
where t.reason like 'compensation_failed_order:%'
order by order_id;

-- ---------------------------------------------------------------- ۲) خلاصهٔ جبران
select count(*)          as تعداد_کاربر,
       sum(t.amount)     as جمع_تومان,
       min(t.created_at) as از,
       max(t.created_at) as تا,
       count(*) filter (where o.status = 'paid')               as سفارش_بسته,
       count(*) filter (where o.status <> 'paid')              as سفارش_باز_خطرناک
from public.wallet_tx t
left join public.wallet_payment_orders o on o.id = nullif(split_part(t.reason, ':', 2), '')::bigint
where t.reason like 'compensation_failed_order:%';

-- ---------------------------------------------------------------- ۳) دو کنترل سلامت
-- ۳-الف) ناهم‌خوانی موجودی کیف پول با آخرین تراکنش ثبت‌شده (باید خالی باشد)
select w.user_id, p.display_name, w.balance as موجودی_کیف_پول, t.balance_after as آخرین_تراکنش,
       w.balance - t.balance_after as اختلاف
from public.wallets w
left join public.profiles p on p.id = w.user_id
left join lateral (
    select balance_after from public.wallet_tx x
    where x.user_id = w.user_id order by x.created_at desc limit 1
) t on true
where t.balance_after is not null and w.balance <> t.balance_after
order by abs(w.balance - t.balance_after) desc;

-- ۳-ب) سفارش‌های paid که در دفتر کیف پول ردیف ندارند (واریز بدون ثبت)
select o.id as order_id, o.user_id, o.amount_toman, o.provider, o.ref_id, o.paid_at
from public.wallet_payment_orders o
where o.status = 'paid'
  and o.created_at > now() - interval '60 days'
  and not exists (
      select 1 from public.wallet_tx t
      where t.operation_key = o.operation_id
         or t.reason = 'compensation_failed_order:' || o.id
  )
order by o.paid_at desc;

-- =====================================================================================
-- ۴) بستن سفارش‌های جبران‌شده (نوشتن — فقط اگر بخش ۱ سفارشی با وضعیت ≠ paid نشان داد)
--
-- چرا لازم است: با status='paid'، هر verify بعدی پاسخ «قبلاً ثبت شده» می‌دهد و پول دوباره
-- واریز نمی‌شود. ref_id جبران با پیشوند comp- ساخته می‌شود تا از شمارهٔ پیگیری واقعی درگاه
-- قابل تفکیک باشد و با آن تداخل نکند.
--
-- پیش از اجرا خطوط زیر را بخوانید؛ بعد بلوک را کامل اجرا کنید. قابل تکرار است (idempotent).
-- =====================================================================================
begin;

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

-- بررسی داخل همان تراکنش: باید صفر باشد
select count(*) as سفارش_باز_باقی‌مانده
from public.wallet_payment_orders o
where o.status in ('pending', 'requested', 'verifying')
  and exists (
      select 1 from public.wallet_tx t
      where t.reason = 'compensation_failed_order:' || o.id
  );

commit;

-- =====================================================================================
-- پس از اجرا: بخش ۱ را دوباره بزنید؛ همهٔ ردیف‌ها باید status = paid نشان دهند.
-- =====================================================================================
