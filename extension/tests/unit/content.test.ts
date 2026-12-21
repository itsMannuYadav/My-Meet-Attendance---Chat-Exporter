// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { ChatObserver } from '../../src/content/chat-observer';
import {
  accountName, isChatOpen, isChatUnreadable, isInCall, meetingCode, meetingTitle, noticesIn, renderedPeople, reportedCount, selfName,
} from '../../src/content/dom-adapter';
import { MeetDetector } from '../../src/content/meet-detector';
import { ParticipantObserver } from '../../src/content/participant-observer';
import { SteadyClock } from '../../src/shared/utilities/clock';
import { looksLikeTime, parseMeetTime } from '../../src/shared/utilities/time';
import { at, mockMeet, type MockMeet } from './helpers';

let meet: MockMeet;
beforeEach(() => {
  document.body.replaceChildren();
  document.title = 'Meet - abc-defg-hij';
  meet = mockMeet(document);
  meet.enter();
});

const now = at('12:31:20');

describe('chat', () => {
  it('reads sender, time and text, including Hindi, emoji and several lines', () => {
    meet.openChat();
    meet.say('राहुल शर्मा', 'नमस्ते सर 🙏\nक्या हम शुरू करें?', '12:31 PM');
    const { added } = new ChatObserver().scan(document, now);
    expect(added).toEqual([expect.objectContaining({
      senderName: 'राहुल शर्मा', text: 'नमस्ते सर 🙏\nक्या हम शुरू करें?', originalTime: at('12:31'), senderConfidence: 'shown', backlog: false,
    })]);
  });

  it('leaves out controls such as Pin and turns emoji images into text', () => {
    meet.openChat();
    meet.say('Asha', 'x', '12:31 PM');
    document.querySelector('[jsname="dTKtvb"]')!.innerHTML = 'Well done <img alt="🎉"> <a href="https://e.com">e.com</a>';
    expect(new ChatObserver().scan(document, now).added[0]!.text).toBe('Well done 🎉 e.com');
  });

  it('gives every message in a run its sender, and marks nameless groups as the user', () => {
    meet.openChat();
    meet.say('Asha', 'one', '12:30 PM');
    meet.say('Asha', 'two', '12:30 PM');
    meet.say(null, 'mine', '12:31 PM');
    const { added } = new ChatObserver().scan(document, now);
    expect(added.map((m) => [m.senderName, m.isSelf])).toEqual([['Asha', false], ['Asha', false], [null, true]]);
  });

  it('never stores "You" as a name', () => {
    meet.openChat();
    meet.say('You', 'mine', '12:31 PM');
    expect(new ChatObserver().scan(document, now).added[0]).toMatchObject({ senderName: null, isSelf: true, senderConfidence: 'self' });
  });

  it('reports an unknown sender instead of guessing when there is no header', () => {
    meet.openChat();
    meet.say('Asha', 'one', '12:30 PM');
    meet.say('Ravi', 'two', '12:31 PM');
    document.querySelectorAll('.HNucUd')[1]!.remove();
    expect(new ChatObserver().scan(document, now).added[1]).toMatchObject({ senderName: null, isSelf: false, senderConfidence: 'unknown' });
  });

  it('does not duplicate on rescan, re-render or reopening, and keeps identical messages apart', () => {
    const chat = new ChatObserver();
    meet.openChat();
    meet.say('Asha', 'yes', '12:31 PM');
    meet.say('Asha', 'yes', '12:31 PM');
    expect(chat.scan(document, now).added).toHaveLength(2);
    expect(chat.scan(document, now).added).toHaveLength(0);
    meet.closePanel();
    expect(chat.scan(document, now).added).toHaveLength(0);
    meet.say('Ravi', 'while closed', '12:31 PM');
    meet.openChat();
    expect(chat.scan(document, now).added.map((m) => m.text)).toEqual(['while closed']);
  });

  it('keeps working when messages carry no id', () => {
    const chat = new ChatObserver();
    meet.openChat();
    for (const text of ['yes', 'yes', 'no']) meet.say('Asha', text, '12:31 PM');
    const strip = () => document.querySelectorAll('[data-message-id]').forEach((e) => e.removeAttribute('data-message-id'));
    strip();
    expect(chat.scan(document, now).added).toHaveLength(3);
    meet.openChat();
    strip();
    expect(chat.scan(document, now).added).toHaveLength(0);
  });

  it('survives a virtualised list that only renders the newest messages', () => {
    const chat = new ChatObserver();
    meet.maxMessages = 5;
    meet.openChat();
    let total = 0;
    for (let i = 0; i < 40; i++) {
      meet.say('Asha', `message ${i}`, '12:31 PM');
      if (i % 3 === 0) total += chat.scan(document, now).added.length;
    }
    total += chat.scan(document, now).added.length;
    expect(total).toBe(40);
  });

  it('records an edit separately, and a reused id as a new message', () => {
    const chat = new ChatObserver();
    meet.openChat();
    const id = meet.say('Asha', 'draft', '12:31 PM', 'm1');
    chat.scan(document, now);
    meet.edit(id, 'final');
    expect(chat.scan(document, now)).toEqual({ added: [], edits: [{ key: 'id:m1', text: 'final', at: now }] });
    const later = new ChatObserver([{ key: 'id:m1', text: 'old', senderName: 'Ravi', originalTimeText: '9:00 AM' }]);
    expect(later.scan(document, now).added[0]!.key).toBe('id:m1~2');
  });

  it('marks messages already on screen from earlier as backlog', () => {
    meet.openChat();
    meet.say('Asha', 'early', '12:10 PM');
    expect(new ChatObserver().scan(document, now).added[0]!.backlog).toBe(true);
  });

  it('notices a layout it cannot read', () => {
    expect(isChatOpen(document)).toBe(false);
    meet.openChat();
    expect(isChatUnreadable(document)).toBe(false);
    meet.say('Asha', 'one', '12:31 PM');
    expect(isChatUnreadable(document)).toBe(false);
    document.querySelectorAll('[data-message-id], [jsname="dTKtvb"]').forEach((e) => {
      e.removeAttribute('data-message-id');
      e.removeAttribute('jsname');
    });
    expect(isChatUnreadable(document)).toBe(true);
  });
});

