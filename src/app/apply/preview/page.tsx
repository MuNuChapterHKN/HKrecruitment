import { notFound } from 'next/navigation';
import { ApplicationHeader } from '../components/ApplicationHeader';
import { ApplicationSuccess } from '../components/ApplicationSuccess';

export default function ApplicationPreviewPage() {
  if (process.env.NODE_ENV !== 'development') {
    notFound();
  }

  return (
    <main
      lang="it"
      className="light min-h-screen scheme-light bg-slate-900 px-3 py-6 font-sans sm:px-6 sm:py-10"
    >
      <div className="mx-auto max-w-4xl">
        <ApplicationHeader showDescription={false} />
        <ApplicationSuccess />
      </div>
    </main>
  );
}
