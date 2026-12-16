import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '12.2.0:0',
  releaseNotes: {
    en_US: `Updated Mattermost to 12.2.0.

**Before updating:** If your SMTP settings use STARTTLS, make sure your mail server supports it. Mattermost no longer sends email if STARTTLS fails.

- New: searchable server logs in the System Console, with level and time filters and live tail
- New: Preview/Code toggle for Markdown file previews and code blocks
- New: quote selected text or a whole message
- New: Recent Mentions filters by team, channel, mention type and date, and includes group mentions
- Fix: managed channel categories missing from the sidebar

[Full release notes](https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html)`,
    es_ES: `Mattermost actualizado a 12.2.0.

**Antes de actualizar:** Si tu configuración SMTP usa STARTTLS, comprueba que tu servidor de correo lo admite. Mattermost ya no envía correos si STARTTLS falla.

- Nuevo: registros del servidor con búsqueda en la Consola del sistema, con filtros de nivel y de tiempo y seguimiento en vivo
- Nuevo: alternancia Vista previa/Código en las vistas previas de archivos Markdown y en los bloques de código
- Nuevo: cita el texto seleccionado o un mensaje completo
- Nuevo: Menciones recientes filtra por equipo, canal, tipo de mención y fecha, e incluye las menciones de grupo
- Corrección: categorías de canales gestionadas que faltaban en la barra lateral

[Notas completas de la versión](https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html)`,
    de_DE: `Mattermost auf 12.2.0 aktualisiert.

**Vor dem Update:** Wenn in den SMTP-Einstellungen STARTTLS ausgewählt ist, prüfen Sie, ob Ihr Mailserver es unterstützt. Mattermost sendet keine E-Mails mehr, wenn STARTTLS fehlschlägt.

- Neu: durchsuchbare Serverprotokolle in der Systemkonsole, mit Filtern nach Stufe und Zeit und Live-Ansicht
- Neu: Umschalter Vorschau/Code für Markdown-Dateivorschauen und Codeblöcke
- Neu: ausgewählten Text oder eine ganze Nachricht zitieren
- Neu: „Letzte Erwähnungen“ filtert nach Team, Kanal, Erwähnungsart und Datum und enthält Gruppenerwähnungen
- Behoben: verwaltete Kanalkategorien fehlten in der Seitenleiste

[Vollständige Versionshinweise](https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html)`,
    pl_PL: `Zaktualizowano Mattermost do 12.2.0.

**Przed aktualizacją:** Jeśli w ustawieniach SMTP wybrano STARTTLS, sprawdź, czy serwer pocztowy obsługuje ten tryb. Mattermost nie wyśle e-maila, jeśli nie uda się nawiązać połączenia przez STARTTLS.

- Nowość: przeszukiwalne logi serwera w Konsoli systemowej, z filtrami poziomu i czasu oraz podglądem na żywo
- Nowość: przełącznik Podgląd/Kod w podglądach plików Markdown i blokach kodu
- Nowość: cytowanie zaznaczonego tekstu lub całej wiadomości
- Nowość: Ostatnie wzmianki filtrują według zespołu, kanału, typu wzmianki i daty oraz obejmują wzmianki grupowe
- Poprawka: zarządzane kategorie kanałów znikały z paska bocznego

[Pełne informacje o wydaniu](https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html)`,
    fr_FR: `Mattermost mis à jour vers 12.2.0.

**Avant la mise à jour :** Si votre configuration SMTP utilise STARTTLS, vérifiez que votre serveur de messagerie le prend en charge. Mattermost n’envoie plus d’e-mails si STARTTLS échoue.

- Nouveau : journaux du serveur consultables par recherche dans la Console système, avec filtres de niveau et de période et suivi en direct
- Nouveau : bascule Aperçu/Code pour les aperçus de fichiers Markdown et les blocs de code
- Nouveau : citer le texte sélectionné ou un message entier
- Nouveau : les Mentions récentes se filtrent par équipe, canal, type de mention et date, et incluent les mentions de groupe
- Correction : catégories de canaux gérées absentes de la barre latérale

[Notes de version complètes](https://docs.mattermost.com/product-overview/mattermost-v12-changelog.html)`,
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
