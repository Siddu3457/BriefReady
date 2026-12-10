import type { Label } from '../engine/ruleEngine'

// Hand-labelled answer key. Labels were written by reading each request, before looking at engine output.
// Any decision not listed in `expect` is labelled 'missing' (the request does not mention it).
// confirmed = stated clearly, unclear = mentioned but vague or hedged, missing = not mentioned.
export interface KeyedRequest { id: string; text: string; expect: Partial<Record<string, Label>> }

export const ANSWER_KEY: KeyedRequest[] = [
  { id: 'vague-site', text: 'Build a modern website quickly.', expect: { deliverable: 'confirmed', style: 'unclear', deadline: 'unclear' } },
  { id: 'salon', text: 'We need a 4 page website for our salon with a booking form and gallery. It must be mobile friendly. Budget is ₹30,000.', expect: { deliverable: 'confirmed', pages: 'confirmed', features: 'confirmed', budget: 'confirmed', mobile: 'confirmed' } },
  { id: 'podcast-logo', text: 'Looking for a simple, minimal logo for my podcast. Maybe 2 revisions. Need it ASAP.', expect: { deliverable: 'confirmed', style: 'unclear', revisions: 'unclear', deadline: 'unclear' } },
  { id: 'portfolio', text: 'I need a portfolio site with 5 pages: Home, About, Work, Contact, Resume. Please deliver by 20 March. Budget is $800. I will provide the text and photos.', expect: { deliverable: 'confirmed', pages: 'confirmed', deadline: 'confirmed', budget: 'confirmed', content: 'confirmed' } },
  { id: 'food-app', text: 'Need a mobile app for food delivery. Not sure about the budget yet.', expect: { deliverable: 'confirmed', budget: 'unclear' } },
  { id: 'poster', text: 'Design a minimalist poster for our college fest. Need it within 3 days. Two revisions please.', expect: { deliverable: 'confirmed', style: 'unclear', deadline: 'confirmed', revisions: 'confirmed' } },
  { id: 'candles-store', text: 'We want an online store selling handmade candles with online payments and a shopping cart. Responsive design. Our founder will approve the final design. Launch by 1 June.', expect: { deliverable: 'confirmed', features: 'confirmed', mobile: 'confirmed', approvals: 'confirmed', deadline: 'confirmed' } },
  { id: 'business-site', text: 'Can you make a website for my business?', expect: { deliverable: 'confirmed' } },
  { id: 'landing-page', text: 'I want a clean professional landing page. Budget is cheap. ASAP.', expect: { deliverable: 'confirmed', style: 'unclear', budget: 'unclear', deadline: 'unclear' } },
  { id: 'youtube-edit', text: 'Looking for a video editor to cut a 3 minute YouTube video. I will send the raw footage. Deadline is 12 April.', expect: { deliverable: 'confirmed', content: 'confirmed', deadline: 'confirmed' } },
  { id: 'bakery-logo', text: 'Need a logo for my bakery, something catchy. Budget around Rs 3000. Three revisions.', expect: { deliverable: 'confirmed', style: 'unclear', budget: 'unclear', revisions: 'confirmed' } },
  { id: 'webapp-wcag', text: 'Build a web app with login and an admin panel. We have a domain already. It needs to be accessible, WCAG AA.', expect: { deliverable: 'confirmed', features: 'confirmed', hosting: 'confirmed', accessibility: 'confirmed' } },
  { id: 'maybe-six', text: 'We need a website. Maybe 6 pages, not sure.', expect: { deliverable: 'confirmed', pages: 'unclear' } },
  { id: 'brochure', text: 'Redesign our brochure. We have our logo and brand colours. Print-ready by 5 May. 2 rounds of revisions.', expect: { deliverable: 'confirmed', brand: 'confirmed', deadline: 'confirmed', revisions: 'confirmed' } },
  { id: 'simple-blog', text: 'Make me a simple blog. I want it to look nice. Will need monthly maintenance after launch.', expect: { deliverable: 'confirmed', style: 'unclear', features: 'confirmed', maintenance: 'confirmed' } },
  { id: 'sales-dashboard', text: 'Create a dashboard to track sales with search and charts. Done when the manager can see weekly numbers.', expect: { deliverable: 'confirmed', features: 'confirmed', done: 'confirmed' } },
  { id: 'casual', text: 'hi can u build me a site', expect: { deliverable: 'confirmed' } },
  { id: 'app-ideas', text: 'We have a few ideas about features but nothing fixed yet. Need an app.', expect: { deliverable: 'confirmed', features: 'unclear' } },
  { id: 'school', text: 'Website for a school. It should be flexible and professional, with a gallery and a newsletter. 10 pages. Content will be shared by the principal. Deadline: next month.', expect: { deliverable: 'confirmed', style: 'unclear', features: 'confirmed', pages: 'confirmed', content: 'confirmed', deadline: 'unclear' } },
  { id: 'banner-flyer', text: 'Need an Instagram banner and a flyer for a sale on 14 February.', expect: { deliverable: 'confirmed', deadline: 'confirmed' } },
  { id: 'fix-site', text: 'Update my existing website, fix the slow loading and add a search bar.', expect: { deliverable: 'confirmed', features: 'confirmed' } },
  { id: 'ecommerce', text: 'Looking for someone to build an e-commerce site. Budget 50k, within 6 weeks, mobile friendly, hosted on Netlify.', expect: { deliverable: 'confirmed', budget: 'confirmed', deadline: 'confirmed', mobile: 'confirmed', hosting: 'confirmed' } },
  { id: 'cool-startup', text: 'Make something cool for our startup.', expect: { style: 'unclear' } },
  { id: 'no-content', text: 'Need a 3 page website, no budget though. We will not provide content.', expect: { deliverable: 'confirmed', pages: 'confirmed', budget: 'unclear', content: 'unclear' } },
  { id: 'dentist', text: 'Quote for a 1 page website for my dentist clinic with an appointment booking system by 30 June. Budget ₹15,000. I have a logo and fonts. Must be WCAG 2.1 AA.', expect: { deliverable: 'confirmed', pages: 'confirmed', features: 'confirmed', deadline: 'confirmed', budget: 'confirmed', brand: 'confirmed', accessibility: 'confirmed' } },
  { id: 'nothing', text: 'Hello, are you free this week to talk?', expect: {} },
]
