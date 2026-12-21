/**
 * A stand-in for the Google Meet page, built from published descriptions of its markup (docs/TECHNICAL_RESEARCH.md).
 * It imitates structure only and is used by the unit and end-to-end tests. It proves the extension handles this
 * structure, not that Meet still uses it.
 */
(function (global) {
  function createMockMeet(doc) {
    const h = (tag, attrs = {}, ...children) => {
      const el = doc.createElement(tag);
      for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) el.setAttribute(k, v);
      el.append(...children.filter((c) => c !== null));
      return el;
    };
    const people = new Map();
    const messages = [];
    let nextMessage = 1;
    const main = h('main', { id: 'call' });
    const grid = h('div', { class: 'grid' });
    const toasts = h('div', { 'aria-live': 'polite', class: 'toasts' });
    const toolbar = h('div', { class: 'toolbar' });
    const badge = h('div', { class: 'badge' });
    const side = h('aside', { 'aria-label': 'Side panel' });
    let panel = null;
    let hiddenFromList = 0;

    function drawGrid() {
      const shown = [...people.values()].slice(0, api.maxTiles);
      grid.replaceChildren(...shown.map((p) =>
        h('div', { 'data-participant-id': p.id, class: 'tile' },
          h('i', { class: 'google-material-icons' }, 'mic_off'),
          h('div', p.self ? { 'data-self-name': p.name } : {}, h('span', { class: 'notranslate' }, p.name)))));
      badge.textContent = String(people.size);
      if (panel === 'people') drawPeople();
    }
    function drawPeople() {
      const shown = [...people.values()].slice(0, people.size - hiddenFromList);
      side.replaceChildren(h('div', { role: 'list', 'aria-label': 'Participants' }, ...shown.map((p) =>
        h('div', { role: 'listitem', 'data-participant-id': p.id, 'aria-label': p.name },
          h('span', { class: 'zWGUib' }, p.name), p.self ? h('span', {}, '(You)') : null,
          p.host ? h('div', {}, 'Meeting host') : null,
          h('button', { 'aria-label': 'More actions' }, h('i', {}, 'more_vert'))))));
    }
    function messageNode(m) {
      const body = h('div', { jsname: 'dTKtvb' });
      m.text.split('\n').forEach((line, i) => body.append(...(i ? [doc.createElement('br')] : []), line));
      return h('div', { 'data-message-id': m.id, class: 'RLrADb' }, body, h('span', {}, 'Pin'),
        h('button', { 'data-message-id': m.id, 'aria-label': 'Pin message' }, h('i', {}, 'push_pin')));
    }
    function drawChat() {
      const groups = [];
      for (const m of messages.slice(-api.maxMessages)) {
        const last = groups.at(-1);
        if (last && last.sender === m.sender && last.time === m.time) last.items.push(m);
        else groups.push({ sender: m.sender, time: m.time, items: [m] });
      }
      const list = h('div', { jsname: api.chatListName, 'aria-live': 'polite' }, ...groups.map((g) =>
        h('div', { jsname: 'Ypafjf', class: 'Ss4fHf' },
          h('div', { class: 'HNucUd' }, g.sender === null ? null : h('div', { class: 'poVWob' }, g.sender),
            h('div', { jsname: 'biJjHb' }, g.time)),
          ...g.items.map(messageNode))));
      side.replaceChildren(list, h('textarea', { jsname: 'YPqjbf', 'aria-label': 'Send a message' }));
    }

    const api = {
      maxTiles: 50,
      maxMessages: 1000,
      chatListName: 'xySENc',
      join(id, name, { self = false, host = false, announce = false } = {}) {
        people.set(id, { id, name, self, host });
        if (announce) api.toast(`${name} joined`);
        drawGrid();
      },
      leave(id, { announce = false } = {}) {
        const p = people.get(id);
        people.delete(id);
        if (announce && p) api.toast(`${p.name} left`);
        drawGrid();
      },
      rename(id, name) { people.get(id).name = name; drawGrid(); },
      hideFromList(n) { hiddenFromList = n; drawGrid(); },
      toast(text) {
        const t = h('div', {}, h('span', {}, text));
        toasts.append(t);
        setTimeout(() => t.remove(), 3000);
      },
      /** sender null = the user's own message, which Meet draws without a name. */
      say(sender, text, time = api.clock(), id = `spaces/mock/messages/${nextMessage++}`) {
        messages.push({ id, sender, text, time });
        if (panel === 'chat') drawChat();
        return id;
      },
      edit(id, text) { messages.find((m) => m.id === id).text = text; if (panel === 'chat') drawChat(); },
      clock() {
        const d = new Date();
        return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}\u202f${d.getHours() < 12 ? 'AM' : 'PM'}`;
      },
      openChat() { panel = 'chat'; drawChat(); },
      openPeople() { panel = 'people'; drawPeople(); },
      closePanel() { panel = null; side.replaceChildren(); },
      enter() {
        toolbar.replaceChildren(
          h('button', { 'aria-label': 'Leave call' }, h('i', {}, 'call_end')),
          h('div', {}, h('button', { 'aria-label': 'People' }, h('i', {}, 'people')), badge),
          h('div', {}, h('button', { 'aria-label': 'Chat with everyone' }, h('i', {}, 'chat'))));
        main.replaceChildren(grid, toasts, toolbar, side);
        doc.body.replaceChildren(main);
        drawGrid();
      },
      lobby(account) {
        doc.body.replaceChildren(h('a', { 'aria-label': `Google Account: ${account} (person@example.com)` }, 'A'), h('button', {}, 'Join now'));
      },
      end() { doc.body.replaceChildren(h('h1', {}, 'You left the meeting'), h('button', {}, 'Rejoin')); },
    };
    return api;
  }
  global.createMockMeet = createMockMeet;
})(globalThis);
