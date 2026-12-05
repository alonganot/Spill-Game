// The only bridge between the game page and Electron: which store the build is
// for, Steam achievements, save files, update status, the Update button, and fullscreen. The page gets no Node or
// Electron access beyond this.
const { contextBridge, ipcRenderer } = require('electron');

// main.cjs passes `--spill-flavor=steam|github` and `--spill-steam=on|off`
// (webPreferences.additionalArguments).
const store = process.argv.includes('--spill-flavor=steam') ? 'steam' : 'github';
const steamAvailable = process.argv.includes('--spill-steam=on');

contextBridge.exposeInMainWorld('spillDesktop', {
  /** Which store this build is for: 'steam' (Steam updates it) or 'github' (it updates itself). */
  store,
  /** Whether Steamworks started (the Steam build, launched with Steam running). */
  steam: { available: steamAvailable },
  /** Unlocks a Steam achievement by its API name; false outside Steam or if refused. */
  unlockAchievement(id) {
    return ipcRenderer.invoke('steam:unlockAchievement', id);
  },
  isAchievementUnlocked(id) {
    return ipcRenderer.invoke('steam:isAchievementUnlocked', id);
  },
  /** Calls `listener` with the current update status, then on every change. Returns an unsubscribe. */
  onUpdateStatus(listener) {
    const handler = (_event, status) => listener(status);
    ipcRenderer.on('updates:status', handler);
    ipcRenderer.invoke('updates:status').then(listener);
    return () => ipcRenderer.removeListener('updates:status', handler);
  },
  /** Downloads the available update; it installs and restarts the game when done. */
  downloadUpdate() {
    return ipcRenderer.invoke('updates:download');
  },
  /** Calls `listener` with whether the window is fullscreen, then on every change. Returns an unsubscribe. */
  onFullScreenChange(listener) {
    const handler = (_event, fullscreen) => listener(fullscreen);
    ipcRenderer.on('window:fullscreen', handler);
    ipcRenderer.invoke('window:isFullScreen').then(listener);
    return () => ipcRenderer.removeListener('window:fullscreen', handler);
  },
  setFullScreen(fullscreen) {
    return ipcRenderer.invoke('window:setFullScreen', fullscreen);
  },
  /** The save files (Steam Cloud's copy), by slot: their contents, or null where there's none. */
  readSaves() {
    return ipcRenderer.sendSync('saves:read');
  },
  /** Replaces one save file; resolves false if it couldn't be written. */
  writeSave(slot, contents) {
    return ipcRenderer.invoke('saves:write', slot, contents);
  },
  /** Closes the app. */
  quit() {
    return ipcRenderer.invoke('app:quit');
  },
});
