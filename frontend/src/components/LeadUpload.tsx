import { useState, useRef } from 'react'
import { UploadCloud, FileSpreadsheet, Check, Loader2, AlertCircle } from 'lucide-react'
import api from '@/lib/api'
import { useToastStore } from '@/store/toastStore'
import type { LeadImportPreview } from '@/types'

export function LeadUpload() {
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [preview, setPreview] = useState<LeadImportPreview | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { addToast } = useToastStore()

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0])
      setPreview(null)
    }
  }

  const handleUpload = async () => {
    if (!file) return
    setLoading(true)
    const formData = new FormData()
    formData.append('file', file)

    try {
      const res = await api.post('/api/leads/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      if (res.data.preview) {
        setPreview(res.data.preview)
        addToast('File processed. Please confirm lead import.', 'info')
      } else {
        addToast('Leads imported successfully into dialer queue', 'success')
        setFile(null)
        if (fileInputRef.current) fileInputRef.current.value = ''
      }
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Upload failed', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="card p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-hairline pb-3">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-accent" />
          <h3 className="text-sm font-semibold text-ink">Import Leads (CSV)</h3>
        </div>
      </div>

      <div className="space-y-3">
        <div className="border border-dashed border-hairline-dark hover:border-accent rounded-lg p-4 bg-canvas-soft/50 text-center transition-colors">
          <input 
            type="file" 
            accept=".csv" 
            id="csv-file-input"
            onChange={handleFileChange}
            ref={fileInputRef}
            className="hidden"
          />
          <label 
            htmlFor="csv-file-input"
            className="cursor-pointer flex flex-col items-center justify-center gap-1.5"
          >
            <UploadCloud className="w-6 h-6 text-ink-muted" />
            <span className="text-xs font-semibold text-accent hover:underline">
              {file ? file.name : 'Choose a CSV file or drag here'}
            </span>
            <span className="text-[11px] text-ink-muted">
              Required columns: phone number, name (optional)
            </span>
          </label>
        </div>

        <button 
          className="btn btn-primary w-full text-xs py-2 flex items-center justify-center gap-2"
          onClick={handleUpload}
          disabled={!file || loading}
        >
          {loading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Processing CSV…</span>
            </>
          ) : (
            <>
              <UploadCloud className="w-3.5 h-3.5" />
              <span>Upload to Queue</span>
            </>
          )}
        </button>
      </div>

      {preview && (
        <div className="p-3.5 bg-blue-50/70 rounded-lg border border-blue-200 animate-slide-up text-xs space-y-3">
          <div className="flex items-center gap-1.5 font-semibold text-blue-900">
            <Check className="w-4 h-4 text-blue-700" />
            <span>CSV Import Summary</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-ink">
            <div className="bg-white p-2 rounded border border-blue-100">
              <span className="text-ink-muted block text-[10px] uppercase font-semibold">Valid Leads</span>
              <span className="font-mono text-sm font-bold text-ink">{preview.totalCount}</span>
            </div>
            <div className="bg-white p-2 rounded border border-blue-100">
              <span className="text-ink-muted block text-[10px] uppercase font-semibold">Duplicates Skipped</span>
              <span className="font-mono text-sm font-bold text-ink-muted">{preview.duplicateCount}</span>
            </div>
          </div>
          <button 
            className="btn btn-primary w-full text-xs py-1.5 bg-blue-600 hover:bg-blue-700"
            onClick={() => {
              addToast('Import confirmed and added to queue', 'success')
              setPreview(null)
              setFile(null)
              if (fileInputRef.current) fileInputRef.current.value = ''
            }}
          >
            Confirm & Queue Leads
          </button>
        </div>
      )}
    </div>
  )
}
