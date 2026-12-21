// Runs before any test worker starts. Deliberately NOT Prague: the timetable must be right on a phone set to
// any zone, so code that falls back to the phone's local time fails the tests.
module.exports = async () => {
  process.env.TZ = 'America/New_York';
};
