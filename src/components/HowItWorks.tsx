import { useRef } from 'react'
import AccuracyPanel from './AccuracyPanel'
import { IconInfo, IconX } from './Icons'

// A footer link that opens a plain explainer. The native <dialog> traps focus, closes on Escape and returns focus.
export default function HowItWorks({ iconOnly = false }: { iconOnly?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      {iconOnly
        ? <button type="button" aria-label="Method and accuracy" title="Method and accuracy" className="grid size-11 cursor-pointer place-items-center rounded-[12px] text-muted hover:bg-surface hover:text-heading" onClick={() => dialog.current?.showModal()}><IconInfo className="size-[18px]" /></button>
        : <button type="button" className="cursor-pointer text-[15px] text-ink hover:underline hover:underline-offset-4" onClick={() => dialog.current?.showModal()}>Method and accuracy</button>}
      <dialog ref={dialog} aria-labelledby="method-title" className="m-auto max-h-[calc(var(--screen)*.88)] w-[min(760px,calc(100%-2rem))] overflow-y-auto rounded-[16px] border border-line bg-surface p-6 text-ink sm:p-8"
        onClick={e => { if (e.target === dialog.current) dialog.current?.close() }}>
        <div className="flex items-start justify-between gap-4">
          <h2 id="method-title" className="text-[36px]">Method and accuracy</h2>
          <button type="button" aria-label="Close" onClick={() => dialog.current?.close()} className="grid size-11 cursor-pointer place-items-center rounded-[10px] text-muted hover:text-heading"><IconX /></button>
        </div>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-[16px]">
          <li><b>Paste</b> the client’s message.</li>
          <li><b>Review</b> what is Confirmed, Unclear or Missing. Every Confirmed point quotes the client’s exact words.</li>
          <li><b>Brief</b>: edit the brief and checklist. Anything you type is marked “Added by you”.</li>
          <li><b>Ask</b>: copy the open questions, most important first, as an email or a chat message.</li>
          <li><b>Update</b>: paste the client’s reply to see what changed.</li>
        </ol>
        <p className="mt-4 text-[15px] text-muted">The main check uses fixed rules and runs entirely in your browser. Two optional buttons use free AI models (Gemini, Groq or OpenRouter, chosen in AI settings): “Get AI second opinion” on Review (it asks only about the items the rules left open, and once per message) and “Polish with AI” on Ask. Only those send text to the AI provider, and only when you press them. Every quote an AI returns is checked against the message before you see it. Nothing is stored unless you sign in and press Save.</p>
        <div className="mt-6"><AccuracyPanel /></div>
      </dialog>
    </>
  )
}
