import Link from 'next/link';

export default function Home() {
  return (
    <section className="card">
      <h1>Find the right internship for you</h1>
      <p className="muted">Upload your CV, see how well you match each job and what to learn next.</p>
      <Link href="/jobs"><button>Browse jobs</button></Link>
    </section>
  );
}
