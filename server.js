// سرور استاتیک ساده Node — فایل بازی را حتی اگر یک پوشه اضافه داشته باشد پیدا می‌کند
const http=require('http'),fs=require('fs'),path=require('path');
const root=__dirname, PORT=process.env.PORT||10000;
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon'};
const HOME=`<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>یاران شهیدان</title><style>body{font-family:Tahoma,sans-serif;background:#eaf2ea;color:#0b4938;text-align:center;padding:40px 16px}.c{background:#fffdf4;border:2px solid #c9a45c;border-radius:20px;max-width:520px;margin:auto;padding:28px}a{display:block;margin:12px 0;padding:15px;border-radius:14px;text-decoration:none;font-weight:bold}.p{background:#0b4938;color:#fff}.s{background:#f5f0df;color:#0b4938;border:1px solid #c9a45c}</style></head><body><div class="c"><h2>۞ یاران شهیدان ۞</h2><a class="p" href="/game/yarane-shahidan-map.html">🗺️ نقشه راه یاران شهیدان</a><a class="s" href="/game/hamrah_danaa.html">🎮 بازی همراه دانا</a></div></body></html>`;
// جستجوی فایل در عمق تا ۳ پوشه (برای وقتی پوشه اضافه وجود دارد)
function findFile(targetName,dir,depth,out){
  if(depth<0||out)return out;
  let items=[]; try{items=fs.readdirSync(dir,{withFileTypes:true})}catch{return out}
  for(const e of items){
    const p=path.join(dir,e.name);
    if(e.isFile()&&e.name===targetName)return p;
    if(e.isDirectory()&&e.name!=='node_modules'&&e.name!=='.git'){const r=findFile(targetName,p,depth-1,out);if(r)return r;}
  } return out;
}
function sendFile(res,p){
  fs.readFile(p,(e,data)=>{ if(e){res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'});return res.end('<h2 style="font-family:Tahoma;text-align:center">404</h2>');}
    res.writeHead(200,{'Content-Type':MIME[path.extname(p).toLowerCase()]||'application/octet-stream'});res.end(data);});
}
http.createServer((req,res)=>{
  let urlPath; try{urlPath=decodeURIComponent(new URL(req.url,'http://x').pathname)}catch{res.writeHead(400);return res.end();}
  if(urlPath==='/'||urlPath===''){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(HOME);}
  const direct=path.join(root,urlPath);
  if(direct.startsWith(root)&&fs.existsSync(direct)&&fs.statSync(direct).isFile())return sendFile(res,direct);
  if(direct.startsWith(root)&&fs.existsSync(direct)&&fs.statSync(direct).isDirectory()){const idx=path.join(direct,'index.html');if(fs.existsSync(idx))return sendFile(res,idx);}
  // فال‌بک: پیدا کردن بر اساس نام فایل در هر عمقی
  const base=path.basename(urlPath);
  const found=findFile(base,root,3,null);
  if(found){console.log('Found nested file for',urlPath,'->',path.relative(root,found));return sendFile(res,found);}
  res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'});
  res.end('<h2 style="font-family:Tahoma;text-align:center">404 — فایل پیدا نشد</h2><p style="text-align:center;font-family:Tahoma">در ریشه ریپو باید باشد: server.js ، package.json و پوشه game/</p>');
}).listen(PORT,()=>{
  console.log('Server running on port',PORT);
  try{console.log('Root contents:',fs.readdirSync(root).join(', '));
      console.log('game contents:',fs.existsSync(path.join(root,'game'))?fs.readdirSync(path.join(root,'game')).join(', '):'(پوشه game در ریشه نیست!)');}catch(e){}
});
