(() => {
  const figure = document.getElementById('frontier-leaderboard');
  const source = figure.querySelector('.field-source');
  const table = source.querySelector('table');
  const layout = figure.querySelector('.field-layout');
  const card = figure.querySelector('.comparison-card');
  const comparisonScores = card.querySelector('#comparison-scores');
  const comparisonToggle = card.querySelector('.comparison-toggle');
  const referencePicker = figure.querySelector('.compare-reference');
  const peerPicker = figure.querySelector('.compare-peer');
  const metrics = [
    { name: 'BrowseComp', unit: 'Pass@1' },
    { name: 'HLE with tools', unit: 'Accuracy' },
    { name: 'DeepSearchQA', unit: 'Macro F1' },
  ];
  const models = [...table.tBodies[0].rows].map(row => {
    const cells = [...row.cells].slice(1);
    return {
      row, name: row.cells[0].textContent,
      scores: cells.map(cell => Number.parseFloat(cell.textContent)),
      featured: cells.map(cell => cell.hasAttribute('data-featured')),
      split: cells[1].querySelector('small')?.textContent,
    };
  });
  const byName = new Map(models.map(model => [model.name, model]));
  const multi = byName.get('Cirrus-Search-35B-M');
  const single = byName.get('Cirrus-Search-35B');
  const base = byName.get('Qwen3.5-35B-A3B');
  for (const agent of [single, multi]) referencePicker.add(new Option(agent.name));
  const peers = models.filter(model => model !== multi && model !== single);
  for (const peer of peers) peerPicker.add(new Option(peer.name));
  peerPicker.value = 'Claude Opus 4.8';

  function node(tag, cssClass, text) {
    const el = document.createElement(tag);
    if (cssClass) el.className = cssClass;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function kind(model) {
    if (model === multi) return 'multi-agent';
    if (model === single) return 'single-agent';
    return model === base ? 'base-model' : 'peer';
  }

  function modelButton(model, content) {
    const button = node('button', 'model-select', content);
    button.type = 'button';
    button.dataset.pick = model.name;
    button.setAttribute('aria-pressed', 'false');
    return button;
  }

  for (const [i, metric] of metrics.entries()) {
    const panel = node('div', 'field-panel');
    const heading = node('h4', '', metric.name);
    heading.id = 'field-benchmark-' + i;
    const entries = models.filter(model => model.featured[i])
      .sort((a, b) => b.scores[i] - a.scores[i] || a.name.localeCompare(b.name));
    const roster = node('ol', 'field-roster');
    roster.setAttribute('aria-labelledby', heading.id);
    for (const model of entries) {
      const item = node('li', 'field-entry ' + kind(model));
      item.dataset.model = model.name;
      const row = model === multi || model === single ? node('div') : modelButton(model);
      row.className += ' field-row';
      row.append(node('span', 'model-name', model.name), node('span', 'model-score', model.scores[i].toFixed(1)));
      item.append(row);
      roster.append(item);
    }
    const comparison = node('div', 'field-comparison');
    comparison.append(node('h5', '', metric.name), node('strong', 'comparison-reference'), node('span', 'comparison-vs', 'vs.'),
      node('strong', 'comparison-peer'));
    comparisonScores.append(comparison);
    panel.append(heading, node('p', 'field-unit', metric.unit + ' (%)'), roster);
    layout.append(panel);
  }

  // The source table doubles as the default narrow-screen layout.
  const peerBody = table.tBodies[0];
  const referenceBody = document.createElement('tbody');
  referenceBody.className = 'matrix-references';
  referenceBody.setAttribute('aria-label', 'Cirrus configurations');
  referenceBody.append(single.row, multi.row);
  peerBody.before(referenceBody);
  const sortHeads = [...table.tHead.rows[0].cells].slice(1);
  function sortTable(index, descending = true) {
    const sorted = [...peers].sort((a, b) => {
      const as = a.scores[index], bs = b.scores[index];
      if (Number.isFinite(as) !== Number.isFinite(bs)) return Number.isFinite(as) ? -1 : 1;
      return ((descending ? bs - as : as - bs) || a.name.localeCompare(b.name));
    });
    for (const model of sorted) peerBody.append(model.row);
    sortHeads.forEach((head, i) => {
      if (index === i) head.setAttribute('aria-sort', descending ? 'descending' : 'ascending');
      else head.removeAttribute('aria-sort');
    });
  }
  sortHeads.forEach((head, i) => {
    const button = node('button', 'matrix-sort');
    button.append(...head.childNodes);
    button.type = 'button';
    button.setAttribute('aria-label', 'Sort by ' + metrics[i].name);
    head.append(button);
    button.addEventListener('click', () => sortTable(i, head.getAttribute('aria-sort') !== 'descending'));
  });
  for (const model of models) {
    const row = model.row;
    row.dataset.model = model.name;
    row.classList.add(kind(model));
    if (model !== multi && model !== single) row.cells[0].replaceChildren(modelButton(model, model.name));
    if (model.split) row.cells[2].querySelector('small').classList.add('visually-hidden');
  }
  sortTable(0);

  const marks = [...figure.querySelectorAll('[data-model]')];
  const controls = [...figure.querySelectorAll('[data-pick]')];
  const comparisons = [...comparisonScores.children];
  function emphasize(preview) {
    for (const mark of marks) {
      const selected = mark.dataset.model === peerPicker.value;
      mark.classList.toggle('pinned', selected);
      mark.classList.toggle('tracking', !selected && mark.dataset.model === preview);
    }
  }
  function updateComparison() {
    const reference = byName.get(referencePicker.value);
    const peer = byName.get(peerPicker.value);
    const summaries = comparisons.map((box, i) => {
      const left = box.querySelector('.comparison-reference');
      const right = box.querySelector('.comparison-peer');
      const reported = Number.isFinite(peer.scores[i]);
      left.textContent = reference.scores[i].toFixed(1);
      right.textContent = reported ? peer.scores[i].toFixed(1) : '—';
      left.title = i === 1 ? reference.split : '';
      right.title = reported ? (i === 1 ? peer.split : '') : 'Peer score unreported';
      return [metrics[i].name, left.textContent, left.title, 'versus', reported ? right.textContent : '', right.title]
        .filter(Boolean).join(' ');
    });
    for (const button of controls) button.setAttribute('aria-pressed', String(button.dataset.pick === peer.name));
    emphasize(null);
    figure.querySelector('#field-status').textContent = 'Comparing ' + reference.name + ' with ' + peer.name + '. ' +
      summaries.join('. ');
  }
  function setComparisonOpen(open) {
    comparisonScores.hidden = !open;
    comparisonToggle.setAttribute('aria-expanded', String(open));
    comparisonToggle.setAttribute('aria-label', open ? 'Collapse comparison' : 'Expand comparison');
  }
  comparisonToggle.addEventListener('click', () => setComparisonOpen(comparisonScores.hidden));
  figure.addEventListener('click', event => {
    const button = event.target.closest('[data-pick]');
    if (button) {
      setComparisonOpen(true);
      peerPicker.value = button.dataset.pick;
      updateComparison();
    }
  });
  for (const button of controls) {
    button.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') emphasize(button.dataset.pick); });
    button.addEventListener('pointerleave', () => emphasize(null));
    button.addEventListener('focus', () => emphasize(button.dataset.pick));
    button.addEventListener('blur', () => emphasize(null));
  }
  for (const picker of [referencePicker, peerPicker]) {
    picker.addEventListener('change', () => {
      setComparisonOpen(true);
      updateComparison();
    });
  }
  updateComparison();
  card.hidden = false;
  figure.querySelector('.frontier-explorer').hidden = false;
  figure.querySelector('.matrix-help').hidden = false;
  figure.classList.add('enhanced');
})();
