const $=s=>document.querySelector(s);$('#menu').onclick=()=>$('#nav').classList.toggle('open');fetch('/game/hamrah_danaa.html',{method:'HEAD'}).then(r=>{if(r.ok)$('#status').textContent='فایل بازی در این بسته قرار دارد.';else throw 0}).catch(()=>{$('#status').textContent='فایل بازی در پوشه game قرار نگرفته است.';$('#play').onclick=e=>{e.preventDefault();alert('فایل HTML بازی را طبق راهنمای پوشه game اضافه کنید.')}});const faq=[[/سلام|درود/,'سلام و خوش آمدید! برای شروع گزینه ورود به بازی را انتخاب کنید.'],[/یادمان|شهید|شهدا/,'بخش یادمان در برنامه توسعه است و در نسخه ارسالی بازی پیاده‌سازی نشده است.'],[/پرداخت|حمایت|واریز/,'درگاه پرداخت متصل نیست؛ لطفاً وجهی واریز نکنید.'],[/بازی|اجرا|شروع/,'برای اجرای بازی گزینه ورود به بازی را انتخاب کنید.'],[/بخش|موضوع/,'بخش‌های معرفی‌شده: کشورها و شهرها، جانوران، پیامبران و فرزند خوب.']];$('#form').onsubmit=async e=>{e.preventDefault();let q=$('#question').value.trim();if(!q)return;let a=faq.find(x=>x[0].test(q))?.[1]||'برای این پرسش پاسخ آماده‌ای ندارم؛ لطفاً از راهنما استفاده کنید.';try{let r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:q})});if(r.ok){let d=await r.json();if(d.reply)a=d.reply}}catch(_){}$('#log').textContent='شما: '+q+'\nدستیار: '+a;$('#question').value=''};

// ── Payment UI ────────────────────────────────────────────────────────
const AMOUNTS = [10000, 25000, 50000, 100000];
const AMOUNT_LABELS = {
  10000: "۱۰٬۰۰۰ تومان",
  25000: "۲۵٬۰۰۰ تومان",
  50000: "۵۰٬۰۰۰ تومان",
  100000: "۱۰۰٬۰۰۰ تومان"
};

(function initPayment(){
  const grid = document.getElementById("amount-grid");
  const btn = document.getElementById("pay-btn");
  const statusEl = document.getElementById("pay-status");
  if (!grid || !btn || !statusEl) return;

  let selectedAmount = null;

  // Build amount buttons
  AMOUNTS.forEach(a => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = AMOUNT_LABELS[a];
    b.dataset.amount = a;
    b.setAttribute("aria-label", "مبلغ " + AMOUNT_LABELS[a]);
    b.style.cssText = "padding:10px 18px;border:2px solid var(--gold);border-radius:10px;background:#fff;font:inherit;font-weight:700;cursor:pointer;transition:all .15s";
    b.onclick = () => {
      // Deselect previous
      grid.querySelectorAll("button").forEach(x => {
        x.style.background = "#fff"; x.style.color = "#23372e";
      });
      // Select current
      b.style.background = "var(--gold)"; b.style.color = "#263326";
      selectedAmount = a;
      btn.disabled = false;
      btn.style.opacity = "1";
      btn.style.cursor = "pointer";
      statusEl.textContent = "";
    };
    grid.appendChild(b);
  });

  btn.onclick = async () => {
    if (!selectedAmount) return;
    btn.disabled = true;
    btn.textContent = "در حال انتقال…";
    statusEl.style.color = "#66766d";
    statusEl.textContent = "لطفاً صبر کنید…";

    const name = (document.getElementById("pay-name") || {}).value || "";
    const msg = (document.getElementById("pay-msg") || {}).value || "";

    try {
      const r = await fetch("/api/payment/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: selectedAmount, name: name.trim(), message: msg.trim() })
      });
      const d = await r.json();
      if (d.redirectUrl) {
        statusEl.textContent = "انتقال به درگاه پرداخت…";
        window.location.href = d.redirectUrl;
        return;
      }
      statusEl.style.color = "#b71c1c";
      statusEl.textContent = d.error || "خطا در برقراری ارتباط با درگاه.";
    } catch {
      statusEl.style.color = "#b71c1c";
      statusEl.textContent = "خطا در اتصال به سرور.";
    }
    btn.disabled = false;
    btn.textContent = "پرداخت حمایتی";
  };
})();
