import {registerTranscription} from './transcription';
import Fastify from 'fastify';
import staticFiles from '@fastify/static';
import cookie from '@fastify/cookie';
import {resolve} from 'node:path';
import {db,insertDraft,transaction} from './db';
import {digest,hashPassword,token,verifyPassword} from './auth';
import {validateBatch} from './validate';
import type {Exercise,PublicExercise,Reading,Review} from '../shared/content';

export function publicExercise(content:Exercise, version:number):PublicExercise {
  if (content.skill==='writing') return {...content,version};
  return {...content,version,items:content.items.map(({id,options})=>({id,options}))};
}
const parameters={type:'object',required:['id'],properties:{id:{type:'string',pattern:'^[a-z0-9][a-z0-9-]{0,79}$'}}};
const emailSchema={type:'string',minLength:1,maxLength:254};
const idQuery={type:'object',properties:{version:{type:'integer',minimum:1}}};
const envelope={type:'object',required:['content'],additionalProperties:false,properties:{content:{}}};
const cookieName='clearprep_session';
const fallbackHash=hashPassword(token());

export async function createApp(serveStatic=false) {
  const app=Fastify({logger:true,bodyLimit:1024*1024,ajv:{customOptions:{removeAdditional:false}}});
  await app.register(cookie);
  if(process.env.CLEARPREP_LOCAL==='1') await app.register(registerTranscription);
  app.setErrorHandler((error,request,reply)=>{
    const err=error as {statusCode?:number;code?:string;message:string};
    if(err.code==='23505') return reply.code(409).send({error:'An exercise with this ID already exists. Edit it in the bank.'});
    if (err.statusCode && err.statusCode<500) return reply.code(err.statusCode).send({error:err.message});
    request.log.error(error);
    if (['ECONNREFUSED','ENOTFOUND','28P01','42P01','3D000'].includes(err.code??'') ||
        (error instanceof AggregateError && error.errors.some(cause=>cause?.code==='ECONNREFUSED'))) {
      return reply.code(503).send({error:'The practice database is unavailable. Start ClearPrep with npm run start:local, or check the PostgreSQL setup.'});
    }
    return reply.code(500).send({error:'The server could not complete the request.'});
  });
  app.get('/api/library',async ()=>{
    const {rows}=await db.query(`SELECT content,version FROM exercises e JOIN exercise_versions v
      ON v.exercise_id=e.id AND v.version=e.published_version WHERE e.status='published' ORDER BY e.id`);
    return rows.map(({content,version})=>publicExercise(content,version)).map(item=>({
      id:item.id,title:item.title,skill:item.skill,format:item.format,minutes:item.minutes,version:item.version,
      count:item.skill==='reading'?item.items.length:1
    }));
  });
  app.get<{Params:{id:string};Querystring:{version?:number}}>('/api/exercises/:id',{schema:{params:parameters,querystring:idQuery}},async (request,reply)=>{
    const {rows}=await db.query(`SELECT content,version FROM exercises e JOIN exercise_versions v ON v.exercise_id=e.id
      WHERE e.id=$1 AND e.status='published' AND v.version=e.published_version AND
      ($2::integer IS NULL OR v.version=$2)`,[request.params.id,request.query.version??null]);
    if (!rows[0]) return reply.code(404).send({error:'Exercise unavailable.'});
    return publicExercise(rows[0].content,rows[0].version);
  });
  app.post<{Params:{id:string};Body:{version:number;answers:Record<string,string>}}>('/api/exercises/:id/grade',{
    schema:{params:parameters,body:{type:'object',additionalProperties:false,required:['version','answers'],properties:{version:{type:'integer',minimum:1},answers:{type:'object',maxProperties:100,additionalProperties:{type:'string',maxLength:80}}}}}
  },async (request,reply):Promise<Review|unknown>=>{
    const {version,answers}=request.body;
    const {rows}=await db.query('SELECT content FROM exercise_versions WHERE exercise_id=$1 AND version=$2 AND published_at IS NOT NULL',[request.params.id,version]);
    if (rows[0]?.content.skill!=='reading') return reply.code(404).send({error:'Reading version unavailable.'});
    const content:Reading=rows[0].content;
    for (const [id,selected] of Object.entries(answers)) {
      if (!content.items.find(item=>item.id===id)?.options.some(option=>option.id===selected)) return reply.code(400).send({error:'Invalid answer for '+id});
    }
    const items=content.items.map(item=>({id:item.id,selected:Object.hasOwn(answers,item.id)?answers[item.id]:null,correct:item.correctOptionId,explanation:item.explanation}));
    return {score:items.filter(item=>item.selected===item.correct).length,total:items.length,items};
  });

  await app.register(async admin=>{
    admin.post<{Body:{email:string;password:string}}>('/login',{schema:{body:{type:'object',required:['email','password'],additionalProperties:false,properties:{email:emailSchema,password:{type:'string',minLength:1,maxLength:256}}}}},async (request,reply)=>{
      const origin=request.headers.origin;
      if (origin && new URL(origin).host!==request.host) return reply.code(403).send({error:'Origin denied.'});
      const email=request.body.email.trim().toLowerCase();
      const {rows}=await db.query('SELECT password_hash FROM admins WHERE email=$1',[email]);
      const valid=await verifyPassword(request.body.password,rows[0]?.password_hash??await fallbackHash);
      if (!rows[0] || !valid) return reply.code(401).send({error:'Invalid email or password.'});
      const session=token(),csrf=token();
      await transaction(async client=>{
        await client.query('DELETE FROM admin_sessions WHERE expires_at<=NOW() OR token_hash=$1',[digest(request.cookies[cookieName]??'')]);
        await client.query("INSERT INTO admin_sessions VALUES($1,$2,$3,NOW()+INTERVAL '8 hours')",[digest(session),email,csrf]);
      });
      reply.setCookie(cookieName,session,{httpOnly:true,secure:process.env.COOKIE_SECURE==='true'||request.protocol==='https',sameSite:'strict',path:'/api/admin',maxAge:28800});
      return {csrf};
    });
    await admin.register(async secured=>{
      secured.addHook('onRequest',async (request,reply)=>{
        const session=request.cookies[cookieName];
        if (!session) return reply.code(401).send({error:'Sign in to continue.'});
        const {rows}=await db.query('SELECT csrf FROM admin_sessions WHERE token_hash=$1 AND expires_at>NOW()',[digest(session)]);
        if (!rows[0]) return reply.code(401).send({error:'Session expired.'});
        if (request.method!=='GET' && rows[0].csrf!==request.headers['x-csrf-token']) return reply.code(403).send({error:'Invalid CSRF token.'});
      });
      secured.get('/session',async request=>(await db.query('SELECT csrf FROM admin_sessions WHERE token_hash=$1',[digest(request.cookies[cookieName]!)])).rows[0]);
      secured.post('/logout',async (request,reply)=>{
        await db.query('DELETE FROM admin_sessions WHERE token_hash=$1',[digest(request.cookies[cookieName]!)]);
        return reply.clearCookie(cookieName,{path:'/api/admin'}).send({ok:true});
      });
      secured.get('/questions',async ()=>{
        const {rows}=await db.query(`SELECT e.id,e.status,e.published_version,v.version,v.content,p.content AS published
          FROM exercises e JOIN LATERAL (SELECT version,content FROM exercise_versions WHERE exercise_id=e.id ORDER BY version DESC LIMIT 1) v ON true
          LEFT JOIN exercise_versions p ON p.exercise_id=e.id AND p.version=e.published_version ORDER BY e.id`);
        return rows.map(({content,published,...row})=>({...row,title:content.title,skill:content.skill,format:content.format,
          publishedCount:row.status==='published'?(published.skill==='reading'?published.items.length:1):0}));
      });
      secured.get<{Params:{id:string}}>('/questions/:id',{schema:{params:parameters}},async (request,reply)=>{
        const {rows}=await db.query(`SELECT e.status,e.published_version,v.version,v.content FROM exercises e JOIN exercise_versions v
          ON v.exercise_id=e.id WHERE e.id=$1 ORDER BY v.version DESC LIMIT 1`,[request.params.id]);
        return rows[0]??reply.code(404).send({error:'Exercise not found.'});
      });
      secured.post<{Body:{content:unknown}}>('/import/:mode',{schema:{body:envelope,params:{type:'object',required:['mode'],properties:{mode:{enum:['validate','save']}}}}},async (request,reply)=>{
        const validation=validateBatch(request.body.content);
        if (validation.errors.length) return reply.code(400).send({error:validation.errors.join('\n')});
        const duplicates=await db.query('SELECT id FROM exercises WHERE id=ANY($1)',[validation.exercises.map(exercise=>exercise.id)]);
        if (duplicates.rows.length) return reply.code(409).send({error:duplicates.rows.map(({id})=>id+' already exists. Edit it in the bank.').join('\n')});
        if ((request.params as {mode:string}).mode==='save') await transaction(async client=>{
          for(const exercise of validation.exercises) await insertDraft(client,exercise);
        });
        return {exercises:validation.exercises};
      });
      secured.put<{Params:{id:string};Body:{content:unknown;baseVersion:number}}>('/questions/:id',{schema:{params:parameters,body:{...envelope,required:['content','baseVersion'],properties:{...envelope.properties,baseVersion:{type:'integer',minimum:1}}}}},async (request,reply)=>{
        const validation=validateBatch(request.body.content);
        const exercise=validation.exercises[0];
        if (validation.errors.length || validation.exercises.length!==1 || exercise.id!==request.params.id) return reply.code(400).send({error:validation.errors.join('\n')||'Edit exactly one exercise and preserve its ID.'});
        return transaction(async client=>{
          const current=(await client.query('SELECT skill FROM exercises WHERE id=$1 FOR UPDATE',[exercise.id])).rows[0];
          if (!current) return reply.code(404).send({error:'Exercise not found.'});
          if (current.skill!==exercise.skill) return reply.code(400).send({error:'The exercise skill cannot be changed.'});
          const latest=(await client.query('SELECT MAX(version) AS version FROM exercise_versions WHERE exercise_id=$1',[exercise.id])).rows[0].version;
          if (latest!==request.body.baseVersion) return reply.code(409).send({error:'Another edit was saved. Reload before saving again.'});
          await client.query('INSERT INTO exercise_versions(exercise_id,version,content) VALUES($1,$2,$3)',[exercise.id,latest+1,exercise]);
          return {version:latest+1};
        });
      });
      secured.post<{Params:{id:string;action:string};Body:{version:number}}>('/questions/:id/:action',{schema:{params:{...parameters,required:['id','action'],properties:{...parameters.properties,action:{enum:['publish','archive']}}},body:{type:'object',required:['version'],properties:{version:{type:'integer',minimum:1}}}}},async (request,reply)=>{
        const {id,action}=request.params;
        return transaction(async client=>{
          if (!(await client.query('SELECT 1 FROM exercises WHERE id=$1 FOR UPDATE',[id])).rowCount) return reply.code(404).send({error:'Exercise not found.'});
          const {version}=(await client.query('SELECT MAX(version) AS version FROM exercise_versions WHERE exercise_id=$1',[id])).rows[0];
          if (version!==request.body.version) return reply.code(409).send({error:'Another edit was saved. Reload before continuing.'});
          if (action==='publish') {
            await client.query('UPDATE exercise_versions SET published_at=COALESCE(published_at,NOW()) WHERE exercise_id=$1 AND version=$2',[id,version]);
            await client.query("UPDATE exercises SET status='published',published_version=$2 WHERE id=$1",[id,version]);
          } else await client.query("UPDATE exercises SET status='archived' WHERE id=$1",[id]);
          return {ok:true};
        });
      });
    });
  },{prefix:'/api/admin'});
  if (serveStatic) {
    await app.register(staticFiles,{root:resolve('dist')});
    app.setNotFoundHandler((request,reply)=>request.method==='GET' && !request.url.startsWith('/api/') && request.headers.accept?.includes('text/html')
      ? reply.sendFile('index.html') : reply.code(404).send({error:'Page not found.'}));
  }
  return app;
}
