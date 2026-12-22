import { describe, expect, it } from 'vitest';

import { toJsonLd } from '../seo';

describe('sérialisation JSON-LD', () => {
  it('échappe les caractères qui pourraient fermer la balise script', () => {
    const output = toJsonLd({
      title: '</script><script>alert(1)</script>',
      text: 'a & b > c < d',
    });
    expect(output).not.toContain('</script>');
    expect(output).not.toContain('<script>');
    expect(output).toContain('\\u003c/script\\u003e');
    expect(JSON.parse(output)).toEqual({
      title: '</script><script>alert(1)</script>',
      text: 'a & b > c < d',
    });
  });
});
