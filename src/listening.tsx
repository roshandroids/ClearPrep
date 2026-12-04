import {useEffect, useState} from 'react';
import {ArrowLeft, Headphones, Video} from 'lucide-react';
import {Link, useParams} from 'react-router-dom';
import {Dropdown} from './dropdown';

type Question = {id:number; text:string; options:string[]; answer:number; audioUrl?:string; imageUrl?:string};
type Section = {title:string; passageAudioUrl:string; imageUrl?:string; questions:Question[]};
type Part = {
  part:number; title:string; context:string; instructions:string; transcript:string;
  mediaType:'audio'|'video'; mediaUrl?:string; imageUrl?:string; imageAlt?:string;
  layout:'per_question_audio'|'full_questions';
  sub_parts?:Section[]; sections:{questions:Question[]}[];
};

const parts = import.meta.glob<Part>('../content/listening/test_*/part*.json', {eager:true, import:'default'});
const images = new Set(['/static/images/test_1/listening/p1_passage.png', '/static/images/test_1/listening/p1_q4.png',
  '/static/images/test_2/listening/p1_passage.png', '/static/images/test_2/listening/p1_q1.png']);
const tests:Record<number,Part[]>={};
for (const [path,part] of Object.entries(parts)) {
  const test=Number(path.split('/').at(-2)?.slice(5));
  (tests[test] ??= []).push(part);
}

function questions(part:Part) {
  return (part.sub_parts ?? part.sections).flatMap(section=>section.questions);
}

function partUrl(test:number, part:Part) {
  return '/listening/'+test+'/'+part.part;
}

export function ListeningLibrary() {
  return <><header className="page-heading"><p className="eyebrow">Practice library</p><h1>Listening</h1>
    <p>Choose a test and practise any of its six parts. Replay recordings at your own pace.</p></header>
    <div className="library-grid">{Object.entries(tests).map(([test, testParts])=>{
      const list=[...testParts].sort((a,b)=>a.part-b.part);
      return <article className="card listening-test" key={test}><h2>Test {test}</h2>
        <p className="meta">{list.length} parts · {list.reduce((total,part)=>total+questions(part).length,0)} questions</p>
        <Link className="button secondary" to={'/listening/'+test}>Open full test</Link>
        <ol>{list.map(part=><li key={part.part}><Link to={partUrl(Number(test),part)}>
          {part.mediaType==='video'?<Video aria-hidden="true" size={17}/>:<Headphones aria-hidden="true" size={17}/>}
          <span>{part.title}</span></Link></li>)}</ol></article>;
    })}</div>
  </>;
}

export function ListeningPage() {
  const {test, part:partNumber}=useParams();
  const list=tests[Number(test)]?.slice().sort((a,b)=>a.part-b.part);
  const targetPart=partNumber&&list?.find(part=>String(part.part)===partNumber);

  useEffect(()=>{
    const target=document.getElementById(targetPart?'listening-part-'+targetPart.part:'listening-test-heading');
    target?.focus({preventScroll:true});
    if(targetPart) target?.scrollIntoView({block:'start'});
    else if(target) window.scrollTo(0,0);
  },[test,targetPart]);

  if(!list||(partNumber&&!targetPart)) {
    return <><h1>Listening test unavailable</h1><Link to="/listening">All Listening tests</Link></>;
  }

  return <>
    <Link className="back" to="/listening"><ArrowLeft size={17} aria-hidden="true"/>All Listening tests</Link>
    <header className="exercise-heading">
      <h1 id="listening-test-heading" tabIndex={-1}>Listening Test {test}</h1>
      <p className="meta">{list.length} parts · {list.reduce((total,part)=>total+questions(part).length,0)} questions</p>
    </header>
    <nav className="listening-part-nav" aria-label="Jump to a listening part">
      {list.map(part=><a href={'#listening-part-'+part.part} key={part.part} aria-label={'Part '+part.part+' '+part.title}>
        Part {part.part}
      </a>)}
    </nav>
    <div className="listening-test-parts" key={test}>
      {list.map((part,index)=><ListeningExercise key={part.part} part={part} next={list[index+1]}/>)}
    </div>
  </>;
}

