# yarane-shahidan

Educational game website هم‌سنگران آسمان with Zarinpal payment scaffold.

## Quick Start

```bash
npm install
npm start
```

Server listens on `PORT` (default 3000).

## Environment Variables

| Variable | Description |
|---|---|
| `PORT` | HTTP listen port (default 3000) |
| `OPENAI_API_KEY` | Optional — enables smart chat assistant |
| `OPENAI_MODEL` | Model name (default `gpt-4.1-mini`) |
| `ZARINPAL_MERCHANT_ID` | Your Zarinpal merchant key. If empty, payment is disabled. |
| `PUBLIC_BASE_URL` | Your public HTTPS URL (e.g. `https://myapp.com`). Required for callbacks. |
| `PAYMENT_MODE` | `sandbox` or `production` (default `sandbox`) |

## Payment Routes

- `POST /api/payment/request` – create transaction, returns gateway redirect URL
- `GET /api/payment/callback` – Zarinpal server redirect after payment

## Important Caveats

- **No live payment tested.** This is a scaffold; integration with a real merchant account is your responsibility.
- In-memory transaction store is **not** production-safe. Replace with a persistent DB (PostgreSQL, MongoDB, etc.) for production.
- **HTTPS is required** in production. The callback URL must be publicly reachable over HTTPS.
- The gateway is **disabled** (returns a clear Persian notice) until `ZARINPAL_MERCHANT_ID` and `PUBLIC_BASE_URL` are set.
- CORS is **not needed**: all requests are same-origin.
- Amount validation is server-side against a fixed allowlist; arbitrary amounts are rejected.


## Update: Martyrs of Hosein-Abad Jarqaviyeh
Added specific questions regarding the martyrs of Hosein-Abad Jarqaviyeh (Shahid Ahmad Salsali, Shahid Mohammadreza Hajjian, etc.) to the game.
