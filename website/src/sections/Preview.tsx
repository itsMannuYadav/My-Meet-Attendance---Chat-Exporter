const VIEWS = [
  { id: 'dashboard', label: 'Dashboard', text: 'Counts, a timeline of who was there, and a plain note about anything that may be missing.', alt: 'Overview screen with participant and message counts and a timeline for each person.' },
  { id: 'chat', label: 'Chat timeline', text: 'Search messages, filter by sender, or copy one or all of them.', alt: 'Chat screen listing messages with sender names and times.' },
  { id: 'attendance', label: 'Attendance table', text: 'Join and leave times, duration and sessions, each with a confidence label.', alt: 'Attendance table with eight participants, their times, durations and confidence labels.' },
  { id: 'export', label: 'Export', text: 'Download both files at once, one at a time, or copy straight into a document.', alt: 'Export section with buttons for chat TXT, attendance CSV and copying.' },
] as const;

export function Preview() {
  return (
    <section className="preview" aria-labelledby="preview-title">
      <div className="wrap">
        <div className="section-head"><h2 id="preview-title">See the real thing</h2><p>Screenshots of the extension, filled with sample data.</p></div>
        <div className="preview-tabs" role="tablist" aria-label="Screens">
          {VIEWS.map((v) => <button key={v.id} type="button" role="tab" id={`tab-${v.id}`} aria-controls={`view-${v.id}`}>{v.label}</button>)}
        </div>
        {VIEWS.map((v) => (
          <figure key={v.id} id={`view-${v.id}`} role="tabpanel" aria-labelledby={`tab-${v.id}`}>
            <figcaption>{v.text}</figcaption>
            <picture>
              <source media="(max-width: 700px)" srcSet={`/images/${v.id}-narrow.webp`} width="800" height="1500" />
              <img src={`/images/${v.id}-wide.webp`} alt={v.alt} width="2360" height="1520" loading="lazy" decoding="async" />
            </picture>
          </figure>
        ))}
      </div>
    </section>
  );
}
