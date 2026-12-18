const citationButton = document.querySelector('.citation-copy');
const citationCode = document.getElementById('citation-bibtex');
const citationStatus = document.getElementById('citation-status');
const citationButtonLabel = citationButton.querySelector('span');
let citationResetTimer;

citationButton.hidden = false;
citationButton.addEventListener('click', async () => {
  let copied = false;
  try {
    await navigator.clipboard.writeText(citationCode.textContent);
    copied = true;
  } catch {
    // Local previews can block the Clipboard API. Select just the BibTeX in that case.
    const range = document.createRange();
    range.selectNodeContents(citationCode);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    copied = document.execCommand('copy');
    if (copied) selection.removeAllRanges();
  }

  citationButton.dataset.feedback = '';
  citationButtonLabel.textContent = copied ? 'Copied' : 'Copy selection';
  citationStatus.textContent = copied ? 'BibTeX copied.' : 'BibTeX selected. Use your keyboard to copy it.';
  clearTimeout(citationResetTimer);
  citationResetTimer = setTimeout(() => {
    delete citationButton.dataset.feedback;
    citationButtonLabel.textContent = 'Copy BibTeX';
    citationStatus.textContent = '';
  }, 2200);
});
