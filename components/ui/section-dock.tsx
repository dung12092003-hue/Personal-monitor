'use client';
// Adapted from Kokonut UI's Toolbar by Dorian Baffier (MIT), featured on 21st.dev.
// Source: https://github.com/kokonut-labs/kokonutui/blob/main/components/kokonutui/toolbar.tsx
// Retains the shared-layout selection plate; uses labelled navigation instead of a drawing canvas.
import {motion,useReducedMotion} from 'motion/react';
import {useId} from 'react';
export function SectionDock({label,items,value,onChange}:{label:string;items:readonly {view:string;label:string}[];value:string;onChange:(value:string)=>void}) {
 const id=useId();const reduced=useReducedMotion();
 return <nav className="section-dock" aria-label={label}>{items.map(item=><div className="dock-slot" key={item.view}>{value===item.view&&<motion.span aria-hidden="true" className="dock-plate" layoutId={id} transition={reduced?{duration:0}:{type:'spring',stiffness:420,damping:35}}/>}<button type="button" aria-current={value===item.view?'page':undefined} onClick={()=>onChange(item.view)}>{item.label}</button></div>)}</nav>;
}
