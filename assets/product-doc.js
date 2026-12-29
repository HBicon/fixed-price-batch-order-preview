(() => {
  'use strict';

  const VIEW_CONFIG = {
    all: {
      label: '全部内容',
      path: '01 → 02 → 03 → 04 → 05 → 06 → 07 → 08 → 09 → 10 → 11 → 12',
      order: ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'],
      recommended: new Set(),
      open: new Set(),
    },
    business: {
      label: '业务管理',
      path: '01 → 02 → 04 → 05 → 10 → 12',
      order: ['01', '02', '04', '05', '10', '12', '03', '06', '07', '08', '09', '11'],
      recommended: new Set(['01', '02', '04', '05', '10', '12']),
      open: new Set(),
    },
    ops: {
      label: '产品运营',
      path: '03 → 04 → 05 → 08 → 09 → 10 → 06',
      order: ['03', '04', '05', '08', '09', '10', '06', '01', '02', '07', '11', '12'],
      recommended: new Set(['03', '04', '05', '08', '09', '10', '06']),
      open: new Set(),
    },
    test: {
      label: '测试验收',
      path: '12 → 05 → 04 → 10 → 06',
      order: ['12', '05', '04', '10', '06', '01', '02', '03', '07', '08', '09', '11'],
      recommended: new Set(['12', '05', '04', '10', '06']),
      open: new Set(['test']),
    },
    tech: {
      label: '技术架构',
      path: '06 → 09 → 10 → 11 → 05 → 12',
      order: ['06', '09', '10', '11', '05', '12', '01', '02', '03', '04', '07', '08'],
      recommended: new Set(['06', '09', '10', '11', '05', '12']),
      open: new Set(),
    },
  };

  const PREFIX_LABELS = {
    UC: '业务用例',
    FLOW: '业务流程',
    BR: '产品规则',
    FR: '功能需求',
    AC: '验收标准',
    EX: '规则示例',
    TECH: '技术文档',
    Q: '待确认项',
    CHG: '后续迭代',
  };

  const PREFIX_ORDER = ['UC', 'FLOW', 'BR', 'FR', 'AC', 'EX', 'TECH', 'Q', 'CHG'];
  const TOKEN_SOURCE = '(?:UC|FLOW|BR|FR|AC|EX|TECH|Q|CHG)-\\d{2}';
  const RANGE_SOURCE =
    '\\b(UC|FLOW|BR|FR|AC|EX|TECH|Q|CHG)-(\\d{2})\\s*[–—~至]\\s*\\1-(\\d{2})\\b';
  const MAX_DIRECT_RELATION_FANOUT = 12;
  const DEFAULT_VIEW = document.body.dataset.defaultView || 'business';

  const state = {
    view: VIEW_CONFIG[DEFAULT_VIEW] ? DEFAULT_VIEW : 'all',
    trace: false,
    activeTraceId: '',
    activeChapter: '',
    hashTrackingEnabled: false,
  };

  let traceIndex = {
    tokensById: new Map(),
    occurrences: new Map(),
    relations: new Map(),
  };

  function extractIds(text) {
    const ids = new Set();
    if (!text) return ids;
    const tokenRegex = new RegExp(`\\b${TOKEN_SOURCE}\\b`, 'g');
    let match;
    while ((match = tokenRegex.exec(text))) ids.add(match[0]);
    const rangeRegex = new RegExp(RANGE_SOURCE, 'g');
    while ((match = rangeRegex.exec(text))) {
      const prefix = match[1];
      const start = Number(match[2]);
      const end = Number(match[3]);
      if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
      if (end < start || end - start > 50) continue;
      for (let value = start; value <= end; value += 1) {
        ids.add(`${prefix}-${String(value).padStart(2, '0')}`);
      }
    }
    return ids;
  }

  function tokenParts(id) {
    const [prefix, number] = String(id || '').split('-');
    return { prefix: prefix || '', number: Number(number || 0) };
  }

  function sortIds(ids) {
    return Array.from(ids).sort((left, right) => {
      const a = tokenParts(left);
      const b = tokenParts(right);
      const prefixDiff =
        PREFIX_ORDER.indexOf(a.prefix) - PREFIX_ORDER.indexOf(b.prefix);
      if (prefixDiff !== 0) return prefixDiff;
      return a.number - b.number;
    });
  }

  function compactText(text) {
    return String(text || '').replace(/\s+/g, ' ').trim();
  }

  function contextText(element) {
    if (!element) return '';
    const rendered = element.innerText || '';
    return rendered.trim() ? rendered : element.textContent || '';
  }

  function setActiveToc(targetId) {
    document.querySelectorAll('.doc-toc-item').forEach((item) => {
      const active = item.getAttribute('data-doc-target') === targetId;
      item.classList.toggle('is-active', active);
      if (active) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
    });
  }

  function syncUrl(hashOverride) {
    const params = new URLSearchParams(window.location.search);
    params.set('view', state.view);
    if (state.trace) params.set('trace', '1');
    else params.delete('trace');

    let hash = '';
    if (typeof hashOverride === 'string') {
      hash = hashOverride;
    } else if (window.location.hash) {
      hash = window.location.hash;
    } else if (state.activeChapter) {
      hash = `#${state.activeChapter}`;
    }

    const query = params.toString();
    const nextUrl = `${window.location.pathname}${query ? `?${query}` : ''}${hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl === currentUrl) return;
    try {
      window.history.replaceState(null, '', nextUrl);
    } catch (_error) {
      // 本地 file:// 打开时若历史 API 受限，视图与追溯仍可正常使用。
    }
  }

  function parseUrlState() {
    const params = new URLSearchParams(window.location.search);
    const requestedView = params.get('view');
    const view =
      requestedView && VIEW_CONFIG[requestedView]
        ? requestedView
        : VIEW_CONFIG[DEFAULT_VIEW]
          ? DEFAULT_VIEW
          : 'all';
    const hashTarget = window.location.hash
      ? window.location.hash.slice(1)
      : '';
    return {
      view,
      trace: params.get('trace') === '1',
      hashTarget,
    };
  }

  function reorderToc(view) {
    const list = document.querySelector('.doc-toc-list');
    if (!list) return;
    const items = Array.from(list.querySelectorAll('.doc-toc-item'));
    const byNumber = new Map(
      items.map((item) => [item.getAttribute('data-doc-number') || '', item])
    );
    const config = VIEW_CONFIG[view];
    const order = config ? config.order : [];
    const remaining = items
      .map((item) => item.getAttribute('data-doc-number') || '')
      .filter((number) => !order.includes(number));

    [...order, ...remaining].forEach((number) => {
      const item = byNumber.get(number);
      if (!item) return;
      const recommended = Boolean(config && config.recommended.has(number));
      item.classList.toggle('is-recommended', recommended);
      item.classList.toggle('is-secondary', Boolean(config) && !recommended);
      list.appendChild(item);
    });
  }

  function syncDetailToggle() {
    const details = Array.from(document.querySelectorAll('details.doc-detail'));
    const toggle = document.getElementById('doc-detail-toggle');
    if (!details.length || !toggle) return;
    const allOpen = details.every((item) => item.open);
    toggle.textContent = allOpen ? '收起测试详情' : '展开测试详情';
    toggle.setAttribute('aria-expanded', allOpen ? 'true' : 'false');
  }

  function applyView(view, options = {}) {
    const config = VIEW_CONFIG[view] ? view : 'all';
    const resolved = VIEW_CONFIG[config];
    state.view = config;
    document.body.dataset.docView = config;

    document.querySelectorAll('.doc-view-btn').forEach((button) => {
      const active = button.getAttribute('data-doc-view') === config;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    const path = document.getElementById('doc-view-path');
    if (path) path.textContent = `推荐路径：${resolved.path}`;

    reorderToc(config);

    document.querySelectorAll('.doc-section').forEach((section) => {
      const number =
        section.getAttribute('data-doc-chapter') ||
        (section.id || '').replace(/^chapter-/, '');
      section.classList.toggle(
        'is-view-recommended',
        resolved.recommended.has(number)
      );
    });

    document.querySelectorAll('details.doc-detail').forEach((detail) => {
      const audience = detail.getAttribute('data-audience') || '';
      detail.open = resolved.open.has(audience);
    });
    syncDetailToggle();

    if (options.sync !== false) syncUrl();
  }

  function initViewControls() {
    const tabGroup = document.querySelector('.doc-view-tabs');
    if (!tabGroup) return;

    tabGroup.addEventListener('click', (event) => {
      const button = event.target.closest('.doc-view-btn');
      if (!button) return;
      applyView(button.getAttribute('data-doc-view') || 'all');
    });

    tabGroup.addEventListener('keydown', (event) => {
      const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
      if (!keys.includes(event.key)) return;
      const buttons = Array.from(tabGroup.querySelectorAll('.doc-view-btn'));
      if (!buttons.length) return;
      const current = buttons.indexOf(document.activeElement);
      let next = current;
      if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = buttons.length - 1;
      else if (event.key === 'ArrowRight') next = (current + 1) % buttons.length;
      else next = (current - 1 + buttons.length) % buttons.length;
      event.preventDefault();
      buttons[next].focus();
      buttons[next].click();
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

    toggle.addEventListener('click', () => {
      const shouldOpen = !details.every((item) => item.open);
      details.forEach((item) => {
        item.open = shouldOpen;
      });
      syncDetailToggle();
    });

    details.forEach((item) => {
      item.addEventListener('toggle', syncDetailToggle);
    });

    window.addEventListener('beforeprint', () => {
      if (printOpenState) return;
      printOpenState = details.map((item) => item.open);
      details.forEach((item) => {
        item.open = true;
      });
      syncDetailToggle();
    });

    window.addEventListener('afterprint', () => {
      if (!printOpenState) return;
      details.forEach((item, index) => {
        item.open = Boolean(printOpenState[index]);
      });
      printOpenState = null;
      syncDetailToggle();
    });

    syncDetailToggle();
  }

  function initTocHighlight() {
    const sections = Array.from(document.querySelectorAll('.doc-section'));
    const items = Array.from(document.querySelectorAll('.doc-toc-item'));
    if (!sections.length || !items.length) return;

    const updateActive = () => {
      const atBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 4;
      const rootPadding =
        Number.parseFloat(
          getComputedStyle(document.documentElement).scrollPaddingTop
        ) || 0;
      const sectionMargin = sections[0]
        ? Number.parseFloat(getComputedStyle(sections[0]).scrollMarginTop) || 0
        : 0;
      const activeThreshold = Math.max(165, rootPadding + sectionMargin + 12);
      let active = sections[0];
      if (atBottom) {
        active = sections[sections.length - 1];
      } else {
        sections.forEach((section) => {
          if (section.getBoundingClientRect().top <= activeThreshold) {
            active = section;
          }
        });
      }
      setActiveToc(active.id);
      if (active.id !== state.activeChapter) {
        state.activeChapter = active.id;
        if (state.hashTrackingEnabled) syncUrl(`#${active.id}`);
      }
    };

    let ticking = false;
    window.addEventListener(
      'scroll',
      () => {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(() => {
          ticking = false;
          updateActive();
        });
      },
      { passive: true }
    );
    window.addEventListener('resize', updateActive);

    items.forEach((item) => {
      item.addEventListener('click', () => {
        const targetId = item.getAttribute('data-doc-target') || '';
        const target = document.getElementById(targetId);
        if (!target) return;
        state.activeChapter = targetId;
        setActiveToc(targetId);
        target.scrollIntoView({ block: 'start' });
        syncUrl(`#${targetId}`);
        if (window.innerWidth <= 960) {
          const details = document.querySelector('.doc-toc-details');
          if (details) details.open = false;
        }
      });
    });

    setActiveToc(state.activeChapter || sections[0].id);
  }

  function hasToken(text) {
    return new RegExp(`\\b${TOKEN_SOURCE}\\b`).test(text);
  }

  function wrapTraceTokens() {
    const root = document.querySelector('.doc-article');
    if (!root) return;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !hasToken(node.nodeValue)) {
          return NodeFilter.FILTER_REJECT;
        }
        const parent = node.parentElement;
        if (
          !parent ||
          parent.closest(
            'button, script, style, textarea, input, select, option, .trace-token, .doc-footer'
          )
        ) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });

    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);

    const splitRegex = new RegExp(`\\b(${TOKEN_SOURCE})\\b`, 'g');
    textNodes.forEach((node) => {
      const text = node.nodeValue || '';
      const fragment = document.createDocumentFragment();
      let cursor = 0;
      let match;
      splitRegex.lastIndex = 0;
      while ((match = splitRegex.exec(text))) {
        if (match.index > cursor) {
          fragment.append(document.createTextNode(text.slice(cursor, match.index)));
        }
        const token = document.createElement('span');
        const prefix = match[1].split('-')[0];
        token.className = `trace-token trace-prefix-${prefix}`;
        token.dataset.traceId = match[1];
        token.textContent = match[1];
        fragment.append(token);
        cursor = match.index + match[0].length;
      }
      if (cursor < text.length) {
        fragment.append(document.createTextNode(text.slice(cursor)));
      }
      if (node.parentNode) node.parentNode.replaceChild(fragment, node);
    });
  }

  function getOccurrenceBlock(token) {
    return (
      token.closest(
        'tr, li, p, .doc-state-flow, .doc-callout, .doc-audit-grid > div, h3, h4'
      ) || token
    );
  }

  function buildSnippet(block) {
    let text = block ? contextText(block) : '';
    if (block && block.matches('h4') && /^EX-\d{2}\b/.test(compactText(text))) {
      const next = block.nextElementSibling;
      if (next && next.matches('ul, ol, p, .doc-table-wrap')) {
        text += ` ${contextText(next)}`;
      }
    }
    const compact = compactText(text);
    if (compact.length <= 96) return compact;
    return `${compact.slice(0, 95)}…`;
  }

  function sectionInfo(section) {
    const number =
      section.getAttribute('data-doc-chapter') ||
      (section.id || '').replace(/^chapter-/, '');
    const titleNode = section.querySelector('.doc-section-title h2');
    const title = titleNode ? compactText(titleNode.textContent) : '';
    return {
      id: section.id,
      number,
      label: compactText(`${number} ${title}`),
    };
  }

  function buildTraceIndex() {
    const root = document.querySelector('.doc-article');
    const index = {
      tokensById: new Map(),
      occurrences: new Map(),
      relations: new Map(),
    };
    if (!root) return index;

    const sections = Array.from(root.querySelectorAll('.doc-section'));
    const infoBySection = new Map(
      sections.map((section) => [section, sectionInfo(section)])
    );

    const contexts = [];
    sections.forEach((section) => {
      const info = infoBySection.get(section);
      const addContext = (element, text) => {
        const ids = extractIds(text);
        if (!ids.size) return;
        if (ids.size > MAX_DIRECT_RELATION_FANOUT) return;
        contexts.push({
          element,
          chapterId: info.id,
          chapterLabel: info.label,
          ids,
        });
      };

      section
        .querySelectorAll(
          'tr, li, p, .doc-state-flow, .doc-callout, .doc-audit-grid > div'
        )
        .forEach((element) => addContext(element, contextText(element)));

      section.querySelectorAll('h4').forEach((heading) => {
        if (!/^EX-\d{2}\b/.test(compactText(heading.textContent))) return;
        let text = contextText(heading);
        const next = heading.nextElementSibling;
        if (next && next.matches('ul, ol, p, .doc-table-wrap')) {
          text += ` ${contextText(next)}`;
        }
        addContext(heading, text);
      });
    });

    contexts.forEach((context) => {
      const ids = Array.from(context.ids);
      ids.forEach((id) => {
        if (!index.relations.has(id)) index.relations.set(id, new Set());
        const related = index.relations.get(id);
        ids.forEach((other) => {
          if (other !== id) related.add(other);
        });
      });
    });

    const seenByBlock = new Map();
    root.querySelectorAll('.trace-token').forEach((token) => {
      const id = token.dataset.traceId || '';
      if (!id) return;
      if (!index.tokensById.has(id)) index.tokensById.set(id, []);
      index.tokensById.get(id).push(token);

      const section = token.closest('.doc-section');
      const info = section
        ? infoBySection.get(section)
        : { id: '', label: '封面与版本' };
      const block = getOccurrenceBlock(token);
      if (!seenByBlock.has(id)) seenByBlock.set(id, new Set());
      const blocks = seenByBlock.get(id);
      if (blocks.has(block)) return;
      blocks.add(block);

      if (!index.occurrences.has(id)) index.occurrences.set(id, []);
      index.occurrences.get(id).push({
        el: token,
        block,
        chapterId: info.id,
        chapterLabel: info.label || '文档正文',
        snippet: buildSnippet(block),
      });
    });

    return index;
  }

  function updateTraceTokenAccessibility() {
    document.querySelectorAll('.trace-token').forEach((token) => {
      const id = token.dataset.traceId || '';
      if (state.trace) {
        token.setAttribute('role', 'button');
        token.setAttribute('tabindex', '0');
        token.setAttribute('aria-label', `查看 ${id} 的追溯关系`);
      } else {
        token.removeAttribute('role');
        token.removeAttribute('tabindex');
        token.removeAttribute('aria-label');
      }
    });
  }

  function clearTraceSelection() {
    document.querySelectorAll('.trace-token.is-trace-current').forEach((token) => {
      token.classList.remove('is-trace-current');
    });
  }

  function selectTraceId(id, tokenElement, options = {}) {
    if (!id) return;
    state.activeTraceId = id;
    clearTraceSelection();
    const tokens = traceIndex.tokensById.get(id) || [];
    tokens.forEach((token) => token.classList.add('is-trace-current'));
    renderTracePanel(id);

    const chapter =
      tokenElement && tokenElement.closest
        ? tokenElement.closest('.doc-section')
        : null;
    if (chapter) {
      state.activeChapter = chapter.id;
      setActiveToc(chapter.id);
      if (options.syncUrl !== false) syncUrl(`#${chapter.id}`);
    }
  }

  function createTraceButton(id, occurrenceIndex) {
    const prefix = tokenParts(id).prefix;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'doc-trace-chip';
    button.dataset.traceJump = id;
    button.dataset.prefix = prefix;
    if (occurrenceIndex !== undefined) {
      button.dataset.traceOccurrence = String(occurrenceIndex);
    }
    button.textContent = id;
    return button;
  }

  function renderTracePanel(id) {
    const summary = document.getElementById('doc-trace-summary');
    const current = document.getElementById('doc-trace-current');
    const relationContainer = document.getElementById('doc-trace-relations');
    const occurrenceContainer = document.getElementById('doc-trace-occurrences');
    if (!current || !relationContainer || !occurrenceContainer) return;

    const prefix = tokenParts(id).prefix;
    const relations = sortIds(traceIndex.relations.get(id) || []);
    const occurrences = traceIndex.occurrences.get(id) || [];

    if (summary) {
      summary.textContent = `当前 ${id} · ${relations.length} 个直接关联 · ${occurrences.length} 处出现。点击关联项可定位正文；所有规则、示例、验收和待确认项保持可见。`;
    }

    current.replaceChildren();
    const currentLabel = document.createElement('span');
    currentLabel.textContent = '当前节点';
    const currentValue = document.createElement('strong');
    currentValue.textContent = `${id} · ${PREFIX_LABELS[prefix] || '文档编号'}`;
    current.append(currentLabel, currentValue);

    relationContainer.replaceChildren();
    if (!relations.length) {
      const empty = document.createElement('span');
      empty.className = 'doc-trace-empty';
      empty.textContent = '暂无其他直接关联编号，可在下方查看全部出现位置。';
      relationContainer.append(empty);
    } else {
      relations.forEach((relationId) => {
        relationContainer.append(createTraceButton(relationId));
      });
    }

    occurrenceContainer.replaceChildren();
    if (!occurrences.length) {
      const empty = document.createElement('li');
      empty.className = 'doc-trace-empty';
      empty.textContent = '正文中暂无该编号的出现位置。';
      occurrenceContainer.append(empty);
      return;
    }

    occurrences.forEach((occurrence, occurrenceIndex) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'doc-trace-occurrence';
      button.dataset.traceJump = id;
      button.dataset.traceOccurrence = String(occurrenceIndex);

      const chapter = document.createElement('span');
      chapter.className = 'doc-trace-occurrence-chapter';
      chapter.textContent = occurrence.chapterLabel || '文档正文';

      const text = document.createElement('span');
      text.className = 'doc-trace-occurrence-text';
      text.textContent = occurrence.snippet || id;

      button.append(chapter, text);
      item.append(button);
      occurrenceContainer.append(item);
    });
  }

  function revealAncestorDetails(element) {
    let details = element.closest('details');
    while (details) {
      details.open = true;
      const parent = details.parentElement;
      details = parent ? parent.closest('details') : null;
    }
    syncDetailToggle();
  }

  function jumpToTraceId(id, occurrenceIndex) {
    if (!state.trace) setTraceEnabled(true, false);
    const occurrences = traceIndex.occurrences.get(id) || [];
    const parsedIndex = Number.isInteger(occurrenceIndex)
      ? occurrenceIndex
      : 0;
    const occurrence = occurrences[parsedIndex] || occurrences[0];
    if (!occurrence) return;

    revealAncestorDetails(occurrence.el);
    const target = occurrence.block || occurrence.el;
    const chapter = occurrence.el.closest('.doc-section');
    if (chapter) {
      state.activeChapter = chapter.id;
      setActiveToc(chapter.id);
      syncUrl(`#${chapter.id}`);
    }
    selectTraceId(id, occurrence.el, { syncUrl: false });
    window.requestAnimationFrame(() => {
      target.scrollIntoView({ block: 'center', inline: 'nearest' });
    });
  }

  function setTraceEnabled(enabled, sync = true) {
    state.trace = Boolean(enabled);
    document.body.classList.toggle('is-trace-enabled', state.trace);

    const toggle = document.getElementById('doc-trace-toggle');
    const toggleState = document.getElementById('doc-trace-toggle-state');
    const panel = document.getElementById('doc-trace-panel');
    if (toggle) toggle.setAttribute('aria-checked', state.trace ? 'true' : 'false');
    if (toggleState) toggleState.textContent = state.trace ? '开' : '关';
    if (panel) panel.hidden = !state.trace;

    updateTraceTokenAccessibility();
    if (state.trace && state.activeTraceId) {
      renderTracePanel(state.activeTraceId);
    }
    if (sync) syncUrl();
  }

  function initTraceControls() {
    const toggle = document.getElementById('doc-trace-toggle');
    if (toggle) {
      toggle.addEventListener('click', () => {
        setTraceEnabled(!state.trace);
      });
    }
    document.querySelectorAll('[data-action="close-trace"]').forEach((button) => {
      button.addEventListener('click', () => setTraceEnabled(false));
    });
  }

  function initTraceInteractions() {
    const article = document.querySelector('.doc-article');
    const panel = document.getElementById('doc-trace-panel');

    if (article) {
      article.addEventListener('click', (event) => {
        if (!state.trace) return;
        const token = event.target.closest('.trace-token');
        if (!token || !article.contains(token)) return;
        event.preventDefault();
        selectTraceId(token.dataset.traceId || '', token);
      });

      article.addEventListener('keydown', (event) => {
        if (!state.trace || (event.key !== 'Enter' && event.key !== ' ')) return;
        const token = event.target.closest('.trace-token');
        if (!token || !article.contains(token)) return;
        event.preventDefault();
        selectTraceId(token.dataset.traceId || '', token);
      });
    }

    if (panel) {
      panel.addEventListener('click', (event) => {
        const button = event.target.closest('[data-trace-jump]');
        if (!button) return;
        const id = button.dataset.traceJump || '';
        const occurrenceRaw = button.dataset.traceOccurrence;
        const occurrenceIndex =
          typeof occurrenceRaw === 'string' && occurrenceRaw !== ''
            ? Number(occurrenceRaw)
            : undefined;
        jumpToTraceId(id, occurrenceIndex);
      });
    }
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
    } catch (_error) {
      showToast('复制失败，请从浏览器地址栏复制');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const tocDetails = document.querySelector('.doc-toc-details');
    if (tocDetails && window.innerWidth <= 960) tocDetails.open = false;

    const initial = parseUrlState();
    state.view = initial.view;
    state.trace = initial.trace;

    const firstSection = document.querySelector('.doc-section');
    const initialHashTarget = initial.hashTarget
      ? document.getElementById(initial.hashTarget)
      : null;
    state.activeChapter = initialHashTarget
      ? initialHashTarget.id
      : firstSection
        ? firstSection.id
        : '';

    wrapTraceTokens();
    traceIndex = buildTraceIndex();

    applyView(state.view, { sync: false });
    setTraceEnabled(state.trace, false);

    initVersionSwitcher();
    initFlowchartDialog();
    initDocDetails();
    initViewControls();
    initTraceControls();
    initTraceInteractions();
    initTocHighlight();

    if (initialHashTarget) {
      window.requestAnimationFrame(() => {
        initialHashTarget.scrollIntoView({ block: 'start' });
        setActiveToc(initialHashTarget.id);
        state.activeChapter = initialHashTarget.id;
      });
    }

    window.requestAnimationFrame(() => {
      if (state.activeChapter) syncUrl(`#${state.activeChapter}`);
      state.hashTrackingEnabled = true;
    });

    const printButton = document.getElementById('doc-print-btn');
    if (printButton) printButton.addEventListener('click', () => window.print());

    const copyButton = document.getElementById('doc-copy-btn');
    if (copyButton) copyButton.addEventListener('click', copyPageLink);
  });
})();
