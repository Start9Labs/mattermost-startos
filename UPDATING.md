# Updating the upstream version

Mattermost ships with three upstream sources: Mattermost itself (the Team Edition image), PostgreSQL (the official image used as its database), and Coturn (the Calls relay). All are pulled from Docker Hub and pinned by tag in the same manifest. The Coturn image moves independently of Mattermost's; keep it on the tag [`coturn-startos`](https://github.com/Start9Labs/coturn-startos) pins.

## Determining the upstream version

### Mattermost

- Image: [`mattermost/mattermost-team-edition`](https://hub.docker.com/r/mattermost/mattermost-team-edition) on Docker Hub.
- List recent tags:
  ```sh
  curl -fsSL "https://hub.docker.com/v2/repositories/mattermost/mattermost-team-edition/tags?page_size=20&ordering=last_updated" \
    | jq -r '.results[].name' | grep -E '^[0-9]+\.[0-9]+\.[0-9]+$' | sort -Vr
  ```
- Cross-reference [upstream tags](https://github.com/mattermost/mattermost/tags) — tag names match the image tags (minus the leading `v`). Also check release metadata with `gh api repos/mattermost/mattermost/releases/tags/v<version>` and exclude releases marked `prerelease` or `draft`, even when the tag has no prerelease suffix.
- Read the target major version's changelog (`https://docs.mattermost.com/product-overview/mattermost-v<major>-changelog.html`) and [important upgrade notes](https://docs.mattermost.com/administration-guide/upgrade/important-upgrade-notes.html). The GitHub release summaries omit database migrations and breaking changes.
- Current pin: `images.mattermost.source.dockerTag` in `startos/manifest/index.ts` (format: `mattermost/mattermost-team-edition:<version>`).

### PostgreSQL

- Image: [`library/postgres`](https://hub.docker.com/_/postgres) on Docker Hub.
- List recent Alpine tags:
  ```sh
  curl -fsSL "https://hub.docker.com/v2/repositories/library/postgres/tags?page_size=20&ordering=last_updated" \
    | jq -r '.results[].name' | grep -- '-alpine$'
  ```
- Current pin: `images.postgres.source.dockerTag` in `startos/manifest/index.ts` (format: `postgres:<major>-alpine`).
- Bump only when intentionally moving PostgreSQL — keep the major version aligned with what the targeted Mattermost release officially supports. Cross-major upgrades require a database migration, which is **not** handled by this package; coordinate any major bump with a migration plan.

## Applying the bump

In `startos/manifest/index.ts`, update the relevant `dockerTag`:

- Mattermost: `mattermost/mattermost-team-edition:<new version>`
- PostgreSQL: `postgres:<new major>-alpine`
- Coturn: `coturn/coturn:<version>`

Then check the target version's config schema (`server/public/model/config.go` at the tag) for new settings that contact Mattermost's or third parties' servers by default, and update `privacyDefaults` in `startos/utils.ts` and README § Limitations and Differences to match. A new default reaches existing installs only through a migration.

A Mattermost bump can bring a new Calls plugin (`mattermost-plugin-calls-v<version>` in the server's `Makefile` at the tag). `main.ts` configures it through `MM_CALLS_*` variables, so check its `server/configuration.go` and `server/environment.go` for renamed fields, and run a call that relays through TURN Relay before shipping. A Coturn bump needs its own check: `renderTurnserverConf` in `startos/utils.ts` depends on how Coturn maps `external-ip` to `relay-ip` and orders `allowed-peer-ip` before `denied-peer-ip`.
