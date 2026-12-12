import { sdk } from './sdk'
import { T } from '@start9labs/start-sdk'

export const uiPort = 8065
export const postgresPort = 5432
export const postgresUser = 'mmuser'
export const postgresDb = 'mattermost'

// Host id (the `sdk.MultiHost.of` group) vs. the interface id exported on it —
// they differ here.
export const uiHostId = 'ui-multi'
export const uiInterfaceId = 'ui'

export const MM_USER_UID = 2000
export const MM_USER_GID = 2000

export const MATTERMOST_DIR = '/mattermost'
export const POSTGRES_DIR = '/var/lib/postgresql'

export const MM_RUN_DIR = `${MATTERMOST_DIR}/run`
export const MM_LOCAL_SOCKET = `${MM_RUN_DIR}/mattermost_local.socket`

export const mattermostMounts = sdk.Mounts.of()
  .mountVolume({
    volume: sdk.volumes.mattermost,
    subpath: 'data',
    mountpoint: `${MATTERMOST_DIR}/data`,
    readonly: false,
  })
  .mountVolume({
    volume: sdk.volumes.mattermost,
    subpath: 'config',
    mountpoint: `${MATTERMOST_DIR}/config`,
    readonly: false,
  })
  .mountVolume({
    volume: sdk.volumes.mattermost,
    subpath: 'logs',
    mountpoint: `${MATTERMOST_DIR}/logs`,
    readonly: false,
  })
  .mountVolume({
    volume: sdk.volumes.mattermost,
    subpath: 'plugins',
    mountpoint: `${MATTERMOST_DIR}/plugins`,
    readonly: false,
  })
  .mountVolume({
    volume: sdk.volumes.mattermost,
    subpath: 'client-plugins',
    mountpoint: `${MATTERMOST_DIR}/client/plugins`,
    readonly: false,
  })
  .mountVolume({
    volume: sdk.volumes.mattermost,
    subpath: 'run',
    mountpoint: MM_RUN_DIR,
    readonly: false,
  })

export const mmctlMounts = sdk.Mounts.of().mountVolume({
  volume: sdk.volumes.mattermost,
  subpath: 'run',
  mountpoint: MM_RUN_DIR,
  readonly: false,
})

const chownMountpoint = '/mnt/mattermost'

export const chownMounts = sdk.Mounts.of().mountVolume({
  volume: sdk.volumes.mattermost,
  subpath: null,
  mountpoint: chownMountpoint,
  readonly: false,
})

export const chownCommand = [
  'sh',
  '-c',
  `mkdir -p ${chownMountpoint}/data ${chownMountpoint}/config ${chownMountpoint}/logs ${chownMountpoint}/plugins ${chownMountpoint}/client-plugins ${chownMountpoint}/run && chown -R ${MM_USER_UID}:${MM_USER_GID} ${chownMountpoint}`,
] as const satisfies [string, ...string[]]

export const postgresMount = sdk.Mounts.of().mountVolume({
  volume: sdk.volumes.db,
  subpath: null,
  mountpoint: POSTGRES_DIR,
  readonly: false,
})

export function getMattermostSub(effects: T.Effects) {
  return sdk.SubContainer.of(
    effects,
    { imageId: 'mattermost' },
    mattermostMounts,
    'mattermost-sub',
  )
}

export function getChownSub(effects: T.Effects) {
  return sdk.SubContainer.of(
    effects,
    { imageId: 'postgres' },
    chownMounts,
    'mattermost-chown',
  )
}

export function getPostgresSub(effects: T.Effects) {
  return sdk.SubContainer.of(
    effects,
    { imageId: 'postgres' },
    postgresMount,
    'postgres-sub',
  )
}

export function buildDataSource(password: string): string {
  return `postgres://${postgresUser}:${encodeURIComponent(password)}@127.0.0.1:${postgresPort}/${postgresDb}?sslmode=disable&connect_timeout=10`
}

// External must equal internal: the bundled relay rewrites a peer's address,
// not its port. Below 49152, where StartOS assigns unrequested ports, and off
// 8443, where StartTunnel's admin UI refuses a TCP forward.
export const callMediaPorts = [18443, 28443, 38443]
export const callMediaHostId = 'call-media'
export const callMediaInterfaceId = 'call-media'

// Clear of standalone Coturn's 3478 and Jitsi's 3479.
export const turnPort = 3481
export const turnsPort = 443
export const turnHostId = 'turn-multi'
export const turnInterfaceId = 'turn'

export const coturnDataDir = '/var/lib/coturn'
export const coturnConfPath = `${coturnDataDir}/turnserver.conf`

export const coturnMounts = sdk.Mounts.of().mountVolume({
  volume: sdk.volumes.main,
  subpath: 'coturn',
  mountpoint: coturnDataDir,
  readonly: false,
})

// Coturn rewrites a peer equal to its external-ip to its relay-ip, so relaying
// to the Call Media address lands on Calls in this container. Every other peer
// is denied.
export function renderTurnserverConf(cfg: {
  realm: string
  externalIp: string | undefined
  containerIp: string
  secret: string
}): string {
  return (
    [
      `listening-port=${turnPort}`,
      'no-tls',
      'no-tcp-relay',
      `relay-ip=${cfg.containerIp}`,
      `realm=${cfg.realm}`,
      `server-name=${cfg.realm}`,
      'fingerprint',
      'use-auth-secret',
      `static-auth-secret=${cfg.secret}`,
      'no-multicast-peers',
      `allowed-peer-ip=${cfg.containerIp}`,
      'denied-peer-ip=0.0.0.0-255.255.255.255',
      'denied-peer-ip=::-ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff',
      `pidfile=${coturnDataDir}/turnserver.pid`,
      'log-file=stdout',
      ...(cfg.externalIp
        ? [`external-ip=${cfg.externalIp}/${cfg.containerIp}`]
        : []),
    ].join('\n') + '\n'
  )
}

export function mmctlCommand(args: string[]): [string, ...string[]] {
  return ['mmctl', '--local', ...args] as [string, ...string[]]
}

// mmctl has no --local-socket-path flag; it reads the local-mode socket
// location from this env var (default /var/tmp/mattermost_local.socket).
// Point it at the socket on the shared `run` mount so it reaches the daemon.
export const mmctlEnv = { MMCTL_LOCAL_SOCKET_PATH: MM_LOCAL_SOCKET }

// Mattermost's defaults, resolved against the image's /mattermost workdir onto the volume mounts.
export const localStorageEnv = {
  MM_FILESETTINGS_DRIVERNAME: 'local',
  MM_FILESETTINGS_DIRECTORY: './data/',
  MM_PLUGINSETTINGS_DIRECTORY: './plugins',
  MM_PLUGINSETTINGS_CLIENTDIRECTORY: './client/plugins',
}

// Written into config.json once, never on start, so the System Console can change them afterwards.
export const privacyDefaults = {
  ServiceSettings: { EnableSecurityFixAlert: false },
  AnnouncementSettings: {
    AdminNoticesEnabled: false,
    UserNoticesEnabled: false,
  },
  PluginSettings: { EnableRemoteMarketplace: false },
  EmailSettings: { PushNotificationContents: 'generic_no_channel' },
}
