// Gated Legal Education page logic
// Requires Auth (js/auth.js), Marked, and DOMPurify

(function() {
  document.addEventListener('DOMContentLoaded', () => {
    if (!window.Auth) {
      console.error('Auth module not found');
      return;
    }

    if (!Auth.requireAuth()) return;

    const els = {
      topics: document.getElementById('edu-topics'),
      content: document.getElementById('edu-content'),
      tocList: document.getElementById('edu-toc-list'),
      prevBtn: document.getElementById('edu-prev'),
      nextBtn: document.getElementById('edu-next'),
      searchInput: document.getElementById('edu-search-input'),
      searchBtn: document.getElementById('edu-search-btn'),
      searchCount: document.getElementById('edu-search-count'),
    };
    const signOutLink = document.getElementById('signOutLink');

    if (signOutLink) signOutLink.addEventListener('click', (e) => { e.preventDefault(); Auth.signOut(); });

    // Gate by legal flags; if missing, send to onboarding
    (async function gateByLegal() {
      try {
        const base = Auth.getBackendBase();
        if (!base) {
          // Dev mode: ensure local legal flags exist, otherwise route to onboarding
          const local = JSON.parse(localStorage.getItem('rl_legal') || 'null');
          if (!local || !local.acceptedTos || !local.acceptedDisclaimers || !local.texasOnlyConfirmed) {
            try { console.log('[education] gating (dev): missing legal -> onboarding'); } catch(_) {}
            return window.location.replace('onboarding.html');
          }
          try { console.log('[education] gating (dev): legal present -> proceed'); } catch(_) {}
          return;
        }
        const meRes = await Auth.fetchWithAuth(`${base}/user/me`, { redirectOnAuthFail: false });
        if (meRes.status === 401 || meRes.status === 403) {
          // In dev with invalid dev-token against backend, fallback to local legal flags
          try {
            const local = JSON.parse(localStorage.getItem('rl_legal') || 'null');
            if (!local || !local.acceptedTos || !local.acceptedDisclaimers || !local.texasOnlyConfirmed) {
              try { console.log('[education] gating (backend 401): missing local legal -> onboarding'); } catch(_) {}
              return window.location.replace('onboarding.html');
            }
            try { console.log('[education] gating (backend 401): local legal present -> proceed'); } catch(_) {}
            return;
          } catch (_) {}
          try { console.log('[education] gating (backend 401): no local fallback -> signin'); } catch(_) {}
          return window.location.replace('signin.html');
        }
        if (meRes.ok) {
          const data = await meRes.json();
          const legal = data?.legal || {};
          if (!legal.accepted_tos_at || !legal.accepted_disclaimers_at || !legal.texas_only_confirmed_at) {
            try { console.log('[education] gating (backend): missing legal -> onboarding'); } catch(_) {}
            return window.location.replace('onboarding.html');
          }
          try { console.log('[education] gating (backend): legal present -> proceed'); } catch(_) {}
        }
      } catch (e) {
        // Network error fallback: treat like dev-mode gating
        try {
          const local = JSON.parse(localStorage.getItem('rl_legal') || 'null');
          if (!local || !local.acceptedTos || !local.acceptedDisclaimers || !local.texasOnlyConfirmed) {
            try { console.log('[education] gating (fallback): missing legal -> onboarding'); } catch(_) {}
            return window.location.replace('onboarding.html');
          }
          try { console.log('[education] gating (fallback): legal present -> proceed'); } catch(_) {}
        } catch (_) {}
      }
    })();

    // Education layout controller (topics/content/chapters)
    const state = { topics: [], currentIndex: 0, guidesMap: new Map() };
    let observer = null;
    let linkRoutingAttached = false;

    function getInitialTopicId() {
      const params = new URLSearchParams(window.location.search);
      const qp = params.get('topic');
      if (qp && state.topics.find(t => t.id === qp)) return qp;
      const hash = (window.location.hash || '').replace('#', '');
      if (hash && state.topics.find(t => t.id === hash)) return hash;
      return state.topics[0]?.id;
    }

    function updateActiveTopicLink(id) {
      els.topics?.querySelectorAll('a[data-edu-topic]').forEach(a => {
        const active = a.getAttribute('data-edu-topic') === id;
        a.setAttribute('aria-current', active ? 'page' : 'false');
      });
    }

    function buildTopics() {
      if (!els.topics) return;
      const li = (id, title) => `<li><a href="?topic=${id}" data-edu-topic="${id}">${title || id}</a></li>`;
      const pinSlugs = ['getting-started', 'texas-disclosures'];
      const pinned = state.topics.filter(t => pinSlugs.includes(t.id));
      const overview = state.topics.filter(t => t.category === 'overview');
      const guides = state.topics.filter(t => t.category === 'guide');
      const resources = state.topics.filter(t => t.category === 'resources');
      const group = (title, items) => {
        if (!items || items.length === 0) return '';
        return `
          <li class="topic-group"><div class="topic-group-title">${title}</div>
            <ul class="topic-sublist">
              ${items.map(t => li(t.id, t.title)).join('')}
            </ul>
          </li>
        `;
      };
      let html = '';
      if (pinned.length) html += pinned.map(t => li(t.id, t.title)).join('');
      html += group('Overview', overview);
      html += group('Practice Guides', guides);
      html += group('Resources', resources);
      els.topics.innerHTML = html;
      if (!els.topics._rlClickAttached) {
        els.topics.addEventListener('click', (e) => {
          const a = e.target.closest('a[data-edu-topic]');
          if (!a) return;
          e.preventDefault();
          const id = a.getAttribute('data-edu-topic');
          navigateToTopic(id);
        });
        // mark to avoid duplicate listeners if topics are rebuilt
        els.topics._rlClickAttached = true;
      }
    }

    async function loadTopicsList() {
      const base = Auth.getBackendBase();
      if (!base) {
        // Try to load guides from manifest for dev-mode
        try {
          const manifestUrl = encodeURI('Retained.Legal Self-Help Guides/manifest.json');
          const mres = await fetch(manifestUrl, { cache: 'no-store' });
          if (mres.ok) {
            const mj = await mres.json();
            const files = Array.isArray(mj.files) ? mj.files : [];
            const guideTopics = [];
            state.guidesMap = new Map();
            files.forEach((f) => {
              const filename = typeof f === 'string' ? f : f?.filename;
              if (!filename || !/\.md$/i.test(filename)) return;
              const title = inferTitleFromFilename(filename);
              const id = slugify(title);
              const relPath = `Retained.Legal Self-Help Guides/${filename}`;
              state.guidesMap.set(id, { path: relPath, title });
              guideTopics.push({ id, title, category: 'guide' });
            });
            state.topics = [
              { id: 'getting-started', title: 'Getting Started with Privileged AI' },
              { id: 'texas-disclosures', title: 'Texas-Specific Disclosures' },
              // Overview category
              { id: 'thinking-like-a-lawyer', title: 'Thinking Like a Lawyer', category: 'overview' },
              { id: 'understanding-contracts', title: 'Understanding Contracts', category: 'overview' },
              { id: 'using-this-site', title: 'Using this Site', category: 'overview' },
              ...guideTopics
            ];
            buildTopics();
            navigateToTopic(getInitialTopicId() || state.topics[0].id, { push: false });
            return;
          }
        } catch (err) {
          console.warn('[education] dev manifest load failed:', err?.message || err);
        }
        // Fallback to minimal mock topics
        state.topics = [
          { id: 'getting-started', title: 'Getting Started with Privileged AI' },
          { id: 'texas-disclosures', title: 'Texas-Specific Disclosures' },
          { id: 'thinking-like-a-lawyer', title: 'Thinking Like a Lawyer', category: 'overview' },
          { id: 'understanding-contracts', title: 'Understanding Contracts', category: 'overview' },
          { id: 'using-this-site', title: 'Using this Site', category: 'overview' },
        ];
        buildTopics();
        navigateToTopic(getInitialTopicId() || state.topics[0].id, { push: false });
        return;
      }
      try {
        const res = await Auth.fetchWithAuth(`${base}/content/education`, { redirectOnAuthFail: false });
        if (!res.ok) throw new Error(await res.text());
        const items = await res.json();
        // Map items and infer categories where missing
        const mapped = (items || []).map(it => {
          const id = it.slug;
          const title = it.title || it.slug;
          let category = it.category || null;
          if (!category) {
            if (["getting-started","texas-disclosures"].includes(id)) category = null; // pinned
            else if (["thinking-like-a-lawyer","understanding-contracts","using-this-site"].includes(id)) category = 'overview';
            else category = 'guide';
          }
          return { id, title, category };
        });
        // Ensure Overview subtopics exist even if backend hasn't been restarted yet
        const have = new Set(mapped.map(t => t.id));
        const ensure = [
          { id: 'thinking-like-a-lawyer', title: 'Thinking Like a Lawyer', category: 'overview' },
          { id: 'understanding-contracts', title: 'Understanding Contracts', category: 'overview' },
          { id: 'using-this-site', title: 'Using this Site', category: 'overview' },
        ];
        ensure.forEach(t => { if (!have.has(t.id)) mapped.push(t); });
        state.topics = mapped;
      } catch (err) {
        console.error(err);
        state.topics = [
          { id: 'getting-started', title: 'Getting Started with Privileged AI' },
          { id: 'texas-disclosures', title: 'Texas-Specific Disclosures' },
          { id: 'thinking-like-a-lawyer', title: 'Thinking Like a Lawyer', category: 'overview' },
          { id: 'understanding-contracts', title: 'Understanding Contracts', category: 'overview' },
          { id: 'using-this-site', title: 'Using this Site', category: 'overview' },
        ];
      }
      buildTopics();
      navigateToTopic(getInitialTopicId() || state.topics[0]?.id, { push: false });
    }

    function slugify(text) {
      return (text || '').toLowerCase().replace(/[^a-z0-9\s_-]/g, '').trim().replace(/\s+/g, '-');
    }
    function inferTitleFromFilename(name) {
      const base = String(name || '').replace(/\.md$/i, '');
      const cleaned = base.replace(/^Guide[_\s-]*/i, '').replace(/_/g, ' ').replace(/-/g, ' ');
      const noSuffix = cleaned.replace(/\bguide$/i, '');
      return noSuffix.replace(/\s+/g, ' ').trim();
    }

    function buildTOC() {
      if (observer) observer.disconnect();
      if (!els.tocList || !els.content) return;
      els.tocList.innerHTML = '';
      const headings = els.content.querySelectorAll('h2, h3');
      const items = [];
      headings.forEach(h => {
        if (!h.id) h.id = slugify(h.textContent || 'section');
        items.push({ id: h.id, text: h.textContent || '', level: h.tagName.toLowerCase() });
      });
      els.tocList.innerHTML = items.map(it => `
        <li style="margin-left:${it.level === 'h3' ? '1rem' : '0'}">
          <a href="#${it.id}" data-edu-anchor="${it.id}">${it.text}</a>
        </li>`).join('');
      const links = Array.from(els.tocList.querySelectorAll('a[data-edu-anchor]'));
      const linkMap = new Map(links.map(a => [a.getAttribute('data-edu-anchor'), a]));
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
        const a = e.target.closest('a[data-edu-anchor]');
        if (!a) return;
        e.preventDefault();
        scrollToSection(a.getAttribute('data-edu-anchor'));
      });
    }

    function getHeaderOffset() {
      const header = document.querySelector('.header');
      const h = header ? header.offsetHeight : 0;
      return h + 12;
    }
    function scrollToSection(id) {
      if (!els.content) return;
      const el = els.content.querySelector(`#${CSS.escape(id)}`);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const absoluteY = window.pageYOffset + rect.top;
      const offset = getHeaderOffset();
      window.scrollTo({ top: absoluteY - offset, behavior: 'smooth' });
    }

    async function loadArticle(topic) {
      if (!topic || !els.content) return;
      const base = Auth.getBackendBase();
      let data = null;
      if (!base) {
        // If a guide exists for this slug, fetch and render it
        const guide = state.guidesMap?.get(topic.id);
        if (guide) {
          try {
            const fileUrl = encodeURI(guide.path);
            const md = await fetch(fileUrl, { cache: 'no-store' }).then(r => r.text());
            data = { title: guide.title, body_md: md };
          } catch (e) {
            console.error('[education] failed to load guide md:', e);
          }
        }
        const bodies = {
          'getting-started': {
            title: 'Getting Started with Privileged AI',
            body_md: '# Welcome to Retained.Legal\n\nYour AI workspace is protected by attorney-client privilege.\n\n- Sign in securely (Google OAuth).\n- Complete onboarding (TOS, Disclaimers, Texas-only).\n- Access member-only Legal Education.'
          },
          'texas-disclosures': {
            title: 'Texas-Specific Disclosures',
            body_md: 'This content is optimized for Texas residents and businesses.\n\n> Always confirm jurisdictional applicability.'
          },
          'thinking-like-a-lawyer': {
            title: 'Thinking Like a Lawyer',
            body_md: '# Thinking Like a Lawyer\n\nComing soon. This section will cover analytical frameworks, issue spotting, and structured reasoning.'
          },
          'understanding-contracts': {
            title: 'Understanding Contracts',
            body_md: '# Understanding Contracts\n\nComing soon. This section will explain key clauses, negotiations, and risk allocation.'
          },
          'using-this-site': {
            title: 'Using this Site',
            body_md: '# Using this Site\n\nComing soon. This section will provide tips for getting the most out of Retained.Legal.'
          }
        };
        if (!data) data = bodies[topic.id] || { title: topic.title || topic.id, body_md: 'Content not found.' };
      } else {
        try {
          const res = await Auth.fetchWithAuth(`${base}/content/education/${encodeURIComponent(topic.id)}`, { redirectOnAuthFail: false });
          if (res.status === 401 || res.status === 403) {
            const bodies = {
              'getting-started': {
                title: 'Getting Started with Privileged AI',
                body_md: '# Welcome to Retained.Legal\n\nYour AI workspace is protected by attorney-client privilege.\n\n- Sign in securely (Google OAuth).\n- Complete onboarding (TOS, Disclaimers, Texas-only).\n- Access member-only Legal Education.'
              },
              'texas-disclosures': {
                title: 'Texas-Specific Disclosures',
                body_md: 'This content is optimized for Texas residents and businesses.\n\n> Always confirm jurisdictional applicability.'
              }
            };
            data = bodies[topic.id] || { title: topic.title || topic.id, body_md: 'Content not available (dev fallback).' };
          } else if (!res.ok) {
            throw new Error(await res.text());
          } else {
            data = await res.json();
          }
        } catch (err) {
          console.error(err);
          const bodies = {
            'getting-started': {
              title: 'Getting Started with Privileged AI',
              body_md: '# Welcome to Retained.Legal\n\nYour AI workspace is protected by attorney-client privilege.\n\n- Sign in securely (Google OAuth).\n- Complete onboarding (TOS, Disclaimers, Texas-only).\n- Access member-only Legal Education.'
            },
            'texas-disclosures': {
              title: 'Texas-Specific Disclosures',
              body_md: 'This content is optimized for Texas residents and businesses.\n\n> Always confirm jurisdictional applicability.'
            }
          };
          data = bodies[topic.id] || { title: topic.title || topic.id, body_md: 'Content not available.' };
        }
      }
      const md = data.body_md || '';
      const html = (window.marked?.parse ? window.marked.parse(md) : window.marked(md));
      const safe = window.DOMPurify ? window.DOMPurify.sanitize(html) : html;
      els.content.innerHTML = `
        <header>
          <h1>${data.title || topic.title || topic.id}</h1>
        </header>
        <div class="edu-article">${safe}</div>
      `;
      els.content.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      buildTOC();
      setupContentLinkRouting();
    }

    function updatePrevNext() {
      if (els.prevBtn) els.prevBtn.disabled = state.currentIndex <= 0;
      if (els.nextBtn) els.nextBtn.disabled = state.currentIndex >= state.topics.length - 1;
    }

    function navigateToTopic(id, opts = {}) {
      const idx = state.topics.findIndex(t => t.id === id);
      if (idx === -1) return;
      state.currentIndex = idx;
      const doPush = opts.push !== false;
      if (doPush) {
        const url = new URL(window.location.href);
        url.searchParams.set('topic', id);
        history.pushState({ topic: id }, '', url.toString());
      }
      updateActiveTopicLink(id);
      loadArticle(state.topics[idx]).then(updatePrevNext);
    }

    function setupContentLinkRouting() {
      if (linkRoutingAttached || !els.content) return;
      linkRoutingAttached = true;
      els.content.addEventListener('click', (e) => {
        const a = e.target.closest('a');
        if (!a) return;
        const href = a.getAttribute('href') || '';
        if (!href) return;
        if (href.startsWith('#')) {
          e.preventDefault();
          scrollToSection(href.replace('#', ''));
        }
      });
    }

    function clearHighlights(root) {
      root?.querySelectorAll('mark.docs-mark').forEach(mark => {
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
          const tag = n.parentElement.tagName.toLowerCase();
          if (["script","style","nav"].includes(tag)) return NodeFilter.FILTER_REJECT;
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
        let i = 0; let idx;
        while ((idx = lower.indexOf(needle, i)) !== -1) {
          if (idx > i) frag.appendChild(document.createTextNode(value.slice(i, idx)));
          const mark = document.createElement('mark');
          mark.className = 'docs-mark';
          mark.textContent = value.slice(idx, idx + term.length);
          frag.appendChild(mark);
          count++;
          i = idx + term.length;
        }
        if (i < value.length) frag.appendChild(document.createTextNode(value.slice(i)));
        node.replaceWith(frag);
      });
      return count;
    }
    function runSearch() {
      if (!els.content) return;
      const q = (els.searchInput?.value || '').trim();
      clearHighlights(els.content);
      if (els.searchCount) els.searchCount.textContent = '';
      if (!q) return;
      const count = highlightTerm(els.content, q);
      if (els.searchCount) els.searchCount.textContent = count ? `${count} match${count === 1 ? '' : 'es'}` : 'No matches';
      const first = els.content.querySelector('mark.docs-mark');
      if (first) {
        const rect = first.getBoundingClientRect();
        const absoluteY = window.pageYOffset + rect.top;
        const offset = getHeaderOffset();
        window.scrollTo({ top: absoluteY - offset, behavior: 'smooth' });
      }
    }
    els.searchBtn?.addEventListener('click', runSearch);
    els.searchInput?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runSearch(); } });
    els.prevBtn?.addEventListener('click', () => { if (state.currentIndex > 0) navigateToTopic(state.topics[state.currentIndex - 1].id); });
    els.nextBtn?.addEventListener('click', () => { if (state.currentIndex < state.topics.length - 1) navigateToTopic(state.topics[state.currentIndex + 1].id); });
    window.addEventListener('popstate', (e) => {
      const id = (e.state && e.state.topic) || getInitialTopicId();
      if (!id) return;
      const idx = state.topics.findIndex(t => t.id === id);
      if (idx === -1) return;
      state.currentIndex = idx;
      updateActiveTopicLink(id);
      loadArticle(state.topics[idx]).then(updatePrevNext);
    });
    loadTopicsList();
  });
})();
