import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { openDatabase, getState, savePlaylist, saveSetting } from '../electron/database.mjs';
import { exportBackup, restoreBackup } from '../electron/backup.mjs';
import { scanRoot, isAudio } from '../electron/library.mjs';

function fixture() {
  const dir=mkdtempSync(path.join(tmpdir(),'vybe-test-'));
  const db=openDatabase(path.join(dir,'test.sqlite'));
  return {dir,db,close(){db.close();rmSync(dir,{recursive:true,force:true})}};
}
function silentWav() {
  // A short silent PCM fixture for decoder and scanner tests.
  const b=Buffer.alloc(44+1600);
  b.write('RIFF',0);b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);
  b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);
  b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(1600,40);return b;
}
test('incremental scan, missing files, unsupported files and persistent playlists',async()=>{
  const f=fixture();
  try {
    const root=path.join(f.dir,'music');mkdirSync(root);const wav=path.join(root,'silence.wav');
    writeFileSync(wav,silentWav());writeFileSync(path.join(root,'ignore.txt'),'text');
    assert.equal(isAudio('ignore.txt'),false);
    const a=await scanRoot(f.db,root,path.join(f.dir,'art'));assert.equal(a.changed,1);
    const b=await scanRoot(f.db,root,path.join(f.dir,'art'));assert.equal(b.changed,0);
    const t=getState(f.db).tracks[0];assert.equal(t.title,'silence');
    const id=savePlaylist(f.db,{name:'Test',trackIds:[t.id]});
    saveSetting(f.db,'preferences',{volume:.4});
    assert.equal(getState(f.db).playlists[0].id,id);
    assert.deepEqual(getState(f.db).playlists[0].trackIds,[t.id]);
    unlinkSync(wav);await scanRoot(f.db,root,path.join(f.dir,'art'));
    assert.equal(getState(f.db).tracks[0].missing,1);
    const backup=exportBackup(f.db);assert.equal(backup.format,'vybe-backup');
    assert.throws(()=>restoreBackup(f.db,{version:99}));
    restoreBackup(f.db,backup,['settings']);assert.equal(getState(f.db).settings.preferences.volume,.4);
  } finally {f.close()}
});
test('invalid playlists roll back and inaccessible roots preserve indexed data',async()=>{
  const f=fixture();
  try {
    assert.throws(()=>savePlaylist(f.db,{name:'  '}));
    const root=path.join(f.dir,'music');mkdirSync(root);writeFileSync(path.join(root,'a.wav'),silentWav());
    await scanRoot(f.db,root,path.join(f.dir,'art'));
    const r=await scanRoot(f.db,path.join(f.dir,'missing'),path.join(f.dir,'art'));
    assert.equal(r.complete,false);assert.equal(getState(f.db).tracks[0].missing,0);
  } finally {f.close()}
});
