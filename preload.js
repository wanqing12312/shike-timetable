const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('timetableBridge', {
  connectCampus: (url) => ipcRenderer.invoke('campus:connect', url),
  onScheduleImported: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('schedule-imported', listener);
    return () => ipcRenderer.removeListener('schedule-imported', listener);
  },
  onScheduleSyncAborted: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('schedule-sync-aborted', listener);
    return () => ipcRenderer.removeListener('schedule-sync-aborted', listener);
  },
});
