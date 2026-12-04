import pg from 'pg';
import {existsSync} from 'node:fs';
import type {Exercise} from '../shared/content';
if (existsSync('.env')) process.loadEnvFile('.env');
export const db = new pg.Pool({connectionString:process.env.DATABASE_URL});
export async function transaction<T>(work:(client:pg.PoolClient)=>Promise<T>) {
  const client=await db.connect();
  try {
    await client.query('BEGIN');
    const result=await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {client.release();}
}
export async function insertDraft(client:pg.PoolClient,exercise:Exercise) {
  await client.query('INSERT INTO exercises(id, skill) VALUES($1,$2)',[exercise.id,exercise.skill]);
  await client.query('INSERT INTO exercise_versions(exercise_id,version,content) VALUES($1,1,$2)',[exercise.id,exercise]);
}
