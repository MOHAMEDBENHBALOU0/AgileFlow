
function notFound(req, res) {
  res.status(404).json({ error: 'Route not found' });
}

function errorHandler(err, req, res, next) {
  console.error('\n========== AGILEFLOW ERROR ==========');
  console.error('Method:', req.method);
  console.error('URL:', req.originalUrl);
  console.error('Message:', err.message);
  console.error('Code:', err.code);
  console.error('Stack:', err.stack);
  console.error('=====================================\n');

  const status = Number.isInteger(err.statusCode) ? err.statusCode : 500;

  const response = {
    error: status === 500 ? 'Internal server error' : err.message
  };

  if (status !== 500 && err.code) {
    response.code = err.code;
  }

  res.status(status).json(response);
}

module.exports = { notFound, errorHandler };
