const COOKIE = "mm_admin_session";
const enc = new TextEncoder();
const b64 = (s) => btoa(String.fromCharCode(...new Uint8Array(s))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
async function sign(payload, secret) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
  return b64(await crypto.subtle.sign("HMAC", key, enc.encode(payload)));
}
async function validSession(request, env) {
  const raw = (request.headers.get("Cookie") || "").split(";").map(x=>x.trim()).find(x=>x.startsWith(COOKIE+"="))?.slice(COOKIE.length+1);
  if (!raw || !env.SESSION_SECRET) return false;
  const parts = raw.split("."); if(parts.length!==2) return false;
  const [payload, sig] = parts;
  if (await sign(payload, env.SESSION_SECRET) !== sig) return false;
  try { const data=JSON.parse(atob(payload.replace(/-/g,"+").replace(/_/g,"/"))); return data.exp>Date.now() && data.email===env.ADMIN_EMAIL; } catch { return false; }
}
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
async function api(request, env) {
  const url=new URL(request.url), path=url.pathname, method=request.method;
  if(path==="/api/login" && method==="POST") {
    const body=await request.json().catch(()=>({}));
    if(!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD || !env.SESSION_SECRET) return json({error:"Admin secrets are not configured in Cloudflare."},503);
    if(body.email!==env.ADMIN_EMAIL || body.password!==env.ADMIN_PASSWORD) return json({error:"Email or password is incorrect."},401);
    const payload=btoa(JSON.stringify({email:env.ADMIN_EMAIL,exp:Date.now()+8*60*60*1000})).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
    const sig=await sign(payload,env.SESSION_SECRET);
    return new Response(JSON.stringify({ok:true}),{headers:{"content-type":"application/json","cache-control":"no-store","set-cookie":`${COOKIE}=${payload}.${sig}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800`}});
  }
  if(path==="/api/logout" && method==="POST") return new Response(JSON.stringify({ok:true}),{headers:{"content-type":"application/json","set-cookie":`${COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`}});
  if(path==="/api/products" && method==="GET") {
    const {results=[]}=await env.DB.prepare("SELECT id,name,category,image,price,details FROM products ORDER BY id DESC").all();
    return json(results);
  }
  if(!await validSession(request,env)) return json({error:"Please log in again."},401);
  if(path==="/api/products" && method==="POST") {
    const p=await request.json();
    if(!p.name||!p.category||!p.image||!Number.isFinite(Number(p.price))) return json({error:"Name, category, image and valid price are required."},400);
    const r=await env.DB.prepare("INSERT INTO products(name,category,image,price,details) VALUES(?,?,?,?,?)").bind(p.name,p.category,p.image,Number(p.price),p.details||"").run();
    return json({ok:true,id:r.meta.last_row_id},201);
  }
  const match=path.match(/^\/api\/products\/(\d+)$/);
  if(match && method==="PUT") {
    const p=await request.json();
    if(!p.name||!p.category||!p.image||!Number.isFinite(Number(p.price))) return json({error:"Name, category, image and valid price are required."},400);
    await env.DB.prepare("UPDATE products SET name=?,category=?,image=?,price=?,details=? WHERE id=?").bind(p.name,p.category,p.image,Number(p.price),p.details||"",Number(match[1])).run();
    return json({ok:true});
  }
  if(match && method==="DELETE") { await env.DB.prepare("DELETE FROM products WHERE id=?").bind(Number(match[1])).run(); return json({ok:true}); }
  return json({error:"Not found"},404);
}
export default { async fetch(request,env) { const url=new URL(request.url); if(url.pathname.startsWith("/api/")) { try{return await api(request,env);}catch(e){return json({error:"Server error. Check D1 binding and table schema."},500);} } if(url.pathname==="/admin") return env.ASSETS.fetch(new Request(new URL("/admin.html",url),request)); return env.ASSETS.fetch(request); } };