function Media({url, label, video, poster}:{url:string; label:string; video?:boolean; poster?:string}) {
  const [failed,setFailed]=useState(false);
  return <div className="listening-player">
    {video?<video controls preload="none" src={url} poster={poster} aria-label={label} onError={()=>setFailed(true)}/>:
      <audio controls preload="none" src={url} aria-label={label} onError={()=>setFailed(true)}/>}
    {failed&&<p role="status">This recording couldn’t load. <a href={url} target="_blank" rel="noreferrer">Open recording</a></p>}
  </div>;
}

function ListeningExercise({part,next}:{part:Part;next?:Part}) {
  const [answers,setAnswers]=useState<Record<number,number>>({});
  const [submitted,setSubmitted]=useState(false);
  const allQuestions=questions(part);
  const answered=allQuestions.filter(question=>Object.hasOwn(answers,question.id)).length;
  const score=allQuestions.filter(question=>answers[question.id]===question.answer).length;
  const sections=part.sub_parts ?? [{title:part.mediaType==='video'?'Discussion video':'Passage audio',
    passageAudioUrl:part.mediaUrl, imageUrl:part.imageUrl, questions:allQuestions}];

  return <section className="listening-part" aria-labelledby={'listening-part-'+part.part}>
    <header>
      <p className="eyebrow">Part {part.part}</p>
      <h2 id={'listening-part-'+part.part} tabIndex={-1}>{part.title}</h2><p>{part.context}</p>
      <p className="meta">{part.layout==='per_question_audio'
        ?'Play each passage, then listen to the recorded questions and choose your answers.'
        :'Play the recording, then choose the best answer for each question.'}</p>
    </header>
    <div className="listening-exercise">
      {sections.map(section=>{
        const image=section.imageUrl&&images.has(section.imageUrl)?section.imageUrl:undefined;
        return <section className="card" key={section.title}>
          <h3>{section.title}</h3>
          {image&&part.mediaType==='audio'&&<img loading="lazy" className="listening-image" src={image} alt={part.imageAlt||part.context}/>}
          {section.passageAudioUrl&&<Media url={section.passageAudioUrl} label={section.title} poster={image} video={part.mediaType==='video'}/>}
          {section.questions.map(question=><div className="listening-question" key={question.id}>
            <h4>{question.audioUrl?question.text:question.id+'. '+question.text}</h4>
            {question.imageUrl&&images.has(question.imageUrl)&&<img loading="lazy" className="listening-image" src={question.imageUrl} alt={'Reference for question '+question.id}/>}
            <div className={question.audioUrl?"listening-answer with-audio":"listening-answer"}>
              {question.audioUrl&&<Media url={question.audioUrl} label={'Question '+question.id+' audio'}/>}
            <Dropdown value={String(answers[question.id]??'')} label={'Answer for question '+question.id}
              placeholder="Select answer" disabled={submitted} onChange={value=>setAnswers(previous=>({...previous,[question.id]:Number(value)}))}
              options={question.options.map((option,index)=>({value:String(index),label:option}))}/>
            </div>
            {submitted&&<p className={answers[question.id]===question.answer?'correct':'incorrect'}>
              <strong>{answers[question.id]===question.answer?'Correct':answers[question.id]===undefined?'Unanswered':'Incorrect'}</strong>
              {' · '+question.options[question.answer]}</p>}
          </div>)}
        </section>;
      })}
      <div className="toolbar listening-actions">
        <strong role="status">{submitted?score+' of '+allQuestions.length+' correct':answered+' of '+allQuestions.length+' answered'}</strong>
        {submitted?<button className="secondary" onClick={()=>{setAnswers({});setSubmitted(false);}}>Retry part</button>:
          <button onClick={()=>setSubmitted(true)}>Submit answers</button>}
        {submitted&&next&&<a className="button secondary" href={'#listening-part-'+next.part}>Next part</a>}
      </div>
      {submitted&&part.transcript&&<details className="card"><summary>Read transcript</summary><p className="passage">{part.transcript}</p></details>}
    </div>
  </section>;
}
