import { useToastStore } from '@/store/toastStore'
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'

export function ToastContainer() {
  const { toasts, removeToast } = useToastStore()

  if (toasts.length === 0) return null

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 pointer-events-none">
      {toasts.map((toast) => {
        const isError = toast.type === 'error'
        const isSuccess = toast.type === 'success'

        return (
          <div
            key={toast.id}
            onClick={() => removeToast(toast.id)}
            className={`
              pointer-events-auto cursor-pointer animate-slide-up flex items-start gap-3 px-4 py-3 rounded-lg shadow-modal border transition-all
              ${isError ? 'bg-white border-red-200 text-red-900' : ''}
              ${isSuccess ? 'bg-white border-emerald-200 text-emerald-900' : ''}
              ${!isError && !isSuccess ? 'bg-white border-hairline text-ink' : ''}
            `}
            style={{ minWidth: 300, maxWidth: 420 }}
          >
            <div className="mt-0.5 flex-shrink-0">
              {isError && <AlertCircle className="w-4 h-4 text-red-600" />}
              {isSuccess && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
              {!isError && !isSuccess && <Info className="w-4 h-4 text-blue-600" />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium leading-snug">{toast.message}</p>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation()
                removeToast(toast.id)
              }}
              className="text-ink-light hover:text-ink transition-colors p-0.5 -mr-1 -mt-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
