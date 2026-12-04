import {Transcript} from './transcript';
import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,Mic,Square,Timer} from 'lucide-react';
import {Link,useParams} from 'react-router-dom';

const formats=[
  {name:'Giving Advice',prep:30,speak:90},
  {name:'Talking about a Personal Experience',prep:30,speak:60},
  {name:'Describing a Scene',prep:30,speak:60},
  {name:'Making Predictions',prep:30,speak:60},
  {name:'Comparing and Persuading',prep:60,speak:60},
  {name:'Dealing with a Difficult Situation',prep:60,speak:60},
  {name:'Expressing Opinions',prep:30,speak:90},
  {name:'Describing an Unusual Situation',prep:30,speak:60}
];

type Task={part:number;prompt:string;visualDescription?:string;options?:string[];persuasionPrompt?:string};
type SpeakingSet={id:string;title:string;tasks:Task[]};
type Phase='idle'|'choose'|'prep'|'speaking'|'done';
const sets=Object.values(import.meta.glob<SpeakingSet|SpeakingSet[]>('../content/speaking/*.json',{eager:true,import:'default'})).flat();

export const speakingSetCount=sets.length;

export function SpeakingLibrary() {
  return <><header className="page-heading"><p className="eyebrow">Practice library</p><h1>Speaking</h1>
    <p>Prepare, record, and listen back to your responses across eight CELPIP task types.</p></header>
    <div className="library-grid">{sets.map(set=><article className="card" key={set.id}><h2>{set.title}</h2>
      <p className="meta">{set.tasks.length} tasks</p>
      <Link className="button secondary" to={'/speaking/'+set.id+'/1'}>Open set</Link></article>)}</div></>;
}

export function SpeakingPage() {
  const {id,part}=useParams();
  const set=sets.find(item=>item.id===id);
  const task=set?.tasks.find(item=>item.part===Number(part));
  return set&&task?<SpeakingTask key={id+'/'+part} set={set} task={task}/>:
    <><h1>Speaking task unavailable</h1><Link to="/speaking">All Speaking sets</Link></>;
}

