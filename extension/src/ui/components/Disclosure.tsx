import { Database, Eye, Trash2, Users, WifiOff } from 'lucide-react';

const ITEMS = [
  { icon: Eye, text: 'While capture is on, it saves the chat messages, sender names, message times, participant names and Meet participant IDs that Google Meet shows on your screen.' },
  { icon: Database, text: 'It stores them in this browser profile, on this computer. Anyone who can use this browser profile can open them.' },
  { icon: WifiOff, text: 'It sends nothing anywhere: no server, no account, no analytics.' },
  { icon: Trash2, text: 'Records stay until you delete them, or for the period you choose in Settings. Removing the extension deletes everything.' },
  { icon: Users, text: 'You are responsible for telling participants and for following the rules of your school, employer and country.' },
];

/** What is collected and where it goes. Shown wherever consent is asked for or reviewed. */
export function Disclosure() {
  return <ul className="disclosure">{ITEMS.map(({ icon: Icon, text }) => <li key={text}><Icon aria-hidden /><span>{text}</span></li>)}</ul>;
}
