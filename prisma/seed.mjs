import { randomBytes, scrypt as scryptCb } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { PrismaClient, Prisma } from '@prisma/client';
import { dsaCourse } from './data/dsa-course.mjs';
import { exercises } from './data/exercises.mjs';
import { quizzes } from './data/quizzes.mjs';
import { docEntries } from './data/docs.mjs';
import { roadmapModules } from './data/roadmap.mjs';

const prisma = new PrismaClient();
const DAY = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------------------------
// Phase 1 starter courses (kept as they were). Note: their lesson text is short placeholder-level
// content and should be expanded before launch; the Phase 2 to 5 content below is complete.
// ---------------------------------------------------------------------------------------------
const courses = [
  {slug:'html-fundamentals',title:'HTML Fundamentals',description:'Build accessible, semantic web pages from the ground up.',category:'Web development',level:'Beginner',modules:{create:[{title:'Getting started',position:1,lessons:{create:[{title:'What is HTML?',slug:'what-is-html',content:'HTML structures content on the web. Start with a doctype, html, head and body.',position:1},{title:'Elements and attributes',slug:'elements-attributes',content:'Elements describe content. Attributes configure elements and provide metadata.',position:2},{title:'Semantic HTML',slug:'semantic-html',content:'Use header, nav, main, article, section and footer to express document meaning.',position:3}]}}]}},
  {slug:'css-responsive-design',title:'CSS & Responsive Design',description:'Style interfaces with modern CSS, Flexbox and Grid.',category:'Frontend',level:'Beginner',modules:{create:[{title:'CSS foundations',position:1,lessons:{create:[{title:'Selectors and cascade',slug:'selectors-cascade',content:'CSS rules combine selectors, declarations, specificity and cascade order.',position:1},{title:'Box model',slug:'box-model',content:'Every element is laid out using content, padding, border and margin.',position:2},{title:'Flexbox and Grid',slug:'flexbox-grid',content:'Flexbox handles one-dimensional layouts; Grid handles two-dimensional layouts.',position:3}]}}]}},
  {slug:'javascript-essentials',title:'JavaScript Essentials',description:'Learn the language of the web with practical examples.',category:'Programming',level:'Beginner',modules:{create:[{title:'Language basics',position:1,lessons:{create:[{title:'Variables and values',slug:'variables-values',content:'Use const by default and let when reassignment is needed. Understand primitive and reference values.',position:1},{title:'Functions',slug:'functions',content:'Functions package reusable behavior and can be declared, assigned or written as arrow functions.',position:2},{title:'Arrays and objects',slug:'arrays-objects',content:'Arrays store ordered values. Objects represent related properties and behavior.',position:3}]}}]}},
  {slug:'python-programming',title:'Python Programming',description:'Learn Python syntax, collections, functions and object-oriented programming.',category:'Programming',level:'Beginner',modules:{create:[{title:'Python basics',position:1,lessons:{create:[{title:'Python syntax',slug:'python-syntax',content:'Python uses indentation to define blocks. Use clear names and small functions.',position:1},{title:'Collections',slug:'collections',content:'Lists, tuples, sets and dictionaries cover common collection needs.',position:2},{title:'Functions and modules',slug:'functions-modules',content:'Functions organize behavior; modules organize reusable code.',position:3}]}}]}},
  {slug:'sql-essentials',title:'SQL Essentials',description:'Query relational data using filtering, joins and aggregation.',category:'Database',level:'Beginner',modules:{create:[{title:'Querying data',position:1,lessons:{create:[{title:'SELECT and WHERE',slug:'select-where',content:'SELECT chooses columns and WHERE filters rows.',position:1},{title:'JOIN operations',slug:'joins',content:'JOIN combines related rows from tables using a join condition.',position:2},{title:'Grouping and aggregates',slug:'grouping',content:'GROUP BY creates groups and aggregate functions summarize each group.',position:3}]}}]}},
];

async function seedStarterCourses() {
  for (const c of courses) {
    const { slug, modules, ...scalar } = c;
    await prisma.course.upsert({ where: { slug }, update: { ...scalar, published: true }, create: { slug, ...scalar, published: true, modules } });
  }
}

