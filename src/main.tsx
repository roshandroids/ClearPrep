import {Dropdown} from './dropdown';
import {lazy,Suspense,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter,Link,NavLink,Route,Routes} from 'react-router-dom';
import {labels} from '../shared/content';
import {attemptUrl,getAttempt,getAttempts,useApi,type LibraryItem} from './api';
import {ExercisePage} from './practice';
import {Admin} from './admin';

import './style.css';
import {SpeakingLibrary,SpeakingPage,speakingSetCount} from './speaking';

const ListeningLibrary=lazy(()=>import('./listening').then(module=>({default:module.ListeningLibrary})));
const ListeningPage=lazy(()=>import('./listening').then(module=>({default:module.ListeningPage})));

function Home() {
  const {data,error}=useApi<LibraryItem[]>('/library');
  const recent=getAttempts()[0];
  const reading=data?.filter(item=>item.skill==='reading').reduce((sum,item)=>sum+item.count,0);
  const writing=data?.filter(item=>item.skill==='writing').length;
  return <><section className="hero"><p className="eyebrow">CELPIP Practice</p><h1>Make practice<br/>part of your day.</h1><p>Practise Listening, Reading, Writing, and Speaking. Pick up where you left off on this browser.</p>
    {recent&&<Link className="button" to={attemptUrl(recent)}>{recent.review?'Review':'Resume'} {recent.exercise.title}</Link>}</section>
    {error&&<p role="alert" className="error">{error}</p>}
    <div className="home-grid">{[['Reading',reading,'questions','Study a passage, answer at your own pace, and see explanations after you submit.'],['Writing',writing,'prompts','Practise email and survey responses with a timer and a live word count.'],['Listening',10,'tests','Listen to conversations, reports and discussions, then review your answers.'],['Speaking',speakingSetCount,'sets','Prepare and record responses across eight speaking tasks.']].map(([title,count,unit,description])=>
      <section className="card skill-card" key={title}><div className="eyebrow">{count??'…'} {unit}</div><h2>{title}</h2><p>{description}</p><Link className="button secondary" to={'/'+String(title).toLowerCase()}>Start {title}</Link></section>)}</div></>;
}
function Library({skill}:{skill:'reading'|'writing'}) {
  const {data,error}=useApi<LibraryItem[]>('/library');
  const [format,setFormat]=useState('');
  const items=data?.filter(item=>item.skill===skill&&(!format||item.format===format));
  return <><header className="page-heading"><p className="eyebrow">Practice library</p><h1>{skill==='reading'?'Reading':'Writing'}</h1></header>
    {skill==='writing'&&<div className="filter dropdown-field"><label htmlFor="writing-type">Task type</label>
      <Dropdown id="writing-type" value={format} onChange={setFormat}
        options={[{value:'',label:'All tasks'},{value:'email',label:'Email'},{value:'survey',label:'Survey'}]}/>
    </div>}
    {error?<p className="error" role="alert">{error}</p>:!items?<p>Loading library…</p>:!items.length?<p>No matching exercises.</p>:<>
      {skill==='reading'&&<section className="library-grid" aria-label="Reading sets">{items.filter(item=>item.format!=='bonus').sort((a,b)=>['correspondence','diagram','information','viewpoints'].indexOf(a.format)-['correspondence','diagram','information','viewpoints'].indexOf(b.format)).map(item=><LibraryCard key={item.id} item={item}/>)}</section>}
      {skill==='reading'&&items.some(item=>item.format==='bonus')&&<h2 className="bonus-heading">Bonus practice</h2>}
      <section className="library-grid" aria-label={skill==='reading'?'Bonus practice':'Writing prompts'}>{items.filter(item=>skill==='writing'||item.format==='bonus').map(item=><LibraryCard key={item.id} item={item}/>)}</section>
    </>}
  </>;
}
function LibraryCard({item}:{item:LibraryItem}) {
  const saved=getAttempt(item.id,item.version);
  const answered=saved?.exercise.skill==='reading'&&!saved.review
    ?saved.exercise.items.filter(question=>Object.hasOwn(saved.answers,question.id)&&saved.answers[question.id]).length:0;
  return <article className="card"><p className="eyebrow">{labels[item.format]}</p><h2>{item.title}</h2>
    <p className="meta">{[item.skill==='reading'?item.count+(item.count===1?' question':' questions'):'',item.minutes?item.minutes+' min':'',saved?.review?'Score '+saved.review.score+'/'+saved.review.total:saved&&item.skill==='writing'?'Draft saved':''].filter(Boolean).join(' · ')}</p>
    {answered>0&&<div className="library-completion">
      <span>{Math.round(answered/item.count*100)}% complete</span><span>{answered}/{item.count} answered</span>
      <progress max={item.count} value={answered} aria-label="Questions answered"/>
    </div>}
    <Link className="button secondary" to={'/'+item.skill+'/'+item.id+'?version='+item.version}>{saved?.review?'Review':saved?'Resume':'Open exercise'}</Link></article>;
}
function Progress() {
  const attempts=getAttempts();
  return <><header className="page-heading"><h1>My Practice</h1><p>Drafts and results saved in this browser.</p></header>
    {attempts.length?<div className="library-grid">{attempts.map(attempt=><article key={attemptUrl(attempt)} className="card">
      <p className="eyebrow">{labels[attempt.exercise.format]}</p><h2>{attempt.exercise.title}</h2>
      <p className="meta">{attempt.review?'Score '+attempt.review.score+'/'+attempt.review.total:attempt.exercise.skill==='writing'&&attempt.response?'Saved response':'In progress'} · {new Date(attempt.updated).toLocaleDateString()}</p>
      <Link className="button secondary" to={attemptUrl(attempt)}>{attempt.review?'Review':'Resume'}</Link></article>)}</div>:<p>No saved practice yet.</p>}</>;
}
function App() {
  return <BrowserRouter><a className="skip" href="#main">Skip to content</a><header className="site-header"><div className="nav-wrap">
    <Link className="brand" to="/"><span aria-hidden="true">C</span>ClearPrep</Link>
    <nav className="primary-nav" aria-label="Main navigation">
      <NavLink to="/reading">Reading</NavLink>
      <NavLink to="/listening">Listening</NavLink>
      <NavLink to="/writing">Writing</NavLink>
      <NavLink to="/speaking">Speaking</NavLink>
      <NavLink to="/progress">My Practice</NavLink>
    </nav>
    <NavLink className="admin-link" to="/admin">Admin</NavLink></div></header><main id="main" tabIndex={-1}><Routes>
      <Route path="/" element={<Home/>}/><Route path="/reading" element={<Library key="reading" skill="reading"/>}/><Route path="/writing" element={<Library key="writing" skill="writing"/>}/>
      <Route path="/reading/:id" element={<ExercisePage skill="reading"/>}/><Route path="/writing/:id" element={<ExercisePage skill="writing"/>}/>
      <Route path="/listening" element={<Suspense fallback={<p>Loading Listening…</p>}><ListeningLibrary/></Suspense>}/><Route path="/listening/:test/:part?" element={<Suspense fallback={<p>Loading exercise…</p>}><ListeningPage/></Suspense>}/>
      <Route path="/speaking" element={<SpeakingLibrary/>}/><Route path="/speaking/:id/:part" element={<SpeakingPage/>}/>
      <Route path="/progress" element={<Progress/>}/><Route path="/admin/*" element={<Admin/>}/><Route path="*" element={<><h1>Page unavailable</h1><Link to="/">Go home</Link></>}/>
    </Routes></main></BrowserRouter>;
}
createRoot(document.getElementById('root')!).render(<App/>);
