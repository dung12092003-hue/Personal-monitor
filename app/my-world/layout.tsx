import type { Metadata } from 'next';
import './world.css';
export const metadata: Metadata = {
  title: 'My World · Personal planner',
  description: 'A personal home for your study, meals and everyday routines.',
  manifest: '/my-world/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'My World' }
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="mw">{children}</div>;
}
