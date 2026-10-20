import Tracker from './tracker';
import { requireChatGPTUser } from './chatgpt-auth';

// Resolve sign-in as a top-level page navigation before loading private data.
export const dynamic = 'force-dynamic';
export default async function Home() {
  await requireChatGPTUser('/');
  return <Tracker/>;
}
