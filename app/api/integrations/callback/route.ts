import {NextRequest,NextResponse} from 'next/server';
import {finishOAuth,unseal,safeEqual,ORIGIN,type OAuthState} from '@/lib/server/social-integrations';
export const runtime='nodejs';
export async function GET(req:NextRequest){
 let success=false;
 try{const box=req.cookies.get('ultra_social_oauth')?.value||'',state=req.nextUrl.searchParams.get('state')||'',code=req.nextUrl.searchParams.get('code')||'';
 const saved=unseal<OAuthState>(box,'oauth-state');
 if(saved.expires<Date.now()||!safeEqual(saved.state,state)||!code||code.length>2048)throw Error();
 await finishOAuth(saved,code);success=true;
 }catch{/* never expose provider codes, tokens, or callback details in the URL */}
 const response=NextResponse.redirect(ORIGIN+'/?integracoes='+(success?'autorizado':'falhou'));
 response.cookies.set('ultra_social_oauth','',{httpOnly:true,secure:true,sameSite:'lax',path:'/api/integrations/callback',maxAge:0});response.headers.set('Cache-Control','no-store');response.headers.set('Referrer-Policy','no-referrer');return response;
}
