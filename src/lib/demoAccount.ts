// A shared, public demo login so reviewers can try BriefReady without signing up.
// It is meant to be public: it holds only sample data, and the database refuses to delete it.
export const DEMO_EMAIL = 'demo@briefready.app'
export const DEMO_PASSWORD = 'BriefReady-Demo-2026'
export const isDemoEmail = (email?: string | null) => (email ?? '').trim().toLowerCase() === DEMO_EMAIL
