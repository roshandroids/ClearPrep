import test from 'node:test';
import assert from 'node:assert/strict';
import {bank,readingBank,writingBank} from '../shared/bank';
import {validateBatch} from './validate';
import {loadPacks} from './packs';
import {createApp,publicExercise} from './app';

test('seed validates with the requested split and exact totals',()=>{
  assert.deepEqual(validateBatch(bank).errors,[]);
  assert.deepEqual(readingBank.map(set=>set.items.length),[11,11,8,9,10,1]);
  assert.equal(readingBank.reduce((total,set)=>total+set.items.length,0),50);
  assert.equal(writingBank.length,50);
  assert.equal(writingBank.filter(exercise=>exercise.format==='email').length,25);
  assert.equal(writingBank.filter(exercise=>exercise.format==='survey').length,25);
  for (const item of readingBank.slice(0,2)) {
    assert.equal(item.minutes,11);
    assert.equal(item.groups.filter(group=>group.kind==='question').length,6);
    assert.equal(item.groups.find(group=>group.kind==='reply')?.template.match(/\{/g)?.length,5);
  }
});
test('invalid batches identify duplicate IDs, missing placeholders and invalid keys',()=>{
  const broken=structuredClone(readingBank[0]);
  broken.groups[6].template=broken.groups[6].template.replace('{q9}','{missing}');
  broken.items[0].correctOptionId='missing';
  const {errors}=validateBatch([broken,readingBank[0]]);
  assert.ok(errors.some(error=>error.includes('Reply placeholder missing has no matching item')));
  assert.ok(errors.some(error=>error.includes('must appear in exactly one placeholder')));
  assert.ok(errors.some(error=>error.includes('correctOptionId')));
  assert.ok(errors.some(error=>error.includes('duplicates repair-cafe')));
});
test('public exercise payload retains choices and omits keys and explanations',()=>{
  const publicSet=publicExercise(readingBank[0],1);
  assert.equal(publicSet.version,1);
  assert.equal(publicSet.skill,'reading');
  if(publicSet.skill==='reading') assert.deepEqual(Object.keys(publicSet.items[0]),['id','options']);
});
test('admin API rejects unauthenticated requests and validates login shape',async()=>{
  const app=await createApp();
  try {
    assert.equal((await app.inject({url:'/api/admin/questions'})).statusCode,401);
    assert.equal((await app.inject({method:'POST',url:'/api/admin/import/save',payload:{content:bank}})).statusCode,401);
    assert.equal((await app.inject({method:'POST',url:'/api/admin/login',payload:{email:'test@example.test'}})).statusCode,400);
  } finally {await app.close();}
});
test('shipped content packs validate and do not collide with the seed bank',()=>{
  const packs=loadPacks();
  assert.deepEqual(validateBatch([...bank,...packs],1000).errors,[]);
  const count=(format:string)=>packs.filter((p:any)=>p.format===format).length;
  assert.deepEqual(['correspondence','diagram','information','viewpoints','email','survey'].map(count),[13,12,12,13,25,25]);
});
test('diagram, information and viewpoints sets must have the exact item count',()=>{
  const short=structuredClone(readingBank.find(set=>set.format==='diagram')!);
  short.items.pop();
  assert.ok(validateBatch(short).errors.some(error=>error.includes('requires exactly 8 items')));
});
