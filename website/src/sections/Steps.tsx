const STEPS = [
  ['Install the extension', 'Add it to Chrome or Edge, then read what it saves and agree.'],
  ['Join Google Meet', 'Open your meeting in the browser as you always do.'],
  ['Start capturing', 'Press Start capture, and open the chat panel so messages can be read.'],
  ['Review the record', 'Check messages and attendance in the dashboard, during or after the call.'],
  ['Export your files', 'Download the chat as TXT and attendance as CSV.'],
] as const;

export function Steps() {
  return (
    <section id="how-it-works" className="steps" aria-labelledby="steps-title">
      <div className="wrap">
        <div className="section-head"><h2 id="steps-title">How it works</h2></div>
        <ol data-reveal>{STEPS.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ol>
      </div>
    </section>
  );
}
