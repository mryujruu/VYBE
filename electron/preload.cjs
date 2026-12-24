const { contextBridge, ipcRenderer } = require('electron');
const subscribe = channel => fn => {const listener=(_e,data)=>fn(data);ipcRenderer.on(channel,listener);return ()=>ipcRenderer.removeListener(channel,listener);};
contextBridge.exposeInMainWorld('vybe',{
  call:(op,arg)=>ipcRenderer.invoke('vybe:call',op,arg),
  onChanged:subscribe('vybe:changed'), onScan:subscribe('vybe:scan'),
  onAction:subscribe('vybe:action'), onPlayer:subscribe('vybe:player')
});
