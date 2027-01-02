// @vitest-environment jsdom
const made = [];
const removed = [];
vi.mock("../../src/guestbook/supabaseClient.js", () => ({
  isConfigured: true,
  supabase: {
    channel: () => {
      const ch = { handlers: [], people: { a: 1, b: 1, c: 1 } };
      ch.on = (_type, _filter, fn) => { ch.handlers.push(fn); return ch; };
      ch.subscribe = () => ch;
      ch.track = () => {};
      ch.presenceState = () => ch.people;
      made.push(ch);
      return ch;
    },
    removeChannel: (ch) => removed.push(ch),
  },
}));
import { trackPresence } from "../../src/counter/visits.js";

test("the desk and the desktop share one live connection", () => {
  const desk = [];
  const desktop = [];
  const leaveDesk = trackPresence((n) => desk.push(n));
  made[0].handlers[0]();
  expect(desk).toEqual([3]);

  const leaveDesktop = trackPresence((n) => desktop.push(n));
  expect(made.length).toBe(1);
  expect(desktop).toEqual([3]); // a late listener gets the current count at once

  leaveDesk();
  expect(removed.length).toBe(0);
  made[0].handlers[0]();
  expect(desktop).toEqual([3, 3]);
  expect(desk).toEqual([3]);

  leaveDesktop();
  expect(removed).toEqual([made[0]]);
});
