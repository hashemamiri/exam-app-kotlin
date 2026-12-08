-- =====================================================================================
-- V391 — بازبینی و بازیابی «پول کم شده ولی کیف پول شارژ نشده»
--
-- اجرا: Supabase → SQL Editor → این فایل را کامل اجرا کنید.
-- نکته: بخش ۱ و ۲ فقط «می‌خوانند» و هیچ چیزی را تغییر نمی‌دهند. بخش ۳ و ۴ دستی است
--       و فقط وقتی اجرا شود که شمارهٔ پیگیری (ref_id) از پنل بانک/درگاه داشته باشید.
--
-- وضعیت‌های ممکن یک سفارش:
--   pending/requested  = سفارش ساخته شد، تأیید درگاه هنوز انجام نشده  ← «گیرکرده»
--   verifying          = تأیید در حال انجام بود و نیمه‌کاره ماند          ← «گیرکرده»
--   paid               = تأیید شد و واریز شد (درست)
--   failed             = لغو توسط کاربر یا خطای درگاه
--   failed + error_code='expired_open_order'
--                      = پنجرهٔ ۹۰ ثانیه‌ای بسته شد؛ پرداخت دیرهنگام همچنان قابل واریز است
-- =====================================================================================

-- ---------------------------------------------------------------- ۱) سفارش‌های گیرکرده
-- این‌ها پولِ کم‌شدهٔ احتمالی هستند: درگاه پول را گرفته ولی callback به تابع نرسیده.
select o.id                                        as order_id,
       o.user_id,
       p.display_name                              as نام,
       o.provider                                  as درگاه,
       o.amount_toman                              as مبلغ_تومان,
       o.status                                    as وضعیت,
       o.error_code                                as کد_خطا,
       o.authority                                 as شناسه_درگاه,
       o.ref_id                                    as شماره_پیگیری,
       o.created_at                                as زمان_ساخت,
       now() - o.created_at                        as سن_سفارش
from public.wallet_payment_orders o
left join public.profiles p on p.id = o.user_id
where o.status in ('pending', 'requested', 'verifying')
  and o.authority is not null
order by o.created_at desc
limit 100;

-- ---------------------------------------------------------------- ۲) پرداخت دیرهنگام (هنوز واریز نشده)
select o.id as order_id, o.user_id, o.amount_toman, o.provider, o.authority, o.created_at
from public.wallet_payment_orders o
where o.status = 'failed'
  and o.error_code = 'expired_open_order'
  and o.authority is not null
  and o.created_at > now() - interval '14 days'
order by o.created_at desc;

-- ---------------------------------------------------------------- ۲.۵) کنترل سرعت: آخرین تراکنش‌های کیف پول
select t.user_id, p.display_name, t.amount, t.reason, t.balance_after, t.created_at
from public.wallet_tx t
left join public.profiles p on p.id = t.user_id
order by t.created_at desc
limit 30;

-- =====================================================================================
-- ۳) بازیابی خودکار (توصیه‌شده — بدون دخالت دستی)
--
-- روش الف) کاربر خودش: در اپ صفحهٔ کیف پول را باز کند (نسخهٔ V391 به بعد خودش این کار را
--           می‌کند) یا از سایت، دکمهٔ موجودی را تازه کند.
--
-- روش ب) از مرورگر، برای هر سفارش گیرکرده از فهرست بخش ۱:
--           نشانی زیر را باز کنید و شناسه_درگاه را جای <AUTHORITY> بگذارید:
--
--   https://eazwuyrymsvdkwckdpco.supabase.co/functions/v1/wallet-payment?action=verify&format=json&Authority=<AUTHORITY>
--
--           پاسخ موفق:  {"ok": true, "message": "مبلغ با موفقیت به کیف پول افزوده شد.", ...}
--           این مسیر idempotent است؛ اگر دو بار باز کنید، دو بار پول اضافه نمی‌شود
--           (بار دوم: «این پرداخت قبلاً با موفقیت ثبت شده است»).
--
-- روش ج) اگر درگاه جواب verify نداد ولی از پنل بانک مطمئنید پول گرفته شده، از بخش ۴.
-- =====================================================================================

-- =====================================================================================
-- ۴) واریز دستی (فقط با شمارهٔ پیگیری واقعی از پنل درگاه)
--
-- ⚠ قبل از اجرا: مطمئن شوید این شمارهٔ پیگیری در پنل بانک/درگاه «موفق» است و قبلاً
--   واریز نشده. تابع native_credit_wallet_payment خودش تکرار شمارهٔ پیگیری را رد می‌کند.
--
-- الگو (مقادیر را جایگزین کنید):
--
--   select public.native_credit_wallet_payment(
--            p_order := 12345,        -- order_id از بخش ۱
--            p_ref   := '123456789'   -- شمارهٔ پیگیری از پنل درگاه/بانک
--          );
--
-- خروجی موفق: {"ok": true, "balance": ..., "ref_id": "..."}
-- اگر این خطا را داد، سفارش در وضعیت قابل تأیید نیست (مثلاً لغو شده) و باید با پشتیبانی
-- درگاه پیگیری شود؛ هرگز با تغییر status سفارش، واریز را «زورکی» نکنید.
-- =====================================================================================

-- ---------------------------------------------------------------- ۵) بررسی نهایی
-- توازن: برای هر سفارش paid باید یک ردیف wallet_tx با operation_key برابر operation_id
-- همان سفارش وجود داشته باشد. هر اختلاف یعنی واریزی که ثبت نشده.
select o.id                                   as order_id,
       o.user_id,
       o.amount_toman,
       o.status,
       case when t.id is null then 'بدون تراکنش کیف پول' else 'سالم' end as وضعیت_دفتر
from public.wallet_payment_orders o
left join public.wallet_tx t on t.operation_key = o.operation_id
where o.status = 'paid'
  and o.created_at > now() - interval '30 days'
  and t.id is null
order by o.created_at desc;
