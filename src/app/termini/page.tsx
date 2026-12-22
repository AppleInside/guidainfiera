import type { Metadata } from 'next';
import { TermsPage } from '@/views/terms';

// Rendered on the server, like the privacy policy: readable without JavaScript.
export const metadata: Metadata = {
  title: 'Termini di servizio – Guida in Fiera',
  description: 'Termini di servizio di Guida in Fiera: uso della guida, dati del catalogo, profilo, pareri e responsabilità.',
};

export default function Page() {
  return <TermsPage />;
}
