// Shown when the database has not had the clients update yet. Everything else keeps working.
export default function SetupNeeded() {
  return (
    <div className="card space-y-2">
      <p className="font-semibold text-heading">Clients need a one-time database update</p>
      <p className="text-[15px] text-muted">Your saved briefs still work as before. To group them by client, the site owner runs the “Clients” part of docs/supabase.sql in the Supabase SQL editor.</p>
    </div>
  )
}
