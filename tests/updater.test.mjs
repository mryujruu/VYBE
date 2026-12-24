import test from 'node:test';
import assert from 'node:assert/strict';
import { compareVersions, checksumFor, downloadInstaller } from '../electron/updater.mjs';
test('release versions compare numerically and reject malformed tags',()=>{
  assert.equal(compareVersions('v0.10.0','0.2.9'),1);
  assert.equal(compareVersions('0.2.0','v0.2.0'),0);
  assert.equal(compareVersions('0.1.9','0.2.0'),-1);
  assert.throws(()=>compareVersions('v1.0.0-beta','1.0.0'));
});
test('checksum manifest requires an exact installer name',async()=>{
  const hash='a'.repeat(64);
  assert.equal(checksumFor(hash+'  VYBE-Setup-0.2.1.exe\n','VYBE-Setup-0.2.1.exe'),hash);
  assert.throws(()=>checksumFor(hash+'  other.exe','VYBE Setup 0.2.0.exe'));
  await assert.rejects(downloadInstaller({newer:true,ready:false},'','unused'));
});
