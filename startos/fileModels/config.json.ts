import { FileHelper, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'

// The Calls plugin's id, and the two of its settings the 12.1.1:3 migration
// clears.
export const CALLS_PLUGIN_ID = 'com.mattermost.calls'

const callsSettings = z.looseObject({
  ICEServersConfigs: z.string().optional().catch(undefined),
  TURNStaticAuthSecret: z.string().optional().catch(undefined),
})

const shape = z.looseObject({
  PluginSettings: z
    .looseObject({
      Plugins: z
        .looseObject({
          [CALLS_PLUGIN_ID]: callsSettings.optional().catch(undefined),
        })
        .optional()
        .catch(undefined),
    })
    .optional()
    .catch(undefined),
})

export const configJson = FileHelper.json(
  { base: sdk.volumes.mattermost, subpath: './config/config.json' },
  shape,
)
