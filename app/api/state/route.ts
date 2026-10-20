import { getChatGPTUser } from '../../chatgpt-auth';
import { getDb } from '../../../db';
import { trackerStates } from '../../../db/schema';
import { and, eq } from 'drizzle-orm';
import { stateSchema } from '../../../lib/model';
import { z } from 'zod';
export const dynamic = 'force-dynamic';
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(){
 const user=await getChatGPTUser(); if(!user)return json({error:'Sign in to access your tracker.'},401);
 try {const row=await getDb().select().from(trackerStates).where(eq(trackerStates.userId,user.userId)).get();return json({state:row?stateSchema.parse(JSON.parse(row.body)):null,revision:row?.revision??0});}
 catch{return json({error:'Your saved data could not be loaded. Please retry.'},503);}
}
export async function PUT(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'Sign in again to save.'},401);
 const origin=request.headers.get('origin');if(origin&&origin!==new URL(request.url).origin)return json({error:'Invalid origin'},403);
 try {
 const raw=await request.text();if(raw.length>4000000)return json({error:'Tracker is too large. Export a backup.'},413);
 let body;try{body=JSON.parse(raw);}catch{return json({error:'Invalid JSON request.'},400);}
 if(!body?.state?.study || !body?.state?.life)return json({error:'A newer tracker version is available. Reload the page before saving.'},409);
 const parsed=z.object({state:stateSchema,revision:z.number().int().min(0)}).safeParse(body);
 if(!parsed.success)return json({error:'Please check the values and try again.'},400);
 const {state,revision}=parsed.data;const db=getDb();
 const values={body:JSON.stringify(state),revision:revision+1,updatedAt:new Date().toISOString()};
 if(revision===0){const rows=await db.insert(trackerStates).values({userId:user.userId,...values}).onConflictDoNothing().returning();if(!rows.length)return json({error:'Another device saved changes. Refresh, then retry your change.'},409);}
 else {const rows=await db.update(trackerStates).set(values).where(and(eq(trackerStates.userId,user.userId),eq(trackerStates.revision,revision))).returning();if(!rows.length)return json({error:'Another device saved changes. Refresh, then retry your change.'},409);}
 return json({revision:revision+1});
 }catch{return json({error:'Could not save. Your last saved data is safe; please retry.'},503);}
}
