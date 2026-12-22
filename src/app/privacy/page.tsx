import type { Metadata } from 'next';
import { PrivacyPage } from '@/views/privacy';

// Rendered on the server: the full policy is in the HTML, readable without JavaScript
// (Google's OAuth brand verification and search engines read it directly).
export const metadata: Metadata = {
  title: 'Privacy e dati salvati – Guida in Fiera',
  description: 'Informativa privacy di Guida in Fiera: dati salvati, profilo facoltativo, statistiche e pareri.',
};

export default function Page() {
  return <PrivacyPage />;
}
