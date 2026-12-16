import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'
import { CALLS_PLUGIN_ID, configJson } from '../fileModels/config.json'
import { storeJson } from '../fileModels/store.json'

export const v_12_1_1_3 = VersionInfo.of({
  version: '12.1.1:3',
  releaseNotes: {
    en_US:
      'Mattermost Calls has its own Call Media interface and TURN relay, and no longer uses the Coturn service. For calls over the internet, enable a public IPv4 address on the Call Media interface. For participants on restrictive networks, add a public domain to the TURN Relay interface.',
    es_ES:
      'Mattermost Calls tiene su propia interfaz Call Media y su propio relé TURN, y ya no usa el servicio Coturn. Para llamadas por internet, activa una dirección IPv4 pública en la interfaz Call Media. Para participantes en redes restrictivas, agrega un dominio público a la interfaz TURN Relay.',
    de_DE:
      'Mattermost Calls hat eine eigene Schnittstelle Call Media und ein eigenes TURN-Relay und verwendet den Dienst Coturn nicht mehr. Für Anrufe über das Internet aktivieren Sie eine öffentliche IPv4-Adresse an der Schnittstelle Call Media. Für Teilnehmer in restriktiven Netzwerken fügen Sie der Schnittstelle TURN Relay eine öffentliche Domain hinzu.',
    pl_PL:
      'Mattermost Calls ma własny interfejs Call Media i własny przekaźnik TURN i nie korzysta już z usługi Coturn. Aby prowadzić rozmowy przez internet, włącz publiczny adres IPv4 w interfejsie Call Media. Dla uczestników w restrykcyjnych sieciach dodaj domenę publiczną do interfejsu TURN Relay.',
    fr_FR:
      'Mattermost Calls dispose de sa propre interface Call Media et de son propre relais TURN, et n’utilise plus le service Coturn. Pour les appels par internet, activez une adresse IPv4 publique sur l’interface Call Media. Pour les participants sur des réseaux restrictifs, ajoutez un domaine public à l’interface TURN Relay.',
  },
  migrations: {
    up: async ({ effects }) => {
      if (await storeJson.read((s) => s.callsTurn).once())
        await configJson.merge(effects, {
          PluginSettings: {
            Plugins: {
              [CALLS_PLUGIN_ID]: {
                ICEServersConfigs: undefined,
                TURNStaticAuthSecret: undefined,
              },
            },
          },
        })
      await storeJson.merge(effects, { callsTurn: undefined })
    },
    down: IMPOSSIBLE,
  },
})
