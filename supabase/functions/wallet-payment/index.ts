import { createClient } from 'npm:@supabase/supabase-js@2.112.2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};
const JSON_HEADERS = { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });

const PROVIDERS = new Set(['zarinpal', 'idpay', 'sandbox', 'zibal']);
const MIN_TOP_UP = 100_000;
const MAX_TOP_UP = 10_000_000;
const STEP = 10_000;

type Provider = 'zarinpal' | 'idpay' | 'sandbox' | 'zibal';
type Order = {
  id: number;
  user_id: string;
  amount_toman: number;
  amount_rial: number;
  provider: Provider;
  authority: string | null;
  ref_id: string | null;
  status: string;
};
type GatewayResult = { ok: true; authority: string; url: string } | { ok: false; message: string; code: string };
type VerifyResult = { ok: true; refId: string } | { ok: false; message: string; code: string };

const env = (name: string) => (Deno.env.get(name) || '').trim();

/** V335.32b — تعمیر مقدار خراب‌شده در سکرت‌ها (چسباندن لینک از چت): [url](url) ، <url> ، گیومه، اسلش انتهایی.
 *  اگر مقدار درست باشد هیچ تغییری نمی‌دهد. */
function cleanUrl(name: string, raw: string): string {
  const original = raw;
  let v = (raw || '').replace(/[\s\u200c]+/g, '');
  if (!v) return '';
  const md = v.match(/\[?([^\[\]()]+)\]?\(([^()]+)\)/);
  if (md) v = /^https?:\/\//i.test((md[1] || '').trim()) ? md[1].trim() : (md[2] || '').trim();
  v = v.replace(/^[<"'\[]+/, '').replace(/[>"'\]]+$/, '').trim();
  if (v && !/^https?:\/\//i.test(v)) v = 'https://' + v.replace(/^\/+/, '');
  v = v.replace(/^http:\/\//i, 'https://').replace(/\/+$/, '');
  if (v !== original.trim() && v) console.warn('[env] repaired', name, '->', v);
  return v;
}

// V187 — پلِ IP ثابت (relay/pay_relay.py روی سرور ایرانی): شاپرک فقط از IPهای ثبت‌شده تراکنش می‌پذیرد و
// Edge Functionها IP ثابت ندارند. اگر PAY_RELAY_URL تنظیم باشد، دو فراخوانی زرین‌پال از آن عبور می‌کند؛
// وگرنه مثل قبل مستقیم (sandbox/idpay بدون تغییر).
async function zarinpalPost(path: 'request' | 'verify', payload: unknown): Promise<Response> {
  const relay = cleanUrl('PAY_RELAY_URL', env('PAY_RELAY_URL'));
  const token = env('PAY_RELAY_TOKEN');
  const body = JSON.stringify(payload);
  if (relay && token) {
    return await fetch(`${relay}/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Relay-Token': token },
      body,
    });
  }
  return await fetch(`https://payment.zarinpal.com/pg/v4/payment/${path}.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body,
  });
}
// V335.32 — زیبال: مسیر request/verify. اگر پل IP ثابت تنظیم شده باشد از /zibal/... رد می‌شود،
// وگرنه مستقیم (که در دیتاسنترهای خارج از ایران جواب نمی‌دهد و کد 115 می‌گیرد).
async function zibalPost(path: 'request' | 'verify', payload: unknown): Promise<Response> {
  const relay = cleanUrl('PAY_RELAY_URL', env('PAY_RELAY_URL'));
  const token = env('PAY_RELAY_TOKEN');
  const body = JSON.stringify(payload);
  if (relay && token) {
    return await fetch(`${relay}/zibal/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Relay-Token': token },
      body,
    });
  }
  return await fetch(`https://gateway.zibal.ir/v1/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body,
  });
}

/** پیام فارسی کد نتیجهٔ زیبال (جدول رسمی) برای نمایش به کاربر. */
function zibalMessage(result: unknown): string {
  switch (Number(result)) {
    case 102: return 'مرچنت کد زیبال یافت نشد.';
    case 103: return 'درگاه زیبال غیرفعال است یا قرارداد آن امضا نشده.';
    case 104: return 'مرچنت کد زیبال نامعتبر است.';
    case 105: return 'مبلغ تراکنش کمتر از حد مجاز است.';
    case 106: return 'نشانی بازگشت (callbackUrl) نامعتبر است.';
    case 112: return 'کیف پول کارمزد زیبال شارژ نیست.';
    case 113: return 'مبلغ تراکنش از سقف مجاز بیشتر است.';
    case 115: return 'IP سرور در پنل زیبال ثبت نشده است.';
    default: return 'خطای درگاه زیبال.';
  }
}

const sandboxAllowed = () => env('PAY_ALLOW_SANDBOX').toLowerCase() === 'true';

function safeProvider(): Provider {
  const value = env('PAY_PROVIDER').toLowerCase();
  if (!PROVIDERS.has(value)) throw publicError('payment_not_configured', 'درگاه پرداخت هنوز پیکربندی نشده است.');
  if (value === 'sandbox' && !sandboxAllowed()) {
    throw publicError('sandbox_disabled', 'درگاه آزمایشی روی سرور مجاز نشده است.');
  }
  return value as Provider;
}

// V394 — انتخاب درگاه پرداخت توسط کاربر (زرین‌پال یا زیبال).
// پیش از این، درگاه با سکرت PAY_PROVIDER قفل شده بود؛ حالا کاربر انتخاب می‌کند.
// قواعد:
//   • فهرست درگاه‌های قابل نمایش از PAY_PROVIDERS_ALLOWED می‌آید (با کاما، مثال: zarinpal,zibal)؛
//     اگر این سکرت تنظیم نشده باشد، فقط PAY_PROVIDER مثل قبل نمایش داده می‌شود.
//   • درگاهی که کلید/مرچنتش در سرور تنظیم نشده باشد به کاربر نشان داده نمی‌شود
//     (نه اینکه انتخاب شود و بعد خطا بدهد).
//   • اگر کلاینت قدیمی (اپ منتشرشدهٔ قبلی) هیچ درگاهی نفرستد، همان PAY_PROVIDER پیش‌فرض
//     استفاده می‌شود؛ پس این تغییر برای نسخه‌های نصب‌شده عقب‌گرد‌ناپذیر نیست.
const PROVIDER_LABELS: Record<string, string> = {
  zarinpal: 'زرین‌پال',
  zibal: 'زیبال',
  idpay: 'آیدی‌پی',
  sandbox: 'آزمایشی',
};

function providerConfigured(p: Provider): boolean {
  if (p === 'zarinpal') return /^[0-9a-f-]{36}$/i.test(env('PAY_ZARINPAL_MERCHANT'));
  if (p === 'zibal') return /^[A-Za-z0-9-]{4,64}$/.test(env('PAY_ZIBAL_MERCHANT'));
  if (p === 'idpay') return !!env('PAY_IDPAY_API_KEY');
  if (p === 'sandbox') return sandboxAllowed();
  return false;
}

/** درگاه‌هایی که همین حالا آماده‌اند (مجاز در سکرت + کلید تنظیم‌شده). */
function selectableProviders(): Provider[] {
  const raw = env('PAY_PROVIDERS_ALLOWED');
  const wanted = (raw ? raw.split(',') : [env('PAY_PROVIDER')])
    .map((v) => v.trim().toLowerCase())
    .filter((v) => PROVIDERS.has(v)) as Provider[];
  const seen = new Set<string>();
  const out: Provider[] = [];
  for (const p of wanted) {
    if (seen.has(p)) continue;
    seen.add(p);
    if (providerConfigured(p)) out.push(p);
  }
  return out;
}

/** درگاهِ درخواستی کاربر؛ اگر نفرستاده باشد، درگاه پیش‌فرض سرور (رفتار نسخه‌های قبلی). */
function chosenProvider(body: Record<string, unknown>): Provider {
  const requested = String(body?.provider ?? '').trim().toLowerCase();
  if (!requested) return safeProvider();
  if (!PROVIDERS.has(requested)) {
    throw publicError('provider_unknown', 'این درگاه پرداخت شناخته‌شده نیست.', 400);
  }
  if (!selectableProviders().includes(requested as Provider)) {
    throw publicError('provider_unavailable', 'این درگاه پرداخت در حال حاضر در دسترس نیست؛ درگاه دیگری را انتخاب کنید.', 400);
  }
  // بررسی دسترسی sandbox در جریان ساخت سفارش انجام می‌شود (بالاتر) تا این‌جا به req نیاز نباشد.
  return requested as Provider;
}

function timingSafeEqualText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// V75.0 — شارژ آزمایشی فقط با یک کلیدِ جداگانهٔ سرور مجاز است.
// اگر PAY_PROVIDER=sandbox و PAY_ALLOW_SANDBOX=true روی سرور اصلی جا بمانند،
// بدون این کلید هیچ اعتباری به کیف پول اضافه نمی‌شود (ریسک شارژ رایگان).
function sandboxRequestAllowed(req: Request): boolean {
  const expected = env('PAY_SANDBOX_TOKEN');
  const provided = (req.headers.get('x-sandbox-token') || '').trim();
  if (expected.length < 16 || provided.length === 0) return false;
  return timingSafeEqualText(expected, provided);
}

function publicError(code: string, message: string, status = 400) {
  return Object.assign(new Error(message), { publicCode: code, publicStatus: status });
}

function callbackUrl(req: Request): string {
  // V335.32 — زیبال می‌خواهد دامنهٔ callback با دامنهٔ ثبت‌شدهٔ درگاه یکی باشد؛ اگر
  // PAY_CALLBACK_BASE تنظیم شده باشد، بازگشت از سایت خودمان می‌آید و همان صفحه
  // پارامترها را به همین تابع می‌فرستد. در نبود آن، مثل قبل روی دامنهٔ Supabase می‌ماند.
  //
  // نکتهٔ مهم: هیچ کوئری‌ای به نشانی پایه اضافه نمی‌کنیم؛ درگاه‌ها پارامترهای خودشان را
  // با `?` می‌چسبانند و اگر ما هم `?action=verify` بگذاریم نشانی خراب می‌شود
  // (…?action=verify?trackId=…). بازگشت همیشه GET است و خودِ تابع هر GET را «تأیید» می‌داند.
  const base = cleanUrl('PAY_CALLBACK_BASE', env('PAY_CALLBACK_BASE'));
  if (base) return base;
  const requestUrl = new URL(req.url);
  return `${requestUrl.origin}${requestUrl.pathname}?action=verify`;
}

function validateAmount(raw: unknown): number {
  const amount = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isSafeInteger(amount) || amount < MIN_TOP_UP || amount > MAX_TOP_UP || amount % STEP !== 0) {
    throw publicError('invalid_amount', 'مبلغ باید بین ۱۰۰٬۰۰۰ تا ۱۰٬۰۰۰٬۰۰۰ و مضرب ۱۰٬۰۰۰ تومان باشد.');
  }
  return amount;
}


/**
 * V395.2 — گذر از دامنهٔ خودمان برای پرداخت.
 * چرا؟ زرین‌پال/شاپرک می‌خواهند «ارجاع‌دهنده» (Referrer) با دامنهٔ ثبت‌شدهٔ درگاه یکی باشد.
 * اپ که لینک StartPay را مستقیم باز می‌کند، Referrer خالی می‌ماند و زرین‌پال صفحهٔ
 * «دسترسی از این دامنه مجاز نمی‌باشد» را نشان می‌دهد (وب سالم بود چون از صفحهٔ سایت می‌رفت).
 * راه‌حل رسمی: یک صفحهٔ واسط وب روی دامنهٔ پذیرنده. اپ این صفحه را باز می‌کند و صفحه،
 * کاربر را به درگاه می‌فرستد؛ در نتیجه Referrer درست می‌شود.
 * PAY_HOP_BASE (اختیاری) اگر تنظیم شود بر دامنهٔ callback مقدم است.
 */
function hopUrl(gatewayUrl: string, callback: string): string {
  const explicit = cleanUrl('PAY_HOP_BASE', env('PAY_HOP_BASE'));
  let base = explicit;
  if (!base) {
    try {
      base = new URL(callback).origin;
    } catch {
      base = '';
    }
  }
  if (!base) return gatewayUrl;
  const hop = base.replace(/\/+$/, '') + '/pay-go.html';
  return `${hop}?u=${encodeURIComponent(gatewayUrl)}`;
}

async function requestGateway(provider: Provider, order: Order, callback: string): Promise<GatewayResult> {
  if (provider === 'sandbox') {
    const authority = `SB-${order.id}-${crypto.randomUUID()}`;
    const url = `${callback}&provider=sandbox&Authority=${encodeURIComponent(authority)}&Status=OK`;
    return { ok: true, authority, url };
  }

  if (provider === 'zarinpal') {
    const merchant = env('PAY_ZARINPAL_MERCHANT');
    if (!/^[0-9a-f-]{36}$/i.test(merchant)) {
      return { ok: false, code: 'zarinpal_not_configured', message: 'مرچنت زرین‌پال پیکربندی نشده است.' };
    }
    const response = await zarinpalPost('request', {
      merchant_id: merchant,
      amount: order.amount_rial,
      currency: 'IRR',
      description: `شارژ کیف پول سامانه آزمون - سفارش ${order.id}`,
      callback_url: callback,
      metadata: { order_id: String(order.id) },
    });
    const body = await response.json().catch(() => ({}));
    if (response.ok && body?.data?.code === 100 && typeof body?.data?.authority === 'string') {
      const authority = body.data.authority;
      const startPay = `https://payment.zarinpal.com/pg/StartPay/${authority}`;
      return { ok: true, authority, url: hopUrl(startPay, callback) };
    }
    return { ok: false, code: `zarinpal_${body?.errors?.code || response.status}`, message: 'اتصال به زرین‌پال ناموفق بود.' };
  }

  if (provider === 'zibal') {
    const merchant = env('PAY_ZIBAL_MERCHANT');
    // خط تیره در کدهای واقعی دیده می‌شود، ولی جای‌نگهدارهایی مثل MERCHANT_CODE زیرخط دارند
    // و باید همان‌جا با پیام روشن رد شوند (نه با خطای مبهم درگاه).
    if (!/^[A-Za-z0-9-]{4,64}$/.test(merchant)) {
      return { ok: false, code: 'zibal_not_configured', message: 'مرچنت کد زیبال پیکربندی نشده است.' };
    }
    const response = await zibalPost('request', {
      merchant,
      amount: order.amount_rial,
      callbackUrl: callback,
      description: `شارژ کیف پول سامانه آزمون - سفارش ${order.id}`,
      orderId: String(order.id),
    });
    const body = await response.json().catch(() => ({}));
    if (response.ok && Number(body?.result) === 100 && body?.trackId != null) {
      const trackId = String(body.trackId);
      return { ok: true, authority: trackId, url: `https://gateway.zibal.ir/start/${trackId}` };
    }
    return {
      ok: false,
      code: `zibal_${body?.result ?? response.status}`,
      message: zibalMessage(body?.result),
    };
  }

  const apiKey = env('PAY_IDPAY_API_KEY');
  if (!apiKey) return { ok: false, code: 'idpay_not_configured', message: 'کلید آیدی‌پی پیکربندی نشده است.' };
  const response = await fetch('https://api.idpay.ir/v1.1/payment', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-API-KEY': apiKey,
      'X-SANDBOX': '0',
    },
    body: JSON.stringify({
      order_id: String(order.id),
      amount: order.amount_rial,
      callback,
      desc: `شارژ کیف پول سامانه آزمون - سفارش ${order.id}`,
    }),
  });
  const body = await response.json().catch(() => ({}));
  if (response.ok && typeof body?.id === 'string' && typeof body?.link === 'string') {
    return { ok: true, authority: body.id, url: body.link };
  }
  return { ok: false, code: `idpay_${body?.error_code || response.status}`, message: 'اتصال به آیدی‌پی ناموفق بود.' };
}

async function verifyGateway(provider: Provider, order: Order, params: URLSearchParams): Promise<VerifyResult> {
  if (provider === 'sandbox') {
    if (!sandboxAllowed() || !order.authority?.startsWith(`SB-${order.id}-`)) {
      return { ok: false, code: 'invalid_sandbox', message: 'پرداخت آزمایشی معتبر نیست.' };
    }
    return { ok: true, refId: `SB-${order.id}-${Date.now()}` };
  }

  if (provider === 'zarinpal') {
    const merchant = env('PAY_ZARINPAL_MERCHANT');
    const response = await zarinpalPost('verify', { merchant_id: merchant, amount: order.amount_rial, authority: order.authority });
    const body = await response.json().catch(() => ({}));
    const code = Number(body?.data?.code);
    if (response.ok && (code === 100 || code === 101) && body?.data?.ref_id != null) {
      return { ok: true, refId: String(body.data.ref_id) };
    }
    return { ok: false, code: `zarinpal_verify_${body?.errors?.code || response.status}`, message: 'تأیید پرداخت زرین‌پال ناموفق بود.' };
  }

  if (provider === 'zibal') {
    const merchant = env('PAY_ZIBAL_MERCHANT');
    const response = await zibalPost('verify', { merchant, trackId: order.authority });
    const body = await response.json().catch(() => ({}));
    const result = Number(body?.result);
    if (response.ok && (result === 100 || result === 201) && body?.refNumber != null) {
      const paidAmount = Number(body?.amount);
      if (Number.isFinite(paidAmount) && paidAmount > 0 && paidAmount !== order.amount_rial) {
        return { ok: false, code: 'zibal_amount_mismatch', message: 'مبلغ پرداخت‌شده با سفارش مطابقت ندارد.' };
      }
      return { ok: true, refId: String(body.refNumber) };
    }
    return {
      ok: false,
      code: `zibal_verify_${result || response.status}`,
      message: result === 201 ? 'این پرداخت قبلاً تأیید شده است.' : 'تأیید پرداخت زیبال ناموفق بود.',
    };
  }

  const apiKey = env('PAY_IDPAY_API_KEY');
  const callbackOrderId = params.get('order_id');
  const callbackAmount = Number(params.get('amount') || order.amount_rial);
  if (callbackOrderId && callbackOrderId !== String(order.id)) {
    return { ok: false, code: 'idpay_order_mismatch', message: 'شناسه سفارش با پرداخت مطابقت ندارد.' };
  }
  if (callbackAmount !== order.amount_rial) {
    return { ok: false, code: 'idpay_amount_mismatch', message: 'مبلغ بازگشتی با سفارش مطابقت ندارد.' };
  }
  const response = await fetch('https://api.idpay.ir/v1.1/payment/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-API-KEY': apiKey,
      'X-SANDBOX': '0',
    },
    body: JSON.stringify({ id: order.authority, order_id: String(order.id) }),
  });
  const body = await response.json().catch(() => ({}));
  const status = Number(body?.status);
  if (
    response.ok && (status === 100 || status === 101) &&
    String(body?.id) === order.authority && String(body?.order_id) === String(order.id) &&
    Number(body?.amount) === order.amount_rial && body?.track_id != null
  ) {
    return { ok: true, refId: String(body.track_id) };
  }
  return { ok: false, code: `idpay_verify_${body?.error_code || response.status}`, message: 'تأیید پرداخت آیدی‌پی ناموفق بود.' };
}

