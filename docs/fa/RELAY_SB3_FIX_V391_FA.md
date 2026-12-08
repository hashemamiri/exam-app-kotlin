# بستهٔ V391 — رفع «پول کم می‌شود، کیف پول شارژ نمی‌شود»: سکرت بازگشت + پل سرور ایرانی

**تاریخ:** ۲۰۲۶-۱۲-۰۸ · **نسخهٔ اپ:** 1.04.22 · **زبان:** فارسی · **مخاطب:** مدیر سامانه
**وضعیت:** کد در مخزن محلی آماده است؛ این سند دو کار بیرون از کد را گام‌به‌گام می‌گوید.

> شاهدهای تأییدشده تا این لحظه: جبران ۱۴ کاربر (۱٬۹۰۰٬۰۰۰ تومان) در دیتابیس انجام شده و کنترل‌ها
> `0,14,1900000,0,0` دادند. کدهای این بسته با آزمون محلی (upstream قلابی) سنجیده شده‌اند؛
> اجرای آن روی سرور ایران و گوشی، **تست میدانی شما** را لازم دارد.

---

## بخش ۰ — چه چیزی تغییر می‌کند (یک نگاه)

| لایه | قبلاً | حالا |
|---|---|---|
| پل `sb3` | مسیر `/functions/v1` را می‌بست → `path_not_allowed` | مسیرهای `rest/auth/storage/functions/realtime` باز است |
| صفحهٔ بازگشت | فقط `sb3` را می‌پرسید | `sb3` → `relay2` → Netlify → مستقیم Supabase |
| اپ | فقط موجودی را می‌خواند | هنگام باز کردن کیف پول، پرداخت‌های گیرکرده را بازیابی می‌کند |
| سکرت بازگشت | نامعلوم/اشتباه | `https://onlineexam.ir/pay-return.html` |

---

## بخش ۱ — تنظیم سکرت بازگشت در Supabase (۲ دقیقه، بدون ترمینال)

1. وارد <https://supabase.com/dashboard> شوید و پروژهٔ `eazwuyrymsvdkwckdpco` را باز کنید.
2. از منوی چپ: **Edge Functions** → روی تابع **`wallet-payment`** کلیک کنید.
3. تب **Secrets** (یا *Manage secrets*).
4. مقدار `PAY_CALLBACK_BASE` را دقیقاً این بگذارید — بدون گیومه، بدون `?action=verify`، بدون `/` انتهایی:

   ```
   https://onlineexam.ir/pay-return.html
   ```

5. **Save**. اگر مقدار قبلی چیزی مثل `https://sb3.onlineexam.ir/...` بود، همین علتِ رسیدن کاربر به صفحهٔ
   `{"ok": false, "error": "path_not_allowed"}` پس از پرداخت بوده است.

> اگر این سکرت را نمی‌بینید، «Add new secret» بزنید و نام/مقدار بالا را وارد کنید.
> هیچ سکرت دیگری را تغییر ندهید (مرچنت درگاه، `PAY_RELAY_*` و… دست‌نخورده بمانند).

---

## بخش ۲ — اصلاح پل سرور ایرانی (`sb3.onlineexam.ir`)

دو راه دارید. **راه الف توصیه می‌شود** (یک سرویس کمتر، Realtime هم کار می‌کند).

### راه الف (توصیه‌شده): پل را به Caddy بسپارید

روی ویندوز، WSL را باز کنید و یکی‌یکی اجرا کنید (رمز سرور همان رمز SSH خودتان است):

```bash
# ۱) پیش از هر تغییر: پشتیبان از Caddyfile
ssh root@95.38.160.168 "cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.bak-$(date +%Y%m%d-%H%M%S) && ls -l /etc/caddy/Caddyfile*"
```

```bash
# ۲) فایل نمونه را به سرور بفرستید (از داخل پوشهٔ پروژه)
cd /mnt/c/Users/Hashem/Downloads/exam-app-kotlin
scp relay/Caddyfile.sb3.example root@95.38.160.168:/root/Caddyfile.sb3.example
```

