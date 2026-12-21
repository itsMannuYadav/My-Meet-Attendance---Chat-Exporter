const FACTS = [
  ['You agree first', 'Nothing is saved until you have read what is collected and agreed. By default you also start each capture yourself, and a sign stays on the Meet page while it runs.'],
  ['It stays on your computer', 'Records live in your browser profile. There is no server, no account and no analytics, and the developer cannot see your meetings.'],
  ['You delete it', 'Remove one meeting, remove everything, or set records to expire after 7 to 365 days. Uninstalling removes them all.'],
] as const;

const LIMITS = [
  'Messages sent before you joined cannot be recovered.',
  'Messages are only readable while Meet’s chat panel is open.',
  'Attendance is what your browser saw. It is not Google’s official attendance data.',
  'Records are not encrypted by the extension, so protect your computer account.',
  'If Google changes the Meet page, capture can stop until the extension is updated.',
];

export function Privacy() {
  return (
    <section id="privacy" className="privacy" aria-labelledby="privacy-title">
      <div className="wrap privacy-grid">
        <div>
          <h2 id="privacy-title"><span>Your Meeting Data.</span> <span>Your Control.</span></h2>
          <dl>{FACTS.map(([title, text]) => <div key={title} data-reveal><dt>{title}</dt><dd>{text}</dd></div>)}</dl>
          <p><a href="./privacy.html">Read the privacy policy</a></p>
        </div>
        <aside className="limits" data-reveal>
          <h3>What it cannot promise</h3>
          <ul>{LIMITS.map((l) => <li key={l}>{l}</li>)}</ul>
          <p>Please tell participants that you are keeping a record, and follow the rules of your school, employer and country.</p>
        </aside>
      </div>
    </section>
  );
}
