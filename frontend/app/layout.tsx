import './globals.css';
import type {Metadata} from 'next';
export const metadata:Metadata={title:'ReliefSync | Disaster Operations Center',description:'AI-powered real-time disaster response and resource coordination'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
