(() => {
  'use strict';

  function setActiveToc(targetId) {
    document.querySelectorAll('.doc-toc-item').forEach((item) => {
      const active = item.getAttribute('data-doc-target') === targetId;
      item.classList.toggle('is-active', active);
      if (active) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
    });
  }

  function initTocHighlight() {
    const items = Array.from(document.querySelectorAll('.doc-toc-item'));
    if (!items.length) return;

    const sections = items
      .map((item) => document.getElementById(item.getAttribute('data-doc-target') || ''))
      .filter(Boolean);
    if (!sections.length) return;

    setActiveToc(sections[0].id);

    let ticking = false;
    const updateActive = () => {
      ticking = false;
      const atBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 4;
      if (atBottom) {
        setActiveToc(sections[sections.length - 1].id);
        return;
      }
      let active = sections[0];
      sections.forEach((section) => {
        if (section.getBoundingClientRect().top <= 150) active = section;
      });
      setActiveToc(active.id);
    };
    window.addEventListener(
      'scroll',
      () => {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(updateActive);
        }
      },
      { passive: true }
    );
    window.addEventListener('resize', updateActive);

    items.forEach((item) => {
      item.addEventListener('click', () => {
        const targetId = item.getAttribute('data-doc-target') || '';
        const target = document.getElementById(targetId);
        if (!target) return;
        setActiveToc(targetId);
        target.scrollIntoView({ block: 'start' });
        if (window.location.hash !== `#${targetId}`) {
          window.history.replaceState(null, '', `#${targetId}`);
        }
        if (window.innerWidth <= 960) {
          const details = document.querySelector('.doc-toc-details');
          if (details) details.open = false;
        }
      });
    });
  }

  function initVersionSwitcher() {
    const buttons = Array.from(
      document.querySelectorAll('[data-action="switch-doc-version"]')
    );
    const panels = Array.from(document.querySelectorAll('[data-version-panel]'));
    if (!buttons.length || !panels.length) return;

    buttons.forEach((button) => {
      button.addEventListener('click', () => {
        const version = button.getAttribute('data-version');
        buttons.forEach((item) => {
          const active = item === button;
          item.classList.toggle('is-active', active);
          item.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        panels.forEach((panel) => {
          panel.hidden = panel.getAttribute('data-version-panel') !== version;
        });
      });
    });
  }

  function initFlowchartDialog() {
    const dialog = document.getElementById('doc-flowchart-dialog');
    if (!dialog) return;

    const open = () => {
      if (typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    };

    const close = () => {
      if (typeof dialog.close === 'function') {
        if (dialog.open) dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
    };

    document.querySelectorAll('[data-action="open-flowchart"]').forEach((button) => {
      button.addEventListener('click', open);
    });
    document.querySelectorAll('[data-action="close-flowchart"]').forEach((button) => {
      button.addEventListener('click', close);
    });
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) close();
    });
  }

  function initDocDetails() {
    const details = Array.from(document.querySelectorAll('details.doc-detail'));
    const toggle = document.getElementById('doc-detail-toggle');
    if (!details.length || !toggle) return;

    let printOpenState = null;

    const syncToggle = () => {
      const allOpen = details.every((item) => item.open);
      toggle.textContent = allOpen
        ? '收起测试 / 技术细节'
        : '展开测试 / 技术细节';
      toggle.setAttribute('aria-expanded', allOpen ? 'true' : 'false');
    };

    toggle.addEventListener('click', () => {
      const shouldOpen = !details.every((item) => item.open);
      details.forEach((item) => {
        item.open = shouldOpen;
      });
      syncToggle();
    });

    details.forEach((item) => {
      item.addEventListener('toggle', syncToggle);
    });

    window.addEventListener('beforeprint', () => {
      if (printOpenState) return;
      printOpenState = details.map((item) => item.open);
      details.forEach((item) => {
        item.open = true;
      });
    });

    window.addEventListener('afterprint', () => {
      if (!printOpenState) return;
      details.forEach((item, index) => {
        item.open = Boolean(printOpenState[index]);
      });
      printOpenState = null;
      syncToggle();
    });

    syncToggle();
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
    const tocDetails = document.querySelector('.doc-toc-details');
    if (tocDetails && window.innerWidth <= 960) tocDetails.open = false;

    initVersionSwitcher();
    initTocHighlight();
    initFlowchartDialog();
    initDocDetails();

    const printButton = document.getElementById('doc-print-btn');
    if (printButton) printButton.addEventListener('click', () => window.print());

    const copyButton = document.getElementById('doc-copy-btn');
    if (copyButton) copyButton.addEventListener('click', copyPageLink);
  });
})();
