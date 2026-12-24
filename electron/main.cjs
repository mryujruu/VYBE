const { app, BrowserWindow, ipcMain, dialog, protocol, net, globalShortcut, Tray, Menu, nativeImage, safeStorage, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { Readable } = require('node:stream');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const crypto = require('node:crypto');
protocol.registerSchemesAsPrivileged([{scheme:'vybe',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true,corsEnabled:true}}]);
const portable = process.argv.includes('--portable') || !!process.env.VYBE_PORTABLE || !!process.env.PORTABLE_EXECUTABLE_DIR;
if (portable) {
  const dir=path.join(process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(process.execPath),'vybe-data');
  fs.mkdirSync(dir,{recursive:true});app.setPath('userData',dir);
}
if (process.env.VYBE_TEST_DATA) app.setPath('userData',process.env.VYBE_TEST_DATA);
let win, mini, tray, db, stateApi, library, backup, extras, spotify, updater, dataDir, cacheDir, scanning = false, lyricScan = false, checkedRelease=null, downloadedUpdate=null;
const watchers = new Map();
const send = (channel, data) => { for (const w of [win,mini]) if (w && !w.isDestroyed()) w.webContents.send(channel,data); };
const changed = () => send('vybe:changed');
const trusted = e => e.senderFrame && (e.senderFrame.url.startsWith('vybe://app/') || /^http:\/\/127\.0\.0\.1:5173\//.test(e.senderFrame.url));
function makeWindow(isMini=false) {
  const w = new BrowserWindow({ width:isMini?420:1380,height:isMini?180:900,minWidth:isMini?320:760,minHeight:isMini?120:540,
    frame:false,backgroundColor:'#13121b',show:false,alwaysOnTop:isMini,
    webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true} });
  w.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  w.webContents.on('will-navigate',(e,url)=>{if(!url.startsWith('vybe://app/') && !/^http:\/\/127\.0\.0\.1:5173\//.test(url)) e.preventDefault()});
  w.once('ready-to-show',()=>w.show());
  const base = process.env.VYBE_DEV ? 'http://127.0.0.1:5173/' : 'vybe://app/';
  w.loadURL(base + (isMini?'?mini=1':''));
  return w;
}
function registerWatch(root) {
  if (watchers.has(root)) return;
  watchers.set(root,library.watchRoot(root,()=>{if(!scanning) scan([root]).catch(()=>{});}));
}
async function scan(roots) {
  if (scanning) throw Error('A library scan is already running');
  scanning = true; const results=[];
  try {
    for (const root of roots) {
      results.push(await library.scanRoot(db,root,cacheDir,p=>send('vybe:scan',p)));
      registerWatch(root);
    }
    return results;
  } finally { scanning=false; changed(); send('vybe:scan',null); }
}
async function serve(req) {
  const url = new URL(req.url);
  if (url.hostname !== 'app') return new Response('Not found',{status:404});
  const media = /^\/(media|art)\/(\d+)$/.exec(url.pathname);
  if (media) {
    const t = db.prepare('SELECT id,path,artwork FROM tracks WHERE id=?').get(Number(media[2]));
    if (!t) return new Response('Not found',{status:404});
    const edit=db.prepare('SELECT data FROM track_edits WHERE trackId=?').get(t.id);
    if(edit) {try {t.artwork=JSON.parse(edit.data).artwork||t.artwork} catch {}}
    const art = media[1]==='art';
    if (art && !/^[a-f0-9]{64}\.(png|jpg|webp)$/.test(t.artwork)) return new Response('Not found',{status:404});
    const file = art ? path.join(cacheDir,t.artwork) : t.path;
    try {
      const stat = await fs.promises.stat(file);
      const headers = {'Accept-Ranges':'bytes','Access-Control-Allow-Origin':'*','Content-Type':art?('image/'+(file.endsWith('.png')?'png':file.endsWith('.webp')?'webp':'jpeg')):({'.mp3':'audio/mpeg','.flac':'audio/flac','.wav':'audio/wav','.m4a':'audio/mp4','.aac':'audio/aac','.ogg':'audio/ogg','.opus':'audio/ogg','.aif':'audio/aiff','.aiff':'audio/aiff'}[path.extname(file).toLowerCase()]||'application/octet-stream')};
      const range = req.headers.get('range'); let start=0,end=stat.size-1,status=200;
      if (range) {
        const m=/^bytes=(\d+)-(\d*)$/.exec(range);
        if (!m) return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+stat.size}});
        start=Number(m[1]); end=m[2]?Math.min(Number(m[2]),end):end;
        if(start>end || start>=stat.size) return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+stat.size}});
        status=206; headers['Content-Range']='bytes '+start+'-'+end+'/'+stat.size;
      }
      headers['Content-Length']=String(end-start+1);
      return new Response(Readable.toWeb(fs.createReadStream(file,{start,end})),{status,headers});
    } catch {return new Response('File unavailable',{status:404});}
  }
  let rel;
  try { rel=decodeURIComponent(url.pathname); } catch {return new Response('Bad request',{status:400});}
  const base=path.join(__dirname,'..','dist');
  const file=path.resolve(base,'.'+(rel==='/'?'/index.html':rel));
  if (!file.startsWith(base+path.sep)) return new Response('Forbidden',{status:403});
  return net.fetch(require('node:url').pathToFileURL(file).href).catch(()=>new Response('Not found',{status:404}));
}
async function init() {
  stateApi=await import('./database.mjs'); library=await import('./library.mjs'); backup=await import('./backup.mjs');
  dataDir=app.getPath('userData'); cacheDir=path.join(dataDir,'artwork');
  db=stateApi.openDatabase(path.join(dataDir,'vybe.sqlite'));
  extras=await import('./extras.mjs');
  updater=await import('./updater.mjs');
  const tokenFile=path.join(dataDir,'github-update-token.bin');
  let updateToken='';
  try {if(safeStorage.isEncryptionAvailable())updateToken=safeStorage.decryptString(await fs.promises.readFile(tokenFile))} catch {}
  const isOnline=()=>{try{return JSON.parse(db.prepare("SELECT value FROM settings WHERE key='preferences'").get()?.value||'{}').networkMode==='online'}catch{return false}};
  const online=()=>{if(!isOnline())throw Error('Switch to online mode in Settings first')};
  spotify=(await import('./spotify.mjs')).createSpotify({dataDir,safeStorage,openExternal:url=>shell.openExternal(url),isOnline});
  protocol.handle('vybe',serve);
  ipcMain.handle('vybe:call',async (e,op,arg={})=>{
    if(!trusted(e)) throw Error('Untrusted renderer');
    switch(op) {
      case 'state': return stateApi.getState(db);
      case 'chooseFolder': {
        const r=await dialog.showOpenDialog(win,{properties:['openDirectory','multiSelections']});
        if(r.canceled) return [];
        for(const root of r.filePaths) db.prepare('INSERT OR IGNORE INTO roots VALUES(?)').run(root);
        changed(); return scan(r.filePaths);
      }
      case 'rescan': return scan(stateApi.getState(db).roots);
      case 'removeRoot': {
        const root=String(arg.path); watchers.get(root)?.(); watchers.delete(root);
        db.prepare('DELETE FROM roots WHERE path=?').run(root);
        db.prepare('DELETE FROM tracks WHERE root=?').run(root); changed(); return true;
      }
      case 'setting': stateApi.saveSetting(db,arg.key,arg.value); return true;
      case 'favorite': db.prepare('UPDATE tracks SET favorite=? WHERE id=?').run(arg.value?1:0,Number(arg.id)); changed(); return true;
      case 'edit': {
        const id=Number(arg.id); const old=db.prepare('SELECT data FROM track_edits WHERE trackId=?').get(id);
        const data=old?JSON.parse(old.data):{};
        for(const k of ['title','artist','album','albumArtist','genre','composer','lyrics','mood','copyright','year','trackNo','discNo']) if(k in (arg.values||{})) data[k]=typeof arg.values[k]==='number'?arg.values[k]:String(arg.values[k]).slice(0,200000);
        db.prepare('INSERT INTO track_edits VALUES(?,?) ON CONFLICT(trackId) DO UPDATE SET data=excluded.data').run(id,JSON.stringify(data)); changed();return true;
      }
      case 'trackTheme': {
        if(arg.theme!==null&&!extras.validTheme(arg.theme))throw Error('Invalid theme');
        extras.saveTrackEdit(db,arg.id,{trackTheme:arg.theme});changed();return true;
      }
      case 'installTheme': {
        let theme;
        if(arg.url){online();theme=await extras.downloadTheme(arg.url)}
        else {
          const r=await dialog.showOpenDialog(win,{properties:['openFile'],filters:[{name:'VYBE themes',extensions:['vybetheme']}]});
          if(r.canceled)return null;
          const stat=await fs.promises.stat(r.filePaths[0]);if(stat.size>65536)throw Error('Theme package is too large');
          theme=extras.parseThemePackage(await fs.promises.readFile(r.filePaths[0],'utf8'));
        }
        return theme;
      }
      case 'lyricsLookup': {
        online();
        if(lyricScan)throw Error('A lyrics lookup is already running');
        const tracks=stateApi.getState(db).tracks.filter(t=>!t.missing&&!t.lyrics&&t.title&&t.artist&&(!arg.id||t.id===Number(arg.id)));
        lyricScan=true;let found=0,checked=0;
        try {
          for(const t of tracks) {
            online();const lyrics=await extras.lookupLyrics(t);checked++;
            const current=stateApi.getState(db).tracks.find(x=>x.id===t.id);
            if(lyrics&&current&&!current.lyrics){extras.saveTrackEdit(db,t.id,{lyrics});found++}
            send('vybe:scan',{root:'Lyrics',count:checked,changed:found,errors:0});
            if(checked<tracks.length)await new Promise(r=>setTimeout(r,400));
          }
          return {found,checked};
        } finally {lyricScan=false;changed();send('vybe:scan',null)}
      }
      case 'saveCopy': {
        const t=db.prepare('SELECT path FROM tracks WHERE id=?').get(Number(arg.id));if(!t)throw Error('Track not found');
        const r=await dialog.showSaveDialog(win,{defaultPath:path.basename(t.path),title:'Save a copy of your local audio file'});
        if(r.canceled||!r.filePath)return false;
        if(path.resolve(r.filePath).toLowerCase()===path.resolve(t.path).toLowerCase())throw Error('Choose a different destination');
        await fs.promises.copyFile(t.path,r.filePath,fs.constants.COPYFILE_EXCL);return true;
      }
      case 'spotifyStatus': return spotify.status();
      case 'spotifyDesktop': {
        online();
        try {await shell.openExternal('spotify:collection:tracks');return true}
        catch {throw Error('Spotify desktop could not be opened. Install Spotify and try again.')}
      }
      case 'spotifySetup': online();await shell.openExternal('https://developer.spotify.com/dashboard');return true;
      case 'spotifyCancel': return spotify.cancel();
      case 'spotifyConnect': {
        const profile=await spotify.connect(arg.clientId);
        if(win&&!win.isDestroyed()){win.show();win.focus()}
        return profile;
      }
      case 'spotifyDisconnect': return spotify.disconnect();
      case 'spotifySaved': return spotify.saved();
      case 'spotifyDevices': return spotify.devices();
      case 'spotifyPlay': return spotify.play(arg.uri,arg.device);
      case 'updateStatus': return {hasToken:!!updateToken,version:app.getVersion()};
      case 'updateToken': {
        const token=String(arg.token||'').trim();
        if(!token){updateToken='';await fs.promises.rm(tokenFile,{force:true});return true}
        if(token.length>512||!safeStorage.isEncryptionAvailable())throw Error('Secure token storage is unavailable');
        await fs.promises.writeFile(tokenFile,safeStorage.encryptString(token),{mode:0o600});
        updateToken=token;checkedRelease=null;downloadedUpdate=null;return true;
      }
      case 'updateCheck': online();checkedRelease=await updater.checkRelease(app.getVersion(),updateToken);downloadedUpdate=null;return checkedRelease;
      case 'updateDownload': {
        online();
        if(!checkedRelease?.newer||!checkedRelease.ready)throw Error('Check for an available release first');
        downloadedUpdate=await updater.downloadInstaller(checkedRelease,updateToken,path.join(dataDir,'updates'));return {version:downloadedUpdate.version};
      }
      case 'updateInstall': {
        if(!downloadedUpdate||await updater.fileHash(downloadedUpdate.path)!==downloadedUpdate.sha256)throw Error('Verified installer is unavailable');
        const result=await shell.openPath(downloadedUpdate.path);if(result)throw Error(result);return true;
      }
      case 'artwork': {
        const r=await dialog.showOpenDialog(win,{filters:[{name:'Images',extensions:['jpg','jpeg','png','webp']}],properties:['openFile']});
        if(r.canceled) return false;
        const buf=await fs.promises.readFile(r.filePaths[0]); if(buf.length>20*1024*1024) throw Error('Artwork exceeds 20 MB');
        const ext=path.extname(r.filePaths[0]).toLowerCase().replace('.jpeg','.jpg');
        const name=crypto.createHash('sha256').update(buf).digest('hex')+ext;
        await fs.promises.mkdir(cacheDir,{recursive:true}); await fs.promises.writeFile(path.join(cacheDir,name),buf);
        const old=db.prepare('SELECT data FROM track_edits WHERE trackId=?').get(Number(arg.id));
        const data={...(old?JSON.parse(old.data):{}),artwork:name};
        db.prepare('INSERT INTO track_edits VALUES(?,?) ON CONFLICT(trackId) DO UPDATE SET data=excluded.data').run(Number(arg.id),JSON.stringify(data)); changed();return true;
      }
      case 'playlist': {const id=stateApi.savePlaylist(db,arg);changed();return id;}
      case 'deletePlaylist': db.prepare('DELETE FROM playlists WHERE id=?').run(Number(arg.id));changed();return true;
      case 'history': db.prepare('INSERT INTO history(trackId,played,seconds) SELECT id,?,? FROM tracks WHERE id=?').run(Date.now(),Math.max(0,Number(arg.seconds)||0),Number(arg.id)); changed(); return true;
      case 'fonts': {
        if(process.platform!=='win32') return ['Segoe UI'];
        try {const {stdout}=await promisify(execFile)('powershell.exe',['-NoProfile','-NonInteractive','-Command','(New-Object System.Drawing.Text.InstalledFontCollection).Families | ForEach-Object { $_.Name }'],{windowsHide:true,maxBuffer:2000000});return stdout.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,1000);} catch {return ['Segoe UI'];}
      }
      case 'export': {
        const kind=arg.kind; const ext=kind==='theme'?'vybetheme':kind==='m3u'?'m3u8':'json';
        const r=await dialog.showSaveDialog(win,{defaultPath:'VYBE-'+kind+'.'+ext,filters:[{name:ext.toUpperCase(),extensions:[ext]}]});
        if(r.canceled || !r.filePath) return false;
        let content;
        if(kind==='backup') content=JSON.stringify(backup.exportBackup(db),null,2);
        else if(kind==='theme') content=JSON.stringify({format:'vybe-theme',version:1,theme:arg.data},null,2);
        else if(kind==='m3u') {const s=stateApi.getState(db); const p=s.playlists.find(x=>x.id===Number(arg.id)); if(!p) throw Error('Playlist not found'); content='#EXTM3U\n'+p.trackIds.map(id=>s.tracks.find(t=>t.id===id)?.path).filter(Boolean).join('\n');}
        else throw Error('Unknown export type');
        await fs.promises.writeFile(r.filePath,content,'utf8');return true;
      }
      case 'import': {
        const kind=arg.kind; const ext=kind==='theme'?'vybetheme':kind==='m3u'?'m3u':'json';
        const r=await dialog.showOpenDialog(win,{properties:['openFile'],filters:[{name:'VYBE files',extensions:ext==='m3u'?['m3u','m3u8']:[ext]}]});
        if(r.canceled) return null;
        const raw=await fs.promises.readFile(r.filePaths[0],'utf8');
        if(kind==='m3u') {
          const s=stateApi.getState(db); const ids=raw.split(/\r?\n/).filter(l=>l.trim()&&!l.startsWith('#')).map(l=>path.resolve(path.dirname(r.filePaths[0]),l.trim())).map(p=>s.tracks.find(t=>t.path.toLowerCase()===p.toLowerCase())?.id).filter(Boolean);
          stateApi.savePlaylist(db,{name:path.basename(r.filePaths[0],path.extname(r.filePaths[0])),trackIds:ids}); changed();return {count:ids.length};
        }
        const data=JSON.parse(raw);
        if(kind==='theme') {if(data.format!=='vybe-theme'||data.version!==1) throw Error('Invalid theme package');return data.theme;}
        if(kind==='backup') return data;
        throw Error('Unknown import type');
      }
      case 'restore': backup.restoreBackup(db,arg.data,arg.sections);changed();return true;
      case 'mini': if(mini&&!mini.isDestroyed()) {mini.focus();return true;} mini=makeWindow(true);mini.on('closed',()=>mini=null);return true;
      case 'window': {
        const w=BrowserWindow.fromWebContents(e.sender);
        if(arg.action==='minimize') w.minimize();
        if(arg.action==='maximize') w.isMaximized()?w.unmaximize():w.maximize();
        if(arg.action==='close') w.close();
        return true;
      }
      case 'action': send('vybe:action',arg);return true;
      case 'publish': if(e.sender===win?.webContents && mini) mini.webContents.send('vybe:player',arg);return true;
      default: throw Error('Unknown operation');
    }
  });
  win=makeWindow();win.on('closed',()=>{win=null;if(mini)mini.close()});
  if(process.env.VYBE_SMOKE) {
    win.webContents.once('did-finish-load',async()=>{
      try {
        await new Promise(r=>setTimeout(r,1800));
        if(process.env.VYBE_SMOKE_PAGE==='spotify') {
          await win.webContents.executeJavaScript("Array.from(document.querySelectorAll('.nav-item')).find(b=>b.textContent.trim()==='Spotify')?.click()");
          await new Promise(r=>setTimeout(r,400));
        }
        const info=await win.webContents.executeJavaScript("({title:document.title,body:document.body.innerText.slice(0,700),bridge:!!window.vybe})");
        const shot=await win.webContents.capturePage();fs.writeFileSync(process.env.VYBE_SMOKE,shot.toPNG());
        console.log('VYBE_SMOKE',JSON.stringify(info));
      } catch(e){console.error('VYBE_SMOKE_ERROR',e);process.exitCode=1}
      app.quit();
    });
  }
  const icon=nativeImage.createFromPath(path.join(__dirname,'icon.png'));
  if(!icon.isEmpty()) {tray=new Tray(icon);tray.setToolTip('VYBE');tray.setContextMenu(Menu.buildFromTemplate([{label:'Open VYBE',click:()=>{win?.show();win?.focus()}},{label:'Play / pause',click:()=>send('vybe:action',{action:'toggle'})},{label:'Quit',click:()=>app.quit()}]));tray.on('click',()=>win?.show());}
  for (const [key,action] of [['MediaPlayPause','toggle'],['MediaNextTrack','next'],['MediaPreviousTrack','previous']]) {
    try {globalShortcut.register(key,()=>send('vybe:action',{action}));} catch {}
  }
  for (const root of stateApi.getState(db).roots) registerWatch(root);
}
app.whenReady().then(init).catch(e=>{dialog.showErrorBox('VYBE could not start',e.stack||String(e));app.quit()});
app.on('window-all-closed',()=>app.quit());
app.on('will-quit',()=>{globalShortcut.unregisterAll();for(const stop of watchers.values())stop();db?.close()});
