import Link from 'next/link';

export default function HomePage() {
  return (
    <div className="card">
      <h1>A+ Premium Content Builder</h1>
      <p>Tenant-aware content generation workflow for Amazon A+ modules.</p>
      <p><Link href="/login">Sign in</Link> to continue.</p>
    </div>
  );
}