describe('people', () => {
  beforeEach(() => {
    meet.join('d/1', 'Anil Kapoor', { self: true, host: true });
    meet.join('d/2', 'Asha Verma');
  });

  it('reads tiles and the count without any panel open', () => {
    expect(renderedPeople(document).map((p) => [p.name, p.isSelf])).toEqual([['Anil Kapoor', true], ['Asha Verma', false]]);
    expect(reportedCount(document)).toBe(2);
    expect(selfName(document, renderedPeople(document))).toBe('Anil Kapoor');
  });

  it('merges tiles and the People panel by participant id', () => {
    meet.openPeople();
    const people = renderedPeople(document);
    expect(people).toHaveLength(2);
    expect(people[0]).toMatchObject({ name: 'Anil Kapoor', isSelf: true, isHost: true });
  });

  it('handles versions that write "You" into data-self-name', () => {
    document.querySelector('[data-self-name]')!.setAttribute('data-self-name', 'You');
    meet.openPeople();
    expect(renderedPeople(document)[0]).toMatchObject({ name: 'Anil Kapoor', isSelf: true });
  });

  describe('when Meet does not mark the user\'s own tile', () => {
    const observe = () => {
      const chat = new ChatObserver();
      const people = new ParticipantObserver();
      chat.scan(document, now);
      const scan = people.scan(document, now, chat, null);
      return { name: scan.selfName, marked: people.tracker.drain().participants.filter((p) => p.isSelf).map((p) => p.name) };
    };
    beforeEach(() => {
      meet.enter();
      meet.leave('d/1');
      meet.leave('d/2');
      meet.join('d/3', 'Mannu Yadav');
      meet.join('d/4', 'Nikita Solanki');
      meet.openChat();
    });

    it('works out who the user is once everyone else has written', () => {
      meet.say(null, 'areyy', '12:30 PM');
      expect(observe()).toEqual({ name: null, marked: [] });
      meet.say('Nikita Solanki', 'ha', '12:31 PM');
      expect(observe()).toEqual({ name: 'Mannu Yadav', marked: ['Mannu Yadav'] });
    });

    it('does not guess while anyone else could be the user', () => {
      meet.say(null, 'areyy', '12:30 PM');
      meet.say('Nikita Solanki', 'ha', '12:31 PM');
      meet.join('d/5', 'Asha Verma');
      expect(observe().name).toBeNull();
      meet.leave('d/5');
      meet.join('d/5', 'Nikita Solanki');
      expect(observe().name).toBeNull();
    });

    it('does not guess when own messages have not been seen without a name', () => {
      meet.say('Nikita Solanki', 'ha', '12:31 PM');
      expect(observe().name).toBeNull();
    });
  });

  it('ignores presentations', () => {
    meet.join('d/9', 'Asha Verma (Presenting)');
    expect(renderedPeople(document)).toHaveLength(2);
  });

  it('reads join and leave notices, but not chat or captions that say the same', () => {
    const newest = () => document.querySelector('.toasts')!.lastChild!;
    meet.toast('Ravi Kumar joined');
    expect(noticesIn(newest())).toEqual([{ kind: 'joined', name: 'Ravi Kumar' }]);
    meet.toast('Ravi and 2 others joined');
    expect(noticesIn(newest())).toEqual([]);
    meet.openChat();
    meet.say('Asha', 'Ravi left', '12:31 PM');
    expect(noticesIn(document.querySelector('[data-message-id]')!)).toEqual([]);
    const captions = document.createElement('div');
    captions.innerHTML = '<div aria-label="Captions" aria-live="polite"><span>Ravi left</span></div>';
    document.body.append(captions);
    expect(noticesIn(captions)).toEqual([]);
  });

  it('reads the account name in the waiting room without the address', () => {
    meet.lobby('Anil Kapoor');
    expect(accountName(document)).toBe('Anil Kapoor');
    document.body.innerHTML = '<button aria-label="Google खाता: मन्नू यादव\n(person@example.com)"></button>';
    expect(accountName(document)).toBe('मन्नू यादव');
    document.body.innerHTML = '<button aria-label="Google Account: person@example.com"></button>';
    expect(accountName(document)).toBeNull();
  });
});

