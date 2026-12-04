import Ajv from 'ajv';
import {schemaFor,placeholderPattern,type Exercise} from '../shared/content';
const ajv = new Ajv({allErrors:true});
const validators = {reading:ajv.compile(schemaFor.reading),writing:ajv.compile(schemaFor.writing)};
const duplicate = (values:string[]) => values.find((value,index)=>values.indexOf(value)!==index);
export function validateBatch(input:unknown,limit=100): {exercises:Exercise[]; errors:string[]} {
  const entries = Array.isArray(input) ? input : [input];
  const errors:string[] = [];
  const exercises:Exercise[] = [];
  const ids = new Set<string>();
  if (!entries.length || entries.length>limit) errors.push('Provide between 1 and '+limit+' exercises.');
  for (const [index,entry] of entries.entries()) {
    const prefix = 'Exercise '+(index+1);
    const error = (message:string)=>errors.push(prefix+': '+message);
    const skill = entry?.skill;
    if (skill!=='reading' && skill!=='writing') {error('/skill must be reading or writing');continue;}
    const validate = validators[skill as keyof typeof validators];
    if (!validate(entry)) {
      for (const issue of validate.errors ?? []) error((issue.instancePath||'/')+' '+issue.message+('missingProperty' in issue.params?' ('+issue.params.missingProperty+')':''));
      continue;
    }
    const item = entry as Exercise;
    if (ids.has(item.id)) error('/id duplicates '+item.id);
    ids.add(item.id);
    exercises.push(item);
    if (item.skill==='writing') {
      if (item.format==='survey' && (!item.options || item.options[0].trim().toLowerCase()===item.options[1].trim().toLowerCase())) error('/options requires two distinct survey choices');
      if (item.format==='email' && item.options) error('/options is only supported on surveys');
      continue;
    }
    const itemIds = item.items.map(q=>q.id);
    const repeated = duplicate(itemIds);
    if (repeated) error('/items duplicate ID '+repeated);
    const references:string[] = [];
    let questions=0, replies=0, blanks=0;
    for (const [groupIndex,group] of item.groups.entries()) {
      const matches = [...group.template.matchAll(placeholderPattern)].map(match=>match[1]);
      references.push(...matches);
      if (/[{}]/.test(group.template.replace(placeholderPattern,''))) error('/groups/'+groupIndex+' contains a malformed placeholder');
      if (group.kind==='question') {
        questions++;
        if (matches.length!==1) error('/groups/'+groupIndex+' requires exactly one question placeholder');
      } else { replies++; blanks+=matches.length; }
      for (const ref of matches) if (!itemIds.includes(ref)) error((group.kind==='reply'?'Reply':'Question')+' placeholder '+ref+' has no matching item.');
    }
    for (const question of item.items) {
      if (references.filter(ref=>ref===question.id).length!==1) error('/items/'+question.id+' must appear in exactly one placeholder');
      if (duplicate(question.options.map(option=>option.id))) error('/items/'+question.id+' has duplicate option IDs');
      const choices = question.options.map(option=>option.label.trim().toLowerCase());
      if (choices.includes('') || duplicate(choices)) error('/items/'+question.id+' requires distinct, nonblank choices');
      if (!question.options.some(option=>option.id===question.correctOptionId)) error('/items/'+question.id+'/correctOptionId must reference an existing option');
    }
    for (const block of item.blocks) if (block.type==='table' && block.rows.some(row=>row.length!==block.headers.length)) error('/blocks table rows must match the header width');
    if (item.format==='correspondence' && (questions!==6 || replies!==1 || blanks!==5)) error('Correspondence requires six standalone questions and one reply with five blanks');
    const required = {diagram:8,information:9,viewpoints:10}[item.format as 'diagram'];
    if (required && item.items.length!==required) error('A '+item.format+' set requires exactly '+required+' items');
    if (item.format==='bonus' && item.items.length!==1) error('A standalone bonus must have exactly one item');
  }
  return {exercises,errors};
}
