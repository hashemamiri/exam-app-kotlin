#!/usr/bin/env bash
# V392 - fix the sb3.onlineexam.ir relay so that /functions/v1 (wallet-payment) passes through.
# Safe by design: backup -> build new config in /tmp -> caddy validate -> install -> reload.
# On any failure the previous file is restored automatically.
set -uo pipefail

CADDYFILE="${CADDYFILE:-/etc/caddy/Caddyfile}"
CADDY_BIN="${CADDY_BIN:-caddy}"
# اگر caddy در PATH نبود، مسیرهای رایج را امتحان می‌کنیم.
if ! command -v "$CADDY_BIN" >/dev/null 2>&1; then
  for c in /usr/bin/caddy /usr/local/bin/caddy /usr/sbin/caddy /snap/bin/caddy; do
    if [ -x "$c" ]; then CADDY_BIN="$c"; break; fi
  done
fi
TS="$(date +%Y%m%d-%H%M%S)"
BACKUP="${CADDYFILE}.bak-${TS}"
NEW="/tmp/Caddyfile.sb3-new.${TS}"

say() { printf '%s\n' "$*"; }
die() { say "!! $*"; exit 1; }

say "=============================================="
say " 1) فایل تنظیمات: $CADDYFILE"
say "=============================================="
[ -f "$CADDYFILE" ] || die "فایل تنظیمات پیدا نشد: $CADDYFILE"
command -v python3 >/dev/null 2>&1 || die "python3 روی سرور نصب نیست"

say ""
say "=============================================="
say " 0) وضعیت فعلی (فقط نمایش، بدون تغییر)"
say "=============================================="
say "-- نام سرور و ساعت:"; hostname; date -u
say "-- نسخهٔ Caddy: $CADDY_BIN"
"$CADDY_BIN" version 2>/dev/null || say "   (caddy اجرا نشد)"
say "-- سرویس caddy:"; systemctl is-active caddy 2>/dev/null || true
say "-- پورت‌های مرتبط:"
ss -ltnp 2>/dev/null | grep -E ':(80|443|8787|8788)\b' || say "   -"
say "-- فایل‌های /etc/caddy:"
ls -l /etc/caddy/ 2>/dev/null || say "   -"

say ""
say "=============================================="
say " 2) پشتیبان‌گیری"
say "=============================================="
cp -p "$CADDYFILE" "$BACKUP" || die "پشتیبان‌گیری ناموفق"
say "پشتیبان ساخته شد: $BACKUP"

say ""
say "=============================================="
say " 3) ساخت نسخهٔ جدید (بلوک sb3 عوض می‌شود)"
say "=============================================="
python3 - "$CADDYFILE" "$NEW" <<'PY'
import re, sys

BODY = """    encode zstd gzip

    handle /health {
        header Content-Type application/json; charset=utf-8
        header Cache-Control no-store
        respond `{"ok":true,"relay":"supabase","mode":"caddy"}` 200
    }

    @allowed path /rest/v1/* /auth/v1/* /storage/v1/* /functions/v1/* /realtime/v1/*
    handle @allowed {
        reverse_proxy https://eazwuyrymsvdkwckdpco.supabase.co {
            header_up -Cf-Connecting-Ip
            header_up -Cf-Ipcountry
            header_up -Cf-Ray
            header_up -Cf-Visitor
            header_up -X-Real-Ip
            header_up -Cdn-Loop
        }
    }

    handle {
        header Content-Type application/json; charset=utf-8
        header Cache-Control no-store
        respond `{"ok":false,"error":"path_not_allowed"}` 404
    }
}
"""

def strip_comment(line):
    out, quote = [], None
    for ch in line:
        if quote:
            out.append(ch)
            if ch == quote:
                quote = None
            continue
        if ch in ('"', "'", '`'):
            quote = ch; out.append(ch); continue
        if ch == '#':
            break
        out.append(ch)
    return ''.join(out)

def bal(s):
    return s.count('{') - s.count('}')

