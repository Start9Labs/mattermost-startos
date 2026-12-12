<p align="center">
  <img src="icon.png" alt="Mattermost Logo" width="21%">
</p>

# Mattermost on StartOS

> Everything not listed in this document should behave the same as upstream
> Mattermost. If a feature, setting, or behavior is not mentioned here, the
> upstream documentation is accurate and fully applicable — see the
> Documentation section of `instructions.md` for links.

[Mattermost](https://github.com/mattermost/mattermost) is a team messaging platform. This package bundles the PostgreSQL it needs as a private sidecar and a TURN relay for Calls, closes public sign-ups by default, and exposes admin recovery through actions rather than a shell.

- **Upstream repo:** <https://github.com/mattermost/mattermost>
- **Wrapper repo:** <https://github.com/Start9Labs/mattermost-startos>

---

## Table of Contents

- [Image and Container Runtime](#image-and-container-runtime)
- [Volume and Data Layout](#volume-and-data-layout)
- [File Models](#file-models)
- [Dependencies](#dependencies)
- [Network Access and Interfaces](#network-access-and-interfaces)
- [Installation and First-Run Flow](#installation-and-first-run-flow)
- [Actions](#actions)
- [Tasks](#tasks)
- [Health Checks](#health-checks)
- [Backups and Restore](#backups-and-restore)
- [Limitations and Differences](#limitations-and-differences)
- [Quick Reference for AI Consumers](#quick-reference-for-ai-consumers)

---

## Image and Container Runtime

Three unmodified upstream images: Mattermost Team Edition, PostgreSQL, and Coturn.

| Property      | Value                                                                                                |
| ------------- | ---------------------------------------------------------------------------------------------------- |
| Images        | `mattermost/mattermost-team-edition`, `postgres`, `coturn/coturn`                                    |
| Architectures | **x86_64 only**                                                                                      |
| Entrypoint    | Mattermost and PostgreSQL: each image's own. Coturn: `turnserver -c /var/lib/coturn/turnserver.conf` |

| Subcontainer       | Purpose                                                          |
| ------------------ | ---------------------------------------------------------------- |
| `mattermost-sub`   | The `mattermost` daemon — the one to `attach` to                 |
| `postgres-sub`     | The private database                                             |
| `mattermost-chown` | A oneshot that prepares directory ownership before either starts |
| `coturn-sub`       | The TURN relay for Calls, while TURN Relay has a public domain   |
| `mmctl-*`          | Temporary; one per recovery action, running Mattermost's own CLI |

Postgres listens on loopback only, inside the service's own network namespace.

## Volume and Data Layout

Three volumes.

| Volume       | Mount Point                                   | Purpose                                                                            |
| ------------ | --------------------------------------------- | ---------------------------------------------------------------------------------- |
| `mattermost` | six subpaths under `/mattermost`              | Uploads, configuration, logs, server and client plugins, and the local-mode socket |
| `db`         | `/var/lib/postgresql` in `postgres-sub`       | The PostgreSQL data directory                                                      |
| `main`       | `coturn/` → `/var/lib/coturn` in `coturn-sub` | `store.json` at the root, which no container mounts; `coturn/turnserver.conf`      |

The `mattermost` volume is mounted **as six separate subpaths** rather than at its root, so each of Mattermost's directories lands where the image expects it. The `run` subpath is the important one: it holds the local-mode socket, and it is mounted into the recovery actions' subcontainers too — that shared socket is how they reach the running server.

The `chown` oneshot creates all six and hands them to the image's user before anything starts, since StartOS mounts volumes root-owned.

## File Models

Three models: this package's own state, the relay's configuration, and a narrow window onto Mattermost's config file.

| File                     | Format | Modelled                  | Written by                                 |
| ------------------------ | ------ | ------------------------- | ------------------------------------------ |
| `store.json`             | JSON   | Yes — `FileHelper.json`   | Install, every init, and the actions       |
| `coturn/turnserver.conf` | text   | Yes — `FileHelper.string` | Every start, while TURN Relay has a domain |
| `config/config.json`     | JSON   | Two Calls keys only       | Install and two updates                    |

| Key                | Set by                                | Notes                                                           |
| ------------------ | ------------------------------------- | --------------------------------------------------------------- |
| `postgresPassword` | Install                               | The bundled database's password; also used to take backups      |
| `siteUrl`          | Init, then the Set Primary URL action | The address Mattermost builds links from                        |
| `smtp`             | The Configure SMTP action             | StartOS's system SMTP, your own server, or disabled             |
| `signup`           | The Configure Signups action          | Two toggles, both defaulted below                               |
| `turnSecret`       | First init                            | The relay's shared secret; Calls mints TURN credentials from it |
| `pluginUploads`    | The Configure Plugin Uploads action   | Whether System Admins can upload plugins; off by default        |

`siteUrl` is handled by init in two ways. With nothing stored, it stores a public-domain address (preferring HTTPS), then a `.local` address, then the first address, according to availability. With something stored whose hostname is **no longer** one of the interface's addresses, it leaves the stored value alone and raises a `critical` task, because that address is embedded in links Mattermost has already sent. A stored hostname that is still published at a different port or scheme is followed to it.

**`config.json` is Mattermost's own file, and the model is a narrow window onto it.** The only keys modelled are `ICEServersConfigs` and `TURNStaticAuthSecret` under the Calls plugin's `com.mattermost.calls` entry; everything else in the file passes through untouched, because every level of the model is a `z.looseObject` and `merge` writes only the keys it is handed. The update to `12.1.1:3` clears both where Configure Call Relay had set them; Calls' network settings come from the environment (below).

**A handful of privacy defaults are written into `config.json` once, and never again.** Install writes them into a fresh, partial `config.json`, which Mattermost completes with its own defaults on first start; the update to `12.1.0:1` writes them into an existing one. After that they are ordinary Mattermost settings, changed in the System Console:

| Setting                                    | Written              | Upstream default | Effect                                                                                                                 |
| ------------------------------------------ | -------------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `ServiceSettings.EnableSecurityFixAlert`   | `false`              | `true`           | No periodic report (server ID, build, database type, OS, user and team counts) to `securityupdatecheck.mattermost.com` |
| `AnnouncementSettings.AdminNoticesEnabled` | `false`              | `true`           | No in-product notices for admins                                                                                       |
| `AnnouncementSettings.UserNoticesEnabled`  | `false`              | `true`           | No in-product notices for members; with both off, nothing is fetched from Mattermost's notices feed                    |
| `PluginSettings.EnableRemoteMarketplace`   | `false`              | `true`           | The Marketplace lists only the plugins bundled with the server, fetching nothing                                       |
| `EmailSettings.PushNotificationContents`   | `generic_no_channel` | `full`           | Omits message text and channel names from notification text; sender names and routing metadata still reach the relay   |

`generic_no_channel` controls notification text, not the entire payload: the push relay still receives the sender's name, device token, and identifiers for the server, team, channel, post, and thread. `id_loaded` (contents fetched from the server on receipt) would be more private still, but it is an Enterprise feature: Team Edition silently sends `generic` (sender and channel name) in its place. **Push itself is left as Mattermost sets it, which on a fresh install here is off** — Mattermost initialises a missing `config.json` as an upgraded server, so `SendPushNotifications` is `false` and `PushNotificationServer` empty until the owner chooses a server in **System Console → Environment → Push Notification Server**. `instructions.md` tells them so.

**Everything else is configured by environment**, and that is where this package's overrides live:

| Variable                                                                         | Value                                          | Why it differs from leaving Mattermost alone                                                                                                          |
| -------------------------------------------------------------------------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MM_TEAMSETTINGS_ENABLEOPENSERVER`                                               | `false` at install                             | A personal server should be invite-only, not self-service                                                                                             |
| `MM_LOGSETTINGS_ENABLEDIAGNOSTICS`                                               | `false`                                        | No usage telemetry, and no crash reports to Sentry (gated on it too)                                                                                  |
| `MM_SERVICESETTINGS_ENABLELOCALMODE`                                             | `true`                                         | Local mode is what lets the recovery actions administer the server without a network login                                                            |
| `MM_PLUGINSETTINGS_ENABLEUPLOADS`                                                | from `pluginUploads`                           | Upstream's default is also off, but the owner switches it from StartOS, so the System Console shows it locked; an uploaded plugin is server-side code |
| `MM_FILESETTINGS_{DRIVERNAME,DIRECTORY}`, `MM_PLUGINSETTINGS_{,CLIENT}DIRECTORY` | upstream defaults while `pluginUploads` is off | Pinned so files and plugins stay on the `mattermost` volume; unset while uploads are on, so the System Console can choose external storage            |
| `MM_SQLSETTINGS_*`, `MM_SERVICESETTINGS_LISTENADDRESS`                           | derived                                        | Wiring to the bundled database and the published port                                                                                                 |
| `MM_EMAILSETTINGS_*`                                                             | derived                                        | Absent unless SMTP is configured                                                                                                                      |
| `MM_CALLS_UDP_SERVER_ADDRESS`, `MM_CALLS_TCP_SERVER_ADDRESS`                     | empty                                          | Calls uses the container's interfaces, not a saved listen address                                                                                     |
| `MM_CALLS_ENABLE_I_PV6`                                                         | `false`                                        | Calls uses IPv4 only                                                                                                                                   |
| `MM_CALLS_UDP_SERVER_PORT`, `MM_CALLS_TCP_SERVER_PORT`                           | the Call Media port, when reserved             | Calls listens on the port Call Media publishes                                                                                                         |
| `MM_CALLS_ICE_HOST_PORT_OVERRIDE`                                                | the Call Media port, when reserved             | Calls advertises the same port that StartOS publishes and Coturn reaches                                                                               |
| `MM_CALLS_ICE_HOST_OVERRIDE`                                                     | one Call Media IPv4, or empty                  | Calls advertises the published address instead of one it learns from Mattermost's STUN server                                                         |
| `MM_CALLS_ICE_SERVERS_CONFIGS`                                                   | the TURN Relay's URLs, or `[]`                 | Points clients at the bundled relay; `[]` also stops Calls contacting Mattermost's STUN server                                                        |
| `MM_CALLS_TURN_STATIC_AUTH_SECRET`                                               | `turnSecret` while TURN Relay has a domain     | Calls mints short-lived TURN credentials from it                                                                                                      |

`MM_TEAMSETTINGS_ENABLEUSERCREATION` is a second, broader switch, left on by default: turning it off freezes the member list entirely, blocking even invitations.

## Dependencies

None. PostgreSQL and the TURN relay are bundled, so neither is shared with any other service.

## Network Access and Interfaces

Three interfaces, each on its own host.

| Interface  | Id           | Type | Port                                    | Description                                                   |
| ---------- | ------------ | ---- | --------------------------------------- | ------------------------------------------------------------- |
| Web UI     | `ui`         | ui   | 8065                                    | The web client and API, which the apps also use               |
| Call Media | `call-media` | api  | 18443, UDP and TCP; external = internal | Calls' audio and video                                        |
| TURN Relay | `turn`       | api  | UDP and TCP, prefers 3481; TLS on 443   | Relays call media for participants who can't reach Call Media |

StartOS's **Open UI** opens the address chosen in Set Primary URL, when it is one of the Web UI's addresses.

**Call Media's external port must equal its internal one**, because the relay rewrites a peer's address but not its port. Init binds 18443, and if StartOS assigns that binding a different external port, retires it and tries 28443, then 38443. 8443, Calls' own default, is left out: StartTunnel's admin UI holds TCP 8443 on its public IPv4 and refuses a TCP forward there. With no matching port, Call Media is not exported and the `call-media-address` check fails.

**Calls advertises exactly one IPv4: a public one enabled on Call Media if there is one, else a private one.** It maps a single external address onto the container's, so it cannot offer a LAN and a public address at once; with a public address, LAN participants reach it at that public address too. Calls is IPv4-only (`EnableIPv6` stays off). It never discovers its address through STUN.

**The TURN relay limits UDP peers to the Mattermost container address.** Coturn rewrites the advertised Call Media IP (`external-ip`) to that address (`relay-ip`). The peer allowlist matches the IP, not the port. Only UDP peer allocations are enabled (`no-tcp-relay`); clients still reach TURN over UDP, TCP, or TLS. Calls is handed only `turn:` and `turns:` URLs, since it rejects an ICE server entry that mixes STUN and TURN, and mints credentials only for TURN entries.

The TURN Relay interface needs its **own public domain**, since StartOS will not serve one domain on two hosts. StartOS terminates TURN over TLS at that domain. Calls prefers a domain with both plain TURN and TURN over TLS enabled; it advertises only the enabled addresses of the selected domain. Without one, `coturn` does not run and Calls is given no ICE servers.

## Installation and First-Run Flow

Install generates the database password and picks a site URL from the addresses published for the interface: a public domain (preferring HTTPS), then `.local`, then the first address, according to availability. No task is raised on a fresh install when an address is available, and no credential is shown: **the first account created in the web UI becomes the System Admin**, regardless of the sign-up settings.

Two things are worth doing before inviting anyone:

- **Set the site URL to the address people will actually use.** Mattermost builds email links, OAuth callbacks, push-notification payloads, and mobile deep links from it, so changing it later leaves already-sent links pointing at the old one.
- **Configure SMTP**, without which invitations and password resets cannot be sent — and without which the only route back into a locked-out account is the recovery actions here.

## Actions

Seven actions, in two groups.

### Set Primary URL

Chooses which published address Mattermost treats as its site URL.

- **What it changes:** `siteUrl` in `store.json`.
- **Cost:** seconds, then a restart.
- **Repeat safety:** idempotent, but not consequence-free once in use — links already sent keep the old address, and mobile clients configured against it need updating.
- **Input:** a dropdown of the interface's non-local addresses, defaulting to a public domain (preferring HTTPS), then `.local`, then the first address, according to availability. It is pre-filled with the stored URL, following its hostname to a new port or scheme when available; an unavailable stored URL remains in the prefill.

### Configure SMTP

Sets up outbound email for invitations, password resets, and mention notifications.

- **What it changes:** `smtp` in `store.json`; the credentials become Mattermost's email environment on the next start.
- **Cost:** seconds, then a restart.
- **Repeat safety:** idempotent; the form is pre-filled.

### Configure Signups

Two switches: whether accounts can be created at all, and whether sign-up is public.

- **What it changes:** `signup` in `store.json`.
- **Cost:** seconds, then a restart.
- **Repeat safety:** idempotent, and existing accounts are unaffected.
- **The distinction matters.** Public sign-ups off means invite-only — people still join by invitation. Account creation off means nobody new can join at all, including by invitation.

### Configure Plugin Uploads

One toggle, off by default: whether System Admins can install a plugin by uploading its file under **System Console → Plugins → Plugin Management**.

- **What it changes:** `pluginUploads` in `store.json`, which becomes `MM_PLUGINSETTINGS_ENABLEUPLOADS` on the next start, and while off also pins file and plugin storage to the local volume. While it is set, the System Console shows the upload setting as managed by the environment.
- **Cost:** seconds, then a restart.
- **Repeat safety:** idempotent. Turning it off removes nothing — installed plugins stay installed and enabled; only further uploads, including uploading a newer version of an installed plugin, are refused.
- **Why off:** a server plugin runs inside the Mattermost process with its data and database credentials, so upload turns any System Admin session into code execution on the server. The plugins bundled with the server, Calls among them, install without it.

### Recovery — Reset User Password, Promote to System Admin, Demote from System Admin

Three actions grouped under Recovery, each taking a username or email and each **only available while the service is running**, because they reach Mattermost through its local-mode socket rather than over the network.

- **Reset User Password** generates a new password for one account and shows it once. Use it when an admin is locked out and SMTP-based recovery is unavailable.
- **Promote to System Admin** elevates an existing account — the way back in when the original admin has left.
- **Demote from System Admin** reverses that.

None of the three requires being logged in, which is the point: they work when the web interface does not.

## Tasks

One task, raised when the stored URL is unset or its hostname is no longer one of the interface's addresses.

| Task            | Severity   | Raised when                                                                          | Cleared when                                                                                       |
| --------------- | ---------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Set Primary URL | `critical` | The site URL is unset, or its hostname is no longer one of the interface's addresses | The stored URL is one of the interface's addresses again — the action runs, or the address returns |

Init seeds an address when none is stored and one is available. If no address is available, the task is raised even on a fresh install; it also fires when a stored hostname goes away, including when the interface has no addresses at all. `critical` because a wrong site URL breaks email links, mobile clients, and OAuth callbacks in ways that are not obvious from inside the app.

## Health Checks

One per daemon, plus two that report Calls' addresses.

| Check                | Displayed            | Method                                | Grace |
| -------------------- | -------------------- | ------------------------------------- | ----- |
| `postgres`           | "Database"           | `pg_isready`                          | —     |
| `mattermost`         | "Web Interface"      | Port 8065 is listening                | 2 min |
| `call-media-address` | "Call Media Address" | Which address Calls advertises        | —     |
| `coturn`             | "TURN Relay"         | Port 3481 is listening                | —     |
| `turn-address`       | "TURN Relay Address" | Whether the relay has a public domain | —     |

**The two-minute grace covers a first start**, where the database is initialised and Mattermost runs its schema migrations before binding. `postgres` reports `starting` until `pg_isready` succeeds, keeping readiness probes on the SDK's one-second startup interval.

A `mattermost` failure after that points at the application — most often a configuration value it rejects, which it names in the service logs.

**`call-media-address`** succeeds once Call Media has one public IPv4 enabled. It fails when there is no matching port, no IPv4 enabled, only private ones while the Web UI is on clearnet, or more than one at the preferred visibility; otherwise it is disabled, meaning calls reach only the private network. **`turn-address`** succeeds once TURN Relay has a public domain serving both plain TURN and TURN over TLS, fails when the Web UI is on clearnet and the relay is not, and is disabled otherwise. `coturn` exists only while the relay has a domain.

## Backups and Restore

Mixed, and the distinction decides what a restore gives you.

- **`db` is dumped, not copied.** `Backups.withPgDump` takes a logical dump of the Mattermost database, authenticating with the password from `store.json`. The volume's files are never captured; a restore replays the dump into a fresh database.
- **`mattermost` and `main` are copied wholesale** — uploads, configuration, plugins, and `store.json` with the database password, site URL, SMTP settings, and the relay's secret.

The two halves are not independent: the dump is taken with a credential that lives in `store.json`, so a backup missing that file could not be restored.

**Restore is complete** — messages, channels, accounts, and uploaded files all return. If the restored server does not publish the site URL the backup recorded, the task above asks you to choose a new one.

## Limitations and Differences

1. **x86_64 only**, because upstream publishes its image for x86_64 alone. There is no aarch64 or riscv64 build of this package.
2. **PostgreSQL is a private sidecar.** It cannot be shared with another service or replaced with an external database.
3. **Public sign-ups are off at install.** The server is invite-only until you change it; the first account is System Admin regardless.
4. **Usage telemetry and crash reporting stay off.** Security-alert reports, in-product notices and the online Marketplace start off and can be turned back on in the System Console. Push notification text starts with the sender's name, without channel names or message text; routing metadata still reaches the push relay. What can still leave the server: admin-requested latest-version lookups against GitHub's API (successful results cached for 24 hours); push notifications through whichever push server the owner enables; and link previews, which fetch the pages people link to. The scheduled health-dashboard check requires an Enterprise license and does not run in this Team Edition package.
5. **Plugin uploads are off** until turned on in Configure Plugin Uploads, and while they are off, file storage is fixed to the local volume — external storage such as Amazon S3 needs them on.
6. **Local mode is enabled**, which is what makes the recovery actions work without a login. It is reachable only through a socket inside the service.
7. **Changing the site URL restarts the service**, and does not retroactively fix links already sent.
8. **Calls comes prepackaged and enabled.**
9. **StartOS manages Calls' RTC and ICE settings.** The managed settings above are locked in the System Console; there is no way to use another TURN server.
10. **Calls is IPv4-only and advertises one address**; see [Network Access and Interfaces](#network-access-and-interfaces).

---

## Quick Reference for AI Consumers

```yaml
package_id: mattermost
image: mattermost/mattermost-team-edition # plus postgres
architectures:
  - x86_64
subcontainers:
  - mattermost-sub # the application; the one to attach to
  - postgres-sub # private database
  - mattermost-chown # oneshot; directory ownership
  - mmctl-reset-password # temporary; recovery actions (also -promote, -demote)
  - coturn-sub # TURN relay; only while TURN Relay has a domain
volumes:
  mattermost: six subpaths under /mattermost (data, config, logs, plugins, client-plugins, run)
  db: /var/lib/postgresql (in postgres-sub)
  main: store.json at the root (host side); coturn/ → /var/lib/coturn (in coturn-sub)
file_models:
  - store.json
  - coturn/turnserver.conf # every start while TURN Relay has a domain
  - /mattermost/config/config.json # privacy defaults once; two Calls keys cleared once; the rest passes through
startos_managed_env_vars:
  - MM_SQLSETTINGS_DRIVERNAME
  - MM_SQLSETTINGS_DATASOURCE
  - MM_SERVICESETTINGS_LISTENADDRESS
  - MM_SERVICESETTINGS_ENABLELOCALMODE
  - MM_SERVICESETTINGS_LOCALMODESOCKETLOCATION
  - MM_SERVICESETTINGS_SITEURL
  - MM_PLUGINSETTINGS_ENABLEUPLOADS
  - MM_FILESETTINGS_DRIVERNAME # while plugin uploads are off
  - MM_FILESETTINGS_DIRECTORY # while plugin uploads are off
  - MM_PLUGINSETTINGS_DIRECTORY # while plugin uploads are off
  - MM_PLUGINSETTINGS_CLIENTDIRECTORY # while plugin uploads are off
  - MM_LOGSETTINGS_ENABLEDIAGNOSTICS
  - MM_TEAMSETTINGS_ENABLEUSERCREATION
  - MM_TEAMSETTINGS_ENABLEOPENSERVER
  - MM_EMAILSETTINGS_SENDEMAILNOTIFICATIONS # when SMTP is configured
  - MM_EMAILSETTINGS_ENABLESMTPAUTH # when SMTP is configured
  - MM_EMAILSETTINGS_SMTPSERVER # when SMTP is configured
  - MM_EMAILSETTINGS_SMTPPORT # when SMTP is configured
  - MM_EMAILSETTINGS_SMTPUSERNAME # when SMTP is configured
  - MM_EMAILSETTINGS_SMTPPASSWORD # when SMTP is configured
  - MM_EMAILSETTINGS_FEEDBACKEMAIL # when SMTP is configured
  - MM_EMAILSETTINGS_FEEDBACKNAME # when SMTP is configured
  - MM_EMAILSETTINGS_CONNECTIONSECURITY # when SMTP is configured
  - MM_CALLS_UDP_SERVER_ADDRESS
  - MM_CALLS_TCP_SERVER_ADDRESS
  - MM_CALLS_ENABLE_I_PV6 # false
  - MM_CALLS_UDP_SERVER_PORT # the Call Media port
  - MM_CALLS_TCP_SERVER_PORT # the Call Media port
  - MM_CALLS_ICE_HOST_PORT_OVERRIDE # the Call Media port
  - MM_CALLS_ICE_HOST_OVERRIDE # one Call Media IPv4, or empty
  - MM_CALLS_ICE_SERVERS_CONFIGS # TURN Relay URLs, or []
  - MM_CALLS_TURN_STATIC_AUTH_SECRET # while TURN Relay has a domain
  - POSTGRES_USER # postgres-sub
  - POSTGRES_PASSWORD # postgres-sub
  - POSTGRES_DB # postgres-sub
dependencies: []
interfaces:
  ui: { type: ui, port: 8065 }
  call-media:
    {
      type: api,
      port: 18443,
      transport: [udp, tcp],
      fallback_ports: [28443, 38443],
    }
  turn: { type: api, port: 3481, tls_port: 443 }
actions:
  - set-primary-url
  - manage-smtp
  - manage-signup
  - manage-plugin-uploads
  - reset-user-password # only-running
  - promote-to-admin # only-running
  - demote-from-admin # only-running
tasks:
  - { action: set-primary-url, severity: critical }
health_checks:
  - postgres # displayed "Database"
  - mattermost # displayed "Web Interface"
  - call-media-address # displayed "Call Media Address"; success / failure / disabled
  - coturn # displayed "TURN Relay"; only while the relay has a domain
  - turn-address # displayed "TURN Relay Address"; success / failure / disabled
```
