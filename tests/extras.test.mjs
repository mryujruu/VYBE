import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { makePkce, sameState, createSpotify, authorizeUrl, redirectUri } from '../electron/spotify.mjs';
import { parseThemePackage, validTheme, sidecarLyrics, downloadTheme } from '../electron/extras.mjs';

test('PKCE challenge and state validation',()=>{
  const p=makePkce();
  assert.equal(createHash('sha256').update(p.verifier).digest('base64url'),p.challenge);
  assert.equal(sameState(p.state,p.state),true);
  assert.equal(sameState(p.state,'wrong'),false);
});
test('Spotify authorization reuses the browser session without forcing a dialog',()=>{
  const p=makePkce(),url=new URL(authorizeUrl('a'.repeat(32),p));
  assert.equal(url.origin,'https://accounts.spotify.com');
  assert.equal(url.searchParams.get('show_dialog'),'false');
  assert.equal(url.searchParams.get('redirect_uri'),redirectUri);
  assert.equal(url.searchParams.get('code_challenge'),p.challenge);
  assert.equal(url.searchParams.has('client_secret'),false);
});
test('theme packages reject invalid values and remote sources',async()=>{
  const t={name:'Test',bg:'#000000',panel:'#111111',sidebar:'#222222',card:'#333333',accent:'#abcdef',text:'#ffffff',muted:'#aaaaaa',border:'#444444',radius:12,blur:10,spacing:16};
  assert.equal(validTheme(t),true);
  assert.deepEqual(parseThemePackage(JSON.stringify({format:'vybe-theme',version:1,theme:t})),t);
  assert.throws(()=>parseThemePackage(JSON.stringify({format:'vybe-theme',version:1,theme:{...t,accent:'url(evil)'}})));
  await assert.rejects(downloadTheme('http://127.0.0.1/theme'));
});
test('sidecar lyrics and offline Spotify',async()=>{
  const d=mkdtempSync(path.join(tmpdir(),'vybe-extras-'));
  try {
    writeFileSync(path.join(d,'song.lrc'),'[00:01.00]Test line');
    assert.equal(await sidecarLyrics(path.join(d,'song.mp3')),'[00:01.00]Test line');
    const spotify=createSpotify({dataDir:d,safeStorage:{isEncryptionAvailable:()=>false},openExternal:()=>{throw Error('Unexpected network')},isOnline:()=>false});
    await assert.rejects(spotify.connect('a'.repeat(32)),/online mode/);
    await assert.rejects(spotify.saved(),/online mode/);
  } finally {rmSync(d,{recursive:true,force:true})}
});
