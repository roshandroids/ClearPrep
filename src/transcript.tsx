import {useEffect,useRef,useState} from 'react';

async function toWhisperWav(blob:Blob) {
  const decoder=new AudioContext();
  try {
    const clip=await decoder.decodeAudioData(await blob.arrayBuffer());
    const frames=Math.min(100*16000,Math.ceil(clip.duration*16000));
    const offline=new OfflineAudioContext(1,frames,16000);
    const source=offline.createBufferSource();
    source.buffer=clip;
    source.connect(offline.destination);
    source.start();
    const samples=(await offline.startRendering()).getChannelData(0);
    const wav=new ArrayBuffer(44+samples.length*2);
    const data=new DataView(wav);
    for(const [offset,label] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']] as const) {
      for(let i=0;i<label.length;i++) data.setUint8(offset+i,label.charCodeAt(i));
    }
    data.setUint32(4,wav.byteLength-8,true);
    data.setUint32(16,16,true);
    data.setUint16(20,1,true);
    data.setUint16(22,1,true);
    data.setUint32(24,16000,true);
    data.setUint32(28,32000,true);
    data.setUint16(32,2,true);
    data.setUint16(34,16,true);
    data.setUint32(40,samples.length*2,true);
    for(let i=0;i<samples.length;i++) {
      data.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),true);
    }
    return wav;
  } finally {await decoder.close();}
}

export function Transcript({recording}:{recording:Blob}) {
  const [text,setText]=useState<string>();
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [pending,setPending]=useState(false);
  const request=useRef<AbortController|null>(null);
  useEffect(()=>()=>request.current?.abort(),[]);

  async function transcribe() {
    if(request.current) return;
    const controller=new AbortController();
    request.current=controller;
    setPending(true);
    setError('');
    setNotice('');
    try {
      const body=await toWhisperWav(recording);
      const response=await fetch('/api/speaking/transcribe',{
        method:'POST',headers:{'Content-Type':'audio/wav'},body,signal:controller.signal
      });
      if(response.status===404) throw Error('Restart ClearPrep with npm run start:local to enable local transcription.');
      const result=await response.json() as {text?:string;error?:string};
      if(!response.ok) throw Error(result.error||'The recording could not be transcribed.');
      if(!result.text) setNotice('No speech was detected in this recording.');
      setText(result.text??'');
    } catch(error) {
      if(!controller.signal.aborted) setError(error instanceof Error?error.message:'Transcription failed.');
    } finally {
      request.current=null;
      if(!controller.signal.aborted) setPending(false);
    }
  }

  return <div className="speaking-transcript">
    {text===undefined&&<button className="secondary" disabled={pending} onClick={()=>void transcribe()}>
      {pending?'Transcribing on this Mac…':'Transcribe recording'}
    </button>}
    {error&&<p className="error" role="alert">{error}</p>}
    {text!==undefined&&<>
      <label>Transcript<textarea value={text} rows={6} onChange={event=>setText(event.target.value)}/></label>
      <button className="secondary" disabled={!text.trim()} onClick={async ()=>{
        try {await navigator.clipboard.writeText(text);setNotice('Transcript copied.');}
        catch {setNotice('Select the transcript and copy it manually.');}
      }}>Copy transcript</button>
    </>}
    {pending&&<p role="status" className="meta">Whisper large-v3 is processing your audio locally.</p>}
    {notice&&<p role="status" className="meta">{notice}</p>}
  </div>;
}