def find_blocks(lines):
    clean = [strip_comment(l) for l in lines]
    hits = []
    for i, line in enumerate(clean):
        if re.match(r'^\s*sb3\.onlineexam\.ir\b[^{]*\{', line):
            depth = 0
            for j in range(i, len(clean)):
                depth += bal(clean[j])
                if depth == 0:
                    hits.append((i, j)); break
    return hits

src, dst = sys.argv[1], sys.argv[2]
lines = open(src, encoding='utf-8', errors='replace').read().split('\n')
hits = find_blocks(lines)
if len(hits) != 1:
    print('ERROR: تعداد بلوک sb3.onlineexam.ir = %d (باید دقیقاً ۱ باشد)' % len(hits))
    sys.exit(2)
a, b = hits[0]
print('--- بلوک فعلی (خط %d تا %d) ---' % (a + 1, b + 1))
print('\n'.join(lines[a:b + 1]))
print('--- پایان بلوک فعلی ---')
addr = lines[a].split('{')[0].strip()
out = lines[:a] + [addr + ' {'] + BODY.rstrip('\n').split('\n') + lines[b + 1:]
in_bal = sum(bal(strip_comment(l)) for l in lines)
out_bal = sum(bal(strip_comment(l)) for l in out)
if in_bal != out_bal:
    print('ERROR: تعادل آکولاد عوض شد (%d -> %d)' % (in_bal, out_bal))
    sys.exit(3)
open(dst, 'w', encoding='utf-8').write('\n'.join(out))
print('OK: نسخهٔ جدید نوشته شد: %s' % dst)
PY
[ $? -eq 0 ] || die "ساخت نسخهٔ جدید ناموفق بود؛ هیچ تغییری روی سیستم اعمال نشد."

say ""
say "=============================================="
say " 4) بررسی صحت تنظیمات (قبل از اعمال)"
say "=============================================="
if ! "$CADDY_BIN" validate --config "$NEW" --adapter caddyfile; then
  die "تنظیمات جدید معتبر نیست؛ فایل اصلی دست‌نخورده ماند. خطا را برای من بفرستید."
fi
say "تنظیمات جدید معتبر است."

say ""
say "=============================================="
say " 5) اعمال و بارگذاری"
say "=============================================="
install -m 644 "$NEW" "$CADDYFILE" || die "نوشتن فایل تنظیمات ناموفق"
if [ -d /run/systemd/system ] && command -v systemctl >/dev/null 2>&1; then
  if ! systemctl reload caddy; then
    say "!! بارگذاری ناموفق؛ بازگردانی پشتیبان"
    cp -p "$BACKUP" "$CADDYFILE"
    systemctl reload caddy
    die "بازگردانی انجام شد؛ Caddy با تنظیمات قبلی کار می‌کند."
  fi
else
  "$CADDY_BIN" reload --config "$CADDYFILE" --adapter caddyfile || {
    cp -p "$BACKUP" "$CADDYFILE"
    die "reload ناموفق؛ فایل قبلی بازگردانده شد."
  }
fi
say "اعمال شد. پشتیبان شما: $BACKUP"

say ""
say "=============================================="
say " 6) آزمون"
say "=============================================="
sleep 2
say "-- /health (باید 200 و ok:true باشد):"
curl -sS -m 10 -w '   [%{http_code}]\n' https://sb3.onlineexam.ir/health || say "   (خطای شبکه)"
say "-- /functions/v1/wallet-payment (باید JSON فارسی باشد، نه path_not_allowed):"
curl -sS -m 20 -w '   [%{http_code}]\n' 'https://sb3.onlineexam.ir/functions/v1/wallet-payment?action=verify&format=json' || say "   (خطای شبکه)"
say "-- /whatever (باید 404 path_not_allowed باشد):"
curl -sS -m 10 -w '   [%{http_code}]\n' https://sb3.onlineexam.ir/whatever || say "   (خطای شبکه)"
say ""
say "تمام. اگر سه خط بالا درست بودند، مسیر پرداخت باز است."
