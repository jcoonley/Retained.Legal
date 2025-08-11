/* Docs Loader and UI - Retained.Legal */
(function() {
  const TOPICS = [
    { id: 'terms', title: 'Terms of Service', url: 'terms.html', selectors: ['article.legal-article', 'main'] },
    { id: 'disclaimers', title: 'Disclaimers', url: 'disclaimers.html', selectors: ['article.legal-article', 'main'] },
    { id: 'privacy', title: 'Privacy Policy', url: 'privacy.html', selectors: ['article.legal-article', 'main'] },
    { id: 'benefits', title: 'Benefits', url: 'benefits.html', selectors: ['main'] },
    { id: 'accessibility', title: 'Accessibility', url: 'accessibility.html', selectors: ['article.legal-article', 'main'] },
  ];

  const els = {
    topics: document.getElementById('docs-topics'),
    content: document.getElementById('docs-content'),
    tocList: document.getElementById('docs-toc-list'),
    prevBtn: document.getElementById('docs-prev'),
    nextBtn: document.getElementById('docs-next'),
    searchInput: document.getElementById('docs-search-input'),
    searchBtn: document.getElementById('docs-search-btn'),
    searchCount: document.getElementById('docs-search-count'),
  };

  let currentIndex = 0;
  let observer = null;
  let linkRoutingAttached = false;

  // Build topics list (left sidebar)
  function buildTopics() {
    els.topics.innerHTML = TOPICS.map(t => `
      <li><a href="?topic=${t.id}" data-topic-link="${t.id}">${t.title}</a></li>
    `).join('');

    els.topics.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-topic-link]');
      if (!a) return;
      e.preventDefault();
      const id = a.getAttribute('data-topic-link');
      navigateToTopic(id);
    });
  }

  function getInitialTopicId() {
    const params = new URLSearchParams(window.location.search);
    const qp = params.get('topic');
    if (qp && TOPICS.find(t => t.id === qp)) return qp;
    const hash = (window.location.hash || '').replace('#', '');
    if (hash && TOPICS.find(t => t.id === hash)) return hash;
    return TOPICS[0].id;
  }

  function navigateToTopic(id, opts = {}) {
    const idx = TOPICS.findIndex(t => t.id === id);
    if (idx === -1) return;
    currentIndex = idx;

    // Update URL without reload
    const url = new URL(window.location.href);
    url.searchParams.set('topic', id);
    history.pushState({ topic: id }, '', url.toString());

    // Update left nav state
    updateActiveTopicLink(id);

    // Load and render
    loadTopic(TOPICS[idx]).then(() => {
      // Optionally scroll to section
      if (opts.hashId) {
        scrollToSection(opts.hashId);
      } else {
        // focus for accessibility
        els.content.focus({ preventScroll: true });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      updatePrevNext();
      buildTOC();
      setupContentLinkRouting();
    }).catch(err => {
      console.error('Error loading topic', err);
      els.content.innerHTML = `
        <header>
          <h1>Unable to load content</h1>
          <p class="muted">Please try again later.</p>
        </header>`;
    });
  }

  function updateActiveTopicLink(id) {
    els.topics.querySelectorAll('a[data-topic-link]').forEach(a => {
      const active = a.getAttribute('data-topic-link') === id;
      a.setAttribute('aria-current', active ? 'page' : 'false');
    });
  }

  function loadFromTemplate(id) {
    const tpl = document.getElementById(`tpl-${id}`);
    if (!tpl) return false;
    els.content.innerHTML = '';
    if ('content' in tpl) {
      els.content.appendChild(tpl.content.cloneNode(true));
    } else {
      // Fallback for older browsers without template.content
      els.content.innerHTML = tpl.innerHTML;
    }
    return true;
  }

  async function loadTopic(topic) {
    // Loading state
    els.content.innerHTML = `
      <header>
        <h1>Loading…</h1>
        <p class="muted">Please wait while the content loads.</p>
      </header>`;

    // Prefer inline templates when available for consistent structure
    if (loadFromTemplate(topic.id)) {
      const title = TOPICS[currentIndex].title;
      document.title = `${title} | Docs – Retained.Legal`;
      return;
    }

    let doc;
    try {
      const res = await fetch(topic.url, { credentials: 'same-origin' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const html = await res.text();
      doc = new DOMParser().parseFromString(html, 'text/html');
    } catch (err) {
      console.warn('Fetch failed, attempting inline template fallback', err);
      if (loadFromTemplate(topic.id)) {
        const title = TOPICS[currentIndex].title;
        document.title = `${title} | Docs – Retained.Legal`;
        return;
      }
      throw err;
    }

    // Prefer specific selectors
    let node = null;
    for (const sel of topic.selectors) {
      node = doc.querySelector(sel);
      if (node) break;
    }
    if (!node) node = doc.body;

    // Some pages wrap content in main > article. Extract article when present
    const article = node.querySelector('article.legal-article');
    const contentEl = article || node;

    // Remove page-local headers/footers nested within
    contentEl.querySelectorAll('header.header, footer.footer').forEach(el => el.remove());

    // Inject
    els.content.innerHTML = contentEl.innerHTML;

    // Set page title
    const title = TOPICS[currentIndex].title;
    document.title = `${title} | Docs – Retained.Legal`;
  }

  function slugify(text) {
    return text.toLowerCase()
      .replace(/[^a-z0-9\s-_]/g, '')
      .trim()
      .replace(/\s+/g, '-');
  }

  function buildTOC() {
    // Clear observer
    if (observer) observer.disconnect();
    els.tocList.innerHTML = '';

    const headings = els.content.querySelectorAll('h2, h3');
    const items = [];

    headings.forEach(h => {
      if (!h.id) h.id = slugify(h.textContent || 'section');
      items.push({ id: h.id, text: h.textContent || '', level: h.tagName.toLowerCase() });
    });

    els.tocList.innerHTML = items.map(it => `
      <li style="margin-left:${it.level === 'h3' ? '1rem' : '0'}">
        <a href="#${it.id}" data-docs-anchor="${it.id}">${it.text}</a>
      </li>`).join('');

    // Scroll spy
    const links = Array.from(els.tocList.querySelectorAll('a[data-docs-anchor]'));
    const linkMap = new Map(links.map(a => [a.getAttribute('data-docs-anchor'), a]));
    observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const id = entry.target.id;
          links.forEach(a => a.classList.remove('active'));
          const a = linkMap.get(id);
          if (a) a.classList.add('active');
        }
      });
    }, { root: null, rootMargin: '0px 0px -65% 0px', threshold: 0.1 });

    headings.forEach(h => observer.observe(h));

    els.tocList.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-docs-anchor]');
      if (!a) return;
      e.preventDefault();
      scrollToSection(a.getAttribute('data-docs-anchor'));
    });
  }

  function getHeaderOffset() {
    const header = document.querySelector('.header');
    const h = header ? header.offsetHeight : 0;
    return h + 12; // small margin
  }

  function scrollToSection(id) {
    const el = els.content.querySelector(`#${CSS.escape(id)}`);
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const absoluteY = window.pageYOffset + rect.top;
    const offset = getHeaderOffset();
    window.scrollTo({ top: absoluteY - offset, behavior: 'smooth' });
  }

  function updatePrevNext() {
    els.prevBtn.disabled = currentIndex <= 0;
    els.nextBtn.disabled = currentIndex >= TOPICS.length - 1;
  }

  els.prevBtn.addEventListener('click', () => {
    if (currentIndex > 0) navigateToTopic(TOPICS[currentIndex - 1].id);
  });
  els.nextBtn.addEventListener('click', () => {
    if (currentIndex < TOPICS.length - 1) navigateToTopic(TOPICS[currentIndex + 1].id);
  });

  // Delegated routing for links inside content
  function setupContentLinkRouting() {
    if (linkRoutingAttached) return;
    linkRoutingAttached = true;
    els.content.addEventListener('click', (e) => {
      const a = e.target.closest('a');
      if (!a) return;
      const href = a.getAttribute('href') || '';
      if (!href) return;

      // Same-page anchors
      if (href.startsWith('#')) {
        e.preventDefault();
        scrollToSection(href.replace('#', ''));
        return;
      }

      try {
        const u = new URL(href, window.location.href);
        const topic = TOPICS.find(t => u.pathname.endsWith(t.url));
        if (topic) {
          e.preventDefault();
          const hashId = (u.hash || '').replace('#', '');
          navigateToTopic(topic.id, { hashId });
        }
      } catch (_) {
        // ignore
      }
    });
  }

  // Simple in-page search/highlight
  function clearHighlights(root) {
    root.querySelectorAll('mark.docs-mark').forEach(mark => {
      const text = document.createTextNode(mark.textContent);
      mark.replaceWith(text);
    });
  }

  function highlightTerm(root, term) {
    if (!term) return 0;
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => {
        if (!n.nodeValue) return NodeFilter.FILTER_REJECT;
        if (!n.parentElement) return NodeFilter.FILTER_REJECT;
        // avoid highlighting inside script/style/nav
        const tag = n.parentElement.tagName.toLowerCase();
        if (['script','style','nav'].includes(tag)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    const needle = term.toLowerCase();
    const nodes = [];
    while (tw.nextNode()) nodes.push(tw.currentNode);

    let count = 0;
    nodes.forEach(node => {
      const value = node.nodeValue;
      const lower = value.toLowerCase();
      if (!lower.includes(needle)) return;

      const frag = document.createDocumentFragment();
      let i = 0;
      let idx;
      while ((idx = lower.indexOf(needle, i)) !== -1) {
        // text before
        if (idx > i) frag.appendChild(document.createTextNode(value.slice(i, idx)));
        // match
        const mark = document.createElement('mark');
        mark.className = 'docs-mark';
        mark.textContent = value.slice(idx, idx + term.length);
        frag.appendChild(mark);
        count++;
        i = idx + term.length;
      }
      // tail
      if (i < value.length) frag.appendChild(document.createTextNode(value.slice(i)));

      node.replaceWith(frag);
    });

    return count;
  }

  function runSearch() {
    const q = (els.searchInput.value || '').trim();
    clearHighlights(els.content);
    els.searchCount.textContent = '';
    if (!q) return;
    const count = highlightTerm(els.content, q);
    els.searchCount.textContent = count ? `${count} match${count === 1 ? '' : 'es'}` : 'No matches';
    // Scroll to first match
    const first = els.content.querySelector('mark.docs-mark');
    if (first) {
      const rect = first.getBoundingClientRect();
      const absoluteY = window.pageYOffset + rect.top;
      const offset = getHeaderOffset();
      window.scrollTo({ top: absoluteY - offset, behavior: 'smooth' });
    }
  }

  els.searchBtn.addEventListener('click', runSearch);
  els.searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runSearch();
    }
  });

  window.addEventListener('popstate', (e) => {
    const id = (e.state && e.state.topic) || getInitialTopicId();
    navigateToTopic(id);
  });

  // Init
  buildTopics();
  navigateToTopic(getInitialTopicId());
})();
