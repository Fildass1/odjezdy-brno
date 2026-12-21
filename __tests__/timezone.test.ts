it('runs in Europe/Prague time (CEST in July = UTC+2)', () => {
  expect(new Date(2026, 6, 1).getTimezoneOffset()).toBe(-120);
});
