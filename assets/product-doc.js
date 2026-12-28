(() => {
  'use strict';

  function initTocHighlight() {
    const links = Array.from(document.querySelectorAll('.doc-toc-link'));
    if (links.length === 0) return;

    const sections = links
      .map((link) => {
        const id = decodeURIComponent(link.getAttribute('href').slice(1));
        const element = document.getElementById(id);
        return element ? { id, element, links: [] } : null;
      })
      .filter(Boolean);

    links.forEach((link) => {
      const id = decodeURIComponent(link.getAttribute('href').slice(1));
      const target = sections.find((section) => section.id === id);
      if (target) target.links.push(link);
    });

    const setActive = (id) => {
      links.forEach((link) => link.classList.remove('is-active'));
      const current = sections.find((section) => section.id === id);
      if (current) current.links.forEach((link) => link.classList.add('is-active'));
    };

    if ('IntersectionObserver' in window) {
      const visible = new Map();
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            visible.set(entry.target.id, entry.isIntersecting);
          });
          const active = sections.find((section) => visible.get(section.id));
          if (active) setActive(active.id);
        },
        { rootMargin: '-84px 0px -68% 0px', threshold: [0, 1] }
      );
      sections.forEach((section) => observer.observe(section.element));
      return;
    }

    window.addEventListener(
      'scroll',
      () => {
        let active = sections[0];
        sections.forEach((section) => {
          if (section.element.getBoundingClientRect().top <= 96) active = section;
        });
        if (active) setActive(active.id);
      },
      { passive: true }
    );
  }

  function closeMobileToc() {
    const details = document.querySelector('.doc-mobile-toc');
    if (details) details.open = false;
  }

  function showToast(message) {
    const existing = document.querySelector('.doc-toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.className = 'doc-toast';
    toast.setAttribute('role', 'status');
    toast.textContent = message;
    document.body.append(toast);
    window.setTimeout(() => toast.remove(), 2200);
  }

  async function copyPageLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('评审链接已复制');
    } catch (error) {
      showToast('复制失败，请从浏览器地址栏复制链接');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initTocHighlight();

    document.querySelectorAll('.doc-mobile-toc a').forEach((link) => {
      link.addEventListener('click', closeMobileToc);
    });

    const printBtn = document.getElementById('doc-print-btn');
    if (printBtn) printBtn.addEventListener('click', () => window.print());

    const copyBtn = document.getElementById('doc-copy-btn');
    if (copyBtn) copyBtn.addEventListener('click', copyPageLink);
  });
})();
