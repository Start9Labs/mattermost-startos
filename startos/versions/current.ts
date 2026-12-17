import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '12.2.1:0',
  releaseNotes: {
    en_US:
      'Updated Mattermost to 12.2.1, a security release with fixes for several medium to high severity vulnerabilities. [Full release notes](https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html)',
    es_ES:
      'Mattermost actualizado a 12.2.1, una versión de seguridad que corrige varias vulnerabilidades de gravedad media a alta. [Notas completas de la versión](https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html)',
    de_DE:
      'Mattermost auf 12.2.1 aktualisiert, ein Sicherheitsupdate, das mehrere Schwachstellen mittlerer bis hoher Schwere behebt. [Vollständige Versionshinweise](https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html)',
    pl_PL:
      'Zaktualizowano Mattermost do 12.2.1 – wydanie bezpieczeństwa z poprawkami kilku luk o średniej i wysokiej wadze. [Pełne informacje o wydaniu](https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html)',
    fr_FR:
      'Mattermost mis à jour vers 12.2.1, une version de sécurité qui corrige plusieurs vulnérabilités de gravité moyenne à élevée. [Notes de version complètes](https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html)',
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
