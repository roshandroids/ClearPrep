import {execFile} from 'node:child_process';
import {access,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {promisify} from 'node:util';
import type {FastifyInstance} from 'fastify';

const run=promisify(execFile);
const maxBytes=44+100*16000*2;

function isPracticeWav(audio:Buffer) {
  return audio.length>44 && audio.length%2===0 &&
    audio.toString('ascii',0,4)==='RIFF' && audio.readUInt32LE(4)===audio.length-8 &&
    audio.toString('ascii',8,16)==='WAVEfmt ' && audio.readUInt32LE(16)===16 &&
    audio.readUInt16LE(20)===1 && audio.readUInt16LE(22)===1 &&
    audio.readUInt32LE(24)===16000 && audio.readUInt32LE(28)===32000 &&
    audio.readUInt16LE(32)===2 && audio.readUInt16LE(34)===16 &&
    audio.toString('ascii',36,40)==='data' && audio.readUInt32LE(40)===audio.length-44;
}

export async function registerTranscription(app:FastifyInstance) {
  app.addContentTypeParser('audio/wav',{parseAs:'buffer',bodyLimit:maxBytes},(_request,body,done)=>done(null,body));
  let busy=false;
  let useCpu=process.env.WHISPER_CPU==='1';
  app.post<{Body:Buffer}>('/api/speaking/transcribe',{bodyLimit:maxBytes},async (request,reply)=>{
    if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(request.ip)||
      !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(request.host)) {
      return reply.code(403).send({error:'Transcription is available on localhost only.'});
    }
    const origin=request.headers.origin;
    if(origin&&origin!=='http://'+request.host&&origin!=='https://'+request.host) {
      return reply.code(403).send({error:'Open ClearPrep directly on localhost to transcribe.'});
    }
    if(!Buffer.isBuffer(request.body)||!isPracticeWav(request.body)) {
      return reply.code(400).send({error:'The recording could not be read as mono 16 kHz WAV.'});
    }
    if(busy) return reply.code(429).send({error:'Whisper is already transcribing a recording. Try again shortly.'});
    const binary=resolve(process.env.WHISPER_CLI||'.local/whisper/whisper-cli');
    const model=resolve(process.env.WHISPER_MODEL||'.local/whisper/ggml-large-v3.bin');
    busy=true;
    let directory:string|undefined;
    try {
      try {await Promise.all([access(binary),access(model)]);}
      catch {return reply.code(503).send({error:'Local Whisper is not installed. See Speaking transcription in README.md.'});}
      directory=await mkdtemp(join(tmpdir(),'clearprep-audio-'));
      const input=join(directory,'audio.wav');
      const output=join(directory,'transcript');
      await writeFile(input,request.body,{mode:0o600});
      const args=['--model',model,'--file',input,'--language','en','--output-txt','--output-file',output,'--no-prints'];
      const limits={timeout:240000,maxBuffer:1024*1024};
      try {
        await run(binary,useCpu?[...args,'--no-gpu']:args,limits);
      } catch(error) {
        const failure=error as {signal?:string;stderr?:string};
        if(useCpu||(failure.signal!=='SIGABRT'&&!/ggml_metal|Metal buffer/.test(failure.stderr??''))) throw error;
        useCpu=true;
        request.log.warn('Whisper GPU initialization failed; retrying on CPU');
        await run(binary,[...args,'--no-gpu'],limits);
      }
      const text=(await readFile(output+'.txt','utf8')).trim();
      return {text};
    } catch(error) {
      request.log.error({code:(error as NodeJS.ErrnoException).code},'Local Whisper failed');
      return reply.code(500).send({error:'Whisper could not transcribe this clip. Try again with a shorter recording.'});
    } finally {
      try {if(directory) await rm(directory,{recursive:true,force:true});}
      finally {busy=false;}
    }
  });
}
