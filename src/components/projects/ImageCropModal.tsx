import { useCallback, useEffect, useState } from 'react'
import Cropper from 'react-easy-crop'
import type { Area, Point } from 'react-easy-crop'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog'
import { Button } from '../ui/button'
import { useTranslation } from 'react-i18next'

export const PROJECT_COVER_ASPECT_RATIO = 3 / 1

interface ImageCropModalProps {
  file: File
  onCancel: () => void
  onCropped: (file: File) => void
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not load image'))
    image.src = src
  })
}

async function getCroppedFile(imageSrc: string, area: Area, fileName: string, mimeType: string): Promise<File> {
  const image = await loadImage(imageSrc)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(area.width)
  canvas.height = Math.round(area.height)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is not supported')

  context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, area.width, area.height)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mimeType))
  if (!blob) throw new Error('Could not encode the cropped image')
  return new File([blob], fileName, { type: mimeType })
}

export function ImageCropModal({ file, onCancel, onCropped }: ImageCropModalProps) {
  const { t } = useTranslation()
  const [imageSrc, setImageSrc] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    setImageSrc(null)
    setLoadError(null)
    setCroppedAreaPixels(null)
    setCrop({ x: 0, y: 0 })
    setZoom(1)

    const reader = new FileReader()
    reader.onload = () => {
      if (!active) return
      if (typeof reader.result === 'string') {
        // Verify the browser can actually decode it as an image
        loadImage(reader.result)
          .then(() => {
            if (active) setImageSrc(reader.result as string)
          })
          .catch(() => {
            if (active) setLoadError(t('imageCrop.loadFailed'))
          })
      }
    }
    reader.onerror = () => {
      if (active) setLoadError(t('imageCrop.readFailed'))
    }
    reader.readAsDataURL(file)

    return () => {
      active = false
    }
  }, [file])

  const handleCropComplete = useCallback((_area: Area, areaPixels: Area) => {
    setCroppedAreaPixels(areaPixels)
  }, [])

  const handleSave = async () => {
    if (!imageSrc || !croppedAreaPixels) return
    setSaving(true)
    try {
      const cropped = await getCroppedFile(imageSrc, croppedAreaPixels, file.name, file.type || 'image/jpeg')
      onCropped(cropped)
    } catch {
      setLoadError(t('imageCrop.cropFailed'))
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onCancel()}>
      <DialogContent className="max-w-lg" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{t('imageCrop.title')}</DialogTitle>
        </DialogHeader>

        <div className="relative flex h-72 w-full items-center justify-center overflow-hidden rounded-xl bg-slate-900">
          {loadError ? (
            <p className="px-4 text-center text-sm text-rose-300">{loadError}</p>
          ) : imageSrc ? (
            <Cropper
              image={imageSrc}
              crop={crop}
              zoom={zoom}
              aspect={PROJECT_COVER_ASPECT_RATIO}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={handleCropComplete}
            />
          ) : (
            <p className="text-sm text-slate-400">Loading image…</p>
          )}
        </div>

        <div className="flex items-center gap-3 px-1">
          <span className="text-xs font-medium text-slate-500">Zoom</span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            className="h-1.5 flex-1 accent-accent-500"
            aria-label={t('imageCrop.zoom')}
            disabled={!imageSrc || Boolean(loadError)}
          />
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            loading={saving}
            onClick={handleSave}
            disabled={saving || !imageSrc || !croppedAreaPixels || Boolean(loadError)}
          >
            {saving ? t('common.saving') : t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
