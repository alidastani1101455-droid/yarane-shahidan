// سرور استاتیک ساده — بدون نیاز به نصب هیچ پکیجی (فقط Node.js داخلی)
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const PORT = process.env.PORT || 10000;

// صفحه اصلی وقتی / باز می‌شود
const HOME_HTML = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">
<title>یاران شهیدان</title>
<style>body{font-family:Tahoma,sans-serif;background:#eaf2ea;color:#0b4938;text-align:center;padding:40px 16px}
.c{background:#fffdf4;border:2px solid #c9a45c;border-radius:20px;max-width:520px;margin:auto;padding:28px}
a{display:block;margin:12px 0;padding:15px;border-radius:14px;text-decoration:none;font-weight:bold}
.p{background:#0b4938;color:#fff}.s{background:#f5f0df;color:#0b4938;border:1px solid #c9a45c}</style></head>
<body><div class="c"><h2>۞ یاران شهیدان ۞</h2>
<a class="p" href="/game/yarane-shahidan-map.html">🗺️ نقشه راه یاران شهیدان</a>
<a class="s" href="/game/hamrah_danaa.html">🎮 بازی همراه دانا</a>
</div></body></html>`;

const MIME = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8',
  '.png':'image/png', '.jpg':'image/jpeg', '.svg':'image/svg+xml', '.ico':'image/x-icon' };

const server = http.createServer((req, res) => {
  let urlPath;
  try { urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch { res.writeHead(400); return res.end('Bad Request'); }

  if (urlPath === '/' || urlPath === '') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(HOME_HTML);
  }
  // جلوگیری از خروج از پوشه پروژه
  const filePath = path.join(root, urlPath);
  if (!filePath.startsWith(root)) { res.writeHead(403); return res.end('Forbidden'); }

  fs.stat(filePath, (err, st) => {
    let target = filePath;
    if (!err && st.isDirectory()) target = path.join(filePath, 'index.html');
    fs.readFile(target, (e, data) => {
      if (e) { res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
               return res.end('<h2 style="font-family:Tahoma;text-align:center">404 — این آدرس پیدا نشد</h2><p style="text-align:center;font-family:Tahoma">آدرس درست: /game/hamrah_danaa.html</p>'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream' });
      res.end(data);
    });
  });
});
server.listen(PORT, () => console.log('Server running on port', PORT));
