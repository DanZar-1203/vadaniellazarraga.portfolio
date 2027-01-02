// Testimonials for the Dayboard landing page. Runs on Cloudflare Pages at /api/testimonials.
// GET lists what people sent (newest first). POST adds one. Needs the D1 database bound as DB.
// To take one down: in the Cloudflare dashboard open D1 > dayboard > Console and run
//   UPDATE testimonials SET hidden=1 WHERE id=<the id>;
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const clean=(s,max)=>String(s||'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\r\n?/g,'\n').replace(/\n{3,}/g,'\n\n').trim().slice(0,max);
async function hash(s){const d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('dayboard|'+s));return [...new Uint8Array(d)].slice(0,12).map(b=>b.toString(16).padStart(2,'0')).join('')}
export async function onRequest({request,env}){
  if(!env.DB)return reply({error:'Testimonials are not set up'},503);
  try{
    if(request.method==='GET'){
      const{results}=await env.DB.prepare('SELECT id,name,body,rating,created FROM testimonials WHERE hidden=0 ORDER BY created DESC LIMIT 300').all();
      return reply({items:results});
    }
    if(request.method!=='POST')return reply({error:'Not allowed'},405);
    if(request.headers.get('Origin')!==new URL(request.url).origin)return reply({error:'Not allowed'},403);
    const d=await request.json().catch(()=>null);
    if(!d||typeof d!=='object')return reply({error:'Send your words as a form.'},400);
    if(d.website)return reply({ok:true});                     // a bot filled the hidden field
    const name=clean(d.name,40),body=clean(d.body,500),rating=Number.isInteger(d.rating)&&d.rating>=1&&d.rating<=5?d.rating:null;
    if(body.length<10)return reply({error:'Please write at least a sentence about your experience.'},400);
    if(/(https?:\/\/|www\.|\.(com|net|org|xyz|ru|io)\b)/i.test(body+' '+name))return reply({error:'Please leave out links.'},400);
    const ip=await hash(request.headers.get('CF-Connecting-IP')||'unknown'),now=Date.now();
    const recent=await env.DB.prepare('SELECT COUNT(*) AS n FROM testimonials WHERE ip=?1 AND created>?2').bind(ip,now-864e5).first();
    if(recent&&recent.n>=3)return reply({error:'Thanks! You can share again tomorrow.'},429);
    const r=await env.DB.prepare('INSERT INTO testimonials(name,body,rating,created,ip) VALUES(?1,?2,?3,?4,?5) RETURNING id,name,body,rating,created').bind(name,body,rating,now,ip).first();
    return reply({ok:true,item:r},201);
  }catch(e){return reply({error:'Testimonials are resting. Please try again later.'},503)}
}
