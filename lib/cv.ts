import { z } from 'zod';

export const MAX_CV_BYTES = 1_000_000;
export const cvSchema = z.object({
  text: z.string().max(60000), targetRole: z.string().max(200), jobDescription: z.string().max(20000),
  notes: z.string().max(10000),
  document: z.object({name:z.string().max(255),type:z.enum(['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','text/plain']),data:z.string().max(1_334_000).regex(/^[A-Za-z0-9+/]*={0,2}$/),uploaded:z.string().datetime()}).nullable(),
});
export type CV = z.infer<typeof cvSchema>;
export const createCV = (): CV => ({ text:'',targetRole:'',jobDescription:'',notes:'',document:null });
export type CVAdvice = { title:string; detail:string; kind:'improve'|'good' };
const stopWords = new Set('about after again also and are because been being between both can candidate company could description does each employment for from further have here into its job join just more most must not our out over role should skills some such team than that the their them then there these they this those through under very was well were what when where which while who will with work would you your years experience required requirements responsibilities including using ability strong good excellent preferred relevant based looking help'.split(' '));
export function reviewCV(text:string,jobDescription:string):CVAdvice[] {
  if(!text.trim()) return [];
  const result:CVAdvice[]=[];
  const add=(title:string,detail:string,good=false)=>result.push({title,detail,kind:good?'good':'improve'});
  const words=text.trim().split(/\s+/).length;
  if(words<150)add('Add more evidence',`The extracted CV contains ${words} words. Add education, relevant projects, tools and concrete responsibilities. If the upload lost text, correct it before reviewing.`);
  if(words>900)add('Tighten the wording',`There are ${words} words in the extracted text. Remove repetition and prioritise evidence relevant to your target role; inspect the actual document’s page count separately.`);
  for(const [label,pattern,hint] of [
    ['Education',/education|qualification|university|degree|koulutus/i,'Include your degree, institution, dates and relevant coursework.'],
    ['Experience or projects',/experience|employment|projects?|internship|työkokemus|projektit/i,'Use work, coursework or personal projects to show what you have built or contributed.'],
    ['Skills',/skills|technologies|tools|osaaminen|taidot/i,'Group relevant tools and languages, and connect them to examples.'],
  ] as const) if(!pattern.test(text))add(`Make ${label.toLowerCase()} easy to find`,hint);
  if(!/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text))add('Add a contact email','Include a professional email address so a recruiter can contact you.');
  if(!/https?:\/\/|linkedin\.com|github\.com|portfolio/i.test(text))add('Link to your work','Add a relevant portfolio, GitHub or LinkedIn link, and verify the links in the original document.');
  const lines=text.split(/\n|[.!?]\s/).map(s=>s.trim()).filter(Boolean);
  const evidence=lines.filter(s=>/\b(built|created|developed|analysed|analyzed|designed|improved|reduced|managed|delivered|mapped|automated|implemented)\b/i.test(s)&&/\d/.test(s));
  if(evidence.length)add('Concrete evidence found',`${evidence.length} statement${evidence.length===1?' combines':'s combine'} an action verb and a number. Check that the number describes a meaningful, accurate result.`,true);
  else add('Show outcomes in your bullets','Try “Built [project] using [tools] to achieve [result].” Include a truthful measure of scope, time saved or quality where available. Do not invent figures.');
  if(/responsible for|hard.?working|team player|detail.?oriented/i.test(text))add('Replace generic claims','Replace phrases such as “responsible for” or “team player” with a specific action, collaboration or result.');
  if(jobDescription.trim()) {
    const terms=[...new Set((jobDescription.toLowerCase().match(/[a-z][a-z+#.-]{2,}/g)||[]).map(w=>w.replace(/[.-]+$/,'')))].filter(w=>w.length>2&&!stopWords.has(w));
    const cvTerms=new Set((text.toLowerCase().match(/[a-z][a-z+#.-]{2,}/g)||[]).map(w=>w.replace(/[.-]+$/,'')));
    const missing=terms.filter(w=>!cvTerms.has(w)).slice(0,12);
    if(missing.length)add('Compare these job-description terms',missing.join(', ')+'. These are simple text matches, not an assessment of your qualifications. Add only terms you can support with real experience.');
    else add('Job-description wording is represented','The checked terms appear in your CV. Read the full job description to verify the quality and relevance of your evidence.',true);
  } else add('Add a job description','Paste a role’s requirements to compare its wording with your CV.');
  return result;
}
