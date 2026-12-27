import type { Bridge } from '../shared/state'
declare global {
  interface Window {
    osoka: Bridge
  }
}
