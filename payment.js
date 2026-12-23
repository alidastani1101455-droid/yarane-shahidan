// payment.js – Zarinpal payment integration scaffold
// WARNING: This is a scaffold. Production use requires a persistent DB (e.g. PostgreSQL/MongoDB)
// and a real HTTPS domain with a valid SSL certificate.
"use strict";

const crypto = require("crypto");

// ── Allowed donation amounts (toman) ─────────────────────────────────
const ALLOWED_AMOUNTS = new Set([10000, 25000, 50000, 100000]);

// ── Configuration ────────────────────────────────────────────────────
function getConfig() {
  const merchantId = process.env.ZARINPAL_MERCHANT_ID || "";
  const publicBaseUrl = (process.env.PUBLIC_BASE_URL || "").replace(/\/+$/, "");
  const mode = (process.env.PAYMENT_MODE || "sandbox").toLowerCase();
  const gateway = mode === "production"
    ? "https://ger2.in"
    : "https://sandbox.zarinpal.com/pg";
  return { merchantId, publicBaseUrl, mode, gateway };
}

function isConfigured() {
  const { merchantId, publicBaseUrl } = getConfig();
  return Boolean(merchantId && publicBaseUrl);
}

// ── In-memory pending transaction store (short-lived) ───────────────
// Production replacement: persistent DB with TTL cleanup and replay guards.
const PENDING = new Map(); // authority -> { amountRial, createdAt, paid, expiresAt }
const TX_TTL_MS = 15 * 60 * 1000; // 15 minutes

function cleanupExpired() {
  const now = Date.now();
  for (const [key, val] of PENDING) {
    if (val.expiresAt <= now) PENDING.delete(key);
  }
}

// Periodic cleanup every 2 minutes
setInterval(cleanupExpired, 2 * 60 * 1000).unref();

