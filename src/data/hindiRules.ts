import type { Rule } from './decisionsAndRules'

// Hindi (Devanagari) and Hinglish (Hindi in Latin letters) patterns for the same decisions as RULES.
// The engine tries these only when the English rule does not already confirm a decision, and marks a
// finding from them so the interface can say a Hindi or Hinglish rule matched. Quotes are still the exact
// words of the message: every match goes through the same existence check as the English rules.

// JavaScript's \b only knows ASCII letters, so Devanagari words get their own edges: no letter, vowel sign
// or digit directly before or after.
const B = '(?<![\\p{L}\\p{M}\\p{N}])'
const E = '(?![\\p{L}\\p{M}\\p{N}])'
// Words with a nukta (फ़, ज़, ड़, ढ़) are typed both as one character and as letter + dot, and often without the dot.
const NUKTA: [string, string][] = [['फ', '\u095E'], ['ज', '\u095B'], ['ड', '\u095C'], ['ढ', '\u095D']]
const nukta = (s: string) => NUKTA.reduce((acc, [base, single]) => acc.split(base + '\u093C').join(`(?:${base}\u093C|${single}|${base})`), s.normalize('NFD'))
// The candrabindu (ँ) and anusvara (ं) are used interchangeably in everyday typing: पांच / पाँच.
const nasal = (s: string) => s.replace(/[ँं]/g, '[ँं]')
const dev = (s: string) => `${B}(?:${nasal(nukta(s))})${E}`
const rule = (key: string, latin: string | undefined, devanagari: string | undefined) =>
  [latin && `\\b(?:${latin})\\b`, devanagari && dev(devanagari)].filter(Boolean).join('|')

const D = '[0-9०-९]'
const NUM_HL = '(?:\\d+|ek|do|teen|char|chaar|paanch|panch|chhe|chhah|saat|aath|nau|das|pandrah|bees)'
const NUM_HI = `(?:${D}+|एक|दो|तीन|चार|पांच|छह|छः|सात|आठ|नौ|दस|पंद्रह|बीस)`
const MONTH_HI = '(?:जनवरी|फ़रवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|सितम्बर|अक्टूबर|अक्तूबर|नवंबर|नवम्बर|दिसंबर|दिसम्बर)'
const DAY_HL = '(?:somvar|mangalvar|budhvar|guruvar|shukravar|shanivar|ravivar|monday|tuesday|wednesday|thursday|friday|saturday|sunday)'
const DAY_HI = '(?:सोमवार|मंगलवार|बुधवार|गुरुवार|शुक्रवार|शनिवार|रविवार)'
const WE_HL = '(?:hum|ham|main|mai|mein)'

