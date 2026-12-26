
function notFound(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}


function errorHandler(err, req, res, next) {

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Invalid JSON body' });
  }


  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ success: false, message: 'Origin not allowed' });
  }


  const pgErrors = {
    '23505': [409, 'This record already exists'],         
    '23503': [400, 'Referenced record does not exist'],    
    '23514': [400, 'A value is not allowed'],              
    '23502': [400, 'A required field is missing'],         
    '22P02': [400, 'Invalid value format'],                
  };
  if (pgErrors[err.code]) {
    const [status, message] = pgErrors[err.code];
    return res.status(status).json({ success: false, message });
  }

  console.error(err);
  res.status(err.status || 500).json({
    success: false,
    message:
      process.env.NODE_ENV === 'production' ? 'Server error' : err.message,
  });
}

module.exports = { notFound, errorHandler };