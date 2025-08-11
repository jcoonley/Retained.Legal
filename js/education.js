// Gated Legal Education page logic
// Requires Auth (js/auth.js), Marked, and DOMPurify

(function() {
  document.addEventListener('DOMContentLoaded', () => {
    if (!window.Auth) {
      console.error('Auth module not found');
      return;
    }

    if (!Auth.requireAuth()) return;

    const listEl = document.getElementById('articlesList');
    const listEmpty = document.getElementById('listEmpty');
    const categorySelect = document.getElementById('categorySelect');
    const articleTitle = document.getElementById('articleTitle');
    const articleBody = document.getElementById('articleBody');
    const articleLoading = document.getElementById('articleLoading');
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
            return window.location.replace('onboarding.html');
          }
          return;
        }
        const meRes = await Auth.fetchWithAuth(`${base}/user/me`);
        if (meRes.status === 401 || meRes.status === 403) {
          return window.location.replace('signin.html');
        }
        if (meRes.ok) {
          const data = await meRes.json();
          const legal = data?.legal || {};
          if (!legal.accepted_tos_at || !legal.accepted_disclaimers_at || !legal.texas_only_confirmed_at) {
            return window.location.replace('onboarding.html');
          }
        }
      } catch (e) {
        // Network error fallback: treat like dev-mode gating
        try {
          const local = JSON.parse(localStorage.getItem('rl_legal') || 'null');
          if (!local || !local.acceptedTos || !local.acceptedDisclaimers || !local.texasOnlyConfirmed) {
            return window.location.replace('onboarding.html');
          }
        } catch (_) {}
      }
    })();

    async function loadList() {
      if (!listEl) return;
      const base = Auth.getBackendBase();
      if (!base) {
        // Dev mode: mocked list
        const items = [
          { slug: 'getting-started', title: 'Getting Started with Privileged AI' },
          { slug: 'texas-disclosures', title: 'Texas-Specific Disclosures' }
        ];
        renderList(items);
        return;
      }
      const category = categorySelect?.value || '';
      const url = new URL(`${base}/content/education`);
      if (category) url.searchParams.set('category', category);
      try {
        listEl.innerHTML = '<li style="padding: .75rem; color:#666;">Loading…</li>';
        listEmpty.style.display = 'none';
        const res = await Auth.fetchWithAuth(url.toString());
        if (!res.ok) throw new Error(await res.text());
        const items = await res.json();
        renderList(items || []);
      } catch (err) {
        console.error(err);
        // Fallback to mock list on network failure
        const items = [
          { slug: 'getting-started', title: 'Getting Started with Privileged AI' },
          { slug: 'texas-disclosures', title: 'Texas-Specific Disclosures' }
        ];
        renderList(items);
      }
    }

    function renderEmpty(msg) {
      listEl.innerHTML = '';
      listEmpty.textContent = msg || 'No articles available.';
      listEmpty.style.display = 'block';
    }

    function renderList(items) {
      if (!items.length) return renderEmpty('No articles available.');
      listEl.innerHTML = '';
      listEmpty.style.display = 'none';
      items.forEach((it) => {
        const li = document.createElement('li');
        li.style.marginBottom = '.5rem';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn--outline btn--full';
        btn.style.textAlign = 'left';
        btn.dataset.slug = it.slug;
        btn.textContent = it.title || it.slug;
        btn.addEventListener('click', () => loadArticle(it.slug));
        li.appendChild(btn);
        listEl.appendChild(li);
      });
    }

    async function loadArticle(slug) {
      if (!slug) return;
      const base = Auth.getBackendBase();
      if (!base) {
        // Dev mode: mocked article bodies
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
        const data = bodies[slug] || { title: slug, body_md: 'Content not found.' };
        articleTitle.textContent = data.title || slug;
        const html = (window.marked?.parse ? window.marked.parse(data.body_md) : window.marked(data.body_md));
        articleBody.innerHTML = window.DOMPurify ? window.DOMPurify.sanitize(html) : html;
        return;
      }
      try {
        articleLoading.style.display = 'block';
        articleTitle.textContent = 'Loading…';
        articleBody.innerHTML = '';
        const res = await Auth.fetchWithAuth(`${base}/content/education/${encodeURIComponent(slug)}`);
        if (!res.ok) throw new Error(await res.text());
        const data = await res.json();
        articleTitle.textContent = data.title || slug;
        const md = data.body_md || '';
        const html = (window.marked?.parse ? window.marked.parse(md) : window.marked(md));
        articleBody.innerHTML = window.DOMPurify ? window.DOMPurify.sanitize(html) : html;
      } catch (err) {
        console.error(err);
        // Fallback to mocked article bodies on network failure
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
        const data = bodies[slug] || { title: slug, body_md: 'Content not found.' };
        articleTitle.textContent = data.title || slug;
        const html = (window.marked?.parse ? window.marked.parse(data.body_md) : window.marked(data.body_md));
        articleBody.innerHTML = window.DOMPurify ? window.DOMPurify.sanitize(html) : html;
      } finally {
        articleLoading.style.display = 'none';
      }
    }

    if (categorySelect) categorySelect.addEventListener('change', loadList);
    loadList();
  });
})();
