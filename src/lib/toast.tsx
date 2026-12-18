import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { IconTick } from '../components/Icons'

export type ToastAction = { label: string; run: () => void }
const Ctx = createContext<(text: string, action?: ToastAction) => void>(() => {})
export const useToast = () => useContext(Ctx)

// Short confirmations ("Copied", "Saved") slide in at the bottom. The region is always present, so each one is announced.
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; text: string; action?: ToastAction } | null>(null)
  const notify = useCallback((text: string, action?: ToastAction) => setToast({ id: Date.now(), text, action }), [])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), toast.action ? 9000 : 2800); return () => clearTimeout(t) }, [toast])
  return (
    <Ctx.Provider value={notify}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 print:hidden">
        {toast && <div key={toast.id} className="toast flex items-center gap-2 rounded-[10px] border border-accent bg-primary px-5 py-3 text-[15px] font-medium text-on-primary">
          <IconTick className="size-5" />{toast.text}
          {toast.action && <button type="button" className="pointer-events-auto ml-2 rounded-[8px] border border-on-primary/60 px-3 py-1 font-semibold underline-offset-4 hover:underline"
            onClick={() => { const a = toast.action!; setToast(null); a.run() }}>{toast.action.label}</button>}
        </div>}
      </div>
    </Ctx.Provider>
  )
}
