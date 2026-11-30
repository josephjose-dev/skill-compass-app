// Ticket #54: npm run check validates data/stream-thinking-questions.json (4 per Subject group, known Course ids, ...).
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { validateThinkingQuestions } from '../netlify/functions/lib/thinking.mjs';
import { DIMENSION_NAMES } from '../netlify/functions/lib/aiPrompt.mjs';
const require = createRequire(import.meta.url);
const file = new URL('../data/stream-thinking-questions.json', import.meta.url);
if (!existsSync(file)) { console.error('check failed: data/stream-thinking-questions.json is missing'); process.exit(1); }
let data;
try { data = JSON.parse(readFileSync(file, 'utf8')); } catch (error) { console.error('check failed: stream thinking questions are not valid JSON: ' + error.message); process.exit(1); }
const errors = validateThinkingQuestions(data, { courseIds: require('../catalog.js').COURSES.map(course => course.id), dimensions: DIMENSION_NAMES });
if (errors.length) { console.error(['check failed: stream thinking questions:', ...errors].join('\n')); process.exit(1); }
console.log('stream thinking questions: every rule satisfied');
