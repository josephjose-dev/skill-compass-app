import { mkdir, realpath, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { createSupabaseAdminStore, exportJourneys, parseFilters, matches } from '../netlify/functions/admin-api.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export function parseArgs(args) {
  const params = new URLSearchParams(); let environment;
  for (let i=0; i<args.length; i+=2) {
    const flag=args[i], value=args[i+1];
    if (!['--env','--school','--from','--to','--source','--grade','--stream','--felt_max','--overridden','--honesty_flag','--wanted_mismatch'].includes(flag) || !value || value.startsWith('--')) throw new Error('Invalid arguments');
    if (flag==='--env') { if (environment) throw new Error('Duplicate environment'); environment=value; }
    else params.append(flag.slice(2),value);
  }
  if (!['dev','prod'].includes(environment)) throw new Error('--env dev|prod required');
  return {environment,filters:parseFilters(params).filters};
}
export async function runBatch({args,store,email,now=()=>new Date(),writeBundle=saveBundle}) {
  const {filters}=parseArgs(args);
  if (typeof email!=='string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Admin email required');
  email=email.trim().toLowerCase();
  if (!await store.isAdmin(email)) throw new Error('Unauthorized');
  const rows=(await store.listJourneys()).filter(row=>matches(row,filters)).sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||''))||a.report_id.localeCompare(b.report_id));
  const bundle=await exportJourneys({store,rows,filters,email,exportedAt:now().toISOString(),via:'cli'});
  return writeBundle(bundle);
}
async function saveBundle(bytes) {
  const directory=resolve(root,'analysis','batches');
  await mkdir(directory,{recursive:true});
  // Reject a batches symlink resolving outside this checkout; never overwrite existing exports.
  if (await realpath(directory)!==resolve(await realpath(root),'analysis','batches')) throw new Error('Unsafe export directory');
  const target=resolve(directory,`compass-${randomUUID()}.zip`);
  await writeFile(target,bytes,{flag:'wx',mode:0o600});
  return target;
}
async function prompt(message) {
  const rl=createInterface({input:process.stdin,output:process.stderr});
  try { return await rl.question(message); } finally { rl.close(); }
}
async function secretPrompt() {
  if (!process.stdin.isTTY) throw new Error('PROD requires an interactive terminal');
  process.stderr.write('PROD service key (hidden): ');
  const input=process.stdin;
  return new Promise((resolveSecret,reject)=>{
    let value=''; const previous=input.isRaw; input.setRawMode(true);input.resume();input.setEncoding('utf8');
    function finish(error) { input.off('data',read);input.setRawMode(previous);input.pause();process.stderr.write('\n'); if(error)reject(error);else resolveSecret(value); }
    function read(chunk) {
      for(const char of chunk) {
        if(char==='\u0003') {finish(new Error('Cancelled'));return;}
        if(char==='\r'||char==='\n') {finish();return;}
        if(char==='\u007f'||char==='\b') value=value.slice(0,-1);
        else if(char>=' ') value+=char;
      }
    }
    input.on('data',read);
  });
}
async function main() {
  const args=process.argv.slice(2), {environment}=parseArgs(args);
  let url,key,email;
  if(environment==='dev') {
    process.loadEnvFile(resolve(root,'local','.env'));
    if(process.env.SUPABASE_ENV?.toUpperCase()!=='DEV') throw new Error('Explicit DEV environment required');
    url=process.env.SUPABASE_URL;key=process.env.SUPABASE_SERVICE_ROLE_KEY;
    email=await prompt('Allowlisted exporting admin email: ');
  } else {
    // Owner-only execution after release sign-off. No PROD credential is loaded from or saved to disk.
    url=await prompt('Owner-approved PROD Supabase HTTPS URL: ');
    email=await prompt('Allowlisted exporting admin email: ');
    key=await secretPrompt();
  }
  if(!url || new URL(url).protocol!=='https:') throw new Error('HTTPS Supabase URL required');
  const output=await runBatch({args,store:createSupabaseAdminStore({url,key}),email});
  key=undefined;console.log(`Export saved: ${output}`);
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(()=>{console.error('Export failed. Check arguments, environment and admin authorization.');process.exitCode=1;});
}
