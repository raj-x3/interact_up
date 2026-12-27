// Development only: publishes the bundled entries, labelled as demo data.
import { openDb } from './db';
if (process.env.NODE_ENV === 'production') throw new Error('Demo data is for development only.');
openDb(process.env.DATABASE_PATH ?? 'data/interactup.db').exec("UPDATE opportunities SET status='published', verification='demo', published_at=CURRENT_TIMESTAMP WHERE source='seed' AND verification='unverified'");
console.log('Demo opportunities published.');
