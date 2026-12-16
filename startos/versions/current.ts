import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '12.2.0:0',
  releaseNotes: {
    en_US: `Updated Mattermost to 12.2.0.

- New: searchable server logs in the System Console, with level and time filters and live tail
- New: Preview/Code toggle for Markdown file previews and code blocks
- New: quote a text selection or a whole message from the message actions menu
- New: Recent Mentions filters by team, channel, mention type and date, and includes group mentions
- Fix: managed channel categories missing from the sidebar
- Security: failed sign-ins no longer write access tokens to the server log

[Full release notes](https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html)`,
    es_ES: `Mattermost actualizado a 12.2.0.

- Nuevo: registros del servidor con búsqueda en la Consola del sistema, con filtros de nivel y de tiempo y seguimiento en vivo
- Nuevo: alternancia Vista previa/Código en las vistas previas de archivos Markdown y en los bloques de código
- Nuevo: cita una selección de texto o un mensaje completo desde el menú de acciones del mensaje
- Nuevo: Menciones recientes filtra por equipo, canal, tipo de mención y fecha, e incluye las menciones de grupo
- Corrección: categorías de canales gestionadas que faltaban en la barra lateral
- Seguridad: los inicios de sesión fallidos ya no escriben tokens de acceso en el registro del servidor

[Notas completas de la versión](https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html)`,
    de_DE: `Mattermost auf 12.2.0 aktualisiert.

- Neu: durchsuchbare Serverprotokolle in der Systemkonsole, mit Filtern nach Stufe und Zeit und Live-Ansicht
- Neu: Umschalter Vorschau/Code für Markdown-Dateivorschauen und Codeblöcke
- Neu: eine Textauswahl oder eine ganze Nachricht aus dem Aktionsmenü der Nachricht zitieren
- Neu: „Letzte Erwähnungen“ filtert nach Team, Kanal, Erwähnungsart und Datum und enthält Gruppenerwähnungen
- Behoben: verwaltete Kanalkategorien fehlten in der Seitenleiste
- Sicherheit: fehlgeschlagene Anmeldungen schreiben keine Zugriffstoken mehr in das Serverprotokoll

[Vollständige Versionshinweise](https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html)`,
    pl_PL: `Zaktualizowano Mattermost do 12.2.0.

- Nowość: przeszukiwalne logi serwera w Konsoli systemowej, z filtrami poziomu i czasu oraz podglądem na żywo
- Nowość: przełącznik Podgląd/Kod w podglądach plików Markdown i blokach kodu
- Nowość: cytowanie zaznaczonego tekstu lub całej wiadomości z menu akcji wiadomości
- Nowość: Ostatnie wzmianki filtrują według zespołu, kanału, typu wzmianki i daty oraz obejmują wzmianki grupowe
- Poprawka: zarządzane kategorie kanałów znikały z paska bocznego
- Bezpieczeństwo: nieudane logowania nie zapisują już tokenów dostępu w logu serwera

[Pełne informacje o wydaniu](https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html)`,
    fr_FR: `Mattermost mis à jour vers 12.2.0.

- Nouveau : journaux du serveur consultables par recherche dans la Console système, avec filtres de niveau et de période et suivi en direct
- Nouveau : bascule Aperçu/Code pour les aperçus de fichiers Markdown et les blocs de code
- Nouveau : citer une sélection de texte ou un message entier depuis le menu d’actions du message
- Nouveau : les Mentions récentes se filtrent par équipe, canal, type de mention et date, et incluent les mentions de groupe
- Correction : catégories de canaux gérées absentes de la barre latérale
- Sécurité : les connexions échouées n’écrivent plus de jetons d’accès dans le journal du serveur

[Notes de version complètes](https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html)`,
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
