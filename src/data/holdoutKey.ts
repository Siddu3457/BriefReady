import type { KeyedRequest } from './answerKey'

// Held-out set: written and labelled AFTER the rules were tuned on ANSWER_KEY, and never used to tune them.
// Its score is the honest estimate of how the engine does on requests it has not seen.
export const HOLDOUT_KEY: KeyedRequest[] = [
  { id: 'h-gym', text: 'Our gym needs a 6 page website with class booking and a gallery. We will send all photos. Launch before 1 September. Budget is ₹60,000.', expect: { deliverable: 'confirmed', pages: 'confirmed', features: 'confirmed', content: 'confirmed', deadline: 'confirmed', budget: 'confirmed' } },
  { id: 'h-vague-app', text: 'We want an app that is easy to use and looks premium. Not sure when.', expect: { deliverable: 'confirmed', style: 'unclear' } },
  { id: 'h-resume', text: 'Please design a professional resume. I need it in 2 days. One revision is fine.', expect: { style: 'unclear', deadline: 'confirmed', revisions: 'confirmed' } },
  { id: 'h-podcast-site', text: 'Need a simple site for my podcast, maybe 3 pages, I have my logo. Whenever you can.', expect: { deliverable: 'confirmed', style: 'unclear', pages: 'unclear', brand: 'confirmed' } },
  { id: 'h-shop', text: 'Build an online store with a checkout and user accounts. Must work on phones. The owner will sign off on every release. Maintenance for 6 months of support after launch.', expect: { deliverable: 'confirmed', features: 'confirmed', mobile: 'confirmed', approvals: 'confirmed', maintenance: 'confirmed' } },
  { id: 'h-promo-video', text: 'Make a 30 second promo video for our product. Needs to feel energetic. Delivery by Friday.', expect: { deliverable: 'confirmed', deadline: 'confirmed' } },
  { id: 'h-chatty', text: 'Hey! Hope you are doing well. We met at the event last week. Let us catch up soon.', expect: {} },
  { id: 'h-landing-budget', text: 'Looking for an affordable landing page for a webinar on 3 October. 2 rounds of changes max.', expect: { deliverable: 'confirmed', budget: 'unclear', deadline: 'confirmed', revisions: 'confirmed' } },
]
