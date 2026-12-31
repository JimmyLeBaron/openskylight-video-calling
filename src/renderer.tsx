import { CallsView } from './renderer/CallsView'
import { IncomingCallOverlay } from './renderer/IncomingCallOverlay'
import { SettingsPanel } from './renderer/SettingsPanel'
import { SpeedDialTile } from './renderer/SpeedDialTile'
import { EXT_ID, getSdk } from './renderer/sdk'

getSdk().register(EXT_ID, {
  tiles: {
    'speed-dial': SpeedDialTile
  },
  pages: {
    calls: CallsView
  },
  settings: SettingsPanel,
  overlay: IncomingCallOverlay
})
