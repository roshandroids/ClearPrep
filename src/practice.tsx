import {ArrowLeft,BookOpen,ChevronUp,ListChecks,PenLine,Timer} from 'lucide-react';
import {Dropdown} from './dropdown';
import {useCallback,useEffect,useId,useRef,useState} from 'react';
import {Link,useParams,useSearchParams} from 'react-router-dom';
import {labels,placeholderPattern,type Exercise,type PublicExercise,type Review} from '../shared/content';
import {api,getAttempt,saveAttempt,useApi,type Attempt} from './api';

export function Split({left,right,leftTitle,rightTitle,reading=false}:{reading?:boolean;left:React.ReactNode;right:React.ReactNode;leftTitle:string;rightTitle:string}) {
  return <><nav className="jump" aria-label="Practice panes">
    <a href="#source-pane"><BookOpen size={17} aria-hidden="true"/>{leftTitle}</a>
    <a href="#work-pane">{reading?<ListChecks size={17} aria-hidden="true"/>:<PenLine size={17} aria-hidden="true"/>}{rightTitle}</a>
  </nav>
    <div className={reading?'split reading-split':'split'}><section aria-labelledby="source-pane" tabIndex={0}><h2 id="source-pane" tabIndex={-1}>{leftTitle}</h2>{left}</section>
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
type ReadingExercise=Extract<DisplayExercise,{skill:'reading'}>;
type ReadingState={prefix:string; exercise:ReadingExercise; answers:Record<string,string>; review?:Review; disabled?:boolean};

function questionIds(exercise:ReadingExercise) {
  return exercise.groups.flatMap(group=>Array.from(group.template.matchAll(placeholderPattern),match=>match[1]));
}
function questionTarget(prefix:string,id:string,review:boolean) {
  return prefix+(review?'-review-':'-answer-')+id;
}
function ReadingProgress({prefix,exercise,answers,review,disabled,compact=false}:ReadingState&{compact?:boolean}) {
  const orderedIds=questionIds(exercise);
  const reviewMap=new Map(review?.items.map(item=>[item.id,item]));
  const answered=orderedIds.filter(id=>Object.hasOwn(answers,id)&&answers[id]).length;
  const disclosure=useRef<HTMLDetailsElement>(null);
  const summary=useRef<HTMLElement>(null);
  const progressLabel=review?review.score+' of '+orderedIds.length+' correct':answered+' of '+orderedIds.length+' answered';
  const panel=<section className="reading-progress" aria-label="Reading progress">
      <div className="reading-progress-summary" role="status">
        <strong>{progressLabel}</strong>
        <span>{orderedIds.length-answered} unanswered</span>
      </div>
      <progress aria-label={review?'Reading score':'Reading questions answered'} max={orderedIds.length}
        value={review?review.score:answered}/>
      <nav className="question-jump" aria-label={review?'Jump to an answer review':'Jump to a question'}>
        {orderedIds.map((id,index)=>{
          const result=reviewMap.get(id);
          const state=result?.selected?(result.selected===result.correct?'correct':'incorrect'):
            !review&&Object.hasOwn(answers,id)&&answers[id]?'answered':'unanswered';
          return <button type="button" key={id} className={state}
            disabled={disabled&&!review}
            aria-label={'Question '+(index+1)+', '+state}
            onClick={()=>{
              if(disclosure.current) disclosure.current.open=false;
              const target=document.getElementById(questionTarget(prefix,id,!!review));
              target?.focus({preventScroll:true});
              target?.scrollIntoView({block:'center'});
            }}>{index+1}</button>;
        })}
      </nav>
    </section>;
  return compact?<details className="reading-tracker" ref={disclosure}
    onBlur={event=>{
      if(!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open=false;
    }}
    onKeyDown={event=>{
      if(event.key==='Escape'&&event.currentTarget.open){
        event.currentTarget.open=false;
        summary.current?.focus();
      }
    }}>
    <summary ref={summary} aria-label={progressLabel}>
      <span role="status">{review?review.score:answered}/{orderedIds.length} <span className="tracker-caption">{review?'correct':'answered'}</span></span>
      <ChevronUp size={15} aria-hidden="true"/>
    </summary>
    {panel}
  </details>:panel;
}

function QuestionPane({prefix,exercise,answers,onAnswer,review,disabled}:ReadingState&{onAnswer:(id:string,value:string)=>void}) {
  const orderedIds=questionIds(exercise);
  const itemMap=new Map(exercise.items.map(item=>[item.id,item]));
  const reviewMap=new Map(review?.items.map(item=>[item.id,item]));
  return <>
    {exercise.groups.map((group,index)=>{
      const matches=[...group.template.matchAll(placeholderPattern)];
      const reply=group.kind==='reply';
      const [first]=matches;
      const standalone=!reply&&!group.template.slice(first.index+first[0].length).trim();
      const control=(id:string,inline:boolean)=>{
        const item=itemMap.get(id)!;
        const number=orderedIds.indexOf(id)+1;
        const value=Object.hasOwn(answers,id)?answers[id]:'';
        return <Dropdown id={questionTarget(prefix,id,false)}
          label={reply?'Reply blank '+number:!standalone?group.template.replace(placeholderPattern,'').trim():undefined}
          placeholder={inline?String(number):'Select answer'} clearLabel="Clear answer"
          options={item.options.map(option=>({value:option.id,label:option.label}))}
          value={value} disabled={disabled||!!review} onChange={answer=>onAnswer(id,answer)}/>;
      };
      if (standalone) {
        const id=first[1];
        return <div className="standalone-question" key={index}>
          <span className="question-number" aria-hidden="true">{orderedIds.indexOf(id)+1}</span>
          <label htmlFor={questionTarget(prefix,id,false)}>{group.template.slice(0,first.index).trim()}</label>
          {control(id,false)}
        </div>;
      }
      let offset=0;
      const parts=matches.map(match=>{
        const before=group.template.slice(offset,match.index);
        offset=match.index+match[0].length;
        return <span key={match[1]}>{before}{control(match[1],true)}</span>;
      });
      return <div className="reply" key={index}>
        {reply&&<h3>Complete the reply</h3>}
        <div className="reply-text">{parts}{group.template.slice(offset)}</div>
      </div>;
    })}
    {review&&<ol className="review reading-review" aria-label="Answer review">{orderedIds.map((id,index)=>{
      const item=reviewMap.get(id)!;
      const options=itemMap.get(id)?.options??[];
      const correct=item.selected===item.correct;
      return <li key={id} id={questionTarget(prefix,id,true)} tabIndex={-1} className={correct?'correct':item.selected?'incorrect':'unanswered'}>
        <div className="review-heading"><span>Question {index+1}</span>
          <strong>{correct?'✓ Correct':item.selected?'× Incorrect':'– Unanswered'}</strong></div>
        <div>Your answer: {options.find(option=>option.id===item.selected)?.label??'Unanswered'}</div>
        <div>Correct answer: {options.find(option=>option.id===item.correct)?.label}</div><p>{item.explanation}</p>
      </li>;
    })}</ol>}
  </>;
}

export function Preview({exercise}:{exercise:Exercise}) {
  const [answers,setAnswers]=useState<Record<string,string>>({});
  const prefix=useId();
  const reading=exercise.skill==='reading';
  return <>{reading&&<ReadingProgress prefix={prefix} exercise={exercise} answers={answers}/>}<Split reading={reading} leftTitle={exercise.skill==='reading'?'Passage':'Writing task'} rightTitle={exercise.skill==='reading'?'Questions':'Response'}
    left={<TaskSource exercise={exercise}/>} right={exercise.skill==='reading'?<QuestionPane prefix={prefix} exercise={exercise} answers={answers} onAnswer={(id,value)=>setAnswers({...answers,[id]:value})}/>:<textarea aria-label="Practice response" placeholder="Write your response here"/>}/></>;
}
function WritingResponse({exercise,value,readOnly,onChange}:{exercise:Extract<PublicExercise,{skill:'writing'}>;value:string;readOnly:boolean;onChange:(value:string)=>void}) {
  const guidance=exercise.instructions.join(' ').match(/(\d+)\s*(?:[-–—]|to)\s*(\d+)\s+words?\b/i);
  const [min,max]=guidance&&Number(guidance[1])<=Number(guidance[2])?[Number(guidance[1]),Number(guidance[2])]:[150,200];
  const count=value.trim().split(/\s+/).filter(Boolean).length;
  const inRange=count>=min&&count<=max;
  const status=count<min?'Below target':count>max?'Above target':'In range';
  const descriptionId=useId();
  return <div className="writing-editor">
    <div className="editor-meta" id={descriptionId}>
      <span>Target {min}–{max} words</span>
      <strong className={inRange?'word-count in-range':'word-count out-of-range'}>
        {count} {count===1?'word':'words'} <span>· {status}</span>
      </strong>
    </div>
    <textarea className="editor" aria-label="Your response" aria-describedby={descriptionId}
      placeholder="Write your response here" value={value} readOnly={readOnly}
      onChange={event=>onChange(event.target.value)}/>
  </div>;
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
  const prefix=useId();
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
  const startTimer=()=>{
    if(!exercise.minutes) return;
    const now=Date.now();
    setClock(now);
    persist({...attempt,deadline:now+exercise.minutes*60000});
  };
  const reading=exercise.skill==='reading';
  return <><Link className="back" to={reading?'/reading':'/writing'}><ArrowLeft size={17} aria-hidden="true"/>All {reading?'Reading sets':'Writing prompts'}</Link>
    <header className="exercise-heading"><div><p className="eyebrow">{labels[exercise.format]}</p><h1>{exercise.title}</h1></div></header>
    {reading?<div className="reading-controls" role="group" aria-label="Reading exercise controls">
      <ReadingProgress compact prefix={prefix} exercise={exercise} answers={attempt.answers}
        review={attempt.review} disabled={pending||expired}/>
      <div className="reading-actions">
        {attempt.review?<button onClick={retry}>Retry</button>:<>
          {remaining===null&&exercise.minutes?
            <button className="reading-timer-button" disabled={pending} aria-label={'Start '+exercise.minutes+'-min timer'}
              onClick={startTimer}>
              <Timer size={16} aria-hidden="true"/><span>Start timer</span>
            </button>:
            <span className="timer reading-timer-status"><Timer size={16} aria-hidden="true"/>
              {remaining===null?'Untimed':expired?'Time expired':Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')}
            </span>}
          <button aria-label={pending?'Grading answers':'Submit answers'} disabled={pending} onClick={()=>void grade()}>
            {pending?'Grading…':'Submit'}
          </button>
        </>}
      </div>
    </div>:<div className="writing-actions">
      {remaining===null?exercise.minutes&&<button className="secondary" onClick={startTimer}>
        <Timer size={17} aria-hidden="true"/> Start {exercise.minutes}-minute timer
      </button>:<span className="timer writing-time"><Timer size={17} aria-hidden="true"/>
        {expired?'Time is up':Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')+' remaining'}
      </span>}
      <button disabled={!attempt.response.trim()} onClick={()=>void copy()}>Copy for AI feedback</button>
    </div>}
    {error&&<p className="error" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
    {fallback&&<textarea readOnly autoFocus aria-label="Copyable AI feedback packet" value={fallback} onFocus={event=>event.target.select()}/>}
    <Split reading={reading} leftTitle={reading?'Passage':'Writing task'} rightTitle={reading?'Questions':'Your response'} left={<TaskSource exercise={exercise}/>}
      right={reading?<QuestionPane prefix={prefix} exercise={exercise} answers={attempt.answers} review={attempt.review} disabled={pending||expired}
        onAnswer={(id,value)=>{const answers={...attempt.answers};if(value)answers[id]=value;else delete answers[id];persist({...attempt,answers});}}/>
      :<WritingResponse exercise={exercise} value={attempt.response} readOnly={expired} onChange={response=>persist({...attempt,response})}/>}/>
  </>;
}