// ---------------------------------------------------------------------------------------------
// Phase 4: DSA course (lessons that back the roadmap topics)
// ---------------------------------------------------------------------------------------------
async function seedDsaCourse() {
  const { modules, slug, ...scalar } = dsaCourse;
  const course = await prisma.course.upsert({ where: { slug }, update: { ...scalar, published: true }, create: { slug, ...scalar, published: true } });
  const lessonIds = {};
  for (const m of modules) {
    const existing = await prisma.courseModule.findFirst({ where: { courseId: course.id, position: m.position } });
    const mod = existing
      ? await prisma.courseModule.update({ where: { id: existing.id }, data: { title: m.title } })
      : await prisma.courseModule.create({ data: { courseId: course.id, title: m.title, position: m.position } });
    for (const [i, l] of m.lessons.entries()) {
      const lesson = await prisma.lesson.upsert({
        where: { moduleId_slug: { moduleId: mod.id, slug: l.slug } },
        update: { title: l.title, content: l.content, position: i + 1 },
        create: { moduleId: mod.id, slug: l.slug, title: l.title, content: l.content, position: i + 1 },
      });
      lessonIds[l.slug] = lesson.id;
    }
  }
  return lessonIds;
}

// ---------------------------------------------------------------------------------------------
// Phase 2: quizzes and assessments, exercises, reference library
// ---------------------------------------------------------------------------------------------
async function seedQuizzes() {
  for (const q of quizzes) {
    const { questions, ...scalar } = q;
    const quiz = await prisma.quiz.upsert({ where: { slug: q.slug }, update: { ...scalar, published: true }, create: { ...scalar, published: true } });
    for (const [i, question] of questions.entries()) {
      const data = {
        type: question.type,
        prompt: question.prompt,
        codeSnippet: question.codeSnippet ?? null,
        options: question.options ?? Prisma.JsonNull,
        answer: question.answer,
        explanation: question.explanation,
        section: question.section ?? null,
        skill: question.skill ?? null,
        points: question.points ?? 1,
      };
      await prisma.quizQuestion.upsert({
        where: { quizId_position: { quizId: quiz.id, position: i + 1 } },
        update: data,
        create: { quizId: quiz.id, position: i + 1, ...data },
      });
    }
    await prisma.quizQuestion.deleteMany({ where: { quizId: quiz.id, position: { gt: questions.length } } });
  }
}

async function seedExercises(lessonIds) {
  for (const [i, e] of exercises.entries()) {
    const data = {
      title: e.title,
      type: e.type,
      checkMode: e.checkMode,
      instructions: e.instructions,
      starterCode: e.starterCode,
      language: e.language,
      fields: e.fields,
      answer: e.answer ?? Prisma.JsonNull,
      solution: e.solution,
      explanation: e.explanation,
      lessonId: e.topic ? lessonIds[e.topic] ?? null : null,
      position: i + 1,
      published: true,
    };
    await prisma.exercise.upsert({ where: { slug: e.slug }, update: data, create: { slug: e.slug, ...data } });
  }
}

async function seedDocs() {
  for (const d of docEntries) {
    const data = {
      title: d.title, definition: d.definition, syntax: d.syntax, explanation: d.explanation,
      parameters: d.parameters, returns: d.returns ?? null, examples: d.examples,
      commonMistakes: d.commonMistakes, related: d.related, tags: d.tags, published: true,
    };
    await prisma.docEntry.upsert({
      where: { technology_slug: { technology: d.technology, slug: d.slug } },
      update: data,
      create: { technology: d.technology, slug: d.slug, ...data },
    });
  }
}

