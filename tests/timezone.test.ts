it('runs in a zone other than Prague (New York in July = UTC-4), so phone-local time cannot pass unnoticed', () => {
  expect(new Date(2026, 6, 1).getTimezoneOffset()).toBe(240);
});
