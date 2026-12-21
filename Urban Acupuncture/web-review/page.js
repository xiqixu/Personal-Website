(() => {
  const links = Array.from(document.querySelectorAll('.chapter-nav a'));
  const chapters = links.map(link => document.querySelector(link.hash));
  let pending = false;
  function markCurrent() {
    pending = false;
    const threshold = Math.min(innerHeight * .38, 240);
    let active = -1;
    chapters.forEach((chapter, i) => { if (chapter.getBoundingClientRect().top < threshold) active = i; });
    links.forEach((link, i) => { if (i === active) link.setAttribute('aria-current','location'); else link.removeAttribute('aria-current'); });
  }
  function schedule() { if (!pending) { pending = true; requestAnimationFrame(markCurrent); } }
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule); addEventListener('load', schedule); schedule();

  // Only the project launcher exposes the self-contained, offline edition.
  if (location.origin === 'http://127.0.0.1:8771' && document.currentScript?.src && 'serviceWorker' in navigator) {
    async function preparePreview() {
      const info = await fetch('/urban-acupuncture-offline.html', { method: 'HEAD', cache: 'no-store' });
      if (!info.ok) return;
      const version = info.headers.get('last-modified') + '/' + info.headers.get('content-length');
      await navigator.serviceWorker.register('/preview-worker.js?v=' + encodeURIComponent(version));
    }
    preparePreview().catch(() => {
      // A browser without persistent storage can still display the live preview.
    });
  }
})();
