import {readFile,readdir} from 'node:fs/promises';
import {db,transaction,insertDraft} from './db';
import {bank} from '../shared/bank';
import {loadPacks} from './packs';
import {validateBatch} from './validate';
import {hashPassword} from './auth';
try {
  if (process.argv[2]==='migrate') {
    await transaction(async client=>{
      await client.query('SELECT pg_advisory_xact_lock(671216)');
      await client.query('CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY)');
      const dir=new URL('./migrations/',import.meta.url);
      for(const file of (await readdir(dir)).filter(name=>name.endsWith('.sql')).sort()) {
        if ((await client.query('SELECT 1 FROM migrations WHERE name=$1',[file])).rowCount) continue;
        await client.query(await readFile(new URL(file,dir),'utf8'));
        await client.query('INSERT INTO migrations VALUES($1)',[file]);
        console.log('Applied',file);
      }
    });
  } else if (process.argv[2]==='seed') {
    const validation=validateBatch([...bank,...loadPacks()],1000);
    if (validation.errors.length) throw Error(validation.errors.join('\n'));
    const email=(process.env.ADMIN_EMAIL||'admin@clearprep.local').toLowerCase();
    const password=process.env.ADMIN_PASSWORD;
    const guestOnly = !password && process.argv.includes('--guest-without-password');
    if (!guestOnly && (!password || password.length<12)) throw Error('Set ADMIN_PASSWORD to at least 12 characters before seeding.');
    const passwordHash = password ? await hashPassword(password) : undefined;
    if (guestOnly) console.log('Guest practice is available. Set ADMIN_PASSWORD in .env to enable admin sign-in on the next start.');
    await transaction(async client=>{
      await client.query('SELECT pg_advisory_xact_lock(671217)');
      if (passwordHash) await client.query('INSERT INTO admins VALUES($1,$2) ON CONFLICT(email) DO UPDATE SET password_hash=excluded.password_hash',[email,passwordHash]);
      for(const exercise of validation.exercises) {
        if ((await client.query('SELECT 1 FROM exercises WHERE id=$1',[exercise.id])).rowCount) continue;
        await insertDraft(client,exercise);
        await client.query('UPDATE exercise_versions SET published_at=NOW() WHERE exercise_id=$1 AND version=1',[exercise.id]);
        await client.query("UPDATE exercises SET status='published',published_version=1 WHERE id=$1",[exercise.id]);
      }
    });
    console.log('Seed complete');
  } else throw Error('Specify migrate or seed.');
} finally {await db.end();}
