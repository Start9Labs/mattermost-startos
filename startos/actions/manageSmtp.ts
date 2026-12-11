import { smtpPrefill } from '@start9labs/start-sdk'
import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'
import { sdk } from '../sdk'

const { InputSpec } = sdk

// Optional action text fields reject empty strings.
function optionalText(value: string | null | undefined) {
  return value || null
}

export const inputSpec = InputSpec.of({
  smtp: sdk.inputSpecConstants.smtpInputSpec,
})

export const manageSmtp = sdk.Action.withInput(
  'manage-smtp',

  async ({ effects }) => ({
    name: i18n('Configure SMTP'),
    description: i18n(
      'Configure outbound email so Mattermost can send password resets, account invitations, and mention notifications.',
    ),
    warning: null,
    allowedStatuses: 'any',
    group: null,
    visibility: 'enabled',
  }),

  inputSpec,

  async () => {
    const smtp = await storeJson.read((s) => s.smtp).once()
    if (smtp?.selection === 'system') {
      smtp.value.customFrom = optionalText(smtp.value.customFrom)
    } else if (smtp?.selection === 'custom') {
      const credentials = smtp.value.provider.value
      credentials.password = optionalText(credentials.password)
    }
    return { smtp: smtpPrefill(smtp) }
  },

  async ({ effects, input }) =>
    storeJson.update(effects, (s) => s && { ...s, smtp: input.smtp }),
)
