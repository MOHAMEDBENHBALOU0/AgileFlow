function getHealthStatus() {
  return {
    status: 'ok',
    service: 'agileflow-backend',
    timestamp: new Date().toISOString()
  };
}

module.exports = { getHealthStatus };
