(() => {
  const start = document.getElementById('start-editor');
  const bar = document.getElementById('editor-bar');
  const status = document.getElementById('editor-status');
  const dialog = document.getElementById('publish-dialog');
  const payloadBox = document.getElementById('editor-payload');
  const copyStatus = document.getElementById('copy-status');
  const normalize = (text) => text.trim().replace(/\s+/gu, ' ');
  const prices = new Set(['fee', 'original_fee']);
  const groups = new Map();
  const original = new Map();

  for (const field of document.querySelectorAll('[data-edit-field]')) {
    const key = field.dataset.editField;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(field);
  }

  const priceDigits = (text) => {
    const value = text.trim().replace(/\s*[đ₫]$/iu, '');
    return /^(?:\d{1,12}|\d{1,3}(?:[. ]\d{3}){1,3})$/.test(value)
      ? value.replace(/[. ]/g, '')
      : null;
  };
  const formatPrice = (digits) => new Intl.NumberFormat('vi-VN').format(Number(digits)) + 'đ';

  function restore() {
    for (const [field, snapshot] of original) {
      if (field.innerHTML !== snapshot.html) field.innerHTML = snapshot.html;
      field.removeAttribute('contenteditable');
      field.removeAttribute('inputmode');
    }
    original.clear();
    bar.hidden = true;
    start.hidden = false;
    status.textContent = '';
    document.body.classList.remove('editing');
    start.focus();
  }

  function begin() {
    const textCounts = new Map();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.parentElement.closest('script, style, dialog, .editor-bar')) continue;
      const text = normalize(node.data);
      if (text) textCounts.set(text, (textCounts.get(text) ?? 0) + 1);
    }
    const fields = [...groups.values()].flat();
    const candidates = document.querySelectorAll(
      'header .hook, header .price-box .small, section h2, section h3, section p, ' +
      'section li, section summary span, section .kicker, section .after2, ' +
      'section .sign, section .price .tag, section .quote small'
    );
    for (const field of candidates) {
      const text = normalize(field.textContent);
      if (!field.dataset.editField && !field.childElementCount && textCounts.get(text) === 1) {
        fields.push(field);
      }
    }
    for (const field of fields) {
      original.set(field, { html: field.innerHTML, text: normalize(field.textContent) });
      field.setAttribute('contenteditable', 'plaintext-only');
      if (field.contentEditable !== 'plaintext-only') field.contentEditable = 'true';
      if (prices.has(field.dataset.editField)) field.setAttribute('inputmode', 'numeric');
    }
    bar.hidden = false;
    start.hidden = true;
    document.body.classList.add('editing');
    groups.get('headline')[0].focus();
  }

  document.addEventListener('focusout', (event) => {
    const field = event.target;
    const key = field.dataset?.editField;
    if (!original.has(field) || !prices.has(key)) return;
    const digits = priceDigits(normalize(field.textContent));
    for (const sibling of groups.get(key)) {
      if (digits !== null && normalize(sibling.textContent) === formatPrice(digits)) continue;
      sibling.textContent = digits === null ? normalize(field.textContent) : formatPrice(digits);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && original.has(event.target)) {
      event.preventDefault();
      event.target.blur();
    }
  });

  document.addEventListener('click', (event) => {
    if (original.has(event.target) && event.target.closest('summary')) event.preventDefault();
  });

  document.addEventListener('paste', (event) => {
    const field = event.target;
    if (!original.has(field)) return;
    event.preventDefault();
    const text = normalize(event.clipboardData?.getData('text/plain') ?? '');
    const selection = window.getSelection();
    if (!text || !selection?.rangeCount) return;
    const range = selection.getRangeAt(0);
    if (!field.contains(range.commonAncestorContainer)) return;
    range.deleteContents();
    const node = document.createTextNode(text);
    range.insertNode(node);
    range.setStartAfter(node);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
  });

  function preparePublication() {
    const updates = { fields: {}, texts: [] };
    for (const [field, snapshot] of original) {
      const current = normalize(field.textContent);
      if (current === snapshot.text) continue;
      const key = field.dataset.editField;
      const value = prices.has(key) ? priceDigits(current) : current;
      if (!value || value.length > 2500) {
        status.textContent = prices.has(key)
          ? 'Hãy nhập học phí bằng chữ số, ví dụ 790000.'
          : 'Hãy nhập nội dung từ 1 đến 2.500 ký tự.';
        field.focus();
        return;
      }
      if (key) updates.fields[key] = value;
      else updates.texts.push({ current: snapshot.text, replacement: value });
    }
    if (!Object.keys(updates.fields).length && !updates.texts.length) {
      status.textContent = 'Bạn chưa thay đổi nội dung nào.';
      return;
    }
    const payload = JSON.stringify(updates);
    if (payload.length > 20000) {
      status.textContent = 'Bản cập nhật quá dài. Hãy xuất bản từng nhóm nội dung nhỏ hơn.';
      return;
    }
    status.textContent = '';
    copyStatus.textContent = '';
    payloadBox.value = payload;
    dialog.showModal();
  }

  document.getElementById('publish-github').href = document.getElementById('github-editor').href;
  document.getElementById('copy-editor').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(payloadBox.value);
      copyStatus.textContent = 'Đã sao chép. Bạn có thể dán vào biểu mẫu GitHub.';
    } catch {
      payloadBox.select();
      copyStatus.textContent = 'Nhấn Ctrl+C để sao chép vùng đã chọn.';
    }
  });
  start.addEventListener('click', begin);
  document.getElementById('cancel-editor').addEventListener('click', restore);
  document.getElementById('publish-editor').addEventListener('click', preparePublication);
  start.hidden = false;
})();
