import { config } from './config.js';
import { createApp } from './app.js';
import { migrate } from './migrate.js';

// Free hosts have no "release command", so we apply pending migrations on boot (safe: each runs once).
await migrate();
createApp().listen(config.port, () => console.log(`CR API listening on :${config.port}`));
