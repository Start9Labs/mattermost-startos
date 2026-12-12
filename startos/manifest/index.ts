import { setupManifest } from '@start9labs/start-sdk'
import { long, short } from './i18n'

export const manifest = setupManifest({
  id: 'mattermost',
  title: 'Mattermost',
  license: 'other',
  packageRepo: 'https://github.com/Start9Labs/mattermost-startos',
  upstreamRepo: 'https://github.com/mattermost/mattermost',
  marketingUrl: 'https://mattermost.com/',
  donationUrl: null,
  description: { short, long },
  volumes: ['main', 'mattermost', 'db'],
  images: {
    mattermost: {
      source: {
        dockerTag: 'mattermost/mattermost-team-edition:12.1.1',
      },
      arch: ['x86_64'],
      emulateMissing: false,
    },
    postgres: {
      source: {
        dockerTag: 'postgres:16-alpine',
      },
      arch: ['x86_64'],
      emulateMissing: false,
    },
    coturn: {
      source: {
        dockerTag: 'coturn/coturn:4.19.2',
      },
      arch: ['x86_64'],
      emulateMissing: false,
    },
  },
})
