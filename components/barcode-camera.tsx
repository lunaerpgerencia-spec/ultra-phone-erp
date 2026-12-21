'use client';
import {useEffect,useRef,useState} from 'react';
type Detector={detect:(source:HTMLVideoElement)=>Promise<{rawValue:string}[]>};
type DetectorCtor=new (options:{formats:string[]})=>Detector;
export function BarcodeCamera({onCode}:{onCode:(code:string)=>void}){
 const [open,setOpen]=useState(false),[error,setError]=useState(''),video=useRef<HTMLVideoElement>(null),callback=useRef(onCode);
 useEffect(()=>{callback.current=onCode},[onCode]);
 useEffect(()=>{if(!open)return;let stopped=false,stream:MediaStream|undefined,frame=0;const close=()=>{stopped=true;cancelAnimationFrame(frame);stream?.getTracks().forEach(t=>t.stop())};
  void(async()=>{try{
   const C=(window as unknown as {BarcodeDetector?:DetectorCtor}).BarcodeDetector;
   if(!C||!navigator.mediaDevices?.getUserMedia)throw Error('Este navegador não oferece leitura por câmera. Digite o código ou use o leitor USB/Bluetooth.');
   const detector=new C({formats:['ean_13','ean_8','upc_a','upc_e','code_128','code_39','qr_code','itf']});
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
   if(stopped){stream.getTracks().forEach(t=>t.stop());return}
   if(!video.current)throw Error('Câmera indisponível.');
   video.current.srcObject=stream;await video.current.play();
   let last=0;
   const scan=async(timestamp:number)=>{if(stopped)return;try{if(timestamp-last>180&&video.current?.readyState&&video.current.readyState>=2){last=timestamp;const codes=await detector.detect(video.current);if(stopped)return;const code=codes[0]?.rawValue?.trim();if(code){close();setOpen(false);callback.current(code);return}}frame=requestAnimationFrame(scan)}catch{close();setOpen(false);setError('Não foi possível ler o código. Utilize o leitor ou digite manualmente.')}};
   frame=requestAnimationFrame(scan);
  }catch(e){if(!stopped){close();setOpen(false);setError((e as Error).message||'Não foi possível abrir a câmera.')}}})();
  return close;
 },[open]);
 return <div className="camera-wrap"><div className="operations-actions"><button type="button" className="btn secondary" onClick={()=>{setError('');setOpen(v=>!v)}}>{open?'Fechar câmera':'Ler código pela câmera'}</button></div>{open&&<><video ref={video} className="camera-preview" autoPlay playsInline muted/><small>Aponte a câmera para o código de barras.</small></>}{error&&<p role="alert">{error}</p>}</div>
}
