import { notFound } from 'next/navigation';
import Tracker from '../tracker';
export const dynamic = 'force-dynamic';
export default function Demo() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <Tracker demo />;
}
