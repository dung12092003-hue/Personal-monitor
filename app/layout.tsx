import type { Metadata, Viewport } from 'next';
import './component-utilities.css';
import './life-os.css';
import './globals.css';
import './adaptation.css';
import './upgrade.css';
import './pixel-world.css';
import './sleep.css';
import './day-planner.css';
import './calm-workspace.css';
import './today-dashboard.css';
import './workspace-navigation.css';
import './studio.css';
export const metadata:Metadata={title:'Dung Life OS — Learning, habits and progress',description:'A personal space for learning, movement and better habits.',icons:{icon:'/favicon.svg',apple:'/apple-touch-icon.png'},manifest:'/manifest.webmanifest',appleWebApp:{capable:true,statusBarStyle:'black-translucent',title:'Dung Life OS'}};
export const viewport:Viewport={width:'device-width',initialScale:1,themeColor:'#f6f7f2',viewportFit:'cover'};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="en"><body>{children}</body></html>;}


