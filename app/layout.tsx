import type { Metadata, Viewport } from 'next';
import './life-os.css';
import './globals.css';
import './adaptation.css';
export const metadata:Metadata={title:'Dung Life OS — Learning, habits and progress',description:'A personal space for learning, movement and better habits.',icons:{icon:'/favicon.svg'},appleWebApp:{capable:true,statusBarStyle:'black-translucent',title:'Dung Life OS'}};
export const viewport:Viewport={width:'device-width',initialScale:1,themeColor:'#0b1528',viewportFit:'cover'};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="en"><body>{children}</body></html>;}