async function callbackParameters(req: Request, url: URL): Promise<URLSearchParams> {
  const params = new URLSearchParams(url.searchParams);
  if (req.method === 'POST') {
    const type = req.headers.get('content-type') || '';
    if (type.includes('application/x-www-form-urlencoded')) {
      const body = new URLSearchParams(await req.text());
      body.forEach((value, key) => params.set(key, value));
    } else if (type.includes('application/json')) {
      const body = await req.json().catch(() => ({}));
      Object.entries(body as Record<string, unknown>).forEach(([key, value]) => {
        if (value != null) params.set(key, String(value));
      });
    }
  }
  return params;
}

function callbackAuthority(params: URLSearchParams): string {
  // V335.32 — زیبال شناسهٔ تراکنش را trackId می‌فرستد.
  return params.get('Authority') || params.get('authority') || params.get('trackId') ||
    params.get('trackid') || params.get('id') || '';
}

function callbackCanceled(provider: Provider, params: URLSearchParams): boolean {
  const status = (params.get('Status') || params.get('status') || '').toUpperCase();
  if (provider === 'zibal') {
    // زیبال: success=1 با status 1 (پرداخت‌شده) یا 2 (پرداخت‌شده و تأییدنشده) برمی‌گردد.
    const success = params.get('success');
    if (success != null) return success !== '1';
    const code = Number(status);
    return Number.isFinite(code) && code !== 1 && code !== 2;
  }
  if (provider === 'zarinpal' || provider === 'sandbox') return status !== 'OK';
  return status !== '' && !['10', '100', '101'].includes(status);
}

