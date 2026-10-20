import ts from 'typescript';
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs';
export async function loadStudyModel(){
 const studyPath=new URL(`../lib/.study-test-${process.pid}.mjs`,import.meta.url),modelPath=new URL(`../lib/.model-test-${process.pid}.mjs`,import.meta.url);
 const compile=source=>ts.transpile(source,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022});
 const study=compile(readFileSync(new URL('../lib/study.ts',import.meta.url),'utf8')).replace("from '../data/study-plans.json'", "from '../data/study-plans.json' with {type:'json'}");
 const lifePath=new URL(`../lib/.life-test-${process.pid}.mjs`,import.meta.url);
 writeFileSync(lifePath,compile(readFileSync(new URL('../lib/life.ts',import.meta.url),'utf8')));
 const model=compile(readFileSync(new URL('../lib/model.ts',import.meta.url),'utf8')).replace("from './study'",`from './.study-test-${process.pid}.mjs'`);
 writeFileSync(studyPath,study);writeFileSync(modelPath,model.replace("from './life'",`from './.life-test-${process.pid}.mjs'`));
 try{return {study:await import(studyPath.href),model:await import(modelPath.href)};}finally{unlinkSync(studyPath);unlinkSync(modelPath);unlinkSync(lifePath);}
}
