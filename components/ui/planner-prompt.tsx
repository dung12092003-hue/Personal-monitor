'use client';
// Adapted from Beautiful UI's PromptBar, Copyright (c) 2026 Shane Levine, MIT.
// Source: https://github.com/slev12397/beautiful-ui/blob/main/components/primitives/PromptBar.tsx
// The source's demo menus, simulated dictation, and shader are omitted.
import {useId,useLayoutEffect,useRef} from 'react';
import {ArrowUp,Sparkles} from 'lucide-react';
export function PlannerPrompt({value,onChange,onSend,disabled,loading}:{value:string;onChange:(value:string)=>void;onSend:()=>void;disabled:boolean;loading:boolean}) {
 const id=useId();const input=useRef<HTMLTextAreaElement>(null);
 useLayoutEffect(()=>{if(input.current){input.current.style.height='auto';input.current.style.height=Math.min(160,input.current.scrollHeight)+'px';}},[value]);
 return <div className="beautiful-prompt"><label htmlFor={id}>Instructions for the listed tasks</label><textarea id={id} ref={input} rows={2} maxLength={1000} value={value} disabled={loading} onChange={e=>onChange(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.nativeEvent.isComposing&&!disabled){e.preventDefault();onSend();}}} placeholder="Study before lunch, group my errands, and leave the evening free."/><div className="prompt-controls"><span><Sparkles size={14}/> Groq <small>· {value.length}/1000</small></span><button type="button" aria-label="Plan with AI" disabled={disabled} onClick={onSend}>{loading?'Planning…':'Plan with AI'}<ArrowUp size={16}/></button></div></div>;
}
