export interface Rule { key: string; name: string; confirm?: RegExp; vague?: RegExp; question?: string; impact?: string }
const r = (key: string, name: string, confirm: RegExp | undefined, vague: RegExp | undefined, question?: string, impact?: string): Rule => ({ key, name, confirm, vague, question, impact })

// Full month names and standard abbreviations only. A loose prefix such as "may[a-z]*" would turn "Maybe 2" into a date.
const M = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const DAY = '(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?'
const NUM = '(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)'
// Amounts end on a digit (or k / lakh), so "budget 1.5 lakh" is cited whole and "₹30,000, ASAP" cites "₹30,000" and not the comma after it.
const MONEY = '\\bbudget\\s*(?:is|of|:)?\\s*\\d(?:[\\d,]*\\d)?(?:\\.\\d+)?\\s?(?:k|lakhs?|lacs?)?\\b|(?:₹|\\$|€|£|\\bRs\\.? ?|\\bINR ?|\\bUSD ?)\\s?\\d(?:[\\d,]*\\d)?(?:\\.\\d+)?\\s?(?:k|lakhs?|lacs?)?\\b|\\b\\d(?:[\\d,]*\\d)?\\s?(?:rupees|inr|usd|dollars|euros|eur|pounds)\\b'

// The 13 decisions are listed in question-ranking order
export const DECISIONS: Rule[] = [
 r('pages','Pages / scope',new RegExp(`\\b${NUM}[ -]?(?:\\w+ )?pages?\\b(?::[^.\\n]+)?|\\bsingle[- ]page\\b|\\bone[- ]pager\\b`,'i'),/(?<!landing )\bpages?\b/i,'Which pages or screens do you need?','Scope, cost'),
 r('features','Features',/\b(contact form|booking( form| system)?|online payments?|payment gateway|log ?in|sign ?up|search|shopping cart|checkout|gallery|blog|admin panel|newsletter|chat ?bot|dashboard|user accounts?)\b/i,/\b(features?|functionality|interactive|functions?)\b/i,'What should visitors be able to do?','Scope, cost'),
 r('deadline','Deadline',new RegExp(`\\b(?:\\d{1,2}(?:st|nd|rd|th)? (?:of )?${M}|${M} \\d{1,2}(?:st|nd|rd|th)?|(?:in|within) ${NUM} (?:days?|weeks?|months?)|by (?:next )?${DAY}|by (?:the )?end of (?:the )?(?:day|week|month|year)|\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4})\\b`,'i'),/\b(quick(ly)?|asap|soon|urgent(ly)?|next (week|month)|deadline|fast|rush(ed)?|immediately)\b/i,'What is the delivery date, and is it fixed?','Timeline'),
 r('budget','Budget',new RegExp(MONEY,'i'),/\b(budget|cheap|affordable|low[- ]cost|inexpensive)\b/i,'What budget have you set aside?','Cost'),
 r('done','Definition of done',/\b(done when|complete when|finished when|acceptance criteria|success (is|means))[^.\n]+/i,/\b(when (it'?s|it is) (done|finished|ready)|fully (working|functional)|polished|perfect|production[- ]ready)\b/i,'How will we both know the work is done?','Scope, timeline'),
 r('content','Content',/\b(we|i)('ll| will| can) (provide|supply|send|write|share)[^.\n]*?\b(text|content|copy|photos?|images?|videos?|footage|assets|material)( and \w+)?|\b(text|content|copy|photos?|images?|videos?|footage|assets|material) (will be|is|are) (provided|supplied|sent|shared|written)( by [\w ]{1,20})?/i,/\b(content|photos|copy|text|images?|footage)\b/i,'Who supplies the text, photos and video?','Cost, timeline'),
 r('revisions','Revisions',new RegExp(`\\b${NUM} (?:rounds? of )?(?:revisions?|changes|edits)\\b`,'i'),/\b(revisions?|changes|edits)\b/i,'How many revision rounds are included?','Cost, timeline'),
 r('approvals','Approvals',/\b[\w ]{0,20}(will approve|will sign off|has final approval|gives? final approval)\b/i,/\b(approv\w*|sign[- ]?off)\b/i,'Who gives final approval?','Timeline'),
 r('brand','Brand assets',/\b(we have|i have|use our) (a |an |the |our |my )?(logo|brand guide\w*|fonts?|colou?rs)\b/i,/\b(logo files?|brand\w*)\b/i,'Can you share your logo, fonts and colours?','Scope'),
 r('hosting','Hosting',/\b(host(ed)? (it )?on \w+|we have (a )?(domain|hosting))\b/i,/\b(hosting|domain|deploy\w*)\b/i,'Who handles hosting and the domain?','Cost'),
 r('mobile','Mobile',/\b(mobile[- ]friendly|responsive|works? (well )?on (mobile|phones))\b/i,/\bmobile\b(?! apps?\b)/i,'Must it work well on phones?','Scope, cost'),
 r('maintenance','Maintenance',/\b(monthly maintenance|\d+ months? of (support|maintenance))\b/i,/\b(maintenance|support|updates)\b/i,'Do you need maintenance after launch?','Cost'),
 r('accessibility','Accessibility',/\b(WCAG( 2\.\d)?( AA)?|screen[- ]reader support)\b/i,/\baccessib\w*/i,'Are there accessibility requirements?','Scope'),
]
export const RULES: Rule[] = [
 r('deliverable','Deliverable',/\b(web ?site|site|web ?app|(?:mobile )?app(?:lication)?|landing page|online store|e-?commerce(?: store| site)?|portfolio|logo|poster|brochure|flyer|banner|video|dashboard|blog)\b/i,undefined),
 r('style','Style',undefined,/\b(modern|clean|simple|professional|minimal(?:ist)?|beautiful|nice|flexible|sleek|attractive|catchy|premium|cool|eye[- ]catching)\b/i,'What does that mean to you? Can you share 2 or 3 examples you like?','Scope'),
 ...DECISIONS,
]
export const SAMPLES = {
 'Vague request': 'Build a modern website quickly.',
 'Salon website': 'We need a 4 page website for our salon with a booking form and gallery. It must be mobile friendly. Budget is ₹30,000.',
 'Podcast logo': 'Looking for a simple, minimal logo for my podcast. Maybe 2 revisions. Need it ASAP.',
}
export const SAMPLE_REPLY = 'We need 5 pages: Home, About, Services, Gallery, Contact. Launch by 15 January. Budget is ₹25,000. We will provide the text and photos.'
