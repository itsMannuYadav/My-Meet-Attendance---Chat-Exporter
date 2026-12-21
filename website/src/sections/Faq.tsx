import { Button, GetExtension } from '../components/parts';

/** Plain text, because the same answers are published as structured data. */
export const FAQ = [
  { q: 'Does it work with free Google accounts?', a: 'Yes. It reads the Meet page in your browser and needs no Google API access, so it does not depend on the type of account.' },
  { q: 'Can I export Google Meet chats?', a: 'Yes. Every message the extension captured can be downloaded as a TXT file with sender names and times, or copied.' },
  { q: 'Does it automatically capture messages?', a: 'Once capture is on, messages are saved as they appear in Meet’s chat panel, so the panel has to be open. You start each capture yourself, or you can turn on automatic start in Settings.' },
  { q: 'Can I see who attended?', a: 'Yes, everyone the extension saw in the call. In large meetings Meet draws only part of the list, so open the People panel now and then. The record says when the list may be incomplete.' },
  { q: 'Can I calculate participant duration?', a: 'Yes. Each stay is added up, including people who leave and return. Times come from what your browser saw, and each person is labelled Observed, Estimated or Incomplete.' },
  { q: 'Does it work on Microsoft Edge?', a: 'It is built for Chrome and Edge from the same code, with a separate package for each. Firefox and Safari are not supported.' },
  { q: 'Where is my meeting data stored?', a: 'In your browser profile on your own computer. The extension does not send it anywhere.' },
  { q: 'Can I export files after the meeting?', a: 'Yes. Open the meeting under History and export it at any time until you delete it.' },
  { q: 'Can I recover messages sent before installing the extension?', a: 'No. It can only save messages that Meet shows while capture is running. If you open the chat panel later in the same call, messages Meet still shows there are saved too.' },
  { q: 'Does it require a Google Workspace subscription?', a: 'No. Workspace accounts work too, but your organisation may restrict which extensions you can install.' },
];

export function Faq() {
  return (
    <section id="faq" className="faq" aria-labelledby="faq-title">
      <div className="wrap faq-grid">
        <h2 id="faq-title">Questions people ask</h2>
        <div>{FAQ.map(({ q, a }) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </div>
    </section>
  );
}

export function Closing() {
  return (
    <section className="closing">
      <div className="wrap">
        <h2>Keep the record of your next meeting</h2>
        <div className="cta-row"><GetExtension /><Button kind="plain" href="./docs.html">Read the documentation</Button></div>
      </div>
    </section>
  );
}
