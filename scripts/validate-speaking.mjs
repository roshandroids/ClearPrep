import {readFileSync,readdirSync} from 'node:fs';

const directory=new URL('../content/speaking/',import.meta.url);
const ids=new Set();
const errors=[];
let count=0;
const text=value=>typeof value==='string'&&value.trim().length>0;
for(const file of readdirSync(directory).filter(name=>name.endsWith('.json'))) {
  const input=JSON.parse(readFileSync(new URL(file,directory),'utf8'));
  const sets=Array.isArray(input)?input:[input];
  if(!sets.length) errors.push(file+': Include at least one set.');
  for(const set of sets) {
    count++;
    const label=file+' / '+(set?.id??'unnamed set');
    if(!set||!text(set.title)||!text(set.id)||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(set.id)||ids.has(set.id)) {
      errors.push(label+': Use a unique slug and a nonempty title.');
    }
    if(set?.id) ids.add(set.id);
    if(!Array.isArray(set?.tasks)||set.tasks.length!==8) {
      errors.push(label+': Include exactly eight tasks.');
      continue;
    }
    for(const [index,task] of set.tasks.entries()) {
      const part=index+1;
      if(task?.part!==part||!text(task.prompt)) errors.push(label+': Give task '+part+' its expected part number and prompt.');
      if((part===3||part===8)&&!text(task?.visualDescription)) errors.push(label+': Add a visualDescription for task '+part+'.');
      if(part===5&&(!Array.isArray(task?.options)||task.options.length!==3||
        !task.options.every(text)||new Set(task.options).size!==3||!text(task.persuasionPrompt))) {
        errors.push(label+': Task 5 needs three distinct options and a persuasionPrompt.');
      }
    }
  }
}
if(errors.length) {
  console.error(errors.join('\n'));
  process.exitCode=1;
} else {
  console.log('Validated '+count+' Speaking sets.');
}
