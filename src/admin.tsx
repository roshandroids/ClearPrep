import {useEffect,useState} from 'react';
import {Link,NavLink,Route,Routes,useParams} from 'react-router-dom';
import {labels,readingFormats,writingFormats,type Exercise} from '../shared/content';
import {api,useApi} from './api';
import {Preview} from './practice';

type Entry={id:string;title:string;skill:string;format:string;status:string;version:number;published_version:number|null;publishedCount:number};
const pretty=(input:unknown)=>JSON.stringify(input,null,2);
const templates = {
  reading:{schemaVersion:1,id:'sample-museum-notice',skill:'reading',format:'bonus',title:'Museum notice',minutes:2,
    blocks:[{type:'paragraph',text:'The museum opens at noon on Tuesday while staff carry out a safety inspection.'}],
    groups:[{kind:'question',template:'When does the museum open on Tuesday? {q1}'}],
    items:[{id:'q1',options:[{id:'noon',label:'Noon'},{id:'one',label:'1 p.m.'}],correctOptionId:'noon',explanation:'The notice says the museum opens at noon on Tuesday.'}]},
  writing:{schemaVersion:1,id:'sample-classroom',skill:'writing',format:'email',title:'A change of classroom',minutes:27,
    scenario:'You are organizing a community class and its room has been reassigned.',
    instructions:['Write an email of 150–200 words.','Explain the change.','Give directions to the new room.','Ask participants to confirm they received your message.']}
};
const description={
  reading:'Create original CELPIP-style Reading exercises. Match the example JSON structure. Allowed formats are correspondence, diagram, information, viewpoints, and bonus. Use structured paragraph blocks or table blocks with headers and equal-width rows. Use distinct stable exercise, item and choice IDs. Each item must appear in exactly one {item-id} placeholder, with one defensible correctOptionId and a passage-based explanation. For correspondence use six question groups and one reply with five inline blanks, with minutes set to 11. A bonus contains one item. Return a JSON object or array only.',
  writing:'Create original CELPIP-style Writing prompts. Match the example JSON structure. Use unique stable exercise IDs, skill writing, and format email or survey. Give an original scenario and specific instructions. Use minutes 27 for email and 26 for survey. For survey, include an options array with exactly two distinct concrete options and ask the writer to justify their choice. For email, omit options. Include no model answers. Return a JSON object or array only.'
};
const message=(error:unknown)=>(error as Error).message;
function ErrorMessage({error}:{error?:string}) {return error?<p className="error" role="alert">{error}</p>:null;}
export function Admin() {
  const [csrf,setCsrf]=useState<string>();
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  useEffect(()=>{let active=true;api<{csrf:string}>('/admin/session').then(data=>{if(active)setCsrf(data.csrf);},()=>{}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
  if(loading) return <p>Checking session…</p>;
  if(!csrf) return <section className="card signin"><h1>Admin sign-in</h1>
    <form onSubmit={async event=>{
      event.preventDefault();
      const form=new FormData(event.currentTarget);
      setError('');
      try {setCsrf((await api<{csrf:string}>('/admin/login',{method:'POST',body:{email:form.get('email'),password:form.get('password')}})).csrf);}
      catch(failure) {setError(message(failure));}
    }}><label>Email<input name="email" type="email" autoComplete="username" required/></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required/></label><button>Sign in</button></form><ErrorMessage error={error}/></section>;
  return <><header className="page-heading"><h1>Content admin</h1></header><nav className="toolbar admin-nav" aria-label="Admin navigation">
    <NavLink to="/admin" end>Overview</NavLink><NavLink to="/admin/questions">Question bank</NavLink><NavLink to="/admin/import">Import JSON</NavLink>
    <button className="secondary" onClick={async()=>{try {await api('/admin/logout',{method:'POST',csrf});setCsrf(undefined);setError('');} catch(failure){setError(message(failure));}}}>Sign out</button>
    </nav><ErrorMessage error={error}/><Routes><Route index element={<Bank overview/>}/><Route path="questions" element={<Bank/>}/>
      <Route path="import" element={<Import csrf={csrf}/>}/><Route path="questions/:id" element={<Edit csrf={csrf}/>}/>
      <Route path="*" element={<p>Admin page unavailable.</p>}/></Routes></>;
}
function Bank({overview=false}:{overview?:boolean}) {
  const {data,error}=useApi<Entry[]>('/admin/questions');
  const [search,setSearch]=useState('');
  const [skill,setSkill]=useState('');
  const [format,setFormat]=useState('');
  const [status,setStatus]=useState('');
  if(error) return <ErrorMessage error={error}/>;
  if(!data) return <p>Loading bank…</p>;
  if(overview) {
    const totals=[
      ...['draft','published','archived'].map(status=>[status[0].toUpperCase()+status.slice(1)+' exercises',data.filter(item=>item.status===status).length]),
      ...['reading','writing'].map(skill=>[skill==='reading'?'Published Reading items':'Published Writing prompts',data.filter(item=>item.skill===skill).reduce((sum,item)=>sum+item.publishedCount,0)])
    ];
    return <section className="library-grid">{totals.map(([title,count])=><div className="card" key={title}><span className="metric">{count}</span><p>{title}</p></div>)}</section>;
  }
  const filters=[['Skill',skill,setSkill,['reading','writing']],['Format',format,setFormat,[...readingFormats,...writingFormats]],['Status',status,setStatus,['draft','published','archived']]] as const;
  const results=data.filter(item=>(item.title+' '+item.id).toLowerCase().includes(search.toLowerCase())&&(!skill||skill===item.skill)&&(!format||format===item.format)&&(!status||status===item.status));
  return <><div className="toolbar filters"><label>Search<input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Title or exercise ID"/></label>
    {filters.map(([name,value,setValue,choices])=><label key={name}>{name}<select value={value} onChange={event=>setValue(event.target.value)}><option value="">All</option>{choices.map(choice=><option key={choice} value={choice}>{labels[choice]??choice}</option>)}</select></label>)}</div>
    {results.length?<div className="table-scroll"><table><thead><tr><th scope="col">Exercise</th><th scope="col">Skill</th><th scope="col">Format</th><th scope="col">Status</th><th scope="col">Version</th></tr></thead>
      <tbody>{results.map(item=><tr key={item.id}><td><Link to={'/admin/questions/'+item.id}>{item.title}</Link></td><td>{item.skill}</td><td>{labels[item.format]}</td><td>{item.status}{item.published_version!==null&&item.version>item.published_version?' · Draft edit':''}</td><td>{item.version}</td></tr>)}</tbody></table></div>:<p>No matching exercises.</p>}</>;
}
function Import({csrf}:{csrf:string}) {
  const [text,setText]=useState('');
  const [preview,setPreview]=useState<Exercise[]>([]);
  const [selected,setSelected]=useState(0);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [pending,setPending]=useState(false);
  const [generator,setGenerator]=useState<'reading'|'writing'>('reading');
  const [prompt,setPrompt]=useState(false);
  const update=(value:string)=>{setText(value);setPreview([]);setSelected(0);setNotice('');setError('');};
  const run=async (mode:'validate'|'save')=>{
    setError('');setNotice('');setPending(true);
    try {
      let content:unknown;
      try {content=JSON.parse(text);} catch(failure){throw Error('Invalid JSON. '+message(failure));}
      const data=await api<{exercises:Exercise[]}>('/admin/import/'+mode,{method:'POST',body:{content},csrf});
      if(mode==='validate') {setPreview(data.exercises);setSelected(0);}
      else {update('');setNotice('Saved '+data.exercises.length+' draft exercise(s).');}
    } catch(failure) {setPreview([]);setError(message(failure));}
    finally{setPending(false);}
  };
  const template=pretty(templates[generator]);
  const generation=description[generator]+'\n\nExample:\n'+template;
  return <><h2>Import exercises</h2><div className="toolbar">
    <label>Template <select value={generator} onChange={event=>setGenerator(event.target.value as typeof generator)}><option value="reading">Reading</option><option value="writing">Writing</option></select></label>
    <a className="button secondary" download={'clearprep-'+generator+'.json'} href={'data:application/json;charset=utf-8,'+encodeURIComponent(template)}>Download JSON</a>
    <button className="secondary" onClick={async()=>{try {await navigator.clipboard.writeText(generation);setNotice('Generation prompt copied.');} catch {setPrompt(true);setNotice('Select and copy the generation prompt below.');}}}>Copy generation prompt</button>
    <button className="secondary" onClick={()=>setPrompt(!prompt)}>{prompt?'Hide':'Show'} generation prompt</button></div>
    {prompt&&<textarea readOnly aria-label="AI generation prompt" value={generation} onFocus={event=>event.target.select()}/>}
    <label>Upload a JSON file<input type="file" accept=".json,application/json" disabled={pending} onChange={async event=>{
      const file=event.target.files?.[0];if(!file)return;
      if(file.size>1024*1024){update('');setError('File exceeds the 1 MB limit.');return;}
      try{update(await file.text());}catch(failure){setError(message(failure));}
    }}/></label>
    <label>Exercise JSON<textarea className="json" value={text} disabled={pending} spellCheck={false} onChange={event=>update(event.target.value)}/></label>
    <div className="toolbar"><button disabled={pending||!text.trim()} onClick={()=>void run('validate')}>Validate and preview</button>
      <button disabled={pending||!preview.length} onClick={()=>void run('save')}>Save drafts</button></div>
    <ErrorMessage error={error}/>{notice&&<p role="status">{notice}</p>}
    {preview.length>0&&<><label>Preview exercise<select value={selected} onChange={event=>setSelected(Number(event.target.value))}>
      {preview.map((exercise,index)=><option key={exercise.id} value={index}>{exercise.title}</option>)}</select></label><Preview key={preview[selected].id} exercise={preview[selected]}/></>}
  </>;
}
type Detail={content:Exercise;version:number;status:string;published_version:number|null};
function Edit({csrf}:{csrf:string}) {
  const {id}=useParams();
  const {data,error}=useApi<Detail>('/admin/questions/'+encodeURIComponent(id!));
  if(!data) return error?<ErrorMessage error={error}/>:<p>Loading exercise…</p>;
  return <Editor key={id} csrf={csrf} initial={data}/>;
}
function Editor({csrf,initial}:{csrf:string;initial:Detail}) {
  const [details,setDetails]=useState(initial);
  const [text,setText]=useState(pretty(initial.content));
  const [pending,setPending]=useState(false);
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const dirty=text!==pretty(details.content);
  const path='/admin/questions/'+details.content.id;
  const doAction=async (action:'edit'|'publish'|'archive')=>{
    setPending(true);setError('');setNotice('');
    try{
      if(action==='edit'){
        let content:unknown;
        try{content=JSON.parse(text);}catch(failure){throw Error('Invalid JSON. '+message(failure));}
        await api(path,{method:'PUT',csrf,body:{content,baseVersion:details.version}});
      }else await api(path+'/'+action,{method:'POST',csrf,body:{version:details.version}});
      const next=await api<Detail>(path);
      setDetails(next);setText(pretty(next.content));
      setNotice(action==='edit'?'Draft version saved.':action==='publish'?'Exercise published.':'Exercise archived.');
    }catch(failure){setError(message(failure));}
    finally{setPending(false);}
  };
  return <><Link to="/admin/questions">Question bank</Link><h2>{details.content.title}</h2>
    <p className="meta">Version {details.version} · {details.status}{details.published_version!==null&&details.version>details.published_version?' · Draft edit':''}</p>
    <label>Exercise JSON<textarea className="json" spellCheck={false} value={text} disabled={pending} onChange={event=>setText(event.target.value)}/></label>
    <div className="toolbar"><button disabled={pending||!dirty} onClick={()=>void doAction('edit')}>Save draft version</button>
      <button disabled={pending||dirty||(details.status==='published'&&details.version===details.published_version)} onClick={()=>void doAction('publish')}>Publish version {details.version}</button>
      <button className="secondary" disabled={pending||dirty||details.status==='archived'} onClick={()=>void doAction('archive')}>Archive exercise</button></div>
    <ErrorMessage error={error}/>{notice&&<p role="status">{notice}</p>}
    <h3>Saved version preview</h3><Preview key={details.version} exercise={details.content}/></>;
}
