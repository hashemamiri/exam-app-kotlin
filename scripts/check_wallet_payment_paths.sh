#!/usr/bin/env bash
# =====================================================================================
# V391 — «پول کم شده ولی کیف پول شارژ نشده»: تست مسیرها (بدون تغییر در هیچ چیز)
#
# چرا: تأیید پرداخت (verify درگاه + واریز به کیف پول) فقط وقتی انجام می‌شود که این
# درخواست سالم به تابع wallet-payment برسد:
#
#     <پل>/functions/v1/wallet-payment?action=verify&format=json
#
# اگر پل مسیر /functions/v1 را باز نکند، پاسخش چنین چیزی است و واریز انجام نمی‌شود:
#
#     {"ok": false, "error": "path_not_allowed"}
#
# این اسکریپت از کامپیوتر خودتان (WSL در ویندوز) همان مسیرها را امتحان می‌کند و
# می‌گوید کدام پل سالم است. هیچ سکرت یا مبلغی در آن نیست و هیچ پرداختی نمی‌سازد
# (بدون پارامتر بازگشت، تابع فقط «اطلاعات ناقص است» می‌گوید).
#
# اجرا در WSL:      bash scripts/check_wallet_payment_paths.sh
# =====================================================================================
set -u

FUNCTION="functions/v1/wallet-payment"
RELAYS=(
  "https://sb3.onlineexam.ir"
  "https://relay2.onlineexam.ir"
  "https://exam-relay-onlineexam.netlify.app"
  "https://eazwuyrymsvdkwckdpco.supabase.co"
)

ok_count=0
total=0

probe() { # $1=عنوان  $2=نشانی
  local label="$1" url="$2" out code body
  out=$(curl -sS -m 20 -w $'\n%{http_code}' "$url" 2>&1) || true
  code=$(printf '%s' "$out" | tail -n1)
  body=$(printf '%s' "$out" | sed '$d' | tr -d '\n' | cut -c1-160)
  total=$((total+1))
  if [ "$code" = "200" ] && printf '%s' "$body" | grep -q '"ok"'; then
    ok_count=$((ok_count+1))
    printf '  ✅ %-42s %s\n     %s\n' "$label" "$code" "$body"
  else
    printf '  ❌ %-42s %s\n     %s\n' "$label" "${code:-000}" "${body:-<بدون پاسخ>}"
  fi
}

echo "──────────────────────────────────────────────────────────────"
echo "۱) کدام پل مسیر تابع پرداخت را باز می‌کند؟"
echo "──────────────────────────────────────────────────────────────"
for relay in "${RELAYS[@]}"; do
  probe "${relay#https://}" "$relay/$FUNCTION?action=verify&format=json"
done

echo
echo "──────────────────────────────────────────────────────────────"
echo "۲) خود پل‌ها بالا هستند؟ (ریشه و /health)"
echo "──────────────────────────────────────────────────────────────"
for relay in "${RELAYS[@]}"; do
  probe "root ${relay#https://}" "$relay/"
  probe "health ${relay#https://}" "$relay/health"
done

echo
echo "──────────────────────────────────────────────────────────────"
echo "۳) صفحهٔ بازگشت روی دامنهٔ خودمان هست؟"
echo "──────────────────────────────────────────────────────────────"
for page in "https://onlineexam.ir/pay-return.html" "https://onlineexam.ir/pwa/pay-return.html"; do
  code=$(curl -sS -m 20 -o /dev/null -w '%{http_code}' "$page" 2>/dev/null || echo 000)
  cc=$(curl -sSI -m 20 "$page" 2>/dev/null | grep -i '^cache-control' | tr -d '\r')
  if [ "$code" = "200" ]; then
    printf '  ✅ %-46s %s  %s\n' "${page#https://}" "$code" "$cc"
  else
    printf '  ❌ %-46s %s\n' "${page#https://}" "$code"
  fi
done

echo
echo "──────────────────────────────────────────────────────────────"
echo "نتیجه: $ok_count مسیر از $total آزمایش، پاسخ سالم تابع پرداخت داد."
echo
echo "تفسیر:"
echo "  • اگر ردیف‌های بخش ۱ همه ❌ و متنشان path_not_allowed بود:"
echo "      پل (سرور ایرانی) مسیر /functions/v1 را نمی‌گذراند ⇒ علتِ واریز نشدن همین است."
echo "  • اگر حتی یک ✅ بود: مسیر سالم وجود دارد؛ صفحهٔ بازگشت (pay-return) و"
echo "      مقدار سکرت PAY_CALLBACK_BASE را بررسی کنید (بخش ۴ سند راهنما)."
echo "  • اگر همه 000 بودند: از این شبکه دسترسی به دامنه‌ها بسته است؛ با دادهٔ همراه اول"
echo "      یا کامپیوتر دیگری دوباره اجرا کنید."
echo "──────────────────────────────────────────────────────────────"
