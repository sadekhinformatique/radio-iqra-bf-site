import { describe, expect, it } from 'vitest';

import { htmlToText, sanitizeHtml } from '../richtext';

describe('nettoyage du texte riche', () => {
  it('retire les scripts et garde la mise en forme', () => {
    const html = sanitizeHtml('<p>Bonjour <strong>monde</strong></p><script>alert(1)</script>');
    expect(html).toContain('<strong>monde</strong>');
    expect(html).not.toContain('script');
    expect(html).not.toContain('alert');
  });

  it('refuse les liens dangereux', () => {
    const html = sanitizeHtml('<a href="javascript:alert(1)">x</a><a href="https://example.org">ok</a>');
    expect(html).not.toContain('javascript');
    expect(html).toContain('https://example.org');
  });

  it('extrait le texte brut', () => {
    const text = htmlToText('<p>Bonjour <strong>monde</strong></p><ul><li>un</li></ul>');
    expect(text).toContain('Bonjour monde');
    expect(text).toContain('un');
  });
});
