// Runs before any test worker starts, so Date math uses Prague time everywhere.
module.exports = async () => {
  process.env.TZ = 'Europe/Prague';
};
