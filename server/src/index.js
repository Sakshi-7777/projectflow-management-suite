import { app } from './app.js';
import { connectDatabase } from './config/database.js';
import { env } from './config/env.js';

// Start server immediately so Railway health checks don't timeout
app.listen(env.PORT, '0.0.0.0', () => {
  console.log(`ProjectFlow API listening on ${env.PORT}`);
});

// Connect to database asynchronously
connectDatabase().catch(err => {
  console.error('Failed to connect to database on startup:', err);
});
