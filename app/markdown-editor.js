/* Markdown shared by the tuning document and desktop notepad. */
(function () {
  const notepadHeadingPrefix = /^(#{1,6}|\*{1,3})[ \t]/;

  function renderMarkdown(source, { starHeadings = false } = {}) {
    const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[char]);
    const inline = (value) => {
      const protectedHtml = [];
      const protect = (html) => '\u0000' + (protectedHtml.push(html) - 1) + '\u0000';
      return escape(value)
        .replace(/`([^`\n]+)`/g, (_, code) => protect('<code>' + code + '</code>'))
        .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (match, label, url) =>
          /^(?:https?:\/\/[^\s"<>]+|(?:\.\.?\/)*[A-Za-z0-9_./~%-]+|data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/]+=*)$/i.test(url)
            ? protect('<img src="' + url + '" alt="' + label + '" loading="lazy">') : match)
        .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g,
          (_, label, url) => protect('<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + label + '</a>'))
        .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
        .replace(/&lt;u&gt;([^\n]+?)&lt;\/u&gt;/g, '<u>$1</u>')
        .replace(/~~([^~\n]+)~~/g, '<del>$1</del>')
        .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>')
        .replace(/(^|[^_])_([^_\n]+)_(?!_)/g, '$1<em>$2</em>')
        .replace(/\u0000(\d+)\u0000/g, (_, index) => protectedHtml[Number(index)]);
    };
    const lines = String(source).replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    const tableSeparator = (line) => /^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(line);
    const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
    const listMatch = (line) => starHeadings && notepadHeadingPrefix.test(line)
      ? null : line.match(/^\s*(?:([-+*])|(\d+)[.)])\s+(.+)$/);
    const headingPrefix = starHeadings ? notepadHeadingPrefix : /^(#{1,6})\s+/;
    const isBlockStart = (index) => {
      const line = lines[index];
      return /^\s*```/.test(line) || headingPrefix.test(line) || /^\s*>/.test(line) ||
        /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line) || !!listMatch(line) ||
        (line.includes('|') && index + 1 < lines.length && tableSeparator(lines[index + 1]));
    };
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }
      if (/^\s*```/.test(line)) {
        const code = [];
        i++;
        while (i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i++]);
        if (i < lines.length) i++;
        out.push('<pre><code>' + escape(code.join('\n')) + '</code></pre>');
        continue;
      }
      const heading = starHeadings ? line.match(headingPrefix) : line.match(/^(#{1,6})\s+(.+)$/);
      const headingText = heading && (starHeadings ? line.slice(heading[0].length).trim() : heading[2]);
      if (line.includes('|') && !(starHeadings && heading) && i + 1 < lines.length && tableSeparator(lines[i + 1])) {
        const headers = cells(line);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim() && lines[i].includes('|') &&
          !(starHeadings && headingPrefix.test(lines[i]))) rows.push(cells(lines[i++]));
        out.push('<table><thead><tr>' + headers.map((cell) => '<th>' + inline(cell) + '</th>').join('') +
          '</tr></thead><tbody>' + rows.map((row) => '<tr>' + row.map((cell) => '<td>' + inline(cell) + '</td>').join('') +
          '</tr>').join('') + '</tbody></table>');
        continue;
      }
      if (headingText) {
        const level = heading[1].length;
        out.push('<h' + level + '>' + inline(headingText) + '</h' + level + '>');
        i++; continue;
      }
      if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { out.push('<hr>'); i++; continue; }
      if (/^\s*>/.test(line)) {
        const quote = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) quote.push(lines[i++].replace(/^\s*>\s?/, ''));
        out.push('<blockquote><p>' + quote.map(inline).join('<br>') + '</p></blockquote>');
        continue;
      }
      const list = listMatch(line);
      if (list) {
        const ordered = !!list[2];
        const items = [];
        const start = ordered ? Number(list[2]) : 1;
        while (i < lines.length) {
          const match = listMatch(lines[i]);
          if (!match || !!match[2] !== ordered) break;
          items.push('<li>' + inline(match[3]) + '</li>');
          i++;
        }
        out.push(ordered ? '<ol start="' + start + '">' + items.join('') + '</ol>' : '<ul>' + items.join('') + '</ul>');
        continue;
      }
      const paragraph = [];
      while (i < lines.length && lines[i].trim() && (paragraph.length === 0 || !isBlockStart(i))) {
        paragraph.push(inline(lines[i++]));
      }
      out.push('<p>' + paragraph.join('<br>') + '</p>');
    }
    return out.join('');
  }

  function replaceText(editor, start, end, text, selectStart, selectEnd = selectStart) {
    editor.focus({ preventScroll: true });
    if (editor.value.slice(start, end) !== text) {
      editor.setSelectionRange(start, end);
      // Native text insertion keeps toolbar changes in the editor's undo history.
      const inserted = document.execCommand('insertText', false, text);
      if (!inserted) {
        editor.setRangeText(text, start, end, 'end');
        editor.dispatchEvent(new Event('input', { bubbles: true }));
      }
      editor.setSelectionRange(start + selectStart, start + selectEnd);
    }
  }

  function selectedLines(editor) {
    const { value, selectionStart, selectionEnd } = editor;
    const start = selectionStart === 0 ? 0 : value.lastIndexOf('\n', selectionStart - 1) + 1;
    // A selection ending at the next line's start does not include that line.
    const last = Math.max(selectionStart, selectionEnd - 1);
    const nextBreak = value.indexOf('\n', last);
    const end = nextBreak === -1 ? value.length : nextBreak;
    return { start, end, lines: value.slice(start, end).split('\n') };
  }

  function headingLevel(editor) {
    const { lines } = selectedLines(editor);
    const levels = new Set(lines.filter((line) => line.trim())
      .map((line) => line.match(notepadHeadingPrefix)?.[1].length || 0));
    if (levels.size === 0) return 0;
    if (levels.size === 1) return levels.values().next().value;
    return -1;
  }

  function setHeadingLevel(editor, level) {
    const { start, end, lines } = selectedLines(editor);
    const prefix = level ? '*'.repeat(level) + ' ' : '';
    const text = lines.map((line) => {
      if (lines.length > 1 && !line.trim()) return line;
      return prefix + line.replace(notepadHeadingPrefix, '');
    }).join('\n');
    if (editor.selectionStart !== editor.selectionEnd) {
      replaceText(editor, start, end, text, 0, text.length);
      return;
    }
    const oldPrefixLength = lines[0].match(notepadHeadingPrefix)?.[0].length || 0;
    const caret = Math.max(0, editor.selectionStart - start - oldPrefixLength) + prefix.length;
    replaceText(editor, start, end, text, caret);
  }

  function insertList(editor, numbered) {
    const { selectionStart, selectionEnd } = editor;
    const { start, end, lines } = selectedLines(editor);
    const singleCaret = selectionStart === selectionEnd;
    const selected = editor.value.slice(start, end);
    let number = 0;
    const prefixPattern = /^([ \t]*)(?:(?:[-+*]|\d+[.)])[ \t]+)?/;
    const list = lines.map((line) => {
      if (!singleCaret && !line.trim()) return line;
      const prefix = numbered ? ++number + '. ' : '- ';
      return line.replace(prefixPattern, '$1' + prefix);
    }).join('\n');
    const oldPrefix = selected.match(prefixPattern)[0].length;
    const caret = Math.max(selectionStart - start, oldPrefix) + list.length - selected.length;
    replaceText(editor, start, end, list, singleCaret ? caret : 0, singleCaret ? caret : list.length);
  }

  function wrapSelection(editor, left, right) {
    const { value, selectionStart: start, selectionEnd: end } = editor;
    const selected = value.slice(start, end);
    replaceText(editor, start, end, left + selected + right, left.length, left.length + selected.length);
  }

  function insertLink(editor) {
    const { value, selectionStart: start, selectionEnd: end } = editor;
    const label = value.slice(start, end) || '链接文字';
    const url = 'https://';
    const text = '[' + label + '](' + url + ')';
    const offset = label.length + 3;
    replaceText(editor, start, end, text, offset, offset + url.length);
  }

  const linkIcon = '<path d="M7 13l6-6M7.5 10.5l-1 1a3 3 0 0 0 4.2 4.2l2-2m-5.4-7 2-2a3 3 0 0 1 4.2 4.2l-1 1" transform="translate(0 -1)"/>';
  const imageIcon = '<rect x="2.5" y="3" width="13" height="12" rx="2"/><circle cx="6.5" cy="7" r="1"/><path d="m3 13 3-3 2 2 3-4 4 4"/>';
  const icon = (geometry) => '<svg viewBox="0 0 18 18" aria-hidden="true">' + geometry + '</svg>';

  function mountToolbar(container, editor, { prepare, documentId, report }) {
    const upload = document.createElement('input');
    upload.type = 'file';
    upload.accept = 'image/png,image/jpeg,image/gif,image/webp';
    upload.hidden = true;
    let imageTarget;
    upload.addEventListener('change', () => {
      const file = upload.files[0];
      upload.value = '';
      if (!file || !imageTarget) return;
      if (!/^image\/(?:png|jpeg|gif|webp)$/.test(file.type)) {
        report('请选择 PNG、JPEG、GIF 或 WebP 图片');
        return;
      }
      const { id, value, start, end } = imageTarget;
      const reader = new FileReader();
      reader.onerror = () => report('无法读取图片');
      reader.onload = () => {
        if (id !== documentId() || editor.value !== value || editor.readOnly) {
          report('文档已变化，请重新插入图片');
          return;
        }
        prepare();
        const label = file.name.replace(/\.[^.]+$/, '').replace(/[\[\]\r\n]/g, '');
        const image = '![' + label + '](' + reader.result + ')';
        const leadingBreak = start && value[start - 1] !== '\n' ? '\n' : '';
        const text = leadingBreak + image + '\n';
        replaceText(editor, start, end, text, text.length);
      };
      reader.readAsDataURL(file);
    });

    const actions = [
      ['bold', '加粗', '<strong>B</strong>', () => wrapSelection(editor, '**', '**')],
      ['italic', '斜体', '<em>I</em>', () => wrapSelection(editor, '*', '*')],
      ['underline', '下划线', '<u>U</u>', () => wrapSelection(editor, '<u>', '</u>')],
      ['bullets', '项目符号', icon('<path d="M7 5h8M7 9h8M7 13h8M3 5h.1M3 9h.1M3 13h.1"/>'), () => insertList(editor, false)],
      ['numbers', '编号列表', '1.', () => insertList(editor, true)],
      ['link', '插入链接', icon(linkIcon), () => insertLink(editor)],
      ['image', '插入图片', icon(imageIcon), () => {
        imageTarget = { id: documentId(), value: editor.value, start: editor.selectionStart, end: editor.selectionEnd };
        upload.click();
      }],
    ];
    const buttons = actions.map(([id, label, markup, action]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.markdownAction = id;
      button.title = label;
      button.setAttribute('aria-label', label);
      button.innerHTML = markup;
      button.addEventListener('click', () => {
        if (editor.readOnly || editor.disabled) return;
        if (id !== 'image') prepare();
        action();
      });
      return button;
    });
    container.replaceChildren(...buttons, upload);
    return (disabled) => { buttons.forEach((button) => { button.disabled = disabled; }); };
  }

  window.MSI_MARKDOWN_EDITOR = { renderMarkdown, mountToolbar, headingLevel, setHeadingLevel };
})();