function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>'"]/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;',
  }[char] || char));
}

function paymentPage(ok: boolean, message: string, reference = ''): Response {
  const title = ok ? 'پرداخت موفق' : 'پرداخت ناموفق';
  const safeReference = reference ? `<p>شماره پیگیری:<br><code>${escapeHtml(reference)}</code></p>` : '';
  return new Response(`<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{font-family:Tahoma,sans-serif;background:#101827;color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:20px}.card{max-width:420px;background:#1f2937;border:1px solid #374151;border-radius:18px;padding:30px;text-align:center}.icon{font-size:54px}p{line-height:1.9;color:#d1d5db}code{direction:ltr;display:inline-block;background:#111827;padding:6px 12px;border-radius:8px;color:#93c5fd}b{display:block;margin-top:18px;color:#a7f3d0}</style></head>
<body><main class="card"><div class="icon">${ok ? '✅' : '❌'}</div><h2>${title}</h2>
<p>${escapeHtml(message)}</p>${safeReference}<b>به برنامه برگردید و موجودی را تازه‌سازی کنید.</b></main></body></html>`, {
    status: ok ? 200 : 400,
    headers: { ...CORS, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}


/** V335.32e — صفحهٔ بازگشت خودمان نتیجه را به‌صورت JSON می‌خواهد (چون Supabase پاسخ HTML را
 *  با text/plain برمی‌گرداند و مرورگر متن خام نشان می‌دهد). */
function callbackResponder(wantsJson: boolean) {
  return (ok: boolean, message: string, reference = '') =>
    wantsJson
      ? json({ ok, message, ref: reference }, ok ? 200 : 400)
      : paymentPage(ok, message, reference);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const url = new URL(req.url);
  const service = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // بازگشت بانک عمومی است، اما authority فقط با سفارش سرور و verify رسمی پذیرفته می‌شود.
  if (url.searchParams.get('action') === 'verify' || req.method === 'GET') {
    const wantsJson = url.searchParams.get('format') === 'json';
    const respond = callbackResponder(wantsJson);
    try {
      const params = await callbackParameters(req, url);
      const authority = callbackAuthority(params);
      if (!authority || authority.length > 200) return respond(false, 'اطلاعات بازگشت ناقص است.');
      const { data: orderData, error: orderError } = await service
        .from('wallet_payment_orders').select('*').eq('authority', authority).maybeSingle();
      if (orderError || !orderData) return respond(false, 'سفارش پرداخت یافت نشد.');
      const order = orderData as Order;
      if (order.status === 'paid') return respond(true, 'این پرداخت قبلاً با موفقیت ثبت شده است.', order.ref_id || '');
      if (order.provider === 'sandbox' && !sandboxRequestAllowed(req)) {
        return respond(false, 'شارژ آزمایشی روی این سرور مجاز نیست.');
      }
      if (callbackCanceled(order.provider, params)) {
        await service.rpc('native_fail_wallet_payment_order', { p_order: order.id, p_status: 'canceled', p_code: 'user_canceled' });
        return respond(false, 'پرداخت لغو شد.');
      }

      await service.from('wallet_payment_orders').update({ status: 'verifying' })
        .eq('id', order.id).in('status', ['requested', 'verifying']);
      const verified = await verifyGateway(order.provider, order, params);
      if (!verified.ok) {
        // خطای verify ممکن است موقت باشد؛ سفارش باز می‌ماند تا callback دوباره قابل بررسی باشد.
        await service.from('wallet_payment_orders').update({ status: 'requested', error_code: verified.code })
          .eq('id', order.id).eq('status', 'verifying');
        return respond(false, verified.message);
      }
      const { data: credit, error: creditError } = await service.rpc('native_credit_wallet_payment', {
        p_order: order.id,
        p_ref: verified.refId,
      });
      if (creditError || credit?.error) return respond(false, 'پرداخت تأیید شد اما ثبت موجودی نیازمند بررسی پشتیبانی است.');
      return respond(true, 'مبلغ با موفقیت به کیف پول افزوده شد.', verified.refId);
    } catch {
      return respond(false, 'بررسی پرداخت کامل نشد؛ دوباره از برنامه موجودی را تازه‌سازی کنید.');
    }
  }

  if (req.method !== 'POST') return json({ error: 'روش درخواست مجاز نیست.', code: 'method_not_allowed' }, 405);
  try {
    const authorization = req.headers.get('Authorization') || '';
    if (!authorization.startsWith('Bearer ')) throw publicError('unauthorized', 'ابتدا وارد شوید.', 401);
    const token = authorization.slice(7);
    const { data: userData, error: userError } = await service.auth.getUser(token);
    if (userError || !userData.user) throw publicError('invalid_session', 'نشست ورود معتبر نیست.', 401);

    const body = await req.json().catch(() => { throw publicError('invalid_json', 'داده درخواست نامعتبر است.'); });

    // V394 — فهرست درگاه‌های قابل انتخاب (اکشن providers). اپ و سایت با همین فهرست،
    // دکمه‌های «زرین‌پال» و «زیبال» را می‌سازند؛ هیچ کلیدی در کلاینت نیست.
    if (String((body as Record<string, unknown>).action || '') === 'providers') {
      const list = selectableProviders();
      return json({
        ok: true,
        providers: list.map((p) => ({ id: p, label: PROVIDER_LABELS[p] || p })),
      });
    }

    // V391 — «بازیابی پرداخت‌های گیرکرده».
    // چرا: اگر بازگشت درگاه به هر دلیلی انجام نشود (پل مسیر /functions/v1 را نبندد، مرورگر بسته
    // شود، اینترنت قطع شود) پول از حساب کاربر کم شده ولی کیف پول شارژ نشده است. این شاخه همان
    // verify رسمی درگاه را برای سفارش‌های بازِ همین کاربر اجرا می‌کند و در صورت موفقیت، موجودی را
    // با همان RPC اتمیک و idempotent واریز می‌کند. کاربر فقط نشست خودش را می‌تواند بازیابی کند.
    if (String((body as Record<string, unknown>).action || '') === 'reconcile') {
      const { data: rows, error: listError } = await service
        .from('wallet_payment_orders')
        .select('*')
        .eq('user_id', userData.user.id)
        .in('status', ['pending', 'requested', 'verifying'])
        .not('authority', 'is', null)
        .gte('created_at', new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString())
        .order('created_at', { ascending: true })
        .limit(10);
      if (listError) throw publicError('reconcile_list_failed', 'بررسی پرداخت‌های در انتظار ناموفق بود.', 500);

      let credited = 0;
      const results: Array<Record<string, unknown>> = [];
      for (const row of (rows || []) as Order[]) {
        if (row.provider === 'sandbox' || !row.authority) {
          results.push({ order: row.id, ok: false, code: 'skipped' });
          continue;
        }
        try {
          await service.from('wallet_payment_orders').update({ status: 'verifying' })
            .eq('id', row.id).in('status', ['pending', 'requested', 'verifying']);
          const verified = await verifyGateway(row.provider, row, new URLSearchParams());
          if (!verified.ok) {
            await service.from('wallet_payment_orders').update({ status: 'requested', error_code: verified.code })
              .eq('id', row.id).eq('status', 'verifying');
            results.push({ order: row.id, ok: false, code: verified.code });
            continue;
          }
          const { data: credit, error: creditError } = await service.rpc('native_credit_wallet_payment', {
            p_order: row.id,
            p_ref: verified.refId,
          });
          if (creditError || credit?.error) {
            results.push({ order: row.id, ok: false, code: 'credit_failed' });
            continue;
          }
          credited++;
          results.push({ order: row.id, ok: true, ref: verified.refId, amount_toman: row.amount_toman });
        } catch {
          results.push({ order: row.id, ok: false, code: 'exception' });
        }
      }

      const { data: wallet } = await service.from('wallets').select('balance')
        .eq('user_id', userData.user.id).maybeSingle();
      return json({
        ok: true,
        reconciled: results.length,
        credited,
        balance: (wallet as { balance?: number } | null)?.balance ?? null,
        results,
      });
    }

    const amountToman = validateAmount((body as Record<string, unknown>).amount_toman);
    const provider = chosenProvider(body as Record<string, unknown>);
    // V75.0 — بدون کلید اختصاصی، حالت آزمایشی هرگز به شارژ منتهی نمی‌شود.
    if (provider === 'sandbox' && !sandboxRequestAllowed(req)) {
      throw publicError('sandbox_token_required', 'شارژ آزمایشی روی این سرور مجاز نیست.', 403);
    }
    const { data: created, error: createError } = await service.rpc('native_create_wallet_payment_order', {
      p_user: userData.user.id,
      p_amount_toman: amountToman,
      p_provider: provider,
    });
    if (createError) throw publicError('order_create_failed', 'ساخت سفارش ناموفق بود.', 409);
    if (created?.error) throw publicError('order_rejected', String(created.error), 409);

    const orderId = Number(created.id);
    const order: Order = {
      id: orderId,
      user_id: userData.user.id,
      amount_toman: amountToman,
      amount_rial: amountToman * 10,
      provider,
      authority: null,
      ref_id: null,
      status: 'pending',
    };
    let gateway: GatewayResult;
    try {
      gateway = await requestGateway(provider, order, callbackUrl(req));
    } catch {
      await service.rpc('native_fail_wallet_payment_order', {
        p_order: orderId, p_status: 'failed', p_code: 'gateway_network_error',
      });
      throw publicError('gateway_network_error', 'ارتباط با درگاه برقرار نشد؛ دوباره تلاش کنید.', 502);
    }
    if (!gateway.ok) {
      await service.rpc('native_fail_wallet_payment_order', {
        p_order: orderId, p_status: 'failed', p_code: gateway.code,
      });
      throw publicError(gateway.code, gateway.message, 502);
    }
    const { data: started, error: startError } = await service.rpc('native_set_wallet_payment_authority', {
      p_order: orderId,
      p_authority: gateway.authority,
    });
    if (startError || started?.error) {
      await service.rpc('native_fail_wallet_payment_order', {
        p_order: orderId, p_status: 'failed', p_code: 'authority_store_failed',
      });
      throw publicError('order_start_failed', 'شروع سفارش ناموفق بود.', 500);
    }

    // اعتبار آزمایشی فقط در sandbox مجاز سرور و از همان RPC اتمیک credit می‌شود.
    // APK هیچ مسیر مستقیمی برای افزایش موجودی ندارد و provider واقعی هرگز وارد این شاخه نمی‌شود.
    if (provider === 'sandbox') {
      const refId = `SB-${orderId}-${Date.now()}`;
      const { data: credit, error: creditError } = await service.rpc('native_credit_wallet_payment', {
        p_order: orderId,
        p_ref: refId,
      });
      if (creditError || credit?.error) {
        await service.rpc('native_fail_wallet_payment_order', {
          p_order: orderId, p_status: 'failed', p_code: 'sandbox_credit_failed',
        });
        throw publicError('sandbox_credit_failed', 'ثبت اعتبار آزمایشی کامل نشد.', 500);
      }
      return json({ ok: true, credited: true, order_id: orderId, provider, sandbox: true, balance: credit?.balance ?? null });
    }

    return json({ ok: true, credited: false, url: gateway.url, order_id: orderId, provider, sandbox: false });
  } catch (error) {
    const known = error as Error & { publicCode?: string; publicStatus?: number };
    return json({
      error: known.publicCode ? known.message : 'شروع پرداخت ناموفق بود.',
      code: known.publicCode || 'payment_start_failed',
    }, known.publicStatus || 500);
  }
});
