// Quick-pick options for each brief field. Picking one fills the field as the user's own choice
// ("Added by you"), never as the client's words. Kept here, apart from the analysis rules in src/data.
// `multi` fields take several options (comma-separated); the others take one.
export type FieldOptions = { options: string[]; multi?: boolean }

export const FIELD_OPTIONS: Record<string, FieldOptions> = {
  deliverable: { options: ['Website', 'Landing page', 'Online store', 'Mobile app', 'Logo and branding'] },
  style: { options: ['Minimal', 'Modern', 'Classic and elegant', 'Bold and colourful', 'Playful', 'Corporate'] },
  pages: { options: ['Single landing page', '3–5 pages', '6–10 pages', 'More than 10 pages'] },
  features: { multi: true, options: ['Contact form', 'Booking', 'Online shop', 'Gallery', 'Blog', 'Customer login', 'Online payments'] },
  deadline: { options: ['Within 2 weeks', 'Within 1 month', 'Within 2–3 months', 'Flexible, no fixed date'] },
  budget: { options: ['Under ₹25,000', '₹25,000–₹50,000', '₹50,000–₹1,00,000', 'Above ₹1,00,000'] },
  done: { options: ['Live on the client’s domain', 'Client signs off in writing', 'All pages approved and tested', 'Handover with training'] },
  content: { options: ['Client supplies all text and photos', 'We write the text', 'Client photos, we write the text', 'Stock photos are fine'] },
  revisions: { options: ['1 round', '2 rounds', '3 rounds', 'Extra rounds billed separately'] },
  approvals: { options: ['The client alone', 'The client and one partner', 'A team or committee', 'Sign-off at each stage'] },
  brand: { options: ['Logo and colours ready', 'Full brand guide ready', 'Logo only', 'No branding yet, needs design'] },
  hosting: { options: ['We set up hosting and domain', 'Client has hosting', 'Client has a domain only', 'Not decided yet'] },
  mobile: { options: ['Fully responsive', 'Mobile first', 'Desktop only'] },
  maintenance: { options: ['None after launch', '1 month of support', 'Monthly retainer', 'Pay as needed'] },
  accessibility: { options: ['WCAG 2.2 AA', 'Basic good practice', 'Not required'] },
}

// Selecting an option: single fields take it outright (or clear it if it is already chosen);
// multi fields add it to, or remove it from, the comma-separated list.
export function pickOption(current: string, option: string, multi = false): string {
  if (!multi) return current.trim() === option ? '' : option
  const parts = current.split(',').map(p => p.trim()).filter(Boolean)
  return (parts.includes(option) ? parts.filter(p => p !== option) : [...parts, option]).join(', ')
}

export function isPicked(current: string, option: string, multi = false): boolean {
  return multi ? current.split(',').map(p => p.trim()).includes(option) : current.trim() === option
}
