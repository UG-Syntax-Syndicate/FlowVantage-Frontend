import { useRef, useState, type ChangeEvent } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ChevronRight, FolderOpen, Loader2, Upload } from 'lucide-react'
import { useDeleteDocument, useDocuments, useUploadDocument } from '../../features/documents/hooks'
import { useProjects } from '../../features/projects/hooks'
import { PageHeaderBar } from '../../components/dashboard/PageHeaderBar'
import { DocumentPreviewModal } from '../../components/projects/DocumentPreviewModal'
import {
  DOCUMENT_ACCEPTED_TYPES,
  formatFileSize,
  getDocumentIcon,
  getDocumentIconColor,
  validateDocumentFile,
} from '../../lib/documents'
import { formatShortDate } from '../../lib/formatDate'
import { prepareDocumentUpload } from '../../lib/documentUpload'
import { showToast } from '../../lib/toast'
import { CardGridSkeleton } from '../../components/common/skeletons/CardGridSkeleton'
import type { ProjectDocument } from '../../types/project'
import { useTranslation } from 'react-i18next'

export function ProjectDocumentsPage() {
  const { t } = useTranslation()
  const { projectId } = useParams<{ projectId: string }>()
  const { data: projects = [], isLoading: projectsLoading } = useProjects()
  const { data: documents = [], isLoading: documentsLoading } = useDocuments()
  const uploadDocument = useUploadDocument()
  const deleteDocument = useDeleteDocument()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [previewingDoc, setPreviewingDoc] = useState<ProjectDocument | null>(null)

  const project = projects.find((p) => p.id === projectId)
  const projectDocuments = documents
    .filter((d) => d.projectId === projectId)
    .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())

  if (!projectsLoading && !project) {
    return <Navigate to="/dashboard/projects" replace />
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !projectId) return
    const validationError = validateDocumentFile(file)
    if (validationError) {
      showToast('error', validationError)
      return
    }
    try {
      await uploadDocument.mutateAsync(await prepareDocumentUpload(file, projectId))
      showToast('success', t('documents.uploaded'))
    } catch {
      showToast('error', t('documents.uploadFailed'))
    }
  }

  async function handleDelete(documentId: string) {
    try {
      await deleteDocument.mutateAsync(documentId)
      showToast('success', t('documents.deleted'))
      setPreviewingDoc(null)
    } catch {
      showToast('error', t('documents.deleteFailed'))
    }
  }

  return (
    <div className="flex flex-col gap-6 p-6 sm:p-8">
      <PageHeaderBar title={t('documentsPage.title')} />

      <nav className="flex items-center gap-1.5 text-sm text-slate-500">
        <Link to="/dashboard/projects" className="hover:text-slate-700">
          {t('nav.projects')}
        </Link>
        <ChevronRight size={14} className="text-slate-300" />
        {project ? (
          <Link to={`/dashboard/projects/${project.id}`} className="hover:text-slate-700">
            {project.name}
          </Link>
        ) : (
          <span>{t('taskDetail.project')}</span>
        )}
        <ChevronRight size={14} className="text-slate-300" />
        <span className="font-medium text-slate-900">Documents</span>
      </nav>

      <div className="flex items-center justify-between">
        <h1 className="flex items-center gap-2 text-xl font-semibold text-slate-900">
          <FolderOpen size={20} strokeWidth={1.9} className="text-primary" />
          Documents ({projectDocuments.length})
        </h1>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploadDocument.isPending}
          className="flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-medium text-white hover:brightness-95 disabled:opacity-60"
        >
          {uploadDocument.isPending ? (
            <Loader2 size={15} className="animate-spin" />
          ) : (
            <Upload size={15} strokeWidth={2} />
          )}
          {uploadDocument.isPending ? t('avatar.uploading') : t('documents.upload')}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept={DOCUMENT_ACCEPTED_TYPES}
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      {documentsLoading ? (
        <CardGridSkeleton count={8} withCover={false} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" />
      ) : projectDocuments.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-400">No documents yet — upload the first one.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {projectDocuments.map((doc) => {
            const Icon = getDocumentIcon(doc.mimeType)
            const iconColor = getDocumentIconColor(doc.mimeType)
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => setPreviewingDoc(doc)}
                className="flex flex-col items-start gap-3 rounded-2xl border border-line bg-white p-4 text-left shadow-[0px_10px_28px_4px_rgba(152,150,163,0.12)] hover:-translate-y-0.5 hover:shadow-[0px_14px_32px_6px_rgba(152,150,163,0.2)]"
              >
                <span className={`flex h-11 w-11 items-center justify-center rounded-xl text-white ${iconColor}`}>
                  <Icon size={20} strokeWidth={1.9} />
                </span>
                <div className="min-w-0 w-full">
                  <p className="truncate text-sm font-semibold text-slate-900">{doc.name}</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {formatFileSize(doc.size)} · {formatShortDate(doc.uploadedAt)}
                  </p>
                </div>
              </button>
            )
          })}
        </div>
      )}

      {previewingDoc && (
        <DocumentPreviewModal
          document={previewingDoc}
          onClose={() => setPreviewingDoc(null)}
          onDelete={() => handleDelete(previewingDoc.id)}
        />
      )}
    </div>
  )
}