// ---------------------------------------------------------------------------------------------
// Phase 4: problems with starters and public/hidden tests (generated by scripts/build_problem_data.py)
// ---------------------------------------------------------------------------------------------
async function seedProblems() {
  const problems = JSON.parse(readFileSync(new URL('./data/problems.json', import.meta.url), 'utf8'));
  const ids = {};
  for (const p of problems) {
    const data = {
      title: p.title, description: p.description, difficulty: p.difficulty, category: p.category, tags: p.tags,
      inputFormat: p.inputFormat, outputFormat: p.outputFormat, constraints: p.constraints, samples: p.samples,
      hints: p.hints, editorial: p.editorial, timeComplexity: p.timeComplexity, spaceComplexity: p.spaceComplexity,
      timeLimitMs: p.timeLimitMs, memoryLimitMb: p.memoryLimitMb, relatedSlugs: p.relatedSlugs, published: true,
    };
    const problem = await prisma.problem.upsert({ where: { slug: p.slug }, update: data, create: { slug: p.slug, ...data } });
    ids[p.slug] = problem.id;
    for (const [language, code] of Object.entries(p.starters)) {
      await prisma.problemStarter.upsert({
        where: { problemId_language: { problemId: problem.id, language } },
        update: { code },
        create: { problemId: problem.id, language, code },
      });
    }
    for (const [i, t] of p.tests.entries()) {
      await prisma.testCase.upsert({
        where: { problemId_position: { problemId: problem.id, position: i + 1 } },
        update: { input: t.input, expected: t.expected, isPublic: t.isPublic },
        create: { problemId: problem.id, position: i + 1, input: t.input, expected: t.expected, isPublic: t.isPublic },
      });
    }
    await prisma.testCase.deleteMany({ where: { problemId: problem.id, position: { gt: p.tests.length } } });
  }
  return ids;
}

