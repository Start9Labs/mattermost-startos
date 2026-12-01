import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '12.1.1:0',
  releaseNotes: {
    en_US:
      'Updated Mattermost to 12.1.1, a security release with medium-severity fixes. Full notes: https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html',
    es_ES:
      'Mattermost actualizado a 12.1.1, una versión de seguridad con correcciones de gravedad media. Notas completas: https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html',
    de_DE:
      'Mattermost auf 12.1.1 aktualisiert, ein Sicherheitsrelease mit Korrekturen mittlerer Schwere. Vollständige Hinweise: https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html',
    pl_PL:
      'Zaktualizowano Mattermost do wersji 12.1.1, wydania bezpieczeństwa z poprawkami o średnim poziomie zagrożenia. Pełne informacje: https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html',
    fr_FR:
      'Mise à jour de Mattermost vers 12.1.1, une version de sécurité avec des correctifs de gravité moyenne. Notes complètes : https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html',
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
