import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState,stateSchema} from '../lib/model.ts';
import {readBackup,backupDocument} from '../lib/backups.ts';
import {learningAreas,validateNewTopic} from '../lib/learning.ts';
import {timerSessions} from '../lib/life.ts';
import {blockSchema} from '../lib/growth.ts';
import {reviewCV,cvSchema} from '../lib/cv.ts';
import {createNutrition} from '../lib/nutrition.ts';

test('old accounts gain the new modules without losing any historical records',()=>{
 const old=initialState();delete old.nutrition;delete old.cv;delete old.learningTopics;
 old.meals.push({id:'past',date:'2026-10-20',name:'Lunch',calories:600,protein:30});
 const restored=readBackup(old);
 assert.deepEqual(restored.meals,old.meals);
 assert.deepEqual(restored.study,old.study);
 assert.equal(restored.nutrition.plans.length,3);
 assert.equal(restored.cv.document,null);
 assert.deepEqual(restored.learningTopics,[]);
});
test('a custom topic survives account validation, focus logging, planning and backup restore',()=>{
 const s=initialState();s.settings.weekly.Photography=60;
 s.learningTopics.push({name:'Photography',goal:'Composition',resources:'Weekly photo walk'});
 s.sessions.push({id:'photo1',date:'2026-10-30',area:'Photography',minutes:20,note:'Light'});
 s.milestones.push({id:'photo2',area:'Photography',title:'Make a photo essay',evidence:'',done:false});
 s.life.timer={id:'photo3',start:'2026-10-30T10:00:00Z',area:'Photography',note:'Light'};
 const blocks={id:'photo4',date:'2026-10-30',area:'Photography',title:'Photo walk',start:720,minutes:30,done:false};
 assert.equal(blockSchema.safeParse(blocks).success,true);s.growth.blocks.push(blocks);
 const parsed=stateSchema.parse(s);
 assert.ok(learningAreas(parsed).includes('Photography'));
 assert.equal(timerSessions(parsed.life.timer,Date.parse('2026-10-30T10:20:00Z'),'Europe/Helsinki')[0].area,'Photography');
 const restored=readBackup(backupDocument(parsed));
 assert.equal(restored.settings.weekly.Photography,60);
 assert.deepEqual(restored.learningTopics,s.learningTopics);
 assert.equal(restored.sessions[0].area,'Photography');
 assert.equal(restored.life.timer,null);
});
test('custom topic names reject duplicates and unsafe dictionary keys',()=>{
 assert.ok(validateNewTopic(' finnish ',['Finnish']));assert.ok(validateNewTopic('Recovery',[]));
 assert.ok(validateNewTopic('__proto__',[]));assert.ok(validateNewTopic('constructor',[]));
 assert.ok(validateNewTopic('x'.repeat(81),[]));assert.equal(validateNewTopic('Music theory',['Finnish']),null);
});
test('meal plan edits and CV details round-trip without modifying seed plans or old meals',()=>{
 const s=initialState(),first=createNutrition();
 s.nutrition.plans[0].meals[0].ingredients='My updated portion';
 s.cv.text='Education: University. Projects: Built a mapping tool using Python.';
 s.cv.targetRole='GIS analyst';s.cv.notes='Add project link';
 s.cv.document={name:'cv.txt',type:'text/plain',data:Buffer.from(s.cv.text).toString('base64'),uploaded:'2026-10-30T10:00:00Z'};
 const restored=readBackup(backupDocument(s));
 assert.deepEqual(restored.cv,s.cv);assert.deepEqual(restored.nutrition,s.nutrition);
 assert.notEqual(first.plans[0].meals[0].ingredients,s.nutrition.plans[0].meals[0].ingredients);
 assert.equal(restored.meals.length,0);
});
test('CV checks are based on supplied text and do not invent an assessment',()=>{
 assert.deepEqual(reviewCV('','GIS'),[]);
 const advice=reviewCV('Education: University\nProjects: Built 3 maps using Python.\nSkills: Python\nme@example.org\nhttps://github.com/example','Python SQL QGIS');
 assert.ok(advice.some(a=>a.title==='Concrete evidence found'));
 assert.ok(!advice.some(a=>a.title==='Add a contact email'));
 const keywords=advice.find(a=>a.title==='Compare these job-description terms');
 assert.match(keywords.detail,/sql, qgis/i);assert.ok(!keywords.detail.startsWith('python'));
 const cv=initialState().cv;cv.text='x'.repeat(60001);assert.equal(cvSchema.safeParse(cv).success,false);
});
