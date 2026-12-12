import { T } from '@start9labs/start-sdk'
import { storeJson } from './fileModels/store.json'
import { turnserverConf } from './fileModels/turnserver.conf'
import { i18n } from './i18n'
import { matchingCallMediaPorts } from './interfaces'
import { primaryUrl } from './primaryUrl'
import { sdk } from './sdk'
import {
  buildDataSource,
  callMediaHostId,
  callMediaInterfaceId,
  callMediaPorts,
  chownCommand,
  coturnConfPath,
  coturnDataDir,
  coturnMounts,
  getChownSub,
  getMattermostSub,
  getPostgresSub,
  localStorageEnv,
  MM_LOCAL_SOCKET,
  postgresDb,
  postgresUser,
  renderTurnserverConf,
  turnHostId,
  turnInterfaceId,
  turnPort,
  uiHostId,
  uiInterfaceId,
  uiPort,
} from './utils'

export const main = sdk.setupMain(async ({ effects }) => {
  console.info(i18n('Starting Mattermost!'))

  const store = await storeJson.read().const(effects)
  if (!store) {
    throw new Error(i18n('store.json not found'))
  }
  const {
    postgresPassword = '',
    smtp,
    signup,
    turnSecret,
    pluginUploads,
  } = store
  const siteUrl = await primaryUrl.bestUsable(effects).const()

  // Pion maps one external address onto the container's, so Calls gets one.
  const callMedia = await sdk.host
    .getOwn(effects, callMediaHostId, (host) => {
      for (const port of matchingCallMediaPorts(host)) {
        const binding = host?.bindings[port]
        const iface = binding?.interfaces[callMediaInterfaceId]
        if (!binding?.enabled || !iface) continue
        const ipv4 = iface.addressInfo.nonLocal.filter({
          kind: 'ipv4',
          predicate: (h) => h.port === port,
        }).hostnames
        const publicOnes = ipv4.filter((h) => h.public)
        const isPublic = publicOnes.length > 0
        return {
          port,
          isPublic,
          addresses: [
            ...new Set((isPublic ? publicOnes : ipv4).map((h) => h.hostname)),
          ],
        }
      }
      return null
    })
    .const()
  const callMediaAddress = callMedia?.addresses[0]

  const uiClearnetExposure = sdk.host.getOwn(effects, uiHostId, (host) => {
    const iface =
      host &&
      Object.values(host.bindings)
        .flatMap((b) => Object.values(b.interfaces))
        .find((i) => i.id === uiInterfaceId)
    return !!iface?.addressInfo
      .filter({ visibility: 'public' })
      .filter({ exclude: { kind: 'plugin' } })
      .format('hostname-info').length
  })
  let uiIsClearnetPublic = await uiClearnetExposure.once()
  uiClearnetExposure.onChange((next) => {
    uiIsClearnetPublic = !!next
    return { cancel: false }
  })

  const turnEndpoint = await sdk.host
    .getOwn(effects, turnHostId, (host) => {
      const iface =
        host &&
        Object.values(host.bindings)
          .flatMap((b) => Object.values(b.interfaces))
          .find((i) => i.id === turnInterfaceId)
      const domains =
        iface?.addressInfo
          .filter({ visibility: 'public', kind: 'domain' })
          .hostnames.filter((h) => h.port != null) ?? []
      const domain = domains[0]?.hostname
      if (!domain) return null
      const forDomain = domains.filter((h) => h.hostname === domain)
      return {
        domain,
        turnPort: forDomain.find((h) => !h.ssl)?.port ?? null,
        turnsPort: forDomain.find((h) => h.ssl)?.port ?? null,
      }
    })
    .const()
  const turn = turnEndpoint && turnSecret ? turnEndpoint : null

  if (turn) {
    await turnserverConf.write(
      effects,
      renderTurnserverConf({
        realm: turn.domain,
        externalIp: callMediaAddress,
        containerIp: await sdk.getContainerIp(effects).const(),
        secret: turnSecret,
      }),
    )
  }

  // Calls takes these over config.json; TURN entries alone, since it rejects
  // an entry mixing STUN and TURN and mints credentials only for TURN ones.
  const callsEnv: Record<string, string> = {
    MM_CALLS_ICE_HOST_OVERRIDE: callMediaAddress ?? '',
    MM_CALLS_ICE_SERVERS_CONFIGS: JSON.stringify(
      turn
        ? [
            {
              urls: [
                ...(turn.turnPort
                  ? [
                      `turn:${turn.domain}:${turn.turnPort}?transport=udp`,
                      `turn:${turn.domain}:${turn.turnPort}?transport=tcp`,
                    ]
                  : []),
                ...(turn.turnsPort
                  ? [`turns:${turn.domain}:${turn.turnsPort}?transport=tcp`]
                  : []),
              ],
            },
          ]
        : [],
    ),
    MM_CALLS_TURN_STATIC_AUTH_SECRET: turn ? turnSecret : '',
  }
  if (callMedia) {
    callsEnv.MM_CALLS_UDP_SERVER_PORT = String(callMedia.port)
    callsEnv.MM_CALLS_TCP_SERVER_PORT = String(callMedia.port)
  }

  let smtpCredentials: T.SmtpValue | null = null
  if (smtp.selection === 'system') {
    smtpCredentials = await sdk.getSystemSmtp(effects).const()
    const customFrom = smtp.value.customFrom as string | undefined
    if (smtpCredentials && customFrom) smtpCredentials.from = customFrom
  } else if (smtp.selection === 'custom') {
    const { host, from, username, password, security } =
      smtp.value.provider.value
    smtpCredentials = {
      host,
      from,
      username,
      password: password ?? null,
      port: Number(security.value.port),
      security: security.selection,
    }
  }

  const smtpEnv: Record<string, string> = {}
  if (smtpCredentials) {
    smtpEnv.MM_EMAILSETTINGS_SENDEMAILNOTIFICATIONS = 'true'
    smtpEnv.MM_EMAILSETTINGS_ENABLESMTPAUTH = smtpCredentials.username
      ? 'true'
      : 'false'
    smtpEnv.MM_EMAILSETTINGS_SMTPSERVER = smtpCredentials.host
    smtpEnv.MM_EMAILSETTINGS_SMTPPORT = String(smtpCredentials.port)
    smtpEnv.MM_EMAILSETTINGS_SMTPUSERNAME = smtpCredentials.username ?? ''
    smtpEnv.MM_EMAILSETTINGS_SMTPPASSWORD = smtpCredentials.password ?? ''
    smtpEnv.MM_EMAILSETTINGS_FEEDBACKEMAIL = smtpCredentials.from
    smtpEnv.MM_EMAILSETTINGS_FEEDBACKNAME = 'Mattermost'
    smtpEnv.MM_EMAILSETTINGS_CONNECTIONSECURITY =
      smtpCredentials.security === 'tls' ? 'TLS' : 'STARTTLS'
  }

  const siteUrlEnv: Record<string, string> = siteUrl
    ? { MM_SERVICESETTINGS_SITEURL: siteUrl }
    : {}

  const coturnSub = sdk.SubContainer.of(
    effects,
    { imageId: 'coturn' },
    coturnMounts,
    'coturn-sub',
  )
  const chownSub = getChownSub(effects)
  const postgresSub = getPostgresSub(effects)
  const mattermostSub = getMattermostSub(effects)

  return sdk.Daemons.of(effects)
    .addOneshot('chown', {
      subcontainer: chownSub,
      exec: { command: chownCommand },
      requires: [],
    })
    .addDaemon('postgres', {
      subcontainer: postgresSub,
      exec: {
        command: sdk.useEntrypoint(['-c', 'listen_addresses=127.0.0.1']),
        env: {
          POSTGRES_USER: postgresUser,
          POSTGRES_PASSWORD: postgresPassword,
          POSTGRES_DB: postgresDb,
        },
      },
      ready: {
        display: i18n('Database'),
        fn: async (signal) => {
          const { exitCode } = await postgresSub.exec(
            [
              'pg_isready',
              '-U',
              postgresUser,
              '-d',
              postgresDb,
              '-h',
              '127.0.0.1',
            ],
            { abort: signal },
          )

          if (exitCode !== 0) {
            return {
              result: 'starting',
              message: i18n('Waiting for PostgreSQL to be ready'),
            }
          }
          return {
            result: 'success',
            message: i18n('PostgreSQL is ready'),
          }
        },
      },
      requires: ['chown'],
    })
    .addDaemon('mattermost', {
      subcontainer: mattermostSub,
      exec: {
        command: sdk.useEntrypoint(),
        env: {
          MM_SQLSETTINGS_DRIVERNAME: 'postgres',
          MM_SQLSETTINGS_DATASOURCE: buildDataSource(postgresPassword),
          MM_SERVICESETTINGS_LISTENADDRESS: `:${uiPort}`,
          MM_PLUGINSETTINGS_ENABLEUPLOADS: String(pluginUploads),
          ...(pluginUploads ? {} : localStorageEnv),
          MM_SERVICESETTINGS_ENABLELOCALMODE: 'true',
          MM_SERVICESETTINGS_LOCALMODESOCKETLOCATION: MM_LOCAL_SOCKET,
          MM_LOGSETTINGS_ENABLEDIAGNOSTICS: 'false',
          MM_TEAMSETTINGS_ENABLEUSERCREATION: String(signup.enableUserCreation),
          MM_TEAMSETTINGS_ENABLEOPENSERVER: String(signup.enableOpenServer),
          ...siteUrlEnv,
          ...smtpEnv,
          ...callsEnv,
        },
      },
      ready: {
        display: i18n('Web Interface'),
        gracePeriod: 120000,
        fn: () =>
          sdk.healthCheck.checkPortListening(effects, uiPort, {
            successMessage: i18n('Mattermost is ready'),
            errorMessage: i18n('Mattermost is not ready'),
          }),
      },
      requires: ['postgres'],
    })
    .addHealthCheck('call-media-address', {
      ready: {
        display: i18n('Call Media Address'),
        trigger: sdk.trigger.statusTrigger(30_000, {
          starting: 5_000,
          failure: 5_000,
        }),
        fn: () => {
          if (!callMedia)
            return {
              result: 'failure' as const,
              message: i18n(
                'Call Media has no matching port. Free one of ${ports}, then restart your server.',
                { ports: callMediaPorts.join(', ') },
              ),
            }
          if (!callMediaAddress)
            return {
              result: 'failure' as const,
              message: i18n(
                'Enable an IPv4 address on the "Call Media" interface.',
              ),
            }
          if (!callMedia.isPublic && uiIsClearnetPublic)
            return {
              result: 'failure' as const,
              message: i18n(
                'Calls reach only your local network. For calls over the internet, enable a public IPv4 address on the "Call Media" interface.',
              ),
            }
          if (callMedia.addresses.length > 1)
            return {
              result: 'failure' as const,
              message: i18n(
                'Calls can use only one IPv4 address, but ${count} are enabled on Call Media: ${addresses}. Disable the ones callers should not use.',
                {
                  count: String(callMedia.addresses.length),
                  addresses: callMedia.addresses.join(', '),
                },
              ),
            }
          return callMedia.isPublic
            ? {
                result: 'success' as const,
                message: i18n(
                  'Calls advertise a public IPv4 address on the Call Media interface.',
                ),
              }
            : {
                result: 'disabled' as const,
                message: i18n(
                  'No public IPv4 published. Calls reach only your local network.',
                ),
              }
        },
      },
      requires: ['mattermost'],
    })
    .addOneshot('coturn-chown', () =>
      turn
        ? {
            subcontainer: coturnSub,
            exec: {
              command: ['chown', '-R', 'nobody:nogroup', coturnDataDir],
              user: 'root',
            },
            requires: [],
          }
        : null,
    )
    .addDaemon('coturn', () =>
      turn
        ? {
            subcontainer: coturnSub,
            exec: {
              command: ['turnserver', '-c', coturnConfPath],
              user: 'nobody',
            },
            ready: {
              display: i18n('TURN Relay'),
              fn: () =>
                sdk.healthCheck.checkPortListening(effects, turnPort, {
                  successMessage: i18n('The TURN relay is ready'),
                  errorMessage: i18n('The TURN relay is not ready'),
                }),
            },
            requires: ['coturn-chown'],
          }
        : null,
    )
    .addHealthCheck('turn-address', {
      ready: {
        display: i18n('TURN Relay Address'),
        trigger: sdk.trigger.statusTrigger(30_000, {
          starting: 5_000,
          failure: 5_000,
        }),
        fn: () =>
          turn?.turnPort && turn.turnsPort
            ? {
                result: 'success' as const,
                message: i18n(
                  'TURN and TURN over TLS are published on a public domain.',
                ),
              }
            : uiIsClearnetPublic
              ? {
                  result: 'failure' as const,
                  message: i18n(
                    'Required for clearnet. Add a public domain to the "TURN Relay" interface and enable both of its addresses.',
                  ),
                }
              : {
                  result: 'disabled' as const,
                  message: i18n('The TURN relay has no public domain.'),
                },
      },
      requires: [],
    })
})
