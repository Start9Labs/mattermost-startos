import { utils } from '@start9labs/start-sdk'
import { sdk } from '../sdk'
import { configJson } from '../fileModels/config.json'
import { storeJson } from '../fileModels/store.json'
import { privacyDefaults } from '../utils'

const getPassword = (len: number) =>
  utils.getDefaultString({ charset: 'a-z,A-Z,0-9', len })

export const initializeService = sdk.setupOnInit(async (effects, kind) => {
  const store = await storeJson.read().once()
  await storeJson.merge(effects, {
    ...(kind === 'install' && { postgresPassword: getPassword(24) }),
    ...(!store?.turnSecret && { turnSecret: getPassword(32) }),
  })
  // Mattermost fills in every key a partial config.json leaves out on its first start.
  if (kind === 'install') await configJson.merge(effects, privacyDefaults)
})
