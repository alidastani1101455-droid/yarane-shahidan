
// چهار ربات تحلیلی قاعده‌محور (بدون ادعای اتصال خارجی)
function classify(text=''){
  const t=text;
  const cats=[];
  if(/شهید|شهدا|یادمان|وصیت|خاطره/.test(t)) cats.push('پیشنهاد شهید / یادمان');
  if(/سخته|مشکل|نمیاد|باز نشد|خطا|گیر/.test(t)) cats.push('مشکل فنی');
  if(/سوال|پرسش|مرحله|بازی سخت|آسونه|امتیاز/.test(t)) cats.push('بازی و سوالات');
  if(/پیشنهاد|کاش|بهتره|اضافه کنید/.test(t)) cats.push('پیشنهاد بهبود');
  if(/ممنون|عالی|خوب|دوست دارم/.test(t)) cats.push('بازخورد مثبت');
  return cats.length?cats:['نظر عمومی'];
}
function priority(text='',type=''){
  if(/شهید|مشکل|خطا/.test(text+type)) return 'بالا';
  if(/پیشنهاد/.test(text+type)) return 'متوسط';
  return 'عادی';
}
function extractLessons(text=''){
  const lessons=[];
  if(/صبر|تحمل/.test(text)) lessons.push('صبر و استقامت');
  if(/احترام|مادر|پدر|والدین/.test(text)) lessons.push('احترام به والدین');
  if(/کمک|دستگیری|یاری/.test(text)) lessons.push('کمک به دیگران');
  if(/مطالعه|درس|دانش|کتاب/.test(text)) lessons.push('علم‌آموزی و تلاش علمی');
  if(/نماز|عبادت|مسجد|قرآن/.test(text)) lessons.push('معنویت و عبادت');
  return lessons;
}
function sourceCheck(sources=''){
  if(!sources.trim()) return {level:'نیازمند منبع',note:'برای انتشار در نسخه بعد، منبع معتبر لازم است.'};
  if(/https?:\/\//.test(sources)) return {level:'قابل بررسی',note:'لینک دریافت شد؛ انتشار پس از بررسی انسانی.'};
  return {level:'بررسی دستی',note:'نام منبع دریافت شد؛ تاریخچه/مأخذ باید بررسی شود.'};
}
function autoReply(type=''){
  if(type.includes('مشکل فنی')) return 'بازخورد فنی شما ثبت شد. برای بررسی سریع‌تر، دستگاه و مرورگرتان را در متن بعدی بنویسید.';
  if(type.includes('یادمان')||type.includes('شهید')) return 'پیشنهاد شما برای یادمان شهدا ثبت شد و پس از بررسی منبع، برای نسخه‌های بعدی استفاده می‌شود.';
  if(type.includes('مثبت')) return 'ممنون از محبت شما! نظرتان به تیم هم‌سنگران آسمان رسید.';
  return 'نظر شما ثبت شد و در به‌روزرسانی‌های بعدی بررسی می‌شود.';
}
function analyzeFeedback(fb={}){
  const text=[fb.name,fb.message,fb.martyrName,fb.martyrInfo,fb.story].filter(Boolean).join(' ');
  const categories=classify(text);
  return {categories, priority:priority(text,categories.join(' ')), lessons:extractLessons(text), sourceStatus:sourceCheck(fb.sources||''), suggestedReply:autoReply(categories[0])};
}
function summarize(list=[]){
  const by={}; list.forEach(x=>(x.analysis?.categories||[]).forEach(c=>by[c]=(by[c]||0)+1));
  return {total:list.length, byCategory:by, pendingReview:list.filter(x=>x.status==='pending').length};
}
module.exports={analyzeFeedback,summarize,classify};
