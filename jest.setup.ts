// Global test setup (TZ is set in jest.global-setup.js).

// The app's own warnings are expected in failure tests; keep the output clean. Other warnings still show.
// Tests that care about them spy on console.warn.
const warn = console.warn;
console.warn = (...args: unknown[]) => {
  if (!String(args[0]).startsWith('[odjezdy]')) warn(...args);
};
