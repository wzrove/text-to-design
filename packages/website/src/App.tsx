import { onSettled } from 'solid-js';
import DemoSection from './components/DemoSection';
import Footer from './components/Footer';
import Header from './components/Header';
import Hero from './components/Hero';
import QuickStart from './components/QuickStart';
import { RELEASES_URL, REPO_URL } from './content';
import { initReveal } from './motion';

export default function App() {
  onSettled(initReveal);

  return (
    <div class="min-h-screen overflow-x-clip bg-ink text-txt">
      <a
        href="#main-content"
        class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3.5 focus:py-2 focus:text-xs focus:font-medium focus:text-primary-content focus:shadow-md"
      >
        Skip to content
      </a>
      <Header releasesUrl={RELEASES_URL} repoUrl={REPO_URL} />
      <main id="main-content" tabindex={-1} class="outline-none">
        <Hero releasesUrl={RELEASES_URL} repoUrl={REPO_URL} />
        <DemoSection />
        <QuickStart releasesUrl={RELEASES_URL} />
      </main>
      <Footer />
    </div>
  );
}
