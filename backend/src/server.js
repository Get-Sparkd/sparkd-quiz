import { createApp } from './app.js';
import { connectDb } from './db/connect.js';
import { seedQuizConfig } from './services/quizService.js';
import { env } from './config/env.js';

const app = createApp();

await connectDb();
await seedQuizConfig();

app.listen(env.port, () => {
  console.log(JSON.stringify({ event: 'server.listening', port: env.port }));
});

export default app;
