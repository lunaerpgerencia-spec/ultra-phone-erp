import type {MetadataRoute} from 'next';
export default function manifest():MetadataRoute.Manifest {
 return {name:'Ultra Phone · PDV offline',short_name:'Ultra PDV',start_url:'/offline',scope:'/offline',display:'standalone',background_color:'#102748',theme_color:'#102748',lang:'pt-BR',icons:[{src:'/offline-192.png',sizes:'192x192',type:'image/png',purpose:'any'},{src:'/offline-512.png',sizes:'512x512',type:'image/png',purpose:'any'}]};
}
