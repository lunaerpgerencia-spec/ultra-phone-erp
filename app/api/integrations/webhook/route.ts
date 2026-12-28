import {safeEqual,whatsappWebhook,SocialError} from '@/lib/server/social-integrations';
export const runtime='nodejs';
export async function GET(req:Request){
 const p=new URL(req.url).searchParams,token=process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN||'';
 if(token&&p.get('hub.mode')==='subscribe'&&safeEqual(token,p.get('hub.verify_token')||''))return new Response(p.get('hub.challenge')||'');
 return new Response('Forbidden',{status:403});
}
export async function POST(req:Request){
 try{if(Number(req.headers.get('content-length')||0)>1024*1024)return new Response('Too large',{status:413});const raw=await req.text();if(raw.length>1024*1024)return new Response('Too large',{status:413});await whatsappWebhook(raw,req.headers.get('x-hub-signature-256')||'');return new Response('OK')}catch(e){return new Response('Webhook não processado',{status:e instanceof SocialError?e.status:500})}
}