function SpeakingTask({set,task}:{set:SpeakingSet;task:Task}) {
  const format=formats[task.part-1];
  const compare=task.part===5;
  const [phase,setPhase]=useState<Phase>('idle');
  const [deadline,setDeadline]=useState(0);
  const [now,setNow]=useState(0);
  const [choice,setChoice]=useState<number|null>(null);
  const [recording,setRecording]=useState<{url:string;extension:string;blob:Blob}>();
  const [error,setError]=useState('');
  const [requesting,setRequesting]=useState(false);
  const recorder=useRef<MediaRecorder|null>(null);
  const mounted=useRef(false);
  const objectUrl=useRef<string|undefined>(undefined);
  const seconds=Math.max(0,Math.ceil((deadline-now)/1000));
  const scene=task.part===4?set.tasks.find(item=>item.part===3)?.visualDescription:task.visualDescription;

  useEffect(()=>{
    mounted.current=true;
    return ()=>{
      mounted.current=false;
      const current=recorder.current;
      if (current?.state==='recording') current.stop();
      current?.stream.getTracks().forEach(track=>track.stop());
      if(objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    };
  },[]);

  useEffect(()=>{
    if(!deadline) return;
    const tick=()=>{
      const time=Date.now();
      setNow(time);
      if(time<deadline) return;
      setDeadline(0);
      if(phase==='speaking') {
        if(recorder.current?.state==='recording') recorder.current.stop();
        setPhase('done');
      }
    };
    const interval=window.setInterval(tick,200);
    return ()=>window.clearInterval(interval);
  },[deadline,phase]);

  function startPhase(next:Phase,duration:number) {
    const time=Date.now();
    setNow(time);
    setDeadline(time+duration*1000);
    setPhase(next);
  }

  async function startSpeaking(record:boolean) {
    setError('');
    if(!record) {
      startPhase('speaking',format.speak);
      return;
    }
    if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined') {
      setError('Microphone recording is unavailable here. You can still use the speaking timer.');
      return;
    }
    setRequesting(true);
    let stream:MediaStream|undefined;
    try {
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(!mounted.current) {stream.getTracks().forEach(track=>track.stop());return;}
      const current=new MediaRecorder(stream);
      const chunks:Blob[]=[];
      current.ondataavailable=event=>{if(event.data.size) chunks.push(event.data);};
      current.onstop=()=>{
        current.stream.getTracks().forEach(track=>track.stop());
        if(!mounted.current||recorder.current!==current||!chunks.length) return;
        if(objectUrl.current) URL.revokeObjectURL(objectUrl.current);
        const type=current.mimeType||chunks[0].type;
        const blob=new Blob(chunks,{type});
        const url=URL.createObjectURL(blob);
        objectUrl.current=url;
        setRecording({url,blob,extension:type.includes('mp4')?'m4a':type.includes('ogg')?'ogg':'webm'});
      };
      current.onerror=()=>{
        current.stream.getTracks().forEach(track=>track.stop());
        if(mounted.current) setError('The microphone stopped recording. You can retry this task.');
      };
      current.start();
      recorder.current=current;
      startPhase('speaking',format.speak);
    } catch {
      stream?.getTracks().forEach(track=>track.stop());
      if(mounted.current) setError('Couldn’t start the microphone. Check your browser permission or practise with the timer.');
    } finally {
      if(mounted.current) setRequesting(false);
    }
  }

  return <>
    <header className="exercise-heading"><Link to="/speaking" className="back-link"><ArrowLeft size={17} aria-hidden="true"/> All Speaking sets</Link>
      <p className="eyebrow">{set.title} · Task {task.part} of {set.tasks.length}</p><h1>{format.name}</h1></header>
    <nav className="speaking-nav" aria-label="Speaking tasks">{set.tasks.map(item=>
      <Link to={'/speaking/'+set.id+'/'+item.part} key={item.part} aria-current={item.part===task.part?'step':undefined}
        aria-label={'Task '+item.part+' '+formats[item.part-1].name}>{item.part}</Link>)}</nav>
    <div className="speaking-layout">
      <section className="card"><h2>Your task</h2><p>{compare&&phase!=='idle'&&phase!=='choose'?task.persuasionPrompt:task.prompt}</p>
        {scene&&<div className="speaking-scene"><h3>Scene reference</h3><p>{scene}</p></div>}
        {compare&&task.options&&(phase==='idle'||phase==='choose'?<fieldset disabled={phase==='idle'}>
          <legend>Choose an option</legend>{task.options.slice(0,2).map((option,index)=><label key={option}>
            <input name="comparison" type="radio" checked={choice===index} onChange={()=>setChoice(index)}/> {option}
          </label>)}</fieldset>:<dl><dt>Your choice</dt><dd>{task.options[choice??0]}</dd>
          <dt>Alternative</dt><dd>{task.options[2]}</dd></dl>)}
      </section>
      <section className="card speaking-console"><h2>Practice timer</h2>
        <p className="meta">{compare?'60 sec to choose · ':''}{format.prep} sec to prepare · {format.speak} sec to speak</p>
        {phase!=='idle'&&phase!=='done'&&<p className="speaking-clock">{seconds}s <span>{phase==='choose'?'to choose':phase==='prep'?'to prepare':'to speak'}</span></p>}
        {phase==='idle'&&<button onClick={()=>startPhase(compare?'choose':'prep',format.prep)}><Timer size={17} aria-hidden="true"/> {compare?'Start choosing':'Start preparation'}</button>}
        {phase==='choose'&&<button disabled={choice===null} onClick={()=>startPhase('prep',format.prep)}>Continue to persuasion</button>}
        {phase==='prep'&&<div className="speaking-buttons">
          <button disabled={requesting} onClick={()=>void startSpeaking(true)}><Mic size={17} aria-hidden="true"/> {requesting?'Waiting for microphone…':'Start recording'}</button>
          <button disabled={requesting} className="secondary" onClick={()=>void startSpeaking(false)}>Speak without recording</button>
        </div>}
        {phase==='speaking'&&<button onClick={()=>{
          if(recorder.current?.state==='recording') recorder.current.stop();
          setDeadline(0);
          setPhase('done');
        }}><Square size={16} aria-hidden="true"/> Finish response</button>}
        {error&&<p className="error" role="alert">{error}</p>}
        {phase==='done'&&<><p role="status">Response finished</p>
          {recording&&<><audio controls src={recording.url} aria-label="Your recorded response"/>
            <p><a href={recording.url} download={set.id+'-task-'+task.part+'.'+recording.extension}>Download recording</a></p>
            <Transcript key={recording.url} recording={recording.blob}/></>}
          <div className="speaking-buttons"><button className="secondary" onClick={()=>{
            recorder.current=null;
            setRecording(undefined);
            setError('');
            setChoice(null);
            setPhase('idle');
            if(objectUrl.current) URL.revokeObjectURL(objectUrl.current);
            objectUrl.current=undefined;
          }}>Retry task</button>
          {task.part<set.tasks.length&&<Link className="button" to={'/speaking/'+set.id+'/'+(task.part+1)}>Next task</Link>}</div>
        </>}
        <p className="meta">Recordings stay in this tab. Download a recording before leaving the task to keep it.</p>
      </section>
    </div>
  </>;
}
