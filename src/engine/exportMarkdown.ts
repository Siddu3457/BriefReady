export interface ExportData {
  original: string
  fields: { name: string; value: string; source?: 'client' | 'you' | 'open' }[]
  checklist: { text: string; done: boolean }[]
  questions: { text: string; priority: string }[]
}

// Plain Markdown. Nothing here is generated beyond what the user sees on screen, and it ends with the same notice as the app.
export const doneCount = (list: { done: boolean }[]) => `${list.filter(c => c.done).length} of ${list.length} done`

export function toMarkdown(d: ExportData): string {
  const quoted = d.original.trim().split('\n').map(l => `> ${l}`).join('\n')
  const lines = [
    '# Project brief', '',
    '## Original request', '', quoted, '',
    '## Brief', '', ...d.fields.map(f => `- **${f.name}:** ${f.value}${f.source === 'you' ? ' _(added by you, not stated by the client)_' : ''}`), '',
    `## Deliverables checklist${d.checklist.length ? ` (${doneCount(d.checklist)})` : ''}`, '',
    ...(d.checklist.length ? d.checklist.map(c => `- [${c.done ? 'x' : ' '}] ${c.text}`) : ['- Nothing confirmed yet']), '',
    '## Questions for the client', '',
    ...(d.questions.length ? d.questions.map((q, i) => `${i + 1}. (${q.priority}) ${q.text}`) : ['Everything is confirmed.']), '',
    '_Draft for your review, not a contract._', '',
  ]
  return lines.join('\n')
}
