const pool = require('../src/config/db');
require('../src/config/migrate')()
  .then(() => console.log('Schema ready.'))
  .catch((error) => {
    console.error('Migration failed', error.code);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
