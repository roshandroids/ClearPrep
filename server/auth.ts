import {createHash, randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt);
export const token=()=>randomBytes(32).toString('hex');
export const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
export async function hashPassword(password:string) {
  const salt=randomBytes(16).toString('hex');
  return salt+':'+((await derive(password,salt,64)) as Buffer).toString('hex');
}
export async function verifyPassword(password:string,hash:string) {
  const [salt,key]=hash.split(':');
  return timingSafeEqual(await derive(password,salt,64) as Buffer,Buffer.from(key,'hex'));
}
