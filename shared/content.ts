export const readingFormats = ['correspondence','diagram','information','viewpoints','bonus'] as const;
export const writingFormats = ['email','survey'] as const;
export const labels: Record<string,string> = {correspondence:'Correspondence',diagram:'Apply a Diagram',information:'Reading for Information',viewpoints:'Reading for Viewpoints',bonus:'Standalone Bonus',email:'Email',survey:'Survey'};
export type Option = {id:string; label:string};
export type Question = {id:string; options:Option[]; correctOptionId:string; explanation:string};
export type Block = {type:'paragraph'; text:string; label?:string} | {type:'table'; headers:string[]; rows:string[][]};
type Common = {schemaVersion:1; id:string; title:string; minutes?:number};
export type Reading = Common & {skill:'reading'; format:typeof readingFormats[number]; blocks:Block[]; groups:{kind:'question'|'reply'; template:string}[]; items:Question[]};
export type Writing = Common & {skill:'writing'; format:typeof writingFormats[number]; scenario:string; instructions:string[]; options?:[string,string]};
export type Exercise = Reading | Writing;
export type PublicExercise = (Omit<Reading,'items'> & {items:Omit<Question,'correctOptionId'|'explanation'>[]} | Writing) & {version:number};
export type Review = {score:number; total:number; items:{id:string; selected:string|null; correct:string; explanation:string}[]};
const str = {type:'string', minLength:1,maxLength:12000};
const id = {type:'string',pattern:'^[a-z0-9][a-z0-9-]{0,79}$'};
const list = (items:object,minItems=1) => ({type:'array',items,minItems,maxItems:100});
const obj = (properties:Record<string,object>, optional:string[] = []) => ({type:'object',properties,required:Object.keys(properties).filter(k=>!optional.includes(k)),additionalProperties:false});
const base = {schemaVersion:{const:1},id,title:str,minutes:{type:'integer',minimum:1,maximum:180}};
const reading = obj({...base,skill:{const:'reading'},format:{enum:readingFormats},
  blocks:list({oneOf:[obj({type:{const:'paragraph'},text:str,label:str},['label']),obj({type:{const:'table'},headers:list(str),rows:list(list(str))})]}),
  groups:list(obj({kind:{enum:['question','reply']},template:str})),
  items:list(obj({id,options:list(obj({id,label:str}),2),correctOptionId:id,explanation:str}))
},['minutes']);
const writing = obj({...base,skill:{const:'writing'},format:{enum:writingFormats}, scenario:str,instructions:list(str),options:{type:'array',items:str,minItems:2,maxItems:2}},['minutes','options']);
export const contentSchema = {oneOf:[reading,writing]};
export const schemaFor = {reading,writing};
export const placeholderPattern = /\{([^{}]+)\}/g;
