#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
پل Supabase روی سرور ایرانی (sb3.onlineexam.ir) — نسخهٔ V391

چرا این فایل بازنویسی شد
------------------------------------------------------------------------------
گزارش میدانی: «پول از حساب کاربر کم می‌شود ولی موجودی کیف پول زیاد نمی‌شود».
ریشه: صفحهٔ بازگشت درگاه (و در نسخه‌های قدیمی، همهٔ درخواست‌ها) از این پل رد می‌شد و پل
مسیر `/functions/v1/...` را نمی‌گذراند؛ پاسخش این بود:

    {"ok": false, "error": "path_not_allowed"}

در نتیجه تابع `wallet-payment` هیچ‌وقت اجرا نمی‌شد: نه سفارش ساخته می‌شد، نه تأیید
(verify) انجام می‌شد و نه کیف پول شارژ می‌شد.

این نسخه:
  • مسیرهای مجاز را کامل کرده است: /rest/v1 ، /auth/v1 ، /storage/v1 ، /functions/v1 ، /realtime/v1
  • برای OPTIONS پاسخ CORS می‌دهد (پیش‌پرواز مرورگر برای تابع پرداخت)
  • بدنهٔ درخواست (POST/PUT/PATCH/DELETE) را کامل عبور می‌دهد و هدرهای hop-by-hop را حذف می‌کند
  • هیچ کلید یا توکنی درون خود ندارد؛ همان apikey/Authorization اپ را عبور می‌دهد
  • لاگ فقط مسیر و کد وضعیت را می‌نویسد (نه بدنه، نه توکن، نه مبلغ)

نصب (روی سرور، با root):
    install -m 644 relay/supabase-relay.service /etc/systemd/system/supabase-relay.service
    install -m 755 relay/supabase_relay.py        /opt/exam/supabase_relay.py
    systemctl daemon-reload && systemctl enable --now supabase-relay

آزمون روی همان سرور:
    curl -s http://127.0.0.1:8787/health
    curl -s -o /dev/null -w '%{http_code}\\n' http://127.0.0.1:8787/functions/v1/wallet-payment
    curl -s http://127.0.0.1:8787/whatever      # باید path_not_allowed بدهد

