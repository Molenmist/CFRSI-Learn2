const portals = [
  {
    title: "Student portal",
    description: "Learn from approved course material, practise programming and track your progress.",
  },
  {
    title: "Instructor portal",
    description: "Organise sessions, review AI-generated drafts and publish trusted learning content.",
  },
  {
    title: "Admin portal",
    description: "Approve registrations, manage roles, configure courses and oversee operations.",
  },
];

export default function Home() {
  return (
    <main className="page">
      <header className="topbar">
        <div className="brand">LearnWeave</div>
        <span className="pill">Web platform · Foundation build</span>
      </header>

      <section className="hero">
        <div className="eyebrow">Learn with structure. Grow with intelligence.</div>
        <h1>Connect every step of your learning journey.</h1>
        <p className="lead">
          LearnWeave brings structured lessons, instructor-reviewed AI learning
          material, programming practice and measurable progress into one place.
        </p>
      </section>

      <section className="grid" aria-label="Platform portals">
        {portals.map((portal) => (
          <article className="card" key={portal.title}>
            <h2>{portal.title}</h2>
            <p>{portal.description}</p>
          </article>
        ))}
      </section>

      <div className="note">
        Early development preview. Registration, approval and portal access will
        be implemented with server-side authorization before this site is used
        with real learners.
      </div>
    </main>
  );
}
