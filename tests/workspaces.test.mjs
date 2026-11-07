import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveDestination,workspaceFor,destinationDate} from '../lib/workspaces.ts';

test('existing task, calendar and planner links open the correct section of the same workspace',()=>{
 for(const legacy of ['Calendar','Plan & review','Planner']) assert.deepEqual(resolveDestination(legacy),{view:'Planner',plannerSection:'schedule'});
 assert.deepEqual(resolveDestination('Tasks & notes'),{view:'Planner',plannerSection:'tasks'});
 assert.deepEqual(resolveDestination('Weekly review'),{view:'Planner',plannerSection:'review'});
 assert.equal(workspaceFor('Tasks & notes').id,workspaceFor('Calendar').id);
});
test('future planning dates cannot leak into completed-activity tracking',()=>{
 assert.equal(destinationDate('Planner','2026-12-01','2026-11-07'),'2026-12-01');
 assert.equal(destinationDate('Tasks & notes','2026-12-01','2026-11-07'),'2026-12-01');
 for(const view of ['Today','Health','Learning','Progress','Finance']) assert.equal(destinationDate(view,'2026-12-01','2026-11-07'),'2026-11-07');
 assert.equal(destinationDate('Health','2026-11-05','2026-11-07'),'2026-11-05');
 assert.equal(destinationDate('Health','2026-10-01','2026-11-07','2026-11-03'),'2026-11-03');
});

import {initialState} from '../lib/model.ts';
import {WeeklyReview} from '../app/growth-panels.tsx';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
test('weekly review reads the calendar-selected week and excludes neighbouring practice',()=>{
 const state=initialState();
 state.sessions=[{id:'current',date:'2026-11-10',area:'Finnish',minutes:37,note:''},{id:'other',date:'2026-11-16',area:'Finnish',minutes:90,note:''}];
 state.growth.reviews['2026-11-09']={wins:'Selected week win',friction:'',next:'',updated:'2026-11-10T12:00:00Z'};
 const html=renderToStaticMarkup(createElement(WeeklyReview,{state,busy:false,date:'2026-11-12',change:async()=>true}));
 assert.match(html,/Selected week win/);assert.match(html,/>37m</);assert.doesNotMatch(html,/>90m</);
 const other=renderToStaticMarkup(createElement(WeeklyReview,{state,busy:false,date:'2026-11-17',change:async()=>true}));
 assert.doesNotMatch(other,/Selected week win/);assert.match(other,/>90m</);
});