نکتهٔ مهم: WebSocket پروتکل Realtime از این نوع پل (ThreadingHTTPServer) عبور نمی‌کند؛
اگر Realtime لازم است از طرح «فقط Caddy» استفاده کنید (relay/Caddyfile.sb3.example).
"""

import http.client
import json
import os
import ssl
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

UPSTREAM = os.environ.get('SUPABASE_UPSTREAM', 'https://eazwuyrymsvdkwckdpco.supabase.co').rstrip('/')
PORT = int(os.environ.get('RELAY_PORT', '8787'))
BIND = os.environ.get('RELAY_BIND', '127.0.0.1')
TIMEOUT = float(os.environ.get('RELAY_TIMEOUT', '30'))
MAX_BODY = int(os.environ.get('RELAY_MAX_BODY', str(32 * 1024 * 1024)))      # ۳۲ مگابایت
STREAM_OVER = int(os.environ.get('RELAY_STREAM_OVER', str(8 * 1024 * 1024)))  # بالاتر از این، جریانی

# V391 — فهرست کامل مسیرهای مجاز. پیش‌تر /functions/v1 جا افتاده بود و تأیید پرداخت
# (wallet-payment) هرگز اجرا نمی‌شد؛ همین باعث «کم شدن پول بدون شارژ کیف پول» شده بود.
ALLOWED_PREFIXES = (
    '/rest/v1',
    '/auth/v1',
    '/storage/v1',
    '/functions/v1',
    '/realtime/v1',
)

DROP_REQUEST_HEADERS = {
    'host', 'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
    'te', 'trailer', 'transfer-encoding', 'upgrade', 'content-length',
    'cf-connecting-ip', 'cf-ipcountry', 'cf-ray', 'cf-visitor', 'cf-worker',
    'x-forwarded-proto', 'x-forwarded-for', 'x-real-ip', 'cdn-loop',
}
DROP_RESPONSE_HEADERS = {
    'connection', 'keep-alive', 'transfer-encoding', 'content-encoding',
    'content-length', 'trailer', 'upgrade',
}

UP = urlsplit(UPSTREAM)
UP_SCHEME = UP.scheme or 'https'
UP_HOST = UP.hostname or ''
UP_PORT = UP.port or (443 if UP_SCHEME == 'https' else 80)
UP_NETLOC = UP.netloc


def path_allowed(path: str) -> bool:
    """آیا مسیر درخواست مجاز است؟ (مقایسهٔ مرزی، نه startswith ساده)"""
    if path in ('', '/'):
        return False
    for prefix in ALLOWED_PREFIXES:
        if path == prefix or path.startswith(prefix + '/'):
            return True
    return False


class Relay(BaseHTTPRequestHandler):
    server_version = 'SupabaseRelay/391'
    protocol_version = 'HTTP/1.1'

    # ---------------------------------------------------------------- helpers
    def log_message(self, fmt, *args):
        sys.stderr.write('%s %s\n' % (time.strftime('%Y-%m-%d %H:%M:%S'), fmt % args))

    def _send_json(self, status: int, obj: dict):
        data = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self._cors_headers()
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(data)

    def _cors_headers(self):
        self.send_header('Access-Control-Allow-Origin', self.headers.get('Origin') or '*')
        self.send_header('Access-Control-Allow-Headers', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,HEAD,OPTIONS')

    def _read_body(self) -> bytes:
        raw_len = self.headers.get('Content-Length')
        if not raw_len:
            return b''
        try:
            n = int(raw_len)
        except ValueError:
            raise ValueError('bad_content_length')
        if n < 0 or n > MAX_BODY:
            raise ValueError('body_too_large')
        return self.rfile.read(n) if n else b''

    # ---------------------------------------------------------------- verbs
    def do_OPTIONS(self):
        self.send_response(204)
        self._cors_headers()
        self.send_header('Access-Control-Max-Age', '86400')
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_GET(self):
        self._proxy()

    def do_HEAD(self):
        self._proxy()

    def do_POST(self):
        self._proxy()

    def do_PUT(self):
        self._proxy()

    def do_PATCH(self):
        self._proxy()

    def do_DELETE(self):
        self._proxy()

    # ---------------------------------------------------------------- core
    def _proxy(self):
        path = self.path.split('?', 1)[0]

        if path in ('/health', '/api/health'):
            return self._send_json(200, {'ok': True, 'relay': 'supabase', 'upstream': UP_NETLOC,
                                         'ts': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())})
        if path in ('', '/'):
            return self._send_json(200, {'ok': True, 'relay': 'supabase',
                                         'hint': 'paths: /rest/v1, /auth/v1, /storage/v1, /functions/v1, /realtime/v1'})

        if not path_allowed(path):
            # همان پاسخی که پیش‌تر همهٔ مسیرها را می‌بست؛ اکنون فقط برای مسیرهای غیرمجاز.
            self.log_message('%s %s -> 404 path_not_allowed', self.command, path)
            return self._send_json(404, {'ok': False, 'error': 'path_not_allowed'})

        if path.startswith('/realtime/v1'):
            # Realtime روی WebSocket است و از این نوع پل عبور نمی‌کند.
            self.log_message('%s %s -> 501 realtime_requires_websocket', self.command, path)
            return self._send_json(501, {'ok': False, 'error': 'realtime_requires_websocket',
                                         'hint': 'برای Realtime از طرح Caddy استفاده کنید.'})

        try:
            body = self._read_body()
        except ValueError as err:
            self.log_message('%s %s -> 413 %s', self.command, path, err)
            return self._send_json(413, {'ok': False, 'error': str(err)})

        target = self.path  # شامل کوئری
        headers = {}
        for key, value in self.headers.items():
            lower = key.lower()
            if lower in DROP_REQUEST_HEADERS:
                continue
            headers[key] = value
        headers['Host'] = UP_NETLOC
        headers['Accept-Encoding'] = 'identity'  # ساده و قابل بازفشرده‌سازی نیست؛ حجم کم است

        cls = http.client.HTTPSConnection if UP_SCHEME == 'https' else http.client.HTTPConnection
        ctx = ssl.create_default_context() if UP_SCHEME == 'https' else None
        kwargs = {'context': ctx} if ctx is not None else {}
        conn = cls(UP_HOST, UP_PORT, timeout=TIMEOUT, **kwargs)

        try:
            conn.putrequest(self.command, target, skip_host=True, skip_accept_encoding=True)
            for key, value in headers.items():
                conn.putheader(key, value)
            if body:
                conn.putheader('Content-Length', str(len(body)))
            elif self.command not in ('GET', 'HEAD', 'DELETE', 'OPTIONS'):
                conn.putheader('Content-Length', '0')
            conn.endheaders()
            if body:
                conn.send(body)
            resp = conn.getresponse()
        except Exception as err:  # noqa: BLE001 — هر خطای شبکه باید پاسخ روشن بدهد
            conn.close()
            self.log_message('%s %s -> 502 upstream_unreachable (%s)', self.command, path, type(err).__name__)
            return self._send_json(502, {'ok': False, 'error': 'relay_upstream_unreachable'})

        try:
            length = resp.getheader('Content-Length')
            stream = False
            try:
                stream = length is not None and int(length) > STREAM_OVER
            except ValueError:
                stream = False

            self.send_response(resp.status)
            for key, value in resp.getheaders():
                if key.lower() in DROP_RESPONSE_HEADERS:
                    continue
                if key.lower().startswith('access-control-'):
                    continue
                self.send_header(key, value)
            self._cors_headers()
            self.send_header('Access-Control-Expose-Headers', '*')
            self.send_header('Cache-Control', resp.getheader('Cache-Control') or 'no-store')

            if stream:
                self.send_header('Connection', 'close')
                self.end_headers()
                while True:
                    chunk = resp.read(65536)
                    if not chunk:
                        break
                    self.wfile.write(chunk)
            else:
                data = resp.read()
                self.send_header('Content-Length', str(len(data)))
                self.end_headers()
                if self.command != 'HEAD':
                    self.wfile.write(data)
            self.log_message('%s %s -> %s', self.command, path, resp.status)
        finally:
            conn.close()


def main():
    if len(sys.argv) > 1 and sys.argv[1] in ('-h', '--help'):
        print(__doc__)
        return
    if not UP_HOST:
        sys.exit('SUPABASE_UPSTREAM نامعتبر است.')
    if PORT < 1 or PORT > 65535:
        sys.exit('RELAY_PORT نامعتبر است.')
    print('supabase relay listening on %s:%d → %s (allowed: %s)'
          % (BIND, PORT, UP_NETLOC, ', '.join(ALLOWED_PREFIXES)), flush=True)
    ThreadingHTTPServer.allow_reuse_address = True
    ThreadingHTTPServer((BIND, PORT), Relay).serve_forever()


if __name__ == '__main__':
    main()