type Pair = [confirm: string | undefined, vague: string | undefined]
const PATTERNS: Record<string, { latin: Pair; devanagari: Pair }> = {
  deliverable: {
    latin: ['(?:t-?shirt|visiting card|card|menu|invitation|packaging|banner|poster|logo)(?: ka| ki| ke)? design', undefined],
    devanagari: ['वेबसाइट|साइट|वेब ऐप|ऐप|एप|एप्लिकेशन|लैंडिंग पेज|ऑनलाइन स्टोर|ऑनलाइन दुकान|पोर्टफोलियो|लोगो|पोस्टर|ब्रोशर|फ़्लायर|बैनर|वीडियो|डैशबोर्ड|ब्लॉग', undefined],
  },
  style: {
    latin: [undefined, 'sundar|badhiya|badiya|mast|zabardast|jhakaas|dhaasu|stylish|classy|(?:accha|achha|acha|achchha) (?:dikhe|dikhna|lage|lagna)'],
    devanagari: [undefined, 'सुंदर|बढ़िया|मस्त|ज़बरदस्त|आकर्षक|आधुनिक|मॉडर्न|सरल|सिंपल|साफ़-सुथरा|प्रोफ़ेशनल|स्टाइलिश|अच्छा दिखे|अच्छी दिखे'],
  },
  pages: {
    latin: [`${NUM_HL} ?(?:pages?|panne|panna)`, 'panne|panna'],
    devanagari: [`${NUM_HI} ?(?:पेज|पन्ने|पन्नों|पृष्ठ)`, 'पेज|पन्ने|पृष्ठ'],
  },
  features: {
    latin: ['online order(?:ing)?|online booking|payment (?:ka option|kar sake|karna|ho)|booking ka option', 'features?|suvidha'],
    devanagari: ['कॉन्टैक्ट फ़ॉर्म|संपर्क फ़ॉर्म|बुकिंग|ऑनलाइन पेमेंट|ऑनलाइन भुगतान|पेमेंट|लॉगिन|लॉग इन|साइन अप|सर्च|शॉपिंग कार्ट|कार्ट|चेकआउट|गैलरी|ब्लॉग|एडमिन पैनल|न्यूज़लेटर|चैटबॉट|डैशबोर्ड|यूज़र अकाउंट|ऑनलाइन ऑर्डर', 'फ़ीचर|फ़ीचर्स|सुविधा|सुविधाएं'],
  },
  deadline: {
    latin: [`${NUM_HL} (?:din|dino|dinon|hafte|hafton|hafta|mahine|mahina|mahino|mahinon) (?:mein|me|main|ke andar|tak)|${DAY_HL} tak|(?:mahine|month|hafte) ke (?:end|ant|aakhir) tak`, 'jaldi|jald se jald|turant|fatafat|abhi ke abhi|agle (?:hafte|mahine)'],
    devanagari: [`${NUM_HI} (?:दिन|दिनों|हफ़्ते|हफ़्तों|सप्ताह|महीने|महीनों) (?:में|के अंदर|तक)|${D}{1,2} ${MONTH_HI}(?: तक)?|${DAY_HI} तक|महीने के (?:अंत|आख़िर) तक`, 'जल्दी|जल्द|तुरंत|फटाफट|अर्जेंट|डेडलाइन|अगले (?:हफ़्ते|महीने)'],
  },
  budget: {
    latin: ['\\d+(?:\\.\\d+)? ?(?:hazaar|hazar|hajar|lakh|lac)(?: (?:rupaye|rupay|rupiye|rupees|rs))?|\\d+k? (?:rupaye|rupay|rupiye)', 'sasta|saste|kam (?:budget|paise|kharche)|kitna (?:lagega|kharcha|paisa)'],
    devanagari: [`(?:₹|रु\\.?) ?${D}+(?:[,.]${D}+)*(?: ?(?:हज़ार|लाख))?|${D}+(?:[,.]${D}+)* ?(?:हज़ार|लाख|रुपये|रुपए)(?: रुपये| रुपए)?|${NUM_HI} (?:हज़ार|लाख)(?: रुपये| रुपए)?`, 'बजट|सस्ता|सस्ते|कम खर्च|किफ़ायती|कितना (?:खर्च|लगेगा)'],
  },
  done: {
    latin: ['(?:kaam |project |app |website )?(?:tab|tabhi) (?:poora|pura|complete|done|khatam)[^.\\n]*?\\bjab\\b[^.\\n]+', 'ekdum perfect|bilkul perfect'],
    devanagari: ['(?:काम |प्रोजेक्ट )?(?:तब|तभी) (?:पूरा|पूर्ण|कम्प्लीट|ख़त्म)[^।.\\n]*?जब[^।.\\n]+', 'एकदम परफ़ेक्ट|बिल्कुल परफ़ेक्ट|परफ़ेक्ट'],
  },
  content: {
    latin: [`${WE_HL} (?:aapko |apko |aap ko )?(?:saare |sare |sab |sabhi |saari |sari )?(?:text|content|photos?|images?|videos?|tasveer\\w*)(?: aur (?:text|content|photos?|images?|videos?|tasveer\\w*))? (?:de denge|denge|bhej denge|bhejenge|dunga|doonga|dungi|bhejunga|bhejungi|likhenge|provide karenge|share karenge)|(?:text|content|photos?|images?|videos?|tasveer\\w*)(?: aur \\w+)? (?:hum|ham|main|hamari team|humari team|meri team)(?: \\w+){0,3} (?:de denge|denge|de dunga|bhej denge|bhejenge|bhej dunga|bhej dungi|dunga|likhenge|likhegi|likhega)`, 'tasveer\\w*|photo'],
    devanagari: ['(?:हम|मैं)(?: [^\\s।.]+){0,3} (?:टेक्स्ट|कंटेंट|सामग्री|फ़ोटो|तस्वीरें|तस्वीर|इमेज|वीडियो)(?: और (?:टेक्स्ट|कंटेंट|सामग्री|फ़ोटो|तस्वीरें|इमेज|वीडियो))? (?:देंगे|दे देंगे|भेजेंगे|भेज देंगे|दूंगा|दूंगी|लिखेंगे|भेजूंगा)|(?:टेक्स्ट|कंटेंट|सामग्री|फ़ोटो|तस्वीरें|इमेज|वीडियो)(?: और \\S+)? (?:हम|मैं|हमारी टीम|मेरी टीम)(?: [^\\s।.]+){0,3} (?:देंगे|दे देंगे|भेजेंगे|भेज देंगे|दूंगा|दूंगी|लिखेंगे|लिखेगी|लिखेगा|भेजूंगा)', 'कंटेंट|फ़ोटो|तस्वीर|तस्वीरें|टेक्स्ट|सामग्री'],
  },
  revisions: {
    latin: [`${NUM_HL} (?:baar |bar )?(?:revisions?|changes?|badlav|badlaav|sudhar)`, 'badlav|badlaav|sudhar'],
    devanagari: [`${NUM_HI} (?:बार )?(?:रिविज़न|बदलाव|चेंज|सुधार)`, 'बदलाव|रिविज़न|चेंज|सुधार'],
  },
  approvals: {
    latin: ['(?:\\w+ ){0,3}(?:approve|final|sign ?off|manzoor|manjoor) (?:karenge|karega|karegi|karengi|karte hain|karta hai|karti hai)|(?:final )?(?:approval|manzoori|manjuri) (?:\\w+ ){0,3}(?:denge|dega|degi|dengi)', 'manzoori|manjuri'],
    devanagari: ['(?:[^\\s।.]+ ){0,3}(?:अप्रूव|फ़ाइनल|मंज़ूर|स्वीकृत) (?:करेंगे|करेगा|करेगी|करेंगी|करते हैं|करता है)|(?:फ़ाइनल )?(?:अप्रूवल|मंज़ूरी) (?:[^\\s।.]+ ){0,3}(?:देंगे|देगा|देगी|देंगी)', 'अप्रूवल|अप्रूव|मंज़ूरी|अनुमोदन'],
  },
  brand: {
    latin: ['(?:hamare|humare|mere|apne) paas (?:pehle se |already )?(?:ek |apna )?(?:logo|brand guide\\w*|fonts?|colou?rs?)(?: aur (?:brand )?\\w+)?(?: (?:already|pehle se))?(?: (?:hai|hain))?|(?:hamara|humara|mera|hamare|humare|mere) (?:logo|brand guide\\w*|fonts?|colou?rs?)(?: aur \\w+)? (?:ready|taiyaar|taiyar|pehle se) (?:hai|hain)', undefined],
    devanagari: ['(?:हमारे|मेरे) पास (?:पहले से )?(?:एक |अपना )?(?:लोगो|ब्रांड गाइड\\S*|फ़ॉन्ट|रंग|कलर)(?: और \\S+)?(?: (?:है|हैं))?|(?:हमारा|मेरा|हमारे|मेरे) (?:लोगो|ब्रांड गाइड\\S*|फ़ॉन्ट|रंग|कलर) (?:तैयार|पहले से) (?:है|हैं)', 'लोगो फ़ाइल|ब्रांड'],
  },
  hosting: {
    latin: ['(?:hamare|humare|mere) paas (?:pehle se |already )?(?:domain|hosting)(?: aur (?:domain|hosting))?(?: (?:hai|hain))?|(?:domain|hosting)(?: aur (?:domain|hosting))? (?:bhi )?(?:hamare|humare|mere) paas (?:pehle se |already )?(?:hai|hain)|\\w+ (?:par|pe) host (?:karenge|karna hai|hoga|hogi)|(?:domain|hosting) (?:maine |humne |hamne |pehle se )?(?:le liya|le li|le rakha|le rakhi|kharid liya|kharid li|book kar liya|book kar li)(?: hai)?', undefined],
    devanagari: ['(?:हमारे|मेरे) पास (?:पहले से )?(?:डोमेन|होस्टिंग)(?: और (?:डोमेन|होस्टिंग))?(?: (?:है|हैं))?|[^\\s।.]+ (?:पर|पे) होस्ट (?:करेंगे|करना है|होगी|होगा)|(?:डोमेन|होस्टिंग) (?:मैंने |हमने |पहले से )?(?:ले लिया|ले ली|ले रखा|ले रखी|ख़रीद लिया|ख़रीद ली)(?: है)?', 'डोमेन|होस्टिंग'],
  },
  mobile: {
    latin: ['(?:mobile|phone|phones) (?:pe|par|mein|me) (?:bhi )?(?:(?:accha|achha|acha|achhi|acchi|sahi|theek|thik|badhiya) )?(?:chalna|chale|chalni|chalega|chalegi|dikhna|dikhe|dikhega|kaam karna|kaam kare)(?: chahiye)?', undefined],
    devanagari: ['(?:मोबाइल|फ़ोन) (?:पर|पे|में) (?:भी )?(?:(?:अच्छा|अच्छी|अच्छे|सही|ठीक|बढ़िया) )?(?:चलना|चले|चलनी|चलेगा|चलेगी|दिखना|दिखे|दिखेगा|काम करना|काम करे)(?: चाहिए)?|मोबाइल[- ]फ़्रेंडली|रिस्पॉन्सिव', 'मोबाइल(?! ऐप)'],
  },
  maintenance: {
    latin: [`${NUM_HL} (?:mahine|mahina|saal) (?:ka |ki |tak )?(?:support|maintenance|dekhbhal|dekh-rekh)|har mahine (?:ka |ki )?(?:maintenance|support|dekhbhal)|(?:maintenance|support|dekhbhal) (?:bhi )?har mahine`, 'dekhbhal|dekh-rekh|dekh rekh'],
    devanagari: [`${NUM_HI} (?:महीने|महीनों|साल) (?:का |की |तक )?(?:सपोर्ट|मेंटेनेंस|रखरखाव|देखभाल|देख-रेख)|(?:हर महीने|मासिक) (?:का |की )?(?:सपोर्ट|मेंटेनेंस|रखरखाव|देखभाल)|(?:सपोर्ट|मेंटेनेंस|रखरखाव|देखभाल) (?:भी )?हर महीने`, 'सपोर्ट|मेंटेनेंस|रखरखाव|देखभाल'],
  },
  accessibility: {
    latin: ['screen ?reader (?:pe|par|ke saath|se) (?:bhi )?(?:chalni|chalna|chale|kaam kare|kaam karna)(?: chahiye)?', undefined],
    devanagari: ['स्क्रीन[- ]रीडर (?:पर|के साथ|से) (?:भी )?(?:चलनी|चलना|चले|काम करे|काम करना)(?: चाहिए)?|स्क्रीन[- ]रीडर सपोर्ट', 'सुलभ|सुगम्य|एक्सेसिबल|एक्सेसिबिलिटी|दिव्यांग'],
  },
}

