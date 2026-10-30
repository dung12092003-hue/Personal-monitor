'use client';
import {useState} from 'react';
import {Check,Download,FileText,Upload} from 'lucide-react';
import type {State} from '../lib/model';
import {reviewCV,type CV} from '../lib/cv';
import {extractCV} from '../lib/cv-upload';

export default function CVPanel({state,busy,change}:{state:State;busy:boolean;change:(fn:(s:State)=>void)=>Promise<boolean>}){
 const [draft,setDraft]=useState<CV>(()=>structuredClone(state.cv)),[reading,setReading]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[review,setReview]=useState(()=>!!state.cv.text);
 const advice=reviewCV(state.cv.text,state.cv.jobDescription);
 const dirty=JSON.stringify(draft)!==JSON.stringify(state.cv);
 const disabled=busy||reading;
 const update=(key:'text'|'targetRole'|'jobDescription'|'notes',value:string)=>{setDraft(d=>({...d,[key]:value}));setNotice('');};
 async function upload(file?:File){
  if(!file)return;setError('');setNotice('');setReading(true);
  try{const parsed=await extractCV(file);setDraft(d=>({...d,...parsed}));setReview(false);setNotice('CV read successfully. Check the extracted text, then save it.');}
  catch(e){setError((e as Error).message||'Could not read this CV. Try a text-based PDF, DOCX or TXT file, or paste the text.');}
  finally{setReading(false);}
 }
 function download(){const d=state.cv.document;if(!d)return;const binary=atob(d.data),bytes=Uint8Array.from(binary,c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:d.type}));const a=document.createElement('a');a.href=url;a.download=d.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <div className="cv-workspace"><section className="card cv-intro"><span className="eyebrow">THE NEXT CHAPTER</span><h2>Make your experience count.</h2><p>Keep your CV here, tailor it to a role, and find useful next edits.</p><div className="cv-upload"><Upload size={26}/><div><strong>{reading?'Reading your CV…':draft.document?.name||'Bring your CV'}</strong><p>PDF, DOCX or TXT · up to 1 MB · selectable text required</p></div><label className={'secondary file-button '+(disabled?'disabled':'')}><input aria-label="Upload CV" type="file" accept=".pdf,.docx,.txt" disabled={disabled} onChange={e=>{const file=e.target.files?.[0];e.target.value='';void upload(file);}}/>{draft.document?'Replace file':'Choose file'}</label></div><p className="hint">Your file is read in this browser. Saving keeps the original and its extracted text in your private tracker account.</p>{state.cv.document&&<button className="text-link" type="button" onClick={download}><Download size={16}/> Download saved CV</button>}</section>
 {error&&<div className="error" role="alert">{error}</div>}{notice&&<p className="workspace-notice" role="status">{notice}</p>}
 <form className="card cv-editor" onSubmit={async e=>{e.preventDefault();setError('');if(await change(s=>{s.cv=structuredClone(draft);})){setNotice('CV details saved. Your suggestions are ready below.');setReview(true);}}}><div className="section-head"><div><h2>Your CV details</h2><p>{dirty?'You have unsaved changes.':'Saved details are ready to review.'}</p></div><FileText size={22}/></div><fieldset className="form-fields" disabled={disabled}>
 <label className="field"><span>Target role</span><input value={draft.targetRole} onChange={e=>update('targetRole',e.target.value)} maxLength={200} placeholder="For example, Junior GIS analyst"/></label>
 <label className="field"><span>CV text</span><textarea value={draft.text} onChange={e=>update('text',e.target.value)} rows={12} maxLength={60000} placeholder="Upload your CV above, or paste your education, experience, projects and skills here."/></label>
 <label className="field"><span>Job description · optional</span><textarea value={draft.jobDescription} onChange={e=>update('jobDescription',e.target.value)} rows={5} maxLength={20000} placeholder="Paste the role’s requirements to compare them with your CV."/></label>
 <label className="field"><span>My improvement notes</span><textarea value={draft.notes} onChange={e=>update('notes',e.target.value)} rows={3} maxLength={10000} placeholder="Keep track of the changes you want to make."/></label>
 <div className="button-row"><button className="primary"><Check size={16}/> Save & review CV</button>{dirty&&<button type="button" className="secondary" onClick={()=>{setDraft(structuredClone(state.cv));setNotice('Draft reset to your saved CV.');setReview(!!state.cv.text);}}>Discard unsaved changes</button>}</div>
 </fieldset></form>
 {review&&<section className="card cv-feedback"><div className="section-head"><div><span className="eyebrow">YOUR NEXT EDITS</span><h2>{state.cv.targetRole?'Prepare for '+state.cv.targetRole:'Suggestions for your CV'}</h2><p>Automatic text checks, not an AI or recruiter assessment. Document layout and factual accuracy need your review.</p></div></div>{dirty&&<p className="workspace-notice">These suggestions use your saved CV. Save again to review your changes.</p>}{advice.length?<div className="advice-list">{advice.map((a,i)=><article className={'advice '+a.kind} key={a.title}><span>{a.kind==='good'?<Check size={16}/>:String(i+1).padStart(2,'0')}</span><div><h3>{a.title}</h3><p>{a.detail}</p></div></article>)}</div>:<p>Add your CV text to receive suggestions.</p>}</section>}
 </div>;
}
