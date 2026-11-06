import {createClient} from '../../../../lib/supabase/server';
import {isConfigured,isOwner} from '../../../../lib/supabase/config';
import {createAiCooldown,handleAiPlan,handleAiStatus} from '../../../../lib/server/groq-planner';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=30;
const reserve=createAiCooldown();
async function authorize(){
 if(!isConfigured())return {error:'AI requires your configured, signed-in Dung Life account. The device-only demo uses the rules-based planner.',status:503};
 const db=await createClient(),{data:{user},error}=await db.auth.getUser();
 if(error||!user)return {error:'Sign in to Dung Life to use AI planning.',status:401};
 if(!isOwner(user.email))return {error:'This account does not own this tracker.',status:403};
 return {userId:user.id};
}
const dependencies={authorize,key:()=>process.env.GROQ_API_KEY,reserve};
export async function GET(){return handleAiStatus(dependencies);}
export async function POST(request:Request){return handleAiPlan(request,dependencies);}