const re = (latin: string | undefined, devanagari: string | undefined) => {
  const src = rule('', latin, devanagari)
  return src ? new RegExp(src, 'iu') : undefined
}

export const HINDI_RULES: Record<string, Rule> = Object.fromEntries(Object.entries(PATTERNS).map(([key, p]) =>
  [key, { key, name: key, confirm: re(p.latin[0], p.devanagari[0]), vague: re(p.latin[1], p.devanagari[1]) }]))

// Hindi and Hinglish hedges. Hindi puts negation and doubt after the phrase ("budget tay nahi hai"),
// so the after-list matters more than in English.
export const HEDGE_BEFORE_HI = new RegExp(`\\b(?:shayad|lagbhag|kareeb|qareeb|takriban|karib)\\b|${dev('शायद|लगभग|करीब|करीबन|तकरीबन')}`, 'iu')
export const HEDGE_AFTER_HI = new RegExp(`^[^.!?।,\\n]{0,15}?(?:\\b(?:shayad|nahi|nahin|pakka nahi|pata nahi|ke aas ?paas|ya (?:usse |us se )?(?:zyada|kam))\\b|${dev('शायद|नहीं|पक्का नहीं|पता नहीं|के आसपास')})`, 'iu')
// "Budget 2000 tak hai, shayad thoda upar ja sakte hain": a flexible amount, even when the doubt is in the next clause.
// Only these flexibility phrases may cross a comma; plain doubt words there may belong to another decision.
export const FLEX_AFTER_HI = new RegExp(`^[^.!?।\\n]{0,30}?(?:\\b(?:thoda (?:upar|zyada|kam)|upar[- ]neeche|(?:kam|zyada)[- ]zyada|flexible)\\b|${dev('थोड़ा (?:ऊपर|ज़्यादा|कम)|ऊपर-नीचे|कम-ज़्यादा')})`, 'iu')
export const isDevanagari = (s: string) => /[\u0900-\u097F]/.test(s)
