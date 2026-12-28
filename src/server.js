require('dotenv').config();
const app = require('./app');
const pool = require('./config/db');
const migrate = require('./config/migrate');
async function start() {
  const port = Number(process.env.PORT || 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid PORT');
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw Error('JWT_SECRET must contain at least 32 characters');
  await migrate();
  const server = app.listen(port, () => console.log('HorizonEstate listening on port ' + port));
  server.on('error', async () => {console.error('HTTP listener failed'); await pool.end(); process.exitCode = 1;});
}
start().catch(async () => {
  console.error('Startup failed. Verify database and environment configuration.');
  await pool.end();
  process.exitCode = 1;
});
