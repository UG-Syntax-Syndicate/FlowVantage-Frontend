import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { updateProfile } from 'firebase/auth'
import { updateBackendProfile } from '../../../lib/backendApi'
import { logAuditEvent } from '../../../lib/auditLog'
import { PromiseTimeoutError, promiseWithTimeout } from '../../../lib/promise'
import { useAuth } from '../../../hooks/useAuth'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Alert } from '../../../components/common/Alert'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog'
import { AvatarUploader } from '../../../components/dashboard/account/AvatarUploader'
import { ChangeEmailSection } from '../../../components/dashboard/account/ChangeEmailSection'
import { ChangePasswordSection } from '../../../components/dashboard/account/ChangePasswordSection'
import { TwoFactorSection } from '../../../components/dashboard/account/TwoFactorSection'
import { DeleteAccountSection } from '../../../components/dashboard/account/DeleteAccountSection'

// Same bound as AvatarUploader.tsx's upload/remove handlers - see
// src/lib/promise.ts.
const ACTION_TIMEOUT_MS = 20_000

type NameFormValues = {
  name: string
}

function ProfileNameForm() {
  const { t } = useTranslation()
  const { currentUser, userProfile, backendSessionToken, refreshUserProfile } = useAuth()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const nameSchema = useMemo(
    () =>
      z.object({
        name: z.string().min(1, t('account.nameRequired')),
      }),
    [t],
  )

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<NameFormValues>({
    resolver: zodResolver(nameSchema),
    values: { name: userProfile?.name ?? '' },
  })

  const onSubmit = async (values: NameFormValues) => {
    if (!currentUser || !backendSessionToken) return
    setMessage('')
    setError('')
    try {
      await promiseWithTimeout(
        (async () => {
          await updateProfile(currentUser, { displayName: values.name })
          await updateBackendProfile(backendSessionToken, { name: values.name })
          await refreshUserProfile()
          await logAuditEvent(currentUser.uid, 'profile_updated', { field: 'name' })
        })(),
        ACTION_TIMEOUT_MS,
      )
      setMessage(t('account.profileUpdated'))
    } catch (caught) {
      console.error('Profile name update failed', caught)
      setError(
        caught instanceof PromiseTimeoutError
          ? t('account.timeoutError')
          : caught instanceof Error
            ? caught.message
            : t('account.updateNameError'),
      )
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid max-w-md grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="name">{t('account.fullName')}</Label>
        <Input id="name" type="text" {...register('name')} />
        {errors.name && <p className="text-sm text-rose-600">{errors.name.message}</p>}
      </div>

      {message && (
        <div className="sm:col-span-2">
          <Alert variant="success">{message}</Alert>
        </div>
      )}

      {error && (
        <div className="sm:col-span-2">
          <Alert variant="error">{error}</Alert>
        </div>
      )}

      <div className="sm:col-span-2">
        <Button type="submit" size="sm" loading={isSubmitting} disabled={!isDirty || isSubmitting}>
          {isSubmitting ? t('account.saving') : t('account.saveChanges')}
        </Button>
      </div>
    </form>
  )
}

export function AccountTab() {
  const { t } = useTranslation()
  const { currentUser, userProfile } = useAuth()
  const [emailDialogOpen, setEmailDialogOpen] = useState(false)
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false)
  const isPasswordAccount = currentUser?.providerData.some((p) => p.providerId === 'password') ?? false

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>{t('account.myProfile')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <AvatarUploader />
          <ProfileNameForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('account.accountSecurity')}</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          <div className="flex items-center justify-between gap-4 py-4 first:pt-0">
            <div>
              <p className="text-sm font-medium text-slate-800">{t('account.email')}</p>
              <p className="text-sm text-slate-500">{userProfile?.email ?? currentUser?.email}</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => setEmailDialogOpen(true)}>
              {t('account.changeEmail')}
            </Button>
          </div>

          {isPasswordAccount && (
            <div className="flex items-center justify-between gap-4 py-4">
              <div>
                <p className="text-sm font-medium text-slate-800">{t('account.password')}</p>
                <p className="text-sm tracking-widest text-slate-500">••••••••</p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => setPasswordDialogOpen(true)}>
                {t('account.changePassword')}
              </Button>
            </div>
          )}

          <TwoFactorSection />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('account.supportAccessTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          <div className="flex items-center justify-between gap-4 py-4 first:pt-0">
            <div>
              <p className="text-sm font-medium text-slate-800">{t('account.supportAccess')}</p>
              <p className="text-sm text-slate-500">{t('account.supportAccessDesc')}</p>
            </div>
            <div
              aria-disabled
              title={t('account.comingSoon')}
              className="h-5 w-9 shrink-0 rounded-full border border-transparent bg-input opacity-50"
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-4">
            <div>
              <p className="text-sm font-medium text-slate-800">{t('account.logOutAll')}</p>
              <p className="text-sm text-slate-500">{t('account.logOutAllDesc')}</p>
            </div>
            <Button type="button" variant="outline" size="sm" disabled title={t('account.comingSoon')}>
              {t('account.logOut')}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <DeleteAccountSection compact />
        </CardContent>
      </Card>

      <Dialog open={emailDialogOpen} onOpenChange={setEmailDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('account.changeEmail')}</DialogTitle>
          </DialogHeader>
          <ChangeEmailSection compact />
        </DialogContent>
      </Dialog>

      <Dialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('account.changePassword')}</DialogTitle>
          </DialogHeader>
          <ChangePasswordSection compact />
        </DialogContent>
      </Dialog>
    </div>
  )
}