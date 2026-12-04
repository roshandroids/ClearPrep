import {createApp} from './app';
import {db} from './db';
const app=await createApp(process.argv.includes('--production'));
app.addHook('onClose',()=>db.end());
await app.listen({port:Number(process.env.PORT||3001),host:process.env.HOST||'127.0.0.1'});
console.log(app.listeningOrigin);
for (const signal of ['SIGINT','SIGTERM'] as const) process.once(signal,()=>void app.close());
