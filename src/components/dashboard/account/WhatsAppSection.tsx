import { useState } from 'react'
import { BadgeCheck, MessageCircle, Phone, Unlink } from 'lucide-react'
import { Button } from '../../ui/button'
import { Input } from '../../ui/input'
import { Label } from '../../ui/label'
import { Switch } from '../../ui/switch'
import { Skeleton } from '../../ui/skeleton'
import { Alert } from '../../common/Alert'
import { ConfirmDialog } from '../../common/ConfirmDialog'
import { OtpInput } from '../../ui/otp-input'
import { ResendCountdownRing } from '../../common/ResendCountdownRing'
import {
  useConfirmWhatsAppVerification,
  useDisconnectWhatsApp,
  useStartWhatsAppVerification,
  useUpdateWhatsAppPreferences,
  useWhatsAppPreferences,
} from '../../../hooks/useIntegrationsData'
import { WHATSAPP_EVENT_LABELS, type WhatsAppEvent } from '../../../types/integrations'
import { logAuditEvent } from '../../../lib/auditLog'
import { useAuth } from '../../../hooks/useAuth'
import { showToast } from '../../../lib/toast'
import { useTranslation } from 'react-i18next'
import { Trans } from 'react-i18next'

/** E.164, matching the pattern notifications.service.js validates against, so the client rejects what the server would. */
const E164 = /^\+[1-9]\d{7,14}$/

const RESEND_SECONDS = 60

/**
 * WhatsApp notification settings.
 *
 * Nothing is ever sent to an unverified number, so the verified/unverified
 * state is the most important thing on screen - the alternative is someone
 * entering a number, seeing a saved toggle, and silently receiving nothing.
 *
 * `whatsappConfigured` and `groupMessagingAvailable` come back from the API
 * specifically so this can *explain* rather than offer a control that would
 * fail. Both are honoured.
 */