```bash
# ۳) بلوک sb3 را با نسخهٔ تازه عوض کنید (پایتونِ روی سرور، بدون ویرایش دستی)
ssh root@95.38.160.168 'python3 - <<"PY"
import re, pathlib, shutil, datetime
cfg = pathlib.Path("/etc/caddy/Caddyfile")
new = pathlib.Path("/root/Caddyfile.sb3.example").read_text(encoding="utf-8")
text = cfg.read_text(encoding="utf-8")
# بلوک sb3 فعلی را پیدا و جایگزین کن
pat = re.compile(r"sb3\.onlineexam\.ir\s*\{[^}]*\}\s*", re.S)
if not pat.search(text):
    raise SystemExit("بلوک sb3 در Caddyfile پیدا نشد؛ دستی بررسی کنید.")
text = pat.sub(new + "\n", text, count=1)
backup = cfg.with_suffix(".bak-" + datetime.datetime.now().strftime("%Y%m%d-%H%M%S"))
shutil.copy2(cfg, backup)
cfg.write_text(text, encoding="utf-8")
print("پشتیبان:", backup)
PY'
```

```bash
# ۴) اعتبارسنجی و بارگذاری — اگر validate خطا داد، فایل پشتیبان را برمی‌گردانیم
ssh root@95.38.160.168 'caddy validate --config /etc/caddy/Caddyfile && systemctl reload caddy && echo CADDY_OK || (echo VALIDATE_FAILED && ls -t /etc/caddy/Caddyfile.bak-* | head -1)'
```

```bash
# ۵) سرویس پایتون قبلی را (اگر بود) خاموش کنید تا پورت ۸۷۸۷ آزاد شود
ssh root@95.38.160.168 'systemctl disable --now supabase-relay 2>/dev/null; systemctl list-units --all | grep -i relay || true'
```

### راه ب (اگر می‌خواهید سرویس پایتون بماند)

```bash
cd /mnt/c/Users/Hashem/Downloads/exam-app-kotlin
ssh root@95.38.160.168 "mkdir -p /opt/exam"
scp relay/supabase_relay.py      root@95.38.160.168:/opt/exam/supabase_relay.py
scp relay/supabase-relay.service root@95.38.160.168:/etc/systemd/system/supabase-relay.service
ssh root@95.38.160.168 "chmod 755 /opt/exam/supabase_relay.py && systemctl daemon-reload && systemctl enable --now supabase-relay && sleep 2 && systemctl --no-pager status supabase-relay | head -20"
```

> در این راه، بلوک Caddy همان `reverse_proxy 127.0.0.1:8787` می‌ماند و لازم نیست کاری کند.
> محدودیت: Realtime (WebSocket) از این پل عبور نمی‌کند و پاسخ `501` می‌دهد.

---

## بخش ۳ — آزمون پذیرش (حتماً انجام دهید)

### ۳.۱ روی خود سرور

```bash
ssh root@95.38.160.168 'set -e
echo "— سلامت —";            curl -s https://sb3.onlineexam.ir/health; echo
echo "— مسیر تابع (باید 200/400 باشد، نه path_not_allowed) —"
curl -s -o /dev/null -w "%{http_code}\n" "https://sb3.onlineexam.ir/functions/v1/wallet-payment?action=verify&format=json"
echo "— مسیر غیرمجاز (باید 404 و path_not_allowed) —"
curl -s https://sb3.onlineexam.ir/whatever; echo
echo "— auth —"
curl -s https://sb3.onlineexam.ir/auth/v1/health; echo'
```

انتظار:

- `/health` → `{"ok":true,...}`
- `/functions/v1/wallet-payment?...` → **بدنهٔ فارسی تابع** مثل `{"ok":false,"message":"اطلاعات بازگشت ناقص است."}` (یعنی تابع اجرا شد)
- `/whatever` → `{"ok":false,"error":"path_not_allowed"}`
- `/auth/v1/health` → `{"name":"GoTrue",...}`

### ۳.۲ از WSL (شبکهٔ کاربر)

```bash
bash scripts/check_wallet_payment_paths.sh
```
باید دست‌کم یک `✅` در بخش ۱ داشته باشید (معمولاً `sb3`).

### ۳.۳ آزمون پرداخت واقعی (مهم‌ترین)

