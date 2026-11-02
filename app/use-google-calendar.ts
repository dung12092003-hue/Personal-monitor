'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {GOOGLE_CALENDAR_SCOPES,validGoogleClientId} from '../lib/google-calendar';

type TokenResponse={access_token?:string;expires_in?:number|string;scope?:string;error?:string};
type GoogleOAuth={
 initTokenClient:(options:{client_id:string;scope:string;include_granted_scopes:boolean;callback:(response:TokenResponse)=>void;error_callback:(error:{type:string})=>void})=>{requestAccessToken:(options:{prompt:string})=>void};
 hasGrantedAllScopes:(response:TokenResponse,...scopes:string[])=>boolean;
 revoke:(token:string,callback:(response:{successful:boolean})=>void)=>void;
};
declare global{interface Window{google?:{accounts:{oauth2:GoogleOAuth}}}}
let library:Promise<GoogleOAuth>|null=null;
function loadGoogleIdentity():Promise<GoogleOAuth>{
 if(window.google?.accounts.oauth2)return Promise.resolve(window.google.accounts.oauth2);
 if(library)return library;
 library=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.defer=true;
  const timeout=setTimeout(fail,15000);
  function fail(){clearTimeout(timeout);script.remove();library=null;reject(new Error('Google sign-in could not load. Check your connection or browser blocker, then retry.'));}
  script.onerror=fail;script.onload=()=>{clearTimeout(timeout);if(window.google?.accounts.oauth2)resolve(window.google.accounts.oauth2);else fail();};document.head.appendChild(script);
 });
 return library;
}
type Grant={token:string;expiresAt:number;clientId:string};
/** Kept in the Tracker component's memory only, never in account state/backups/storage. */
export function useGoogleCalendar(){
 const [ready,setReady]=useState(false),[connecting,setConnecting]=useState(false),[grant,setGrant]=useState<Grant|null>(null),[message,setMessage]=useState('');
 const attempt=useRef(0),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;attempt.current++;};},[]);
 const prepare=useCallback(async()=>{try{await loadGoogleIdentity();if(mounted.current){setReady(true);setMessage('');}}catch(e){if(mounted.current)setMessage((e as Error).message);}},[]);
 const clear=useCallback((message='')=>{attempt.current++;setGrant(null);setConnecting(false);setMessage(message);},[]);
 useEffect(()=>{if(!grant)return;const timeout=setTimeout(()=>clear('Your Google session has expired. Connect again to view your calendar.'),Math.max(0,grant.expiresAt-Date.now()));return()=>clearTimeout(timeout);},[grant,clear]);
 function connect(clientId:string){
  if(!validGoogleClientId(clientId)){setMessage('Save your Google OAuth client ID in connection setup first.');return;}
  const oauth=window.google?.accounts.oauth2;if(!oauth){setMessage('Google sign-in is still loading. Retry loading it below.');return;}
  const request=++attempt.current;setMessage('');setConnecting(true);
  try{const client=oauth.initTokenClient({client_id:clientId,scope:GOOGLE_CALENDAR_SCOPES.join(' '),include_granted_scopes:false,
   callback:response=>{
    if(!mounted.current||request!==attempt.current)return;setConnecting(false);
    if(response.error||!response.access_token){setMessage('Google access was not granted. You can connect again whenever you are ready.');return;}
    if(!oauth.hasGrantedAllScopes(response,...GOOGLE_CALENDAR_SCOPES)){setMessage('Allow both calendar-list and event read access to show your calendars.');return;}
    const seconds=Number(response.expires_in);if(!Number.isFinite(seconds)||seconds<=0){setMessage('Google returned an expired session. Please connect again.');return;}
    setGrant({token:response.access_token,expiresAt:Date.now()+seconds*1000,clientId});
   },error_callback:error=>{if(!mounted.current||request!==attempt.current)return;setConnecting(false);setMessage(error.type==='popup_closed'?'Google sign-in was closed. No calendar was connected.':'Allow pop-up windows for this site, then connect again.');}
  });client.requestAccessToken({prompt:'select_account'});}catch{setConnecting(false);setMessage('Google sign-in could not start. Check connection setup, then try again.');}
 }
 function disconnect(){
  const token=grant?.token;clear('Disconnected from Google Calendar.');
  if(token&&window.google?.accounts.oauth2){try{window.google.accounts.oauth2.revoke(token,response=>{if(!response.successful&&mounted.current)setMessage('Disconnected here. To also remove Google’s permission, visit your Google Account → Third-party connections.');});}catch{setMessage('Disconnected here. To also remove Google’s permission, visit your Google Account → Third-party connections.');}}
 }
 return {ready,connecting,grant,message,prepare,connect,disconnect,clear};
}
export type GoogleCalendarConnection=ReturnType<typeof useGoogleCalendar>;
