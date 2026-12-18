// A small bundled list of everyday English and freelance-project words. A custom checklist item needs at least one of them
// (or an acronym below, or non-Latin text), so a keyboard mash like "jpin" is turned away without a heavy dictionary.
const COMMON = `a an and or the to of for from in on at by with without as is are be do did done get got give send sent share
make made build built create design write edit review check test fix update upload download deliver delivery submit publish launch
setup set install connect add remove change confirm approve approval sign signed pay paid payment invoice quote receipt bill
final first second third last next new old all any each every more less no yes not
logo brand branding guide style colour color colours colors font fonts typography icon icons image images photo photos picture pictures video videos
banner poster flyer brochure card cards card business website site web page pages app apps mobile desktop screen screens dashboard store shop
home about contact services service pricing blog gallery form forms booking book menu footer header navigation login signup
content copy text texts article articles translation translate hindi english language languages hinglish
file files source sources folder folders asset assets package export exports format formats print printed printing
mockup mockups wireframe wireframes prototype draft drafts version versions revision revisions round rounds feedback comment comments
domain hosting host server email emails mail account accounts password passwords backup backups security ssl certificate
seo analytics tracking social media instagram facebook linkedin whatsapp youtube twitter
meeting call calls kickoff handover handoff training demo walkthrough documentation docs notes report reports summary
deadline date dates week weeks day days month months time timeline schedule milestone milestones budget cost price fee fees advance deposit balance
client clients team owner approval sign-off signoff testing browser browsers responsive accessibility maintenance support warranty
licence license licences licenses fonts images stock copyright permission permissions credentials access login
animation animations illustration illustrations template templates theme themes plugin plugins feature features integration integrations
payment gateway checkout cart product products catalogue catalog listing listings inventory shipping
reminder reminders follow followup follow-up thank thanks note task tasks item items list todo plan planning scope brief
resize optimise optimize compress compressed colour palette palettes variants variant options option layout layouts
spreadsheet sheet sheets document documents pdf proposal contract agreement terms policy privacy
mobile-friendly online live production staging preview link links url urls code repository repo github
high low quality resolution transparent background vector raster print-ready web-ready`
const ACRONYMS = 'pdf seo svg png jpg jpeg gif faq ssl css api cms ui ux gst sms url html js ts mp3 mp4 psd ai eps ppt pptx doc docx xls xlsx csv qr nda sow roi kpi crm dns smtp wifi ok'

const WORDS = new Set(COMMON.split(/\s+/).filter(Boolean))
const ACRO = new Set(ACRONYMS.split(/\s+/))

// Does this item contain at least one word the list knows? Non-Latin scripts (Hindi, Tamil…) are accepted as written.
export function hasKnownWord(text: string): boolean {
  if (/[^\u0000-\u024F\u2000-\u206F\u20A0-\u20CF]/.test(text) && /[\p{L}\p{M}]{3}/u.test(text.replace(/[A-Za-z]/g, ''))) return true
  return (text.toLowerCase().match(/[a-z]+(?:-[a-z]+)*/g) ?? []).some(w => WORDS.has(w) || ACRO.has(w) || WORDS.has(w.replace(/s$/, '')) || WORDS.has(w.replace(/ed$|ing$/, '')))
}

// Quick-add suggestions shown under the box.
export const ITEM_SUGGESTIONS = ['Source files', 'Brand guide', 'Final invoice', 'Final payment', 'Domain and hosting details', 'Handover call', 'Client sign-off', 'Training video']