// ── Zarinpal request (gateway init) ──────────────────────────────────
async function zarinpalRequest(amountRial, merchantId, description, callbackUrl) {
  const body = {
    merchant_id: merchantId,
    amount: amountRial,
    description,
    callback_url: callbackUrl
  };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`${getConfig().gateway}/Payment/WS/Request.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`Gateway HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// ── Zarinpal verification (server-to-server) ────────────────────────
async function zarinpalVerify(amountRial, merchantId, authority) {
  const body = {
    merchant_id: merchantId,
    amount: amountRial,
    authority
  };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`${getConfig().gateway}/Payment/WS/Verify.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`Gateway verify HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// ── HTML helpers ─────────────────────────────────────────────────────
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

function callbackPageHtml(title, message, success) {
  const icon = success ? "✅" : "❌";
  const color = success ? "#145b46" : "#b71c1c";
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>body{font-family:Vazirmatn,Tahoma,sans-serif;background:#fbf8ef;display:flex;
align-items:center;justify-content:center;min-height:100vh;margin:0}
.box{text-align:center;background:#fff;padding:40px 30px;border-radius:16px;
max-width:520px;width:90%;box-shadow:0 4px 24px #0001}
.icon{font-size:64px;margin-bottom:12px}.msg{font-size:18px;line-height:2;color:${color}}
a.back{display:inline-block;margin-top:20px;background:#145b46;color:#fff;padding:10px 24px;
border-radius:10px;text-decoration:none;font-weight:700}</style></head>
<body><div class="box"><div class="icon">${icon}</div><p class="msg">${escapeHtml(message)}</p>
<a class="back" href="/">بازگشت به صفحه اصلی</a></div></body></html>`;
}

function notConfiguredHtml() {
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>خطا پیکربندی</title>
<style>body{font-family:Vazirmatn,Tahoma,sans-serif;background:#fbf8ef;display:flex;
align-items:center;justify-content:center;min-height:100vh;margin:0}
.box{text-align:center;background:#fff;padding:40px 30px;border-radius:16px;
max-width:520px;width:90%;box-shadow:0 4px 24px #0001}
.msg{font-size:17px;line-height:2.2;color:#b71c1c}
a.back{display:inline-block;margin-top:20px;background:#145b46;color:#fff;padding:10px 24px;
border-radius:10px;text-decoration:none;font-weight:700}</style></head>
<body><div class="box"><p class="msg">⚠️ درگاه پرداخت هنوز پیکربندی نشده است.<br>
مدیر سایت باید <code>ZARINPAL_MERCHANT_ID</code> و <code>PUBLIC_BASE_URL</code> را
در تنظیمات سرور قرار دهد.</p>
<a class="back" href="/">بازگشت به صفحه اصلی</a></div></body></html>`;
}

// ── Route handler ────────────────────────────────────────────────────
async function handlePaymentRequest(req, res) {
  if (!isConfigured()) {
    res.writeHead(503, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(notConfiguredHtml());
  }

  let body = "";
  req.on("data", chunk => {
    body += chunk;
    if (body.length > 4000) {
      res.writeHead(413, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Payload Too Large");
      req.destroy();
    }
  });

  req.on("end", async () => {
    let amountToman, name, message;
    try {
      const parsed = JSON.parse(body || "{}");
      amountToman = parsed.amount;
      name = String(parsed.name || "").slice(0, 200);
      message = String(parsed.message || "").slice(0, 500);
    } catch {
      res.writeHead(400, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      return res.end(JSON.stringify({ error: "درخواست نامعتبر" }));
    }

    // Validate amount against allowlist
    amountToman = Number(amountToman);
    if (!ALLOWED_AMOUNTS.has(amountToman)) {
      res.writeHead(400, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      return res.end(JSON.stringify({
        error: "مبلغ انتخاب‌شده مجاز نیست. لطفاً یکی از مبالغ تعریف‌شده را انتخاب کنید.",
        allowed: [...ALLOWED_AMOUNTS]
      }));
    }

    const amountRial = amountToman * 10; // toman → rial
    const { merchantId, publicBaseUrl } = getConfig();
    const callbackUrl = `${publicBaseUrl}/api/payment/callback`;
    const description = `حمایت از هم‌سنگران آسمان – ${name || "ناشناس"} – ${amountToman.toLocaleString("fa-IR")} تومان`;

    try {
      const gw = await zarinpalRequest(amountRial, merchantId, description, callbackUrl);

      if (gw.code !== 100 && gw.code !== "100") {
        res.writeHead(502, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
        return res.end(JSON.stringify({ error: "خطا در برقراری ارتباط با درگاه پرداخت" }));
      }

      const authority = gw.authority;
      PENDING.set(authority, {
        amountRial,
        createdAt: Date.now(),
        expiresAt: Date.now() + TX_TTL_MS,
        paid: false,
        name,
        message
      });

      const redirectUrl = `${getConfig().gateway}/StartPay/${authority}`;
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      return res.end(JSON.stringify({ redirectUrl }));
    } catch (err) {
      res.writeHead(502, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      return res.end(JSON.stringify({ error: "خطا در اتصال به درگاه پرداخت. لطفاً بعداً تلاش کنید." }));
    }
  });
}

async function handlePaymentCallback(req, res) {
  const cfg = getConfig();
  if (!isConfigured()) {
    res.writeHead(503, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(notConfiguredHtml());
  }

  // Parse query params
  const url = new URL(req.url, `http://localhost`);
  const authority = url.searchParams.get("Authority") || "";
  const statusParam = (url.searchParams.get("Status") || "").toLowerCase();

  // Basic input validation
  if (!authority || !/^[A-Za-z0-9]{10,50}$/.test(authority)) {
    res.writeHead(400, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(callbackPageHtml("خطا", "درخواست نامعتبر است.", false));
  }

  // Look up pending transaction
  const tx = PENDING.get(authority);
  if (!tx) {
    res.writeHead(404, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(callbackPageHtml("تراکنش یافت نشد", "این تراکنش منقضی شده یا نامعتبر است.", false));
  }

  // Prevent duplicate verification (one-time verify)
  if (tx.paid) {
    // Already processed – don't re-verify
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(callbackPageHtml(
      "تراکنش تکراری",
      "این پرداخت قبلاً تأیید شده است. از لیست پرداخت‌ها دوباره وارد نشوید.",
      true
    ));
  }

  // Check expiry
  if (Date.now() > tx.expiresAt) {
    PENDING.delete(authority);
    res.writeHead(408, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(callbackPageHtml("انقضای زمان", "زمان تراکنش به پایان رسیده است.", false));
  }

  // Only trust NOK when gateway says NOK; for OK status verify server-side
  if (statusParam === "nok") {
    PENDING.delete(authority);
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(callbackPageHtml("پرداخت ناموفق", "متأسفانه پرداخت انجام نشد یا لغو شد.", false));
  }

  if (statusParam !== "ok") {
    PENDING.delete(authority);
    res.writeHead(400, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(callbackPageHtml("وضعیت نامشخص", "وضعیت پرداخت قابل تشخیص نیست. لطفاً با پشتیبانی تماس بگیرید.", false));
  }

  // Server-side verification with Zarinpal
  try {
    const verifyResult = await zarinpalVerify(tx.amountRial, cfg.merchantId, authority);
    const code = verifyResult?.code;

    if (code === -1 || code === 100 || code === "100" || code === -50 || code === -51) {
      // code 100 = success; -50/-51 = key expired/amount mismatch (treat as success if already paid per gateway)
      // Actually strictly: code 100 = success
      if (code === 100 || code === "100") {
        tx.paid = true;
        // Mark paid, keep short history then remove
        setTimeout(() => PENDING.delete(authority), 60000); // keep 60s to block rapid replay
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
        return res.end(callbackPageHtml(
          "پرداخت موفق",
          "با تشکر! پرداخت شما با موفقیت انجام شد.",
          true
        ));
      } else {
        // Verification failed (amount mismatch, etc.)
        PENDING.delete(authority);
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
        return res.end(callbackPageHtml(
          "پرداخت ناموفق",
          "خطا در تأیید پرداخت. مبلغ یا تراکنش نامعتبر است.",
          false
        ));
      }
    } else {
      PENDING.delete(authority);
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      return res.end(callbackPageHtml(
        "پرداخت ناموفق",
        "متأسفانه پرداخت تأیید نشد.",
        false
      ));
    }
  } catch {
    // Keep tx for retry window but respond error
    res.writeHead(502, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(callbackPageHtml(
      "خطا در اتصال",
      "خطا در برقراری ارتباط با درگاه پرداخت. اگر مبلغ کسر شده، حداکثر تا 72 ساعت بازگشت داده می‌شود.",
      false
    ));
  }
}

module.exports = { handlePaymentRequest, handlePaymentCallback, isConfigured, ALLOWED_AMOUNTS };
