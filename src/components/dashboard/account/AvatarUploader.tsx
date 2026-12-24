import { useRef, useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { updateProfile } from 'firebase/auth'
import { updateBackendProfile } from '../../../lib/backendApi'
import { logAuditEvent } from '../../../lib/auditLog'
import { destroyCloudinaryAsset, extractCloudinaryPublicId, uploadToCloudinary } from '../../../lib/cloudinaryUpload'
import { extensionForImageType, IMAGE_PRESETS, optimizeImage } from '../../../lib/images'
import { PromiseTimeoutError, promiseWithTimeout } from '../../../lib/promise'
import { useAuth } from '../../../hooks/useAuth'
import { Avatar } from '../../common/Avatar'
import { Button } from '../../ui/button'
import { getUserAvatarUrl } from '../../../lib/avatars'

const MAX_SIZE_BYTES = 2 * 1024 * 1024
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
// Any single step here (image encode, Cloudinary upload, backend write) can
// in principle hang instead of erroring, so this bounds the whole operation
// so the loading state always resolves.
const ACTION_TIMEOUT_MS = 20_000

export function AvatarUploader() {
  const { t } = useTranslation()
  const { currentUser, userProfile, backendSessionToken, refreshUserProfile } = useAuth()
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<'uploading' | 'removing' | null>(null)
  const [error, setError] = useState('')

  const uploadErrorMessage = (caught: unknown): string =>
    caught instanceof Error ? caught.message : t('avatar.updateError')

  const handleSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !currentUser || !backendSessionToken) return

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError(t('avatar.invalidType'))
      return
    }
    if (file.size > MAX_SIZE_BYTES) {
      setError(t('avatar.fileTooLarge'))
      return
    }

    setError('')
    setBusy('uploading')
    try {
      await promiseWithTimeout(
        (async () => {
          const previousPhotoURL = userProfile?.photoURL

          // Downscale + re-encode before upload so Cloudinary only ever holds
          // a small avatar-sized image, never the multi-MB original the user picked.
          const optimized = await optimizeImage(file, IMAGE_PRESETS.avatar)
          const fileName = `avatar.${extensionForImageType(optimized.type)}`
          const { url } = await uploadToCloudinary(optimized.blob, fileName, 'avatar')

          await updateProfile(currentUser, { photoURL: url })
          await updateBackendProfile(backendSessionToken, { avatarUrl: url })
          await refreshUserProfile()
          await logAuditEvent(currentUser.uid, 'profile_updated', { field: 'photoURL' })

          // Best-effort cleanup of the previous avatar asset; ignore failures
          // (e.g. the old photoURL came from an OAuth provider, not Cloudinary).
          const previousPublicId = extractCloudinaryPublicId(previousPhotoURL)
          if (previousPublicId) {
            destroyCloudinaryAsset(previousPublicId)
          }
        })(),
        ACTION_TIMEOUT_MS,
      )
    } catch (caught) {
      console.error('Avatar upload failed', caught)
      setError(caught instanceof PromiseTimeoutError ? t('account.timeoutError') : uploadErrorMessage(caught))
    } finally {
      setBusy(null)
    }
  }

  const handleRemove = async () => {
    if (!currentUser || !backendSessionToken) return
    const previousPhotoURL = userProfile?.photoURL
    setError('')
    setBusy('removing')
    try {
      await promiseWithTimeout(
        (async () => {
          await updateProfile(currentUser, { photoURL: null })
          await updateBackendProfile(backendSessionToken, { avatarUrl: null })
          await refreshUserProfile()
          await logAuditEvent(currentUser.uid, 'profile_updated', { field: 'photoURL' })

          const previousPublicId = extractCloudinaryPublicId(previousPhotoURL)
          if (previousPublicId) {
            destroyCloudinaryAsset(previousPublicId)
          }
        })(),
        ACTION_TIMEOUT_MS,
      )
    } catch (caught) {
      console.error('Avatar removal failed', caught)
      setError(caught instanceof PromiseTimeoutError ? t('account.timeoutError') : uploadErrorMessage(caught))
    } finally {
      setBusy(null)
    }
  }

  const hasCustomPhoto = Boolean(userProfile?.photoURL)

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <Avatar
        photoURL={getUserAvatarUrl(userProfile?.photoURL, userProfile?.id ?? currentUser?.uid ?? 'user')}
        name={userProfile?.name}
        size={72}
      />
      <div className="space-y-1.5">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            loading={busy === 'uploading'}
            disabled={busy !== null}
            onClick={() => inputRef.current?.click()}
          >
            {busy === 'uploading' ? t('avatar.uploading') : t('avatar.changeImage')}
          </Button>
          {hasCustomPhoto && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              loading={busy === 'removing'}
              disabled={busy !== null}
              onClick={handleRemove}
            >
              {busy === 'removing' ? t('avatar.removing') : t('avatar.removeImage')}
            </Button>
          )}
        </div>
        <p className="text-xs text-slate-500">
          {t('avatar.hint')}
        </p>
        {error && <p className="text-xs text-rose-600">{error}</p>}
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={handleSelect}
        />
      </div>
    </div>
  )
}
