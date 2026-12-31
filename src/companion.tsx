import { EXT_ID, getCompanionSdk } from './companion/sdk'

getCompanionSdk().register(EXT_ID, {
  pages: {}
})