// ---------------------------------------------------------------------------------------------
// Phase 4: roadmap
// ---------------------------------------------------------------------------------------------
async function seedRoadmap(lessonIds, problemIds) {
  const exerciseRows = await prisma.exercise.findMany({ select: { id: true, slug: true } });
  const exerciseId = Object.fromEntries(exerciseRows.map((r) => [r.slug, r.id]));
  const exercisesByTopic = {};
  for (const e of exercises) if (e.topic) (exercisesByTopic[e.topic] ||= []).push(exerciseId[e.slug]);

  // Every module must link at least one lesson, one exercise and one problem. Fail loudly before writing.
  const errors = [];
  for (const m of roadmapModules) {
    const has = (f) => m.topics.some(f);
    if (!has((t) => lessonIds[t.slug])) errors.push(`${m.slug}: no lesson`);
    if (!has((t) => (exercisesByTopic[t.slug] || []).length)) errors.push(`${m.slug}: no exercise`);
    if (!has((t) => t.problems.length)) errors.push(`${m.slug}: no problem`);
    for (const t of m.topics) for (const s of t.problems) if (!problemIds[s]) errors.push(`${t.slug}: unknown problem ${s}`);
  }
  if (errors.length) throw new Error('Roadmap is incomplete: ' + errors.join('; '));

  for (const [mi, m] of roadmapModules.entries()) {
    const mod = await prisma.roadmapModule.upsert({
      where: { slug: m.slug },
      update: { title: m.title, description: m.description, position: mi + 1 },
      create: { slug: m.slug, title: m.title, description: m.description, position: mi + 1 },
    });
    for (const [ti, t] of m.topics.entries()) {
      const topic = await prisma.roadmapTopic.upsert({
        where: { slug: t.slug },
        update: { moduleId: mod.id, title: t.title, summary: t.summary, position: ti + 1 },
        create: { moduleId: mod.id, slug: t.slug, title: t.title, summary: t.summary, position: ti + 1 },
      });
      // Link rows hold no user data, so they are rebuilt each time. This keeps re-seeding idempotent.
      await prisma.roadmapTopicLesson.deleteMany({ where: { topicId: topic.id } });
      await prisma.roadmapTopicExercise.deleteMany({ where: { topicId: topic.id } });
      await prisma.roadmapTopicProblem.deleteMany({ where: { topicId: topic.id } });
      if (lessonIds[t.slug]) await prisma.roadmapTopicLesson.create({ data: { topicId: topic.id, lessonId: lessonIds[t.slug], position: 1 } });
      for (const [i, id] of (exercisesByTopic[t.slug] || []).entries()) await prisma.roadmapTopicExercise.create({ data: { topicId: topic.id, exerciseId: id, position: i + 1 } });
      for (const [i, s] of t.problems.entries()) await prisma.roadmapTopicProblem.create({ data: { topicId: topic.id, problemId: problemIds[s], position: i + 1 } });
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Phase 5: contests. Dates are fixed when a contest is first created and never moved by re-seeding.
// No participants or submissions are invented: standings stay empty until real users take part.
// ---------------------------------------------------------------------------------------------
async function seedContests(problemIds) {
  const now = Date.now();
  const defs = [
    { slug: 'starter-sprint', title: 'Starter Sprint', penaltyMinutes: 20,
      description: 'A seven-day sprint with three problems of rising difficulty. Solve as many as you can; ties are broken by penalty time. Register, solve, and watch the live leaderboard.',
      startsAt: new Date(now - 60 * 60 * 1000), endsAt: new Date(now + 7 * DAY),
      problems: ['sprint-even-sum', 'sprint-balanced-split', 'sprint-grid-paths'] },
    { slug: 'warmup-archive', title: 'Warm-up Archive', penaltyMinutes: 20,
      description: 'A finished two-hour warm-up. Its problems, editorials and final results are open. Start a virtual run to replay it against the clock, or practise the problems freely.',
      startsAt: new Date(now - 8 * DAY), endsAt: new Date(now - 8 * DAY + 2 * 60 * 60 * 1000),
      problems: ['sum-of-digits', 'valid-palindrome', 'binary-search-index'] },
  ];
  for (const d of defs) {
    const { problems, startsAt, endsAt, ...rest } = d;
    const contest = await prisma.contest.upsert({
      where: { slug: d.slug },
      update: { title: d.title, description: d.description, penaltyMinutes: d.penaltyMinutes, published: true },
      create: { ...rest, startsAt, endsAt, published: true },
    });
    for (const [i, s] of problems.entries()) {
      const label = String.fromCharCode(65 + i);
      await prisma.contestProblem.upsert({
        where: { contestId_label: { contestId: contest.id, label } },
        update: { problemId: problemIds[s], position: i + 1 },
        create: { contestId: contest.id, problemId: problemIds[s], label, position: i + 1 },
      });
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Phase 1: initial admin (credentials from environment variables only; nothing is hardcoded)
// Hash format must match src/lib/password.ts: scrypt$N$r$p$saltHex$hashHex
// ---------------------------------------------------------------------------------------------
const scrypt = promisify(scryptCb);
async function hashPasswordForSeed(password) {
  const N = 2 ** 15, r = 8, p = 1;
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64, { N, r, p, maxmem: 128 * 1024 * 1024 });
  return ['scrypt', N, r, p, salt.toString('hex'), key.toString('hex')].join('$');
}

async function seedAdmin() {
  const adminEmail = (process.env.INITIAL_ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = process.env.INITIAL_ADMIN_PASSWORD || '';
  if (!adminEmail || !adminPassword) {
    throw new Error('Set INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD in .env before seeding.');
  }
  if (adminPassword.length < 10 || !/[A-Za-z]/.test(adminPassword) || !/\d/.test(adminPassword)) {
    throw new Error('INITIAL_ADMIN_PASSWORD must be at least 10 characters and include a letter and a number.');
  }
  // Only creates the admin if missing, so re-running the seed never overwrites an existing account.
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    await prisma.user.create({
      data: { email: adminEmail, name: 'Platform Admin', role: 'SUPER_ADMIN', passwordHash: await hashPasswordForSeed(adminPassword), emailVerifiedAt: new Date() },
    });
    console.log('Created initial admin account.');
  } else {
    console.log('Initial admin account already exists; left unchanged.');
  }
}

// Optional sample student for local development. Credentials come from the environment, never from the source.
async function seedSampleStudent() {
  const email = (process.env.SEED_STUDENT_EMAIL || '').trim().toLowerCase();
  const password = process.env.SEED_STUDENT_PASSWORD || '';
  if (!email && !password) { console.log('SEED_STUDENT_EMAIL/SEED_STUDENT_PASSWORD not set; skipping sample student.'); return; }
  if (process.env.NODE_ENV === 'production') { console.log('Refusing to create a sample student in production.'); return; }
  if (!email || password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new Error('SEED_STUDENT_EMAIL is required and SEED_STUDENT_PASSWORD must be 10+ characters with a letter and a number.');
  }
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) { console.log('Sample student already exists; left unchanged.'); return; }
  await prisma.user.create({
    data: { email, name: 'Sample Student', role: 'STUDENT', passwordHash: await hashPasswordForSeed(password), emailVerifiedAt: new Date() },
  });
  console.log('Created sample student account.');
}

// Demo cohort for local development: 5 teachers, 2 admins (plus the initial super admin = 3 admin accounts) and 30
// students, all enrolled with approved status, each course owned by a teacher and given an approved syllabus.
// Credentials come from DEMO_USERS_PASSWORD. Never runs in production. Safe to re-run: existing rows are left alone.
async function seedDemoCohort() {
  const password = process.env.DEMO_USERS_PASSWORD || '';
  if (!password) { console.log('DEMO_USERS_PASSWORD not set; skipping demo teachers, admins and students.'); return; }
  if (process.env.NODE_ENV === 'production') { console.log('Refusing to create demo users in production.'); return; }
  if (password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new Error('DEMO_USERS_PASSWORD must be 10+ characters with a letter and a number.');
  }
  const passwordHash = await hashPasswordForSeed(password); // one hash shared by all demo accounts keeps the seed fast
  const make = async (role, label, n) => {
    const email = `${label}${String(n).padStart(2, '0')}@demo.cfrsi-learn.local`;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return existing;
    return prisma.user.create({ data: { email, name: `Demo ${label[0].toUpperCase()}${label.slice(1)} ${n}`, role, passwordHash, emailVerifiedAt: new Date() } });
  };
  const teachers = []; const students = [];
  for (let i = 1; i <= 5; i++) teachers.push(await make('INSTRUCTOR', 'teacher', i));
  for (let i = 1; i <= 2; i++) await make('ADMIN', 'admin', i);
  for (let i = 1; i <= 30; i++) students.push(await make('STUDENT', 'student', i));

  const courses = await prisma.course.findMany({ where: { published: true }, orderBy: { slug: 'asc' }, include: { modules: { orderBy: { position: 'asc' }, include: { lessons: { orderBy: { position: 'asc' }, select: { title: true } } } } } });
  if (courses.length === 0) return;
  for (let i = 0; i < courses.length; i++) {
    if (!courses[i].ownerId) {
      courses[i] = { ...courses[i], ownerId: teachers[i % teachers.length].id };
      await prisma.course.update({ where: { id: courses[i].id }, data: { ownerId: courses[i].ownerId } });
    }
  }
  for (let i = 0; i < students.length; i++) {
    const course = courses[i % courses.length];
    await prisma.enrollment.upsert({
      where: { userId_courseId: { userId: students[i].id, courseId: course.id } },
      update: {},
      create: { userId: students[i].id, courseId: course.id, status: 'APPROVED', decidedById: course.ownerId, decidedAt: new Date() },
    });
  }
  const reviewer = await prisma.user.findFirst({ where: { role: { in: ['SUPER_ADMIN', 'ADMIN'] } }, orderBy: { createdAt: 'asc' }, select: { id: true } });
  for (const c of courses) {
    const has = await prisma.courseDocument.findFirst({ where: { courseId: c.id, kind: 'SYLLABUS' }, select: { id: true } });
    if (has) continue;
    const outline = c.modules.map((m, i) => `${i + 1}. **${m.title}**\n${m.lessons.map((l) => `   - ${l.title}`).join('\n')}`).join('\n');
    await prisma.courseDocument.create({
      data: {
        courseId: c.id, uploadedById: c.ownerId, kind: 'SYLLABUS', title: `${c.title}: syllabus`, status: 'APPROVED', reviewedById: reviewer?.id ?? null, reviewedAt: new Date(),
        bodyText: `# ${c.title}\n\n${c.description}\n\n**Level:** ${c.level}  \n**Category:** ${c.category}\n\n## What you will cover\n\n${outline || '_Lessons are being prepared._'}\n\n## How the course works\n\nApply to the course, wait for your teacher or an admin to approve the request, then work through the lessons in order and mark each one complete. Finish every lesson to claim your certificate.`,
      },
    });
  }
  console.log(`Demo cohort ready: ${teachers.length} teachers, 2 admins, ${students.length} students.`);
}

async function main() {
  await seedStarterCourses();
  const lessonIds = await seedDsaCourse();
  await seedQuizzes();
  await seedExercises(lessonIds);
  await seedDocs();
  const problemIds = await seedProblems();
  await seedRoadmap(lessonIds, problemIds);
  await seedContests(problemIds);
  await seedAdmin();
  await seedSampleStudent();
  await seedDemoCohort();
  console.log('Seed complete.');
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