export function WhatsAppSection() {
  const { t } = useTranslation()
  const { currentUser } = useAuth()
  const { data, isLoading } = useWhatsAppPreferences()
  const startVerification = useStartWhatsAppVerification()
  const confirmVerification = useConfirmWhatsAppVerification()
  const updatePreferences = useUpdateWhatsAppPreferences()
  const disconnectWhatsApp = useDisconnectWhatsApp()
  const [confirmingDisconnect, setConfirmingDisconnect] = useState(false)

  async function handleDisconnect() {
    try {
      await disconnectWhatsApp.mutateAsync()
      setConfirmingDisconnect(false)
      showToast('success', t('whatsapp.disconnected'), t('whatsapp.disconnectedHint'))
    } catch {
      showToast('error', t('whatsapp.disconnectFailed'))
    }
  }

  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [resendReady, setResendReady] = useState(true)
  const [savingEvent, setSavingEvent] = useState<string | null>(null)

  if (isLoading || !data) {
    return (
      <section className="space-y-4 py-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-24 w-full max-w-md rounded-xl" />
      </section>
    )
  }

  // Bound to a local after the loading guard: TypeScript will not carry the
  // narrowing into the handler closures below, and `preferences!` in six places
  // is worse than one assignment.
  const preferences = data
  const phoneValid = E164.test(phone)

  async function sendCode() {
    try {
      const result = await startVerification.mutateAsync(phone)
      setCodeSent(true)
      setResendReady(false)
      // Returned outside production only, so a developer with no live WhatsApp
      // number can still complete the flow.
      showToast(
        'success',
        t('whatsapp.codeSent'),
        result.code ? t('whatsapp.devCode', { code: result.code }) : undefined,
      )
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : t('whatsapp.codeSendFailed'))
    }
  }

  async function confirmCode() {
    try {
      await confirmVerification.mutateAsync(code)
      setCode('')
      setCodeSent(false)
      if (currentUser) void logAuditEvent(currentUser.uid, 'whatsapp_number_verified')
      showToast('success', t('whatsapp.verified'))
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : t('whatsapp.codeWrong'))
    }
  }

  async function toggleEnabled(enabled: boolean) {
    setSavingEvent('enabled')
    try {
      await updatePreferences.mutateAsync({ enabled })
      if (currentUser) void logAuditEvent(currentUser.uid, 'whatsapp_notifications_toggled', { enabled })
      showToast('success', enabled ? t('whatsapp.on') : t('whatsapp.off'))
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : t('whatsapp.saveFailed'))
    } finally {
      setSavingEvent(null)
    }
  }

  async function toggleEvent(event: WhatsAppEvent, wanted: boolean) {
    const next = wanted
      ? [...preferences.events, event]
      : preferences.events.filter((existing) => existing !== event)

    setSavingEvent(event)
    try {
      await updatePreferences.mutateAsync({ events: next })
    } catch {
      showToast('error', t('notificationPrefs.saveFailed'))
    } finally {
      setSavingEvent(null)
    }
  }

  return (
    <section className="space-y-5 py-2">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
          <MessageCircle size={20} strokeWidth={1.9} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900">WhatsApp</h2>
            {preferences.verified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                <BadgeCheck size={12} strokeWidth={2.4} />
                {t('whatsapp.verifiedBadge')}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500">
            {t('whatsapp.description')}
          </p>
        </div>
      </div>

      {!preferences.whatsappConfigured && (
        <Alert variant="info">
          <Trans
            i18nKey="whatsapp.notConfigured"
            components={{ code: <span className="font-medium" /> }}
          />
        </Alert>
      )}

      {/* --- The number --------------------------------------------------- */}
      <div className="max-w-md space-y-3 rounded-xl border border-slate-100 p-4">
        {preferences.verified ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <Phone size={15} strokeWidth={2} className="text-slate-400" />
              {preferences.phone}
            </div>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setCodeSent(false)
                setPhone('')
                // Changing the number voids the old verification server-side,
                // since consent for one number does not carry to another.
                showToast('info', t('whatsapp.changeHint'))
              }}
            >
              {t('whatsapp.changeNumber')}
            </Button>
          </div>
        ) : null}

        {!preferences.verified || phone.length > 0 || codeSent ? (
          <>
            <div>
              <Label htmlFor="whatsapp-phone">{t('whatsapp.number')}</Label>
              <Input
                id="whatsapp-phone"
                value={phone}
                onChange={(event) => setPhone(event.target.value.trim())}
                placeholder="+233241234567"
                className="mt-1"
                inputMode="tel"
                autoComplete="tel"
              />
              <p className="mt-1 text-xs text-slate-400">
                {t('whatsapp.numberHint')}
              </p>
              {phone.length > 0 && !phoneValid && (
                <p className="mt-1 text-xs text-rose-600">
                  {t('onboarding.validation.phoneFormat')}
                </p>
              )}
            </div>

            {!codeSent ? (
              <Button
                type="button"
                size="sm"
                disabled={!phoneValid || startVerification.isPending}
                loading={startVerification.isPending}
                onClick={sendCode}
              >
                {t('whatsapp.sendCode')}
              </Button>
            ) : (
              <div className="space-y-3">
                <div>
                  <Label>{t('whatsapp.sixDigit')}</Label>
                  <div className="mt-1.5">
                    <OtpInput value={code} onChange={setCode} autoFocus disabled={confirmVerification.isPending} />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    size="sm"
                    disabled={code.length !== 6 || confirmVerification.isPending}
                    loading={confirmVerification.isPending}
                    onClick={confirmCode}
                  >
                    {t('twoFactorChallenge.verify')}
                  </Button>
                  <ResendCountdownRing
                    active={!resendReady}
                    durationSeconds={RESEND_SECONDS}
                    onComplete={() => setResendReady(true)}
                    size={34}
                  >
                    <button
                      type="button"
                      disabled={!resendReady || startVerification.isPending}
                      onClick={sendCode}
                      className="text-xs font-medium text-slate-500 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {t('auth.verify.resend')}
                    </button>
                  </ResendCountdownRing>
                </div>
              </div>
            )}
          </>
        ) : null}
      </div>

      {/* --- What to send ------------------------------------------------- */}
      <div className="max-w-md space-y-3">
        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-100 px-4 py-3">
          <div>
            <p className="text-sm font-medium text-slate-800">{t('whatsapp.notifications')}</p>
            <p className="text-xs text-slate-500">
              {preferences.verified
                ? t('whatsapp.masterSwitch')
                : t('whatsapp.verifyFirst')}
            </p>
          </div>
          <Switch
            checked={preferences.enabled}
            disabled={!preferences.verified || savingEvent === 'enabled'}
            onCheckedChange={toggleEnabled}
          />
        </label>

        <fieldset disabled={!preferences.enabled} className="space-y-2 disabled:opacity-55">
          <legend className="pb-1 text-xs font-semibold tracking-wide text-slate-400 uppercase">
            {t('whatsapp.whichUpdates')}
          </legend>
          {preferences.availableEvents.map((event) => {
            const meta = WHATSAPP_EVENT_LABELS[event]
            return (
              <label
                key={event}
                className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-slate-100 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-slate-800">{t(`whatsapp.events.${event.replace('.', '_')}.label`, { defaultValue: meta?.label ?? event })}</p>
                  <p className="text-xs text-slate-500">{t(`whatsapp.events.${event.replace('.', '_')}.description`, { defaultValue: meta?.description ?? '' })}</p>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.events.includes(event)}
                  disabled={savingEvent === event || !preferences.enabled}
                  onChange={(changeEvent) => toggleEvent(event, changeEvent.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 accent-orange-500"
                />
              </label>
            )
          })}
        </fieldset>
      </div>

      {/* Every other integration can be disconnected; this one could only be
          switched off, leaving a verified phone number behind indefinitely. */}
      {preferences.verified && (
        <div className="border-t border-line pt-4">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setConfirmingDisconnect(true)}
            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
          >
            <Unlink size={14} strokeWidth={2} />
            {t('whatsapp.disconnect')}
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={confirmingDisconnect}
        title={t('whatsapp.disconnectTitle')}
        description={t('whatsapp.disconnectDescription')}
        confirmLabel={t('integrations.connect.disconnect')}
        danger
        loading={disconnectWhatsApp.isPending}
        onCancel={() => setConfirmingDisconnect(false)}
        onConfirm={handleDisconnect}
      />

      {!preferences.groupMessagingAvailable && (
        <Alert variant="info">
          <Trans i18nKey="whatsapp.groupsUnavailable" components={{ strong: <span className="font-medium" /> }} />
        </Alert>
      )}
    </section>
  )
}
