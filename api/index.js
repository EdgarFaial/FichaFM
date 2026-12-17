const { app, ensureDbConnection } = require('../server/app');

module.exports = async (req, res) => {
  await ensureDbConnection();
  return app(req, res);
};
