'use client';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {Command} from 'cmdk';
import * as Dialog from '@radix-ui/react-dialog';
import {Drawer} from 'vaul';
import {Tooltip} from '@base-ui/react/tooltip';
import {Search,ArrowUpRight,Plus,Timer,Settings,Menu,X,Leaf} from 'lucide-react';
import {workspaces} from '../lib/workspaces';
import {Button} from './ui/button';

export function Hint({label,children}:{label:string;children:ReactNode}) {
 return <Tooltip.Provider><Tooltip.Root><Tooltip.Trigger render={<span className="hint-trigger"/>}>{children}</Tooltip.Trigger><Tooltip.Portal><Tooltip.Positioner sideOffset={8}><Tooltip.Popup className="studio-tooltip">{label}</Tooltip.Popup></Tooltip.Positioner></Tooltip.Portal></Tooltip.Root></Tooltip.Provider>;
}
export function WorkspaceSearch({navigate,log,settings}:{navigate:(view:string)=>void;log:()=>void;settings:()=>void}) {
 const [open,setOpen]=useState(false);
 const trigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setOpen(x=>!x);}};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);},[]);
 function act(fn:()=>void){setOpen(false);requestAnimationFrame(fn);}
 return <><button ref={trigger} className="studio-search" onClick={()=>setOpen(true)}><Search size={16}/><span>Find your next step</span><kbd>⌘ / Ctrl K</kbd></button><Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Portal><Dialog.Overlay className="studio-overlay"/><Dialog.Content className="studio-command" onCloseAutoFocus={e=>{e.preventDefault();trigger.current?.focus();}}><Dialog.Title className="td-sr-only">Search your workspace</Dialog.Title><Dialog.Description className="td-sr-only">Find a page or take a quick action.</Dialog.Description><Command label="Workspace search"><div className="command-input"><Search size={20}/><Command.Input autoFocus placeholder="Where would you like to go?"/><Dialog.Close aria-label="Close search"><X size={18}/></Dialog.Close></div><Command.List><Command.Empty>No matches. Try “habits”, “study”, or “planner”.</Command.Empty><Command.Group heading="Quick actions"><Command.Item onSelect={()=>act(log)}><Plus size={17}/>Log practice<kbd>Action</kbd></Command.Item><Command.Item onSelect={()=>act(()=>navigate('Focus'))}><Timer size={17}/>Start a focus session</Command.Item><Command.Item onSelect={()=>act(settings)}><Settings size={17}/>Settings & targets</Command.Item></Command.Group><Command.Group heading="Your spaces">{workspaces.flatMap(w=>w.sections.map(s=><Command.Item key={s.view} keywords={[w.label,w.description]} onSelect={()=>act(()=>navigate(s.view))}><ArrowUpRight size={17}/>{s.label}<span>{w.label}</span></Command.Item>))}<Command.Item onSelect={()=>act(()=>navigate('Tasks & notes'))}>Tasks & notes</Command.Item><Command.Item onSelect={()=>act(()=>navigate('Weekly review'))}>Weekly review</Command.Item></Command.Group></Command.List><div className="command-help">↑ ↓ to explore <span>↵ to open · esc to close</span></div></Command></Dialog.Content></Dialog.Portal></Dialog.Root></>;
}
export function MobileNavigation({view,navigate,settings}:{view:string;navigate:(view:string)=>void;settings:()=>void}) {
 const [open,setOpen]=useState(false);
 return <Drawer.Root open={open} onOpenChange={setOpen}><Drawer.Trigger asChild><button className="studio-mobile-menu icon-button" aria-label="Open navigation"><Menu size={21}/></button></Drawer.Trigger><Drawer.Portal><Drawer.Overlay className="studio-overlay"/><Drawer.Content className="studio-drawer"><div className="drawer-handle"/><Drawer.Title><Leaf size={22}/> Your space</Drawer.Title><Drawer.Description>Make room for what matters today.</Drawer.Description><nav aria-label="Mobile workspace navigation">{workspaces.map(w=><div key={w.id}><h3>{w.label}</h3>{w.sections.map(s=><Button key={s.view} variant="ghost" aria-current={view===s.view?'page':undefined} onClick={()=>{setOpen(false);navigate(s.view);}}>{s.label}<ArrowUpRight size={16}/></Button>)}</div>)}</nav><Button variant="outline" onClick={()=>{setOpen(false);settings();}}><Settings size={17}/>Settings & targets</Button><Drawer.Close className="drawer-dismiss" aria-label="Close navigation"><X size={20}/></Drawer.Close></Drawer.Content></Drawer.Portal></Drawer.Root>;
}
