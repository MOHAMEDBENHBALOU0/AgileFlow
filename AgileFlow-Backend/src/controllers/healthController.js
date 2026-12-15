const { getHealthStatus } = require('../services/healthService');

function getHealth(req, res) {
  res.status(200).json(getHealthStatus());
}

module.exports = { getHealth };
