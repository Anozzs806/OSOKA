import { contextBridge, ipcRenderer } from 'electron'
import type { Bridge } from '@shared/state'
const api: Bridge = {
  albumZones: (values) => ipcRenderer.send('album-zones', values),
  send: (action, value) => ipcRenderer.send('control', action, value),
  tilt: (fn) => {
    ipcRenderer.on('tilt', (_, x, y) => fn(x, y))
  },
  subscribe: (fn, level) => {
    ipcRenderer.on('state', (_, s) => fn(s))
    ipcRenderer.on('audio', (_, v, r) => level(v, r))
  },
}
contextBridge.exposeInMainWorld('osoka', api)
