import { checkRelease, downloadInstaller } from '../electron/updater.mjs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
const {version}=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
const token=process.env.GITHUB_TOKEN||process.env.GH_TOKEN||'';
try {
  const release=await checkRelease(version,token);
  if(!release.newer){console.log('VYBE '+version+' is up to date.');process.exit(0)}
  console.log('VYBE '+release.version+' is available. '+release.url);
  if(!release.ready){console.log('Installer assets are still being built.');process.exit(1)}
  if(process.argv.includes('--check'))process.exit(0);
  const file=await downloadInstaller(release,token,path.resolve('.vybe-updates'));
  console.log('Verified installer: '+file.path);
  if(process.argv.includes('--install')){
    if(process.platform!=='win32')throw Error('Installation requires Windows');
    const child=spawn(file.path,[],{detached:true,stdio:'ignore'});child.unref();
  }
} catch(e){console.error(e.message);process.exitCode=1}
