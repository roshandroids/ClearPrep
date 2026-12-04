import {useCallback,useEffect,useRef,useState} from 'react';
import {Link,useParams,useSearchParams} from 'react-router-dom';
import {labels,placeholderPattern,type Exercise,type PublicExercise,type Review} from '../shared/content';
import {api,getAttempt,saveAttempt,useApi,type Attempt} from './api';

export function Split({left,right,leftTitle,rightTitle}:{left:React.ReactNode;right:React.ReactNode;leftTitle:string;rightTitle:string}) {
  return <><nav className="jump" aria-label="Practice panes"><a href="#source-pane">{leftTitle}</a><a href="#work-pane">{rightTitle}</a></nav>
    <div className="split"><section aria-labelledby="source-pane" tabIndex={0}><h2 id="source-pane" tabIndex={-1}>{leftTitle}</h2>{left}</section>
    <section aria-labelledby="work-pane" tabIndex={0}><h2 id="work-pane" tabIndex={-1}>{rightTitle}</h2>{right}</section></div></>;
}
type DisplayExercise=Exercise|PublicExercise;
export function TaskSource({exercise}:{exercise:DisplayExercise}) {
  if (exercise.skill==='writing') return <><p>{exercise.scenario}</p>{exercise.options&&<ol type="A">{exercise.options.map(option=><li key={option}>{option}</li>)}</ol>}
    <ul>{exercise.instructions.map(instruction=><li key={instruction}>{instruction}</li>)}</ul></>;
  return <>{exercise.blocks.map((block,index)=>block.type==='paragraph'
    ? <p className="passage" key={index}>{block.label&&<strong className="paragraph-label">{block.label}</strong>}{block.text}</p>
    : <div className="table-scroll" key={index}><table><thead><tr>{block.headers.map((header,i)=><th key={i} scope="col">{header}</th>)}</tr></thead>
        <tbody>{block.rows.map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody></table></div>)}</>;
}
export function QuestionPane({exercise,answers={},onAnswer,review,disabled=false}:{exercise:Extract<DisplayExercise,{skill:'reading'}>;answers?:Record<string,string>;onAnswer:(id:string,value:string)=>void;review?:Review;disabled?:boolean}) {
  const itemMap=new Map(exercise.items.map(item=>[item.id,item]));
  return <>{exercise.groups.map((group,index)=>{
    const matches=[...group.template.matchAll(placeholderPattern)];
    let offset=0;
    const parts=matches.map(match=>{
      const before=group.template.slice(offset,match.index);
      offset=match.index+match[0].length;
      const item=itemMap.get(match[1])!;
      const number=exercise.items.findIndex(candidate=>candidate.id===item.id)+1;
      return <span key={item.id}>{before}<select aria-label={group.kind==='question'?'Question '+number+': '+group.template.replace(placeholderPattern,'').trim():'Reply blank '+number}
        value={Object.hasOwn(answers,item.id)?answers[item.id]:''} disabled={disabled||!!review} onChange={event=>onAnswer(item.id,event.target.value)}>
        <option value="">Choose an answer</option>{item.options.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}</select></span>;
    });
    return <div className={'question '+group.kind} key={index}>{group.kind==='reply'&&<h3>Complete the reply</h3>}{parts}{group.template.slice(offset)}</div>;
  })}
  {review&&<ol className="review">{review.items.map(item=>{
    const options=itemMap.get(item.id)?.options??[];
    const correct=item.selected===item.correct;
    return <li key={item.id} className={correct?'correct':'incorrect'}>
      <strong>{correct?'Correct':item.selected?'Incorrect':'Unanswered'}</strong>
      <div>Your answer: {options.find(option=>option.id===item.selected)?.label??'Unanswered'}</div>
      <div>Correct answer: {options.find(option=>option.id===item.correct)?.label}</div><p>{item.explanation}</p></li>;
  })}</ol>}</>;
}
export function Preview({exercise}:{exercise:Exercise}) {
  const [answers,setAnswers]=useState<Record<string,string>>({});
  return <Split leftTitle={exercise.skill==='reading'?'Passage':'Writing task'} rightTitle={exercise.skill==='reading'?'Questions':'Response'}
    left={<TaskSource exercise={exercise}/>} right={exercise.skill==='reading'?<QuestionPane exercise={exercise} answers={answers} onAnswer={(id,value)=>setAnswers({...answers,[id]:value})}/>:<textarea aria-label="Practice response" placeholder="Write your response here"/>}/>;
}
function initialAttempt(exercise:PublicExercise):Attempt {
  return {exercise,answers:{},response:'',deadline:null,updated:Date.now()};
}
export function ExercisePage({skill}:{skill:'reading'|'writing'}) {
  const {id}=useParams();
  const [params]=useSearchParams();
  const version=Number(params.get('version'));
  const stored=version?getAttempt(id!,version):undefined;
  const {data,error}=useApi<PublicExercise>('/exercises/'+encodeURIComponent(id!)+(version?'?version='+version:''));
  const exercise=stored?.exercise??data;
  if (!exercise || exercise.skill!==skill) return <p role={error?'alert':undefined}>{error??(data?'Exercise unavailable.':'Loading exercise…')}</p>;
  return <Practice key={exercise.id+'/'+exercise.version} exercise={exercise}/>;
}
function Practice({exercise}:{exercise:PublicExercise}) {
  const [attempt,setAttempt]=useState(()=>getAttempt(exercise.id,exercise.version)??initialAttempt(exercise));
  const [clock,setClock]=useState(Date.now);
  const [error,setError]=useState('');
  const [pending,setPending]=useState(false);
  const [notice,setNotice]=useState('');
  const [fallback,setFallback]=useState('');
  const autoSubmitted=useRef(false);
  const active=useRef(true);
  const sending=useRef(false);
  const remaining=attempt.deadline===null?null:Math.max(0,Math.ceil((attempt.deadline-clock)/1000));
  const expired=remaining===0;
  const persist=useCallback((next:Attempt)=>{
    const updated={...next,updated:Date.now()};
    setAttempt(updated);
    try { saveAttempt(updated); } catch {setError('Browser storage is unavailable. Keep this tab open to preserve your work.');}
  },[]);
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  useEffect(()=>{
    if(attempt.deadline===null || attempt.review || expired) return;
    const timer=window.setInterval(()=>setClock(Date.now()),250);
    return ()=>window.clearInterval(timer);
  },[attempt.deadline,attempt.review,expired]);
  const grade=useCallback(async ()=>{
    if(sending.current || attempt.review) return;
    sending.current=true;
    setPending(true);
    setError('');
    try {
      const review=await api<Review>('/exercises/'+exercise.id+'/grade',{method:'POST',body:{version:exercise.version,answers:attempt.answers}});
      if(active.current) persist({...attempt,review});
      else saveAttempt({...attempt,review,updated:Date.now()});
    } catch (failure) {if(active.current)setError((failure as Error).message);}
    finally {sending.current=false;if(active.current)setPending(false);}
  },[exercise,attempt,persist]);
  useEffect(()=>{
    if (expired && exercise.skill==='reading' && !attempt.review && !autoSubmitted.current) {
      autoSubmitted.current=true;
      void grade();
    }
  },[exercise.skill,expired,attempt.review,grade]);
  const retry=()=>{
    autoSubmitted.current=false;setClock(Date.now());setError('');setNotice('');setFallback('');
    persist(initialAttempt(exercise));
  };
  const copy=async ()=>{
    if(exercise.skill!=='writing') return;
    const text=['ClearPrep practice feedback','Task: '+exercise.title,exercise.scenario,
      ...(exercise.options?.map((option,index)=>String.fromCharCode(65+index)+'. '+option)??[]),...exercise.instructions,
      'Learner response:',attempt.response,
      'Evaluate this response as practice feedback. Review content and coherence, vocabulary, readability, and task fulfillment. Cite specific examples from my response and suggest actionable revisions.'].join('\n\n');
    try {await navigator.clipboard.writeText(text);setNotice('Copied for practice feedback.');}
    catch {setFallback(text);setNotice('Select and copy the feedback packet below.');}
  };
  const reading=exercise.skill==='reading';
  const answered=Object.values(attempt.answers).filter(Boolean).length;
  return <><Link className="back" to={reading?'/reading':'/writing'}>All {reading?'Reading sets':'Writing prompts'}</Link>
    <header className="exercise-heading"><div><p className="eyebrow">{labels[exercise.format]}</p><h1>{exercise.title}</h1></div></header>
    <div className="toolbar">
      {attempt.review?<><strong role="status">Score {attempt.review.score} / {attempt.review.total}</strong><button onClick={retry}>Retry</button></>:<>
        <span className="timer">{remaining===null?'Untimed':expired?'Time expired':Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')}</span>
        {remaining===null&&exercise.minutes&&<button className="secondary" disabled={pending} onClick={()=>{const now=Date.now();setClock(now);persist({...attempt,deadline:now+exercise.minutes!*60000});}}>Start {exercise.minutes}-min timer</button>}
        {reading?<><span>{answered} / {exercise.items.length} answered</span><button disabled={pending} onClick={()=>void grade()}>{pending?'Grading…':'Submit answers'}</button></>
          :<><span>{attempt.response.trim().split(/\s+/).filter(Boolean).length} words</span><button disabled={!attempt.response.trim()} onClick={()=>void copy()}>Copy for AI feedback</button></>}
      </>}
    </div>
    {error&&<p className="error" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
    {fallback&&<textarea readOnly autoFocus aria-label="Copyable AI feedback packet" value={fallback} onFocus={event=>event.target.select()}/>}
    <Split leftTitle={reading?'Passage':'Writing task'} rightTitle={reading?'Questions':'Your response'} left={<TaskSource exercise={exercise}/>}
      right={reading?<QuestionPane exercise={exercise} answers={attempt.answers} review={attempt.review} disabled={pending||expired}
        onAnswer={(id,value)=>{const answers={...attempt.answers};if(value)answers[id]=value;else delete answers[id];persist({...attempt,answers});}}/>
      :<textarea className="editor" aria-label="Your response" placeholder="Write your response here" value={attempt.response} readOnly={expired} onChange={event=>persist({...attempt,response:event.target.value})}/>}/>
  </>;
}