1. با یک حساب معلم/مدیر آزمایشی، ۱۰۰٬۰۰۰ تومان شارژ کنید.
2. در درگاه، پرداخت را **کامل** کنید.
3. باید صفحهٔ **«پرداخت موفق»** روی `onlineexam.ir/pay-return.html` بیاید و موجودی اضافه شود.
4. نشانی بازگشت را **بار دوم** باز کنید → باید بگوید «این پرداخت قبلاً با موفقیت ثبت شده است» و موجودی **دوباره زیاد نشود**.
5. یک پرداخت را نیمه‌کاره رها کنید → صفحهٔ «پرداخت انجام نشد»، موجودی **بدون تغییر**.

> اگر مرحلهٔ ۳ موفق شد ولی مرحلهٔ ۴ پول اضافه کرد، فوراً خبر بدهید (یعنی idempotent خراب است).

---

## بخش ۴ — انتشار کد (اپ + سایت + تابع)

پس از اینکه بخش‌های ۱ تا ۳ سبز شد، یکی از دو راه:

**راه ۱ (ساده‌تر): بستهٔ نصبی `apply_v391.py`**

```bash
# فایل بسته را از همین گفتگو در Downloads ذخیره کنید، سپس:
cd /mnt/c/Users/Hashem/Downloads/exam-app-kotlin
python3 /mnt/c/Users/Hashem/Downloads/apply_v391.py                  # فقط اعمال + بررسی‌ها
python3 /mnt/c/Users/Hashem/Downloads/apply_v391.py --commit --push  # اعمال + کامیت + push
```
بسته پیش از کامیت، خودش `verify_native_final.py` و چهار بازرس Kotlin و کامپایل پل پایتون را اجرا
می‌کند؛ اگر یکی خطا داد، کامیت نمی‌کند. (این مسیر روی یک کلون تازه آزمایش شده و `preflight.py` هم
PASS داده است.)

**راه ۲: دستی**

```bash
cd /mnt/c/Users/Hashem/Downloads/exam-app-kotlin
git status --short
git add -A
git commit -m "V391: رفع واریز نشدن کیف پول پس از پرداخت (بازگشت چندمسیره، بازیابی، پل sb3) + تست و SQL بازبینی"
git push origin HEAD
```

- CI اپ با نسخهٔ `1.04.22` اجرا می‌شود (نسخه در این بسته بالا رفته است).
- پس از سبز شدن، APK تازه در `app-updates` قرار می‌گیرد؛ **تا کاربران به‌روزرسانی نکنند**، «بازیابی هنگام باز کردن کیف پول» را ندارند — ولی بخش‌های ۱ تا ۳ به‌تنهایی جلوی تکرار مشکل را می‌گیرند.
- تابع لبه: اگر CI آن را مستقر نمی‌کند، دستی:
  ```bash
  supabase functions deploy wallet-payment --project-ref eazwuyrymsvdkwckdpco
  ```

---

## بخش ۵ — بازگشت به عقب (اگر چیزی خراب شد)

| مورد | فرمان |
|---|---|
| Caddy | `ssh root@95.38.160.168 'ls -t /etc/caddy/Caddyfile.bak-* \| head -1'` سپس `cp <همان> /etc/caddy/Caddyfile && caddy validate --config /etc/caddy/Caddyfile && systemctl reload caddy` |
| سرویس پایتون | `ssh root@95.38.160.168 'systemctl disable --now supabase-relay'` |
| سکرت بازگشت | همان مقدار قبلی را در داشبورد Supabase برگردانید |

هیچ‌کدام از این تغییرات دادهٔ دیتابیس را دست نمی‌زند؛ پول و سفارش‌ها جای خودشان هستند.

---

## بخش ۶ — چه چیزی برای من بفرستید

1. خروجی بخش ۳.۱ (چهار خط آزمون سرور)
2. خروجی `bash scripts/check_wallet_payment_paths.sh`
3. نتیجهٔ آزمون پرداخت واقعی (موفق / ناموفق + متن صفحهٔ بازگشت)

با این سه مورد می‌توانم بگویم کار تمام است یا کدام لایه هنوز مانده.
