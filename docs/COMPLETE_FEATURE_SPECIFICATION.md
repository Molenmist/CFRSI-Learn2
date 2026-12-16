# CFRSI Learn — Complete Product Feature Specification

## Product vision
CFRSI Learn is an independent learning-to-career platform that brings together structured technical learning, reference documentation, interactive practice, coding assessments, DSA and interview preparation, system design, project building, community, AI-assisted learning, certificates and organizational tools.

This specification is a product scope document. It is not a claim that every module is already implemented. The existing starter is a foundation; production functionality must be built and verified in the delivery phases below.

## Product principles
- Learning should move from concept → example → exercise → project → assessment.
- Every topic should connect to prerequisites, related lessons, practice and projects.
- Feedback should explain mistakes and encourage independent problem solving.
- User code must run in isolated infrastructure, never inside the primary web process.
- Accessibility, privacy, security and mobile usability are baseline requirements.
- CFRSI Learn must use original branding, original explanations and properly licensed or independently authored questions and media.

## Product areas and functional requirements

### 1. Learning and documentation
- Course catalog, categories, tags, difficulty, prerequisites, learning outcomes and estimated duration.
- Course modules, lessons, lesson navigation, notes, bookmarks, completion state and resume learning.
- Tutorial content: introduction, concepts, syntax, examples, outputs, pitfalls, best practices, applications and related topics.
- Reference documentation for language syntax, APIs, methods, properties, attributes, commands, compatibility and examples.
- Interactive HTML/CSS/JavaScript preview and code examples for supported runtimes.
- Exercises: fill-in-the-blank, debugging, output prediction, code writing, SQL writing, matching and ordering.
- Quizzes: MCQ, true/false, scenario questions, timed tests, randomized sets, explanations and retakes.
- Projects: brief, requirements, milestones, starter files, rubric, submission and feedback.
- Learning paths, prerequisites, progress checkpoints and course completion certificates.

### 2. Coding practice and judge
- Problem catalog with title, slug, statement, difficulty, tags, constraints, examples, starter templates and supported languages.
- Submission lifecycle: queued, compiling, running, accepted, wrong answer, compilation error, runtime error, time limit exceeded, memory limit exceeded and internal error.
- Run against sample/custom input; submit against visible and hidden tests.
- Store language, source snapshot, status, execution duration, memory, score, timestamp and per-test feedback where safe.
- Submission history, drafts, saved problems, notes, editorial and related problems.
- Language-specific skill tracks and topic checkpoints.
- Timed assessments with configurable duration, question selection, randomization, scoring, report and attempt history.
- Secure runner requirements: disposable sandbox/container, non-root user, CPU/memory/PID/time limits, restricted filesystem, network disabled by default, output caps, cleanup and monitoring.

### 3. DSA and interview preparation
- Roadmaps for fundamentals, arrays, strings, searching, sorting, linked lists, stacks, queues, hashing, trees, heaps, graphs, dynamic programming, greedy, backtracking, tries, range-query structures, strings algorithms and bit manipulation.
- Multiple approaches per problem where educationally useful: brute force, improved and optimal.
- Complexity analysis, correctness reasoning, edge cases and trade-offs.
- Curated study plans, progress, weak-topic detection and spaced revision.
- Technical mock interviews, coding interviews, SQL interviews, language interviews, frontend/backend interviews and behavioral preparation.
- Company-style collections must be accurately sourced or explicitly labelled representative practice.

### 4. System design and software engineering
- LLD: OOP, SOLID, design patterns, UML, dependency injection, modularity and refactoring.
- HLD: scalability, availability, reliability, fault tolerance, load balancing, caching, sharding, replication, queues, microservices, API gateways, CDNs, rate limiting, distributed systems, event-driven architecture and observability.
- Case studies with requirements, estimates, architecture diagrams, API design, data model, bottlenecks, trade-offs, failures and evolution.

### 5. Online IDE and projects
- Multi-file editor, syntax highlighting, autocomplete, formatting, terminal/console, custom input, output panel, preview, save/load/fork/share and downloadable files.
- Frontend preview for HTML/CSS/JS; isolated execution for compiled/interpreted languages.
- Project tracks from simple web pages to APIs and full-stack applications.
- Project rubrics, milestones, submissions, instructor feedback and showcase.
- Deployment integrations are a later milestone and require credential isolation and permission controls.

### 6. Contests and hackathons
- Contest calendar, registration, countdown, problem release, submission, standings, scoring, tie-break rules, virtual participation, archives, editorials and post-contest discussion.
- Individual, team, beginner, advanced, university and organization formats.
- Rating history and leaderboards with transparent rating rules.
- Abuse prevention and contest integrity review.

### 7. Community
- Topic spaces, questions, answers, posts, comments, replies, reactions, votes, follows, tags, search, saved posts and study groups.
- Code formatting and safe snippet rendering.
- Reports, moderation queues, moderator actions, community rules and audit trails.
- Notification preferences for replies, mentions and followed topics.

### 8. AI assistance
- Tutor, coding assistant, debugger, progressive hints, code reviewer, mock interviewer, study planner, quiz generator, roadmap generator, project mentor, resume reviewer and skill-gap analysis.
- AI should explain reasoning and support learning rather than expose hidden tests or protected assessment answers.
- Label AI-generated content, communicate uncertainty, provide safe context boundaries and allow users to report poor outputs.
- Apply rate limits, privacy controls and retention policies to prompts and generated content.

