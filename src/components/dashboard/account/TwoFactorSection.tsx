import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../../hooks/useAuth'
import { fetchBackendMe, disableTwoFactor } from '../../../lib/backendApi'
import { showToast } from '../../../lib/toast'
import { Switch } from '../../ui/switch'
import { Button } from '../../ui/button'
import { OtpInput } from '../../ui/otp-input'
import { Alert } from '../../common/Alert'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../ui/dialog'
import { TwoFactorSetup } from './TwoFactorSetup'

const BACKEND_ME_QUERY_KEY = ['backend', 'me']

function DisableTwoFactorDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const { backendSessionToken } = useAuth()
  const queryClient = useQueryClient()
  const [code, setCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async () => {
    if (!backendSessionToken || code.length !== 6) return
    setSubmitting(true)
    setError('')
    try {
      await disableTwoFactor(backendSessionToken, code)
      await queryClient.invalidateQueries({ queryKey: BACKEND_ME_QUERY_KEY })
      showToast('success', t('twoFactor.disabledToast'))
      setCode('')
      onClose()
    } catch {
      setError(t('twoFactor.invalidCode'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t('twoFactor.disableTitle')}</DialogTitle>
          <DialogDescription>{t('twoFactor.disableDesc')}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <OtpInput value={code} onChange={setCode} autoFocus />
          {error && <Alert variant="error">{error}</Alert>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="button" variant="destructive" onClick={handleSubmit} disabled={code.length !== 6 || submitting}>
              {submitting ? t('twoFactor.turningOff') : t('twoFactor.turnOff')}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function TwoFactorSection() {
  const { t } = useTranslation()
  const { backendSessionToken } = useAuth()
  const queryClient = useQueryClient()
  const [enableOpen, setEnableOpen] = useState(false)
  const [disableOpen, setDisableOpen] = useState(false)

  const { data, isLoading } = useQuery({
    queryKey: BACKEND_ME_QUERY_KEY,
    queryFn: () => fetchBackendMe(backendSessionToken as string),
    enabled: Boolean(backendSessionToken),
  })

  const twoFactorEnabled = data?.twoFactorEnabled ?? false

  return (
    <div className="flex items-start justify-between gap-4 py-4">
      <div>
        <p className="text-sm font-medium text-slate-800">{t('twoFactor.title')}</p>
        <p className="text-sm text-slate-500">{t('twoFactor.description')}</p>
      </div>
      <Switch
        checked={twoFactorEnabled}
        disabled={!backendSessionToken || isLoading}
        onCheckedChange={(next) => (next ? setEnableOpen(true) : setDisableOpen(true))}
        aria-label={t('twoFactor.toggleAria')}
      />

      <Dialog open={enableOpen} onOpenChange={setEnableOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle className="sr-only">{t('twoFactor.setupTitle')}</DialogTitle>
          <TwoFactorSetup
            onCancel={() => setEnableOpen(false)}
            onEnabled={() => {
              queryClient.invalidateQueries({ queryKey: BACKEND_ME_QUERY_KEY })
              showToast('success', t('twoFactor.enabledToast'))
              setTimeout(() => setEnableOpen(false), 900)
            }}
          />
        </DialogContent>
      </Dialog>

      <DisableTwoFactorDialog open={disableOpen} onClose={() => setDisableOpen(false)} />
    </div>
  )
}
