import {NextResponse} from 'next/server';
import {authorize,bearer,channelOf,connectionStatus,startOAuth,candidatePages,selectMeta,connectWhatsapp,disconnect,inbox,reply,marketplace,suggest,SocialError} from '@/lib/server/social-integrations';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const json=(v:unknown,status=200)=>NextResponse.json(v,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req:Request){
 try{
  if(Number(req.headers.get('content-length')||0)>25000)return json({error:'Solicitação muito grande.'},413);
  const b=await req.json(),token=bearer(req),auth=await authorize(token,String(b.store||''));
  switch(b.action){
   case 'status':return json(await connectionStatus(auth));
   case 'authorize':{const r=startOAuth(auth,String(b.provider||''),token);const response=json({url:r.url});response.cookies.set('ultra_social_oauth',r.cookie,{httpOnly:true,secure:true,sameSite:'lax',path:'/api/integrations/callback',maxAge:600});return response}
   case 'pages':return json({pages:await candidatePages(auth)});
   case 'select':await selectMeta(auth,String(b.pageId||''),channelOf(b.channel));return json({ok:true});
   case 'whatsapp':await connectWhatsapp(auth);return json({ok:true});
   case 'disconnect':await disconnect(auth,channelOf(b.channel));return json({ok:true});
   case 'inbox':return json({threads:await inbox(auth,channelOf(b.channel))});
   case 'reply':await reply(auth,channelOf(b.channel),String(b.threadId||''),String(b.message||''));return json({ok:true});
   case 'marketplace':return json(await marketplace(auth));
   case 'suggest':return json({draft:await suggest(String(b.question||''),String(b.context||''))});
   default:return json({error:'Operação inválida.'},400);
  }
 }catch(e){return json({error:e instanceof SocialError?e.message:'Não foi possível concluir a operação. Tente novamente.'},e instanceof SocialError?e.status:500)}
}
