import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import { useAttachProjectToFolder } from '../../features/folders/hooks'
import { showToast } from '../../lib/toast'
import type { Folder, Project } from '../../types/project'
import { useTranslation } from 'react-i18next'

interface AddProjectsToFolderDialogProps {
  folder: Folder
  projects: Project[]
  onClose: () => void
}

/**
 * Picks existing projects to put into a folder.
 *
 * A project can be in several folders, so this adds and never moves: the
 * list shows every project not already in this folder, including ones filed
 * elsewhere. Each is attached separately, so one refusal (no permission on
 * that project) does not lose the others - the toast says which failed.
 */
export function AddProjectsToFolderDialog({ folder, projects, onClose }: AddProjectsToFolderDialogProps) {
  const { t } = useTranslation()
  const attach = useAttachProjectToFolder()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  const candidates = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return projects
      .filter((project) => !project.folderIds.includes(folder.id))
      .filter((project) => !needle || `${project.name} ${project.tagline ?? ''}`.toLowerCase().includes(needle))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [projects, folder.id, query])

  const noneLeft = projects.every((project) => project.folderIds.includes(folder.id))

  function toggle(projectId: string) {
    setSelected((current) =>
      current.includes(projectId) ? current.filter((id) => id !== projectId) : [...current, projectId],
    )
  }

  async function save() {
    setSaving(true)
    const results = await Promise.allSettled(
      selected.map((projectId) => attach.mutateAsync({ projectId, folderId: folder.id })),
    )
    setSaving(false)

    const failed = selected.filter((_, index) => results[index].status === 'rejected')
    const added = selected.length - failed.length
    if (added > 0) {
      showToast('success', t('folders.added', { count: added, folder: folder.name }))
    }
    if (failed.length > 0) {
      const names = failed.map((id) => projects.find((project) => project.id === id)?.name ?? t('folders.aProject'))
      showToast('error', t('folders.addFailed', { count: failed.length, names: names.join(', ') }))
      setSelected(failed)
      return
    }
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="flex max-h-[85dvh] flex-col gap-4 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('folders.addTitle', { folder: folder.name })}</DialogTitle>
          <DialogDescription>
            A project can sit in more than one folder; adding it here keeps it in any others.
          </DialogDescription>
        </DialogHeader>

        {noneLeft ? (
          <p className="py-6 text-center text-sm text-slate-500">{t('folders.allIn')}</p>
        ) : (
          <>
            <label className="flex items-center gap-2 rounded-xl bg-slate-100 px-3.5 py-2 text-sm focus-within:bg-slate-200/70">
              <Search size={16} strokeWidth={1.9} className="shrink-0 text-slate-400" />
              <input
                type="search"
                aria-label={t('folders.search')}
                placeholder={t('folders.searchPlaceholder')}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="w-full min-w-0 bg-transparent text-slate-700 placeholder:text-slate-400 focus:outline-none"
                autoFocus
              />
            </label>

            <ul className="-mx-1 min-h-0 flex-1 overflow-y-auto" aria-label="Projects not in this folder">
              {candidates.map((project) => {
                const checked = selected.includes(project.id)
                return (
                  <li key={project.id}>
                    <label className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-slate-50">
                      <Checkbox checked={checked} onCheckedChange={() => toggle(project.id)} />
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: project.color }}
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-slate-900">{project.name}</span>
                        {project.tagline && (
                          <span className="block truncate text-xs text-slate-400">{project.tagline}</span>
                        )}
                      </span>
                    </label>
                  </li>
                )
              })}
              {candidates.length === 0 && (
                <li className="py-6 text-center text-sm text-slate-400">{t('folders.noMatch', { query })}</li>
              )}
            </ul>
          </>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
          <span className="text-xs text-slate-400">{selected.length > 0 ? t('folders.selected', { count: selected.length }) : ''}</span>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
              {t('common.cancel')}
            </Button>
            <Button type="button" onClick={save} loading={saving} disabled={saving || selected.length === 0}>
              {selected.length > 0 ? t('folders.addCount', { count: selected.length }) : t('folders.addToFolder')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
