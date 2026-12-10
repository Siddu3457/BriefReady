export interface Rule { key: string; name: string; confirm?: RegExp; vague?: RegExp; question?: string; impact?: string }
const r = (key: string, name: string, confirm: RegExp | undefined, vague: RegExp | undefined, question?: string, impact?: string): Rule => ({ key, name, confirm, vague, question, impact })
const M = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*'
// The 13 decisions are listed in question-ranking order
export const DECISIONS: Rule[] = [
 r('pages','Pages / scope',/\b(\d+|one|two|three|four|five|six)[ -]?pages?\b(:[^.\n]+)?|\bsingle[- ]page\b/i,/\bpages?\b/i,'Which pages or screens do you need?','Scope, cost'),
 r('features','Features',/\b(contact form|booking( form| system)?|online payments?|payment gateway|log ?in|search|shopping cart|gallery|blog|admin panel|newsletter)\b/i,/\b(features?|functionality|interactive)\b/i,'What should visitors be able to do?','Scope, cost'),
 r('deadline','Deadline',new RegExp(`\\b(\\d{1,2}(st|nd|rd|th)? ${M}|${M} \\d{1,2}|(in|within) \\d+ (days?|weeks?|months?))\\b`,'i'),/\b(quick(ly)?|asap|soon|urgent(ly)?|next (week|month)|deadline)\b/i,'What is the delivery date, and is it fixed?','Timeline'),
 r('budget','Budget',/(₹|\$|€|£|\bRs\.? ?|\bINR ?)\s?\d[\d,]*k?/i,/\b(budget|cheap|affordable)\b/i,'What budget have you set aside?','Cost'),
 r('done','Definition of done',/\b(done when|complete when|acceptance criteria)[^.\n]+/i,/\b(finished|complete)\b/i,'How will we both know the work is done?','Scope, timeline'),
 r('content','Content',/\b(we|i)('ll| will) (provide|supply|send|write)[^.\n]*?\b(text|content|copy|photos?|images?|videos?)( and \w+)?/i,/\b(content|photos|copy)\b/i,'Who supplies the text, photos and video?','Cost, timeline'),
 r('revisions','Revisions',/\b(\d+|one|two|three) (rounds? of )?(revisions?|changes)\b/i,/\brevisions?\b/i,'How many revision rounds are included?','Cost, timeline'),
 r('approvals','Approvals',/\b[\w ]{0,20}(will approve|will sign off|has final approval)\b/i,/\b(approv\w*|sign[- ]?off)\b/i,'Who gives final approval?','Timeline'),
 r('brand','Brand assets',/\b(we have|i have|use our) (a |an |the )?(logo|brand guide\w*|fonts?|colou?rs)\b/i,/\b(logo files?|brand\w*)\b/i,'Can you share your logo, fonts and colours?','Scope'),
 r('hosting','Hosting',/\b(host(ed)? (it )?on \w+|we have (a )?(domain|hosting))\b/i,/\b(hosting|domain|deploy\w*)\b/i,'Who handles hosting and the domain?','Cost'),
 r('mobile','Mobile',/\b(mobile[- ]friendly|responsive|works? on (mobile|phones))\b/i,/\bmobile\b/i,'Must it work well on phones?','Scope, cost'),
 r('maintenance','Maintenance',/\b(monthly maintenance|\d+ months? of (support|maintenance))\b/i,/\b(maintenance|support|updates)\b/i,'Do you need maintenance after launch?','Cost'),
 r('accessibility','Accessibility',/\b(WCAG( 2\.\d)?( AA)?|screen[- ]reader support)\b/i,/\baccessib\w*/i,'Are there accessibility requirements?','Scope'),
]
export const RULES: Rule[] = [
 r('deliverable','Deliverable',/\b(website|web ?app|mobile app|landing page|online store|logo|poster|brochure|video)\b/i,undefined),
 r('style','Style',undefined,/\b(modern|clean|simple|professional|minimal|beautiful|nice|flexible)\b/i),
 ...DECISIONS,
]
export const SAMPLES = {
 'Vague request': 'Build a modern website quickly.',
 'Salon website': 'We need a 4 page website for our salon with a booking form and gallery. It must be mobile friendly. Budget is ₹30,000.',
 'Podcast logo': 'Looking for a simple, minimal logo for my podcast. Maybe 2 revisions. Need it ASAP.',
}
export const SAMPLE_REPLY = 'We need 5 pages: Home, About, Services, Gallery, Contact. Launch by 15 January. Budget is ₹25,000. We will provide the text and photos.'
