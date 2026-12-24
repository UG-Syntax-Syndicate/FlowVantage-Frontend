import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { CheckCircle2, FileUp, Loader2, Upload } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import { Label } from '../ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select'
import { ProviderSwitcher } from '../dashboard/ai/ProviderSwitcher'
import { showToast } from '../../lib/toast'
import {
  finalizeParsedContacts,
  isVcfFile,
  parseContactFile,
  parseContactsCsv,
  readCsvHeadersAndRows,
  type HeaderMappingSuggestion,
  type ParsedContact,
} from '../../lib/contactImport'
import { getStoredAiProvider, setStoredAiProvider, suggestCsvHeaderMapping, type AiProvider } from '../../api/aiApi'
import { useBulkImportContacts } from '../../features/contacts/hooks'
import { useProjects } from '../../features/projects/hooks'
import { useWorkspace } from '../../hooks/useWorkspace'
import { ImportProgressRing } from './ImportProgressRing'
import type { BulkImportContactsResult, ContactInput, ContactVisibility } from '../../types/project'
import { useTranslation } from 'react-i18next'

interface ImportContactsModalProps {
  onClose: () => void
}

interface Row extends ParsedContact {
  selected: boolean
}

const ACCEPTED = '.csv,.vcf,text/csv,text/vcard,text/x-vcard'