### 9. Career, profiles and certificates
- Profile, bio, optional education/location, skills, languages, GitHub/LinkedIn/portfolio links, projects, achievements, certificates and visibility controls.
- Resume builder/reviewer, portfolio, career roadmaps and interview tracker.
- Certificates require unique IDs, issue date, criteria, issuer identity and public verification. Do not imply external accreditation unless actually granted.

### 10. Dashboard and gamification
- Continue learning, recommendations, recent activity, daily goals, streaks, XP, levels, completed courses, solved problems, accuracy, weak topics, contests, certificates, bookmarks and calendar.
- Track progress independently for courses, lessons, quizzes, projects, problems and assessments.
- Badges, leagues, challenges and leaderboards should have transparent eligibility rules and anti-abuse protections.

### 11. Administration and organizations
- Roles: Super Admin, Admin, Content Manager, Instructor, Moderator, Recruiter, Institution Manager, Student and Guest.
- Role-based access control, user lifecycle, content CRUD, publishing approvals, question/test-case management, assessments, contests, certificates, reports, moderation, analytics, configuration and audit logs.
- Instructor tools: author lessons, examples, quizzes, exercises, problems, projects, review work and monitor learner progress.
- Organization tools: organization accounts, cohorts, invitations, bulk assessments, question sets, schedules, candidate reports, team management and institution analytics.

### 12. Platform services and free access
- Global search across courses, lessons, problems, users, projects and discussions; filters, sorting and recommendations.
- Email verification, password reset, session management, in-app/email/push notifications and announcements.
- Localization, responsive layouts, keyboard access, screen-reader support, theme and font controls.
- Security: secure password hashing, authorization on every protected operation, input validation, output encoding, CSRF/XSS/SQLi protections, rate limits, secure uploads, backups, audit logs and incident response.
- Privacy: data minimization, retention controls, account export/deletion and clear consent.

## Suggested application routes
- `/` — dashboard
- `/learn` — course catalog
- `/learn/[course]` — course details
- `/learn/[course]/[lesson]` — lesson reader
- `/reference/[technology]` — reference index
- `/reference/[technology]/[entry]` — reference entry
- `/practice` — problem catalog
- `/practice/[slug]` — problem detail/editor
- `/assessments` and `/assessments/[id]` — tests
- `/dsa` and `/dsa/[topic]` — roadmap/topic practice
- `/interview` — interview preparation
- `/system-design` — system design library
- `/workspace` and `/projects` — IDE and project hub
- `/contests` and `/contests/[id]` — contests
- `/community` and `/community/[slug]` — discussions
- `/profile/[username]` — public profile
- `/certificates` and `/verify/[certificateId]` — certificates
- `/career` — career tools
- `/admin` — administration
- `/platform` — full feature blueprint

## Suggested core data entities
- User, Profile, Role, Permission, Session, Notification, UserSetting
- Course, CourseModule, Lesson, LessonProgress, LearningPath, Enrollment, Bookmark, Note
- ReferenceTechnology, ReferenceEntry, CodeExample, Exercise, Quiz, QuizQuestion, QuizAttempt
- Problem, ProblemTag, ProblemTestCase, CodeTemplate, Submission, SubmissionTestResult
- Assessment, AssessmentQuestion, AssessmentAttempt, AssessmentResult
- Contest, ContestProblem, ContestRegistration, ContestSubmission, ContestStanding, RatingHistory
- Project, ProjectMilestone, ProjectSubmission, ProjectReview
- Discussion, Comment, Reaction, Follow, Group, GroupMembership, Report, ModerationAction
- Certificate, CertificateVerification
- Organization, Cohort, Invitation, CandidateAssessment

## Suggested API domains
- `/api/auth/*` authentication and sessions
- `/api/users/*` profiles and settings
- `/api/courses/*`, `/api/lessons/*`, `/api/progress/*`
- `/api/references/*`, `/api/exercises/*`, `/api/quizzes/*`
- `/api/problems/*`, `/api/submissions/*`, `/api/runner/*`
- `/api/assessments/*`, `/api/contests/*`
- `/api/projects/*`, `/api/community/*`, `/api/groups/*`
- `/api/certificates/*`, `/api/career/*`
- `/api/ai/*`, `/api/notifications/*`

All write endpoints require validation, authentication where applicable, authorization, rate limits and auditability. Never trust client-side role checks.

## Delivery roadmap
1. Core: auth, profiles, dashboard, navigation, course catalog, lesson reader, progress.
2. Learning: reference library, examples, quizzes, exercises, learning paths and content CMS.
3. Coding: IDE, isolated runner, problem catalog, judging, submissions and editorial workflow.
4. Interview: DSA roadmaps, study plans, mock interviews and system design.
5. Assessment: timed tests, certificates, contests, rankings and reports.
6. Community/projects: collaboration, moderation, project submissions and showcase.
7. AI/career: tutor, hints, interviewer, resume and personalized recommendations.

## Definition of done for each module
- Responsive and accessible UI states (loading, empty, error, success).
- Authenticated and authorized server-side operations.
- Input validation and useful error handling.
- Database migrations and seed/demo data where appropriate.
- Unit/integration/e2e tests for critical flows.
- Analytics and audit events where appropriate.
- Documentation, privacy review and security review.
- No placeholder buttons presented as working features.

## Free access policy

CFRSI Learn is free for every learner. Do not add payment gateways, subscriptions, paid tiers, premium locks, advertising, or billing flows. All learning content, practice, projects, assessments, community features, and CFRSI Learn-issued certificates are intended to be accessible without payment.
