import 'dotenv/config';
import app from './app.js';

const port = Number(process.env.PORT || 5000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('PORT must be an integer between 1 and 65535.');
  process.exitCode = 1;
} else {
  app.listen(port, (error) => {
    if (error) {
      console.error('Failed to start HorizonEstate API', error.message);
      process.exitCode = 1;
      return;
    }

    console.log(`HorizonEstate API listening on port ${port}`);
  });
}
