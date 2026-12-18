import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { IconTick } from '../components/Icons'

const Ctx = createContext<(text: string) => void>(() => {})
export const useToast = () => useContext(Ctx)

// Short confirmations ("Copied", "Saved") slide in at the bottom. The region is always present, so each one is announced.
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null)
  const notify = useCallback((text: string) => setToast({ id: Date.now(), text }), [])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2800); return () => clearTimeout(t) }, [toast])
  return (
    <Ctx.Provider value={notify}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 print:hidden">
        {toast && <div key={toast.id} className="toast flex items-center gap-2 rounded-[10px] border border-accent bg-primary px-5 py-3 text-[15px] font-medium text-on-primary">
          <IconTick className="size-5" />{toast.text}
        </div>}
      </div>
    </Ctx.Provider>
  )
}
