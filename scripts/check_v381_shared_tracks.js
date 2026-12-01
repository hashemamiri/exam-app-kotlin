'use strict';
// Run the exact helper implementations extracted from the patched site source.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const source=fs.readFileSync(process.argv[2],'utf8');
const start=source.indexOf('  var TRACK_ALIASES =');const end=source.indexOf('  var TYPES =',start);
assert(start>=0&&end>start);const context={};vm.createContext(context);vm.runInContext(source.slice(start,end),context);
const row={id:1,grade:10,track:'',subject:'فیزیک (1)',shared_bank:'physics-g10-28c2bddb7c62d676',eligible_tracks:['ریاضی فیزیک','علوم تجربی']};
let count=0;function check(name,fn){fn();count++;console.log('PASS',name)}
check('math/physics shared membership',()=>assert(context.rowMatchesTrack(row,'ریاضی فیزیک')));
check('experimental shared membership',()=>assert(context.rowMatchesTrack(row,'علوم تجربی')));
check('all tracks is one row',()=>assert.equal([row].filter(r=>context.rowMatchesTrack(r,'')).length,1));
check('humanities excluded',()=>assert(!context.rowMatchesTrack(row,'انسانی')));
check('both track labels selectable',()=>assert.deepEqual(Array.from(context.rowTracks(row)),['ریاضی فیزیک','علوم تجربی']));
for(const [name,change]of [['grade',{grade:11}],['subject',{subject:'هندسه (1)'}],['marker',{shared_bank:''}],['missing membership',{eligible_tracks:undefined}],['one membership',{eligible_tracks:['علوم تجربی']}],['duplicate membership',{eligible_tracks:['علوم تجربی','علوم تجربی']}],['extra membership',{eligible_tracks:['علوم تجربی','ریاضی فیزیک','انسانی']}],['legacy track',{track:'انسانی'}]]){
 check('no broadening for '+name,()=>{let r={...row,...change};assert(!context.rowMatchesTrack(r,'علوم تجربی'));assert(!context.rowMatchesTrack(r,'ریاضی فیزیک'))});
}
check('legacy track and aliases unchanged',()=>{const r={id:2,grade:10,track:'علوم و معارف اسلامی'};assert(context.rowMatchesTrack(r,'معارف'));assert(!context.rowMatchesTrack(r,'علوم تجربی'))});
check('unmarked blank track not promoted',()=>assert(!context.rowMatchesTrack({id:3,grade:10,track:''},'علوم تجربی')));
check('reversed approved memberships also supported',()=>assert(context.rowMatchesTrack({...row,eligible_tracks:['علوم تجربی','ریاضی فیزیک']},'علوم تجربی')));
const catalog=Array.from({length:11130},(_,i)=>({...row,id:9000000+i}));
for(const track of ['','علوم تجربی','ریاضی فیزیک'])check('full11130 unique under '+(track||'ALL'),()=>{const rows=catalog.filter(r=>context.rowMatchesTrack(r,track));assert.equal(rows.length,11130);assert.equal(new Set(rows.map(r=>r.id)).size,11130)});
check('other tracks empty',()=>assert.equal(catalog.filter(r=>context.rowMatchesTrack(r,'انسانی')).length,0));
console.log('RESULT:',count,'executable JS checks passed. Android JUnit tests supplied, not run.');
