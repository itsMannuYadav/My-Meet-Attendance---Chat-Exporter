import { Bubble } from '../components/product';

const PROBLEMS = [
  ['Messages slip out of reach', 'Someone who joins late cannot scroll back to what was said before, and once a call is over its chat panel is usually gone.'],
  ['Teachers miss questions', 'A student asks something while you are explaining the board. Ten messages later, nobody can see it.'],
  ['Records end up scattered', 'A screenshot here, a copied line there, and no file that says which meeting it came from.'],
  ['Attendance is not always there', 'Google’s own attendance report depends on the Workspace edition, and free accounts do not get one.'],
  ['Writing it down takes time', 'Calling names or typing a list uses up minutes that were meant for the meeting.'],
] as const;

export function Problem() {
  return (
    <section className="problem" aria-labelledby="problem-title">
      <div className="wrap problem-grid">
        <div className="problem-lead">
          <h2 id="problem-title">The meeting ends. The questions, names and links go with it.</h2>
          <div className="fading" aria-hidden data-reveal>
            <Bubble name="Fatima Khan" time="09:31" text="Which formula do we use when the light leaves the glass?" />
            <Bubble name="Sana Ali" time="09:41" text="Could you share the worksheet link?" />
            <Bubble name="Rahul Sharma" time="09:50" text="Is the test on Thursday or Friday?" />
          </div>
        </div>
        <dl className="problem-list">{PROBLEMS.map(([title, text]) => <div key={title} data-reveal><dt>{title}</dt><dd>{text}</dd></div>)}</dl>
      </div>
    </section>
  );
}
