import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '12.1.1:2',
  releaseNotes: {
    en_US:
      'Backups leave out Mattermost’s log files. Copies made by earlier backups stay on the backup target.',
    es_ES:
      'Las copias de seguridad no incluyen los archivos de registro de Mattermost. Las copias hechas por copias de seguridad anteriores permanecen en el destino.',
    de_DE:
      'Sicherungen enthalten die Protokolldateien von Mattermost nicht. Von früheren Sicherungen angelegte Kopien bleiben auf dem Sicherungsziel.',
    pl_PL:
      'Kopie zapasowe nie obejmują plików logów Mattermost. Kopie utworzone przez wcześniejsze kopie zapasowe pozostają w miejscu docelowym.',
    fr_FR:
      'Les sauvegardes n’incluent pas les fichiers journaux de Mattermost. Les copies faites par les sauvegardes précédentes restent sur la destination.',
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
