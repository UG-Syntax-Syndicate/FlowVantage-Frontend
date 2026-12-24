import { useState, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../ui/alert-dialog'
import { Input } from '../ui/input'
import { useTranslation } from 'react-i18next'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: ReactNode
  confirmLabel?: string
  confirmationPhrase?: string
  danger?: boolean
  loading?: boolean
  error?: string
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  confirmationPhrase,
  danger = false,
  loading = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { t } = useTranslation()
  const [typedPhrase, setTypedPhrase] = useState('')

  const phraseMatches = !confirmationPhrase || typedPhrase === confirmationPhrase

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>

        {confirmationPhrase && (
          <Input
            type="text"
            value={typedPhrase}
            onChange={(event) => setTypedPhrase(event.target.value)}
            placeholder={t('confirm.typeToConfirm', { phrase: confirmationPhrase })}
          />
        )}

        {error && <p className="text-sm text-rose-600">{error}</p>}

        <AlertDialogFooter>
          <AlertDialogCancel onClick={onCancel}>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction
            disabled={!phraseMatches || loading}
            onClick={onConfirm}
            className={`inline-flex items-center gap-1.5 ${danger ? 'bg-rose-600 text-white hover:bg-rose-500' : ''}`}
          >
            {loading && <Loader2 size={14} className="animate-spin" />}
            {loading ? t('confirm.wait') : (confirmLabel ?? t('confirm.confirm'))}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