export function ImportContactsModal({ onClose }: ImportContactsModalProps) {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  const { activeWorkspace } = useWorkspace()
  const { data: projects = [] } = useProjects()
  const bulkImport = useBulkImportContacts()

  const [rows, setRows] = useState<Row[]>([])
  const [parsing, setParsing] = useState(false)
  const [provider, setProvider] = useState<AiProvider>(getStoredAiProvider)
  const [projectId, setProjectId] = useState<string>('none')
  const [visibility, setVisibility] = useState<ContactVisibility>('private')
  const [result, setResult] = useState<BulkImportContactsResult | null>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)

  function handleProviderChange(next: AiProvider) {
    setProvider(next)
    setStoredAiProvider(next)
  }

  /**
   * For CSV files, asks the backend's AI provider to suggest a header
   * mapping before parsing, so headers the hardcoded alias list doesn't
   * recognize (an unusual export, a language it doesn't know) still land in
   * the right field. Purely additive: any AI failure/timeout just falls
   * back to the existing alias-based parser, never blocks the import.
   */
  async function parseFileWithAiAssist(file: File): Promise<ParsedContact[]> {
    if (isVcfFile(file)) {
      return parseContactFile(file)
    }

    const text = await file.text()
    const { headers, rows: sampleRows } = readCsvHeadersAndRows(text)

    let aiSuggestions: HeaderMappingSuggestion[] | undefined
    if (headers.length > 0) {
      try {
        aiSuggestions = await suggestCsvHeaderMapping(provider, headers, sampleRows.slice(0, 3))
      } catch {
        // AI mapping unavailable - the alias-based parser below still runs.
      }
    }

    return finalizeParsedContacts(parseContactsCsv(text, aiSuggestions))
  }

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (files.length === 0) return

    setParsing(true)
    try {
      const parsedPerFile = await Promise.all(files.map((file) => parseFileWithAiAssist(file)))
      const parsed = parsedPerFile.flat()
      if (parsed.length === 0) {
        showToast('error', t('contactImport.noneFound'))
        return
      }
      setRows((prev) => [...prev, ...parsed.map((contact) => ({ ...contact, selected: true }))])
    } catch {
      showToast('error', t('contactImport.readFailed'))
    } finally {
      setParsing(false)
    }
  }

  function toggleRow(index: number) {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, selected: !row.selected } : row)))
  }

  function toggleAll(selected: boolean) {
    setRows((prev) => prev.map((row) => ({ ...row, selected })))
  }

  const selectedRows = rows.filter((row) => row.selected)
  const allSelected = rows.length > 0 && selectedRows.length === rows.length

  function toContactInput(row: ParsedContact): ContactInput {
    return {
      firstName: row.firstName,
      lastName: row.lastName || undefined,
      email: row.email || undefined,
      phone: row.phone || undefined,
      company: row.company || undefined,
      role: row.role || undefined,
      notes: row.notes || undefined,
      projectId: projectId === 'none' ? null : projectId,
      visibility,
    }
  }

  async function runImport(contacts: ContactInput[], allowDuplicates = false) {
    if (contacts.length === 0) return

    setProgress({ done: 0, total: contacts.length })
    try {
      const outcome = await bulkImport.mutateAsync({
        workspaceId: activeWorkspace?.id,
        contacts,
        allowDuplicates,
        onProgress: (done, total) => setProgress({ done, total }),
      })
      setResult(outcome)
    } catch (err) {
      // Bare catches here made the last false "Import failed" report take a
      // full investigation to diagnose - log the real cause so next time it's
      // visible in the console immediately.
      console.error('Contact import failed', err)
      showToast('error', t('contactImport.failed'))
    } finally {
      setProgress(null)
    }
  }

  function handleImport() {
    return runImport(selectedRows.map(toContactInput))
  }

  /**
   * Re-sends exactly the rows the server flagged, with the override set. This
   * is the affordance the result screen used to lack entirely: it reported
   * "N skipped as likely duplicates" and offered nothing to do about it, so a
   * flagged import was simply stuck.
   */
  function handleImportDuplicatesAnyway() {
    if (!result) return
    const rows = result.duplicates.map((row) => row.contact)
    setResult(null)
    return runImport(rows, true)
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('contactImport.title')}</DialogTitle>
        </DialogHeader>

        {result ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col items-center gap-2 text-center">
              <CheckCircle2 size={36} strokeWidth={1.7} className="text-emerald-500" />
              <p className="text-sm font-medium text-slate-800">
                {t('contactImport.imported', { count: result.createdCount })}
              </p>
              {result.failedCount > 0 && (
                <p className="text-sm text-slate-500">
                  {t('contactImport.failedCount', { count: result.failedCount })}
                </p>
              )}
            </div>

            {result.duplicateCount > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-sm text-slate-600">
                  {t('contactImport.duplicates', { count: result.duplicateCount })}
                </p>
                <div className="max-h-40 overflow-y-auto rounded-lg border border-line">
                  {result.duplicates.map((row, index) => (
                    <div key={index} className="border-b border-line px-3 py-2 last:border-b-0">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {[row.contact.firstName, row.contact.lastName].filter(Boolean).join(' ') || t('contactImport.noName')}
                      </p>
                      <p className="truncate text-xs text-slate-400">
                        {row.existingContact
                          ? t('contactImport.matches', {
                              name: `${row.existingContact.contactName}${
                                row.existingContact.email ? ` · ${row.existingContact.email}` : ''
                              }`,
                            })
                          : [row.contact.email, row.contact.phone].filter(Boolean).join(' · ') || '—'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {result.failed.length > 0 && (
              <div className="flex flex-col gap-2">
                <div className="max-h-28 overflow-y-auto rounded-lg border border-line">
                  {result.failed.map((row, index) => (
                    <div key={index} className="border-b border-line px-3 py-2 last:border-b-0">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {[row.contact.firstName, row.contact.lastName].filter(Boolean).join(' ') || t('contactImport.noName')}
                      </p>
                      <p className="truncate text-xs text-rose-500">{row.message || t('contactImport.rowFailed')}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              {result.duplicateCount > 0 && (
                <Button type="button" variant="ghost" onClick={handleImportDuplicatesAnyway}>
                  {t('contactImport.importAnyway', { count: result.duplicateCount })}
                </Button>
              )}
              <Button type="button" onClick={onClose}>
                {t('contactImport.done')}
              </Button>
            </div>
          </div>
        ) : bulkImport.isPending ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <ImportProgressRing progress={progress ? (progress.done / progress.total) * 100 : 0} />
            <p className="text-sm font-medium text-slate-800">
              {t('contactImport.importing', { done: progress?.done ?? 0, total: progress?.total ?? selectedRows.length })}
            </p>
            <p className="text-xs text-slate-400">{t('contactImport.takesAMoment')}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <Label className="text-xs text-slate-500">{t('contactImport.aiMapping')}</Label>
              <ProviderSwitcher value={provider} onChange={handleProviderChange} className="h-8 w-32 text-xs" />
            </div>

            {rows.length === 0 ? (
              <label className="flex h-32 w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 text-slate-400 hover:border-primary hover:text-primary">
                {parsing ? (
                  <Loader2 size={22} strokeWidth={1.7} className="animate-spin" />
                ) : (
                  <FileUp size={22} strokeWidth={1.7} />
                )}
                <span className="text-xs font-medium">
                  {parsing ? t('contactImport.reading') : t('contactImport.choose')}
                </span>
                <span className="text-xs text-slate-400">{t('contactImport.formats')}</span>
                <input ref={inputRef} type="file" accept={ACCEPTED} multiple className="hidden" onChange={handleFiles} />
              </label>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Checkbox checked={allSelected} onCheckedChange={(checked) => toggleAll(Boolean(checked))} />
                    <span className="text-sm text-slate-600">
                      {t('contactImport.selected', { selected: selectedRows.length, total: rows.length })}
                    </span>
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={() => inputRef.current?.click()}>
                    <Upload size={14} strokeWidth={2} />
                    {t('contactImport.addMore')}
                  </Button>
                  <input ref={inputRef} type="file" accept={ACCEPTED} multiple className="hidden" onChange={handleFiles} />
                </div>

                <div className="max-h-56 overflow-y-auto rounded-lg border border-line">
                  {rows.map((row, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-3 border-b border-line px-3 py-2 last:border-b-0"
                    >
                      <Checkbox checked={row.selected} onCheckedChange={() => toggleRow(index)} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-800">
                          {[row.firstName, row.lastName].filter(Boolean).join(' ') || t('contactImport.noName')}
                        </p>
                        <p className="truncate text-xs text-slate-400" title={row.notes || undefined}>
                          {[row.email, row.phone, row.company, row.notes].filter(Boolean).join(' · ') || '—'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>{t('contactForm.tagProject')}</Label>
                    <Select value={projectId} onValueChange={setProjectId}>
                      <SelectTrigger className="mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">{t('inventoryForm.noProject')}</SelectItem>
                        {projects.map((project) => (
                          <SelectItem key={project.id} value={project.id}>
                            {project.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {activeWorkspace && !activeWorkspace.isPersonal && (
                    <div>
                      <Label>{t('projectForm.visibility')}</Label>
                      <Select value={visibility} onValueChange={(v) => setVisibility(v as ContactVisibility)}>
                        <SelectTrigger className="mt-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="private">{t('projectForm.onlyMe')}</SelectItem>
                          <SelectItem value="shared">{t('contactForm.shared')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" onClick={onClose}>
                    {t('common.cancel')}
                  </Button>
                  <Button type="button" onClick={handleImport} disabled={selectedRows.length === 0}>
                    {t('contactImport.importCount', { count: selectedRows.length })}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
