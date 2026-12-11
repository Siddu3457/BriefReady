import type { KeyedRequest } from './answerKey'

// A third set, written to test the AI second opinion: realistic messy messages the rules were NOT tuned on
// (numbers in words, Hinglish, voice-note style, negations, lakh amounts, long emails, small talk).
// Labels were written by reading each message, before running anything; same rules as the other keys:
// decisions not listed in `expect` are 'missing'. Written by the project's AI assistant, so it is one
// author's judgement, not an independent study. It is NOT used to tune the rules and has no test thresholds.
export const MESSY_KEY: KeyedRequest[] = [
  { id: 'm-bakery-words', text: 'Hi, we run a small bakery in Pune and need a website with an online ordering page. Budget is thirty thousand rupees and we want it live by the 15th of October.', expect: { deliverable: 'confirmed', features: 'confirmed', budget: 'confirmed', deadline: 'confirmed' } },
  { id: 'm-hinglish-gym', text: 'Bhai mujhe ek website chahiye apne gym ke liye, budget 25k hai, 2 hafte mein chahiye.', expect: { deliverable: 'confirmed', budget: 'confirmed', deadline: 'confirmed' } },
  { id: 'm-lakh-app', text: 'We need an app for our logistics team. Budget is ₹1.5 lakh. Delivery in 3 months. Two rounds of changes are okay.', expect: { deliverable: 'confirmed', budget: 'confirmed', deadline: 'confirmed', revisions: 'confirmed' } },
  { id: 'm-negation', text: 'We want a website but we do not need a blog or an online shop. Pages: Home, Services, Contact.', expect: { deliverable: 'confirmed', pages: 'confirmed' } },
  { id: 'm-voice-note', text: 'um so basically we need like a landing page you know for the product launch, I think around five sections, not totally sure, and uh yeah probably by next Friday?', expect: { deliverable: 'confirmed', pages: 'unclear', deadline: 'unclear' } },
  { id: 'm-company-site', text: 'Please build our company site. We already have hosting on GoDaddy and our brand guidelines are ready. Our director must approve every page before it goes live. Make sure it works well on mobile.', expect: { deliverable: 'confirmed', hosting: 'confirmed', brand: 'confirmed', approvals: 'confirmed', mobile: 'confirmed' } },
  { id: 'm-slang-fest', text: 'Need something sick for our fest, like a vibe, you know. No fixed budget.', expect: { style: 'unclear', budget: 'unclear' } },
  { id: 'm-ngo-email', text: 'Dear team, following our call yesterday, I am writing to confirm the scope for our NGO website: a donation page with online payments, a volunteer sign-up form and a gallery. We will supply all text and images. The site should be finished by 30 November. Budget is ₹80,000. Please keep three revision rounds in the quote.', expect: { deliverable: 'confirmed', features: 'confirmed', content: 'confirmed', deadline: 'confirmed', budget: 'confirmed', revisions: 'confirmed' } },
  { id: 'm-brochure-date', text: 'Need a brochure design. Final files by 03/12/2026. Two revisions.', expect: { deliverable: 'confirmed', deadline: 'confirmed', revisions: 'confirmed' } },
  { id: 'm-wcag-portal', text: 'Our site must meet WCAG 2.1 AA and work with screen readers. It is a redesign of our existing university portal.', expect: { deliverable: 'confirmed', accessibility: 'confirmed' } },
  { id: 'm-clinic-care', text: 'After launch we would like you to look after the site every month for a year. The website is for our clinic.', expect: { deliverable: 'confirmed', maintenance: 'confirmed' } },
  { id: 'm-smalltalk', text: 'Thanks for the call earlier. I will send the details tomorrow.', expect: {} },
  { id: 'm-salon-booking', text: 'Build a booking app for my salon. It is finished when customers can book and pay online and I can see all bookings. My partner and I decide together on any changes.', expect: { deliverable: 'confirmed', features: 'confirmed', done: 'confirmed', approvals: 'confirmed' } },
  { id: 'm-shop-text', text: 'We need a website for our shop. Maybe we will write the text ourselves, not decided yet.', expect: { deliverable: 'confirmed', content: 'unclear' } },
  { id: 'm-rambling', text: 'So my cousin told me you are good with websites. We sell sarees, mostly through Instagram right now, and want to move to our own online store with payments and delivery tracking. Around 10 pages I think. I have no idea about cost, tell me what is realistic. Hoping to start selling in the festive season.', expect: { deliverable: 'confirmed', features: 'confirmed', pages: 'unclear', budget: 'unclear', deadline: 'unclear' } },
]
