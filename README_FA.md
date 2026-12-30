# همراه دانا — بسته اصلاح نمایش پوستر

این بسته شامل صفحه اصلی، فایل سرور، دارایی‌های سایت و پوستر است.

## تنظیمات Render
- نوع سرویس: Web Service
- Runtime: Node (اگر انتخاب Runtime وجود ندارد، Render از package.json تشخیص می‌دهد)
- Build Command: `npm install`
- Start Command: `npm start`
- Root Directory: خالی، اگر فایل package.json در ریشه مخزن است

ساختار انتشار باید به شکل `public/index.html` و `public/assets/hamrah-danaa-poster.png` باشد.
پس از Commit فایل‌ها در شاخه متصل به Render، انتشار مجدد را تا وضعیت Live دنبال کنید.
درگاه پرداخت در این نسخه متصل نیست.
