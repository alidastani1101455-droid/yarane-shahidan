
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, 'public');

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const faq = [
  [/سلام|درود/, 'سلام و خوش آمدید!'],
  [/یادمان|شهید|شهدا/, 'بخش یادمان در برنامه توسعه است؛ اطلاعات تاریخی باید با منبع معتبر افزوده شود.'],
  [/پرداخت|حمایت|واریز/, 'درگاه پرداخت متصل نیست و این نسخه وجهی دریافت نمی‌کند.']
];

function out(res, status, value) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(value));
}

const server = http.createServer((req, res) => {
  let url;

  try {
    url = new URL(req.url, 'http://localhost');
  } catch {
    res.writeHead(400);
    return res.end('Bad Request');
  }

  if (req.method === 'POST' && url.pathname === '/api/chat') {
    let body = '';

    req.on('data', chunk => {
      body += chunk;
      if (body.length > 12000) {
        res.writeHead(413);
        res.end('Payload Too Large');
        req.destroy();
      }
    });

    req.on('end', async () => {
      let message = '';

      try {
        message = String(JSON.parse(body).message || '').slice(0, 3000);
      } catch {}

      const local = faq.find(item => item[0].test(message));

      if (!process.env.OPENAI_API_KEY) {
        return out(res, 200, {
          reply: local?.[1] || 'راهنمای پایه فعال است؛ برای پاسخ هوشمند، مدیر سایت باید کلید API را در محیط امن سرور تنظیم کند.'
        });
      }

      try {
        const response = await fetch('https://api.openai.com/v1/responses', {
          method: 'POST',
          headers: {
            Authorization: 'Bearer ' + process.env.OPENAI_API_KEY,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
            store: false,
            instructions: 'دستیار فارسی وب‌سایت همراه دانا هستید. مودب و دقیق پاسخ دهید. اطلاعات تاریخی یا وصیت‌نامه جعل نکنید.',
            input: message
          })
        });

        const data = await response.json();

        if (!response.ok) throw new Error('API error');

        const answer = (data.output || [])
          .flatMap(item => item.content || [])
          .filter(item => item.type === 'output_text')
          .map(item => item.text)
          .join('\n');

        out(res, 200, {
          reply: answer || local?.[1] || 'پاسخی دریافت نشد.'
        });

      } catch {
        out(res, 200, {
          reply: local?.[1] || 'پاسخ هوشمند فعلاً در دسترس نیست.'
        });
      }
    });

    return;
  }

  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405);
    return res.end('Method Not Allowed');
  }

  let pathname;

  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400);
    return res.end('Bad Request');
  }

  if (pathname === '/') pathname = '/index.html';

  const file = path.resolve(root, '.' + pathname);

  if (file !== root && !file.startsWith(root + path.sep)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) {
      res.writeHead(404);
      return res.end('Not Found');
    }

    res.writeHead(200, {
      'Content-Type': mime[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': pathname === '/index.html' ? 'no-cache' : 'public, max-age=3600'
    });

    if (req.method === 'HEAD') return res.end();

    fs.createReadStream(file).pipe(res);
  });
});

server.listen(process.env.PORT || 3000, '0.0.0.0', () => {
  console.log('Hamrah Dana server running');
});
