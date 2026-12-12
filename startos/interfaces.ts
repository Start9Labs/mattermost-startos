import { T } from '@start9labs/start-sdk'
import { i18n } from './i18n'
import { primaryUrl } from './primaryUrl'
import { sdk } from './sdk'
import {
  callMediaHostId,
  callMediaInterfaceId,
  callMediaPorts,
  turnHostId,
  turnInterfaceId,
  turnPort,
  turnsPort,
  uiHostId,
  uiInterfaceId,
  uiPort,
} from './utils'

const matchingCallMediaPorts = (host: T.Host | null) =>
  callMediaPorts.filter(
    (port) => host?.bindings[port]?.net.assignedPort === port,
  )

const bindCallMediaPort = (effects: T.Effects, port: number) =>
  sdk.MultiHost.of(effects, callMediaHostId).bindPort(port, {
    protocol: null,
    preferredExternalPort: port,
    secure: { ssl: false },
    addSsl: null,
  })

const hasMatchingPort = (effects: T.Effects, port: number) =>
  sdk.host
    .getOwn(effects, callMediaHostId, (host) =>
      matchingCallMediaPorts(host).includes(port),
    )
    .once()

// Retrying preserves an existing matching binding and its address choices.
async function reserveCallMediaPort(effects: T.Effects) {
  const host = await sdk.host.getOwn(effects, callMediaHostId).once()
  const [reserved] = matchingCallMediaPorts(host)
  if (reserved !== undefined) return reserved

  const multi = sdk.MultiHost.of(effects, callMediaHostId)
  for (const port of callMediaPorts) {
    if (host?.bindings[port]) await multi.retirePort(port)
    await bindCallMediaPort(effects, port)
    if (await hasMatchingPort(effects, port)) return port
    await multi.retirePort(port)
  }
  return null
}

export const setInterfaces = sdk.setupOnInit(async (effects) => {
  // The SDK rejects a retirement inside interface reconciliation.
  const port = await reserveCallMediaPort(effects)
  const publish = sdk.setupInterfaces(({ effects }) =>
    publishInterfaces(effects, port),
  )
  await publish(effects)
})

async function publishInterfaces(
  effects: T.Effects,
  callMediaPort: number | null,
) {
  const uiMulti = sdk.MultiHost.of(effects, uiHostId)
  const uiMultiOrigin = await uiMulti.bindPort(uiPort, {
    protocol: 'http',
  })
  const preferredLauncherAddress = await primaryUrl.bestUsable(effects).const()
  const ui = sdk.createInterface(effects, {
    name: i18n('Web UI'),
    id: uiInterfaceId,
    description: i18n('The Mattermost web interface'),
    type: 'ui',
    masked: false,
    schemeOverride: null,
    username: null,
    path: '',
    query: {},
    preferredLauncherAddress,
  })

  const turnOrigin = await sdk.MultiHost.of(effects, turnHostId).bindPort(
    turnPort,
    {
      protocol: null,
      preferredExternalPort: turnPort,
      secure: { ssl: false },
      addSsl: {
        preferredExternalPort: turnsPort,
        alpn: null,
      },
    },
  )
  const turn = sdk.createInterface(effects, {
    name: i18n('TURN Relay'),
    id: turnInterfaceId,
    description: i18n(
      'Relays call media for participants who cannot reach Call Media directly',
    ),
    type: 'api',
    masked: false,
    schemeOverride: { ssl: 'turns', noSsl: 'turn' },
    username: null,
    path: '',
    query: {},
  })

  const receipts = [
    await uiMultiOrigin.export([ui]),
    await turnOrigin.export([turn]),
  ]

  if (callMediaPort === null) return receipts

  const callMediaOrigin = await bindCallMediaPort(effects, callMediaPort)
  if (!(await hasMatchingPort(effects, callMediaPort))) return receipts

  const callMediaReceipt = await callMediaOrigin.export([
    sdk.createInterface(effects, {
      name: i18n('Call Media'),
      id: callMediaInterfaceId,
      description: i18n(
        'Audio and video for Mattermost Calls, over UDP and TCP on the same port',
      ),
      type: 'api',
      masked: false,
      schemeOverride: null,
      username: null,
      path: '',
      query: {},
    }),
  ])

  return [...receipts, callMediaReceipt]
}

export const readCallMedia = (effects: T.Effects) =>
  sdk.host.getOwn(effects, callMediaHostId, (host) => {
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

export const readWebUiClearnetExposure = (effects: T.Effects) =>
  sdk.host.getOwn(
    effects,
    uiHostId,
    (host) =>
      !!host?.bindings[uiPort]?.interfaces[
        uiInterfaceId
      ]?.addressInfo.public.filter({ exclude: { kind: 'plugin' } }).hostnames
        .length,
  )

type TurnEndpoint = {
  domain: string
  turnPort: number | null
  turnsPort: number | null
}

export const hasBothTurnPorts = (endpoint: TurnEndpoint | null) =>
  endpoint?.turnPort != null && endpoint.turnsPort != null

export const readTurnEndpoint = (effects: T.Effects) =>
  sdk.host.getOwn(effects, turnHostId, (host) => {
    const iface = host?.bindings[turnPort]?.interfaces[turnInterfaceId]
    const domains = iface?.addressInfo.public.filter({
      kind: 'domain',
    }).hostnames
    const byDomain = new Map<string, TurnEndpoint>()
    for (const { hostname: domain, port, ssl } of domains ?? []) {
      if (port === null) continue
      const endpoint = byDomain.get(domain) ?? {
        domain,
        turnPort: null,
        turnsPort: null,
      }
      if (ssl) endpoint.turnsPort ??= port
      else endpoint.turnPort ??= port
      byDomain.set(domain, endpoint)
    }
    const endpoints = [...byDomain.values()]
    return endpoints.find(hasBothTurnPorts) ?? endpoints[0] ?? null
  })
