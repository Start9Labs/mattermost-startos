import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '12.1.1:2',
  releaseNotes: {
    en_US: 'Fixed a hang that could keep Mattermost from starting or stopping.',
    es_ES:
      'Se corrigió un bloqueo que podía impedir el inicio o la detención de Mattermost.',
    de_DE:
      'Behebt einen Fehler, durch den Mattermost beim Starten oder Stoppen hängen bleiben konnte.',
    pl_PL:
      'Naprawiono błąd, który mógł powodować zawieszanie się Mattermost podczas uruchamiania lub zatrzymywania.',
    fr_FR:
      'Correction d’un blocage qui pouvait empêcher le démarrage ou l’arrêt de Mattermost.',
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