describe('meeting state', () => {
  it('parses codes and titles', () => {
    expect(meetingCode('/abc-defg-hij')).toBe('abc-defg-hij');
    expect(meetingCode('/landing')).toBeNull();
    expect(meetingTitle(document)).toBeNull();
    document.title = 'Meet - Physics Class 12';
    expect(meetingTitle(document)).toBe('Physics Class 12');
  });

  it('moves from lobby to call to ended, tolerating a flicker', () => {
    const d = new MeetDetector();
    const path = '/abc-defg-hij';
    meet.lobby('Anil');
    d.update(document, path, 0);
    d.update(document, path, 2000);
    expect(d.phase).toBe('lobby');
    meet.enter();
    expect(isInCall(document)).toBe(true);
    d.update(document, path, 3000);
    expect(d.phase).toBe('in-call');
    expect(d.justJoined(4000)).toBe(true);
    meet.end();
    d.update(document, path, 5000);
    expect([d.phase, d.isDoubtful]).toEqual(['in-call', true]);
    d.update(document, path, 8500);
    expect(d.phase).toBe('ended');
  });

  it('does not claim a fresh join when the call was already running', () => {
    const d = new MeetDetector();
    d.update(document, '/abc-defg-hij', 0);
    expect(d.justJoined(0)).toBe(false);
  });
});

describe('time', () => {
  it('understands the formats Meet prints', () => {
    for (const text of ['12:31 PM', '12:31\u202fPM', '12:31', '१२:३१']) expect(parseMeetTime(text, now), text).toBe(at('12:31'));
    expect(looksLikeTime('Asha')).toBe(false);
    expect(parseMeetTime('25:00', now)).toBeNull();
    expect(parseMeetTime('13:00 PM', now)).toBeNull();
  });

  it('puts a message from just before midnight on the previous day', () => {
    expect(parseMeetTime('11:58 PM', at('00:01', 22))).toBe(at('23:58'));
  });

  it('ignores clock changes but notices sleep', () => {
    let wall = 1_000_000;
    let mono = 0;
    const c = new SteadyClock(0, () => wall, () => mono);
    mono += 2000; wall += 2000 - 3_600_000;
    expect(c.tick()).toBe(false);
    expect(c.now()).toBe(1_002_000);
    mono += 2000; wall += 2000 + 600_000;
    expect(c.tick()).toBe(true);
    expect(c.now()).toBe(1_604_000);
  });
});
