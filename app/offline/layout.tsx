import type {Metadata} from 'next';
export const metadata:Metadata={title:'Ultra Phone · PDV offline',manifest:'/manifest.webmanifest',appleWebApp:{capable:true,title:'Ultra PDV'}};
export default function OfflineLayout({children}:{children:React.ReactNode}){return children}
