import { useEffect, useRef, type ReactNode } from 'react'

/** A native <dialog> opened as a modal while `open` is true. */
export function Modal({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} aria-label={label} onClose={onClose}>
      {open && children}
    </dialog>
  )
}
