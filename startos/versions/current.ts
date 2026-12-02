import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '12.1.1:1',
  releaseNotes: {
    en_US:
      'External file storage such as Amazon S3 requires plugin uploads to be allowed; otherwise files are kept on this server.',
    es_ES:
      'El almacenamiento de archivos externo, como Amazon S3, requiere permitir la subida de complementos; de lo contrario, los archivos se guardan en este servidor.',
    de_DE:
      'Externer Dateispeicher wie Amazon S3 erfordert, dass Plugin-Uploads erlaubt sind; andernfalls werden Dateien auf diesem Server gespeichert.',
    pl_PL:
      'Zewnętrzna pamięć plików, taka jak Amazon S3, wymaga zezwolenia na przesyłanie wtyczek; w przeciwnym razie pliki są przechowywane na tym serwerze.',
    fr_FR:
      "Le stockage de fichiers externe, comme Amazon S3, nécessite d'autoriser le téléversement de plugins ; sinon, les fichiers sont conservés sur ce serveur.",
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
