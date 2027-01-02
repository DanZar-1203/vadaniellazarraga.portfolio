// Visitor and download totals for the Dayboard landing page. Runs on Cloudflare Pages at /api/count.
// It keeps two running totals and nothing about the people themselves. Needs the D1 database bound as DB.
const KINDS=['visit','download'];
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function onRequest({request,env}){
  if(request.method!=='GET'&&request.method!=='POST')return reply({error:'Not allowed'},405);
  if(!env.DB)return reply({error:'Counter is not set up'},503);
  try{
    if(request.method==='POST'){
      if(request.headers.get('Origin')!==new URL(request.url).origin)return reply({error:'Not allowed'},403);
      const kind=new URL(request.url).searchParams.get('add');
      if(!KINDS.includes(kind))return reply({error:'Unknown counter'},400);
      await env.DB.prepare('INSERT INTO counts(name,n) VALUES(?1,1) ON CONFLICT(name) DO UPDATE SET n=n+1').bind(kind).run();
    }
    const{results}=await env.DB.prepare('SELECT name,n FROM counts').all(),n=Object.fromEntries(results.map(r=>[r.name,r.n]));
    return reply({visits:n.visit||0,downloads:n.download||0});
  }catch(e){return reply({error:'Counter is resting'},503)}
}
