import {useEffect,useState} from 'react';
import type {PublicExercise,Review} from '../shared/content';
export type LibraryItem={id:string;title:string;skill:'reading'|'writing';format:string;minutes?:number;version:number;count:number};
export type Attempt={exercise:PublicExercise;answers:Record<string,string>;response:string;deadline:number|null;review?:Review;updated:number};
const prefix='clearprep.practice.';
export const attemptKey=(id:string,version:number)=>prefix+id+'.'+version;
export function getAttempt(id:string,version:number):Attempt|undefined {
  const data=localStorage.getItem(attemptKey(id,version));
  return data ? JSON.parse(data) as Attempt : undefined;
}
export function getAttempts() {
  return Object.keys(localStorage).filter(key=>key.startsWith(prefix)).flatMap(key=>{
    try {return [JSON.parse(localStorage.getItem(key)!) as Attempt];} catch {return [];}
  }).sort((a,b)=>b.updated-a.updated);
}
export function saveAttempt(attempt:Attempt) {
  localStorage.setItem(attemptKey(attempt.exercise.id,attempt.exercise.version),JSON.stringify(attempt));
}
export const attemptUrl=(attempt:Attempt)=>'/'+attempt.exercise.skill+'/'+attempt.exercise.id+'?version='+attempt.exercise.version;
export async function api<T>(path:string,options?:{method?:string;body?:unknown;csrf?:string}):Promise<T> {
  const response=await fetch('/api'+path,{
    method:options?.method,
    headers:{...(options?.body!==undefined?{'Content-Type':'application/json'}:{}),...(options?.csrf?{'X-CSRF-Token':options.csrf}:{})},
    body:options?.body===undefined?undefined:JSON.stringify(options.body)
  });
  const data=await response.json();
  if (!response.ok) throw Error(data.error||'Request failed.');
  return data as T;
}
export function useApi<T>(path:string): {data?:T;error?:string} {
  const [result,setResult]=useState<{path:string;data?:T;error?:string}>();
  useEffect(()=>{
    let active=true;
    api<T>(path).then(data=>{if(active)setResult({path,data});},error=>{if(active)setResult({path,error:error.message});});
    return ()=>{active=false;};
  },[path]);
  return result?.path===path?result:{};
}
