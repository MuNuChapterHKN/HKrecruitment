// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';
import { createEmailPreviewDocument } from './preview';

function parsePreview(html: string): Document {
  return new DOMParser().parseFromString(
    createEmailPreviewDocument(html),
    'text/html'
  );
}

describe('email preview', () => {
  it('preserves ordinary email content', () => {
    const doc = parsePreview(`
      <h1>Test email</h1>
      <p>Hello candidate</p>
      <table>
        <tr><td>Interview details</td></tr>
      </table>
    `);

    expect(doc.querySelector('h1')?.textContent).toBe('Test email');
    expect(doc.querySelector('p')?.textContent).toBe('Hello candidate');
    expect(doc.querySelector('td')?.textContent).toBe('Interview details');
  });

  it('preserves inline formatting', () => {
    const doc = parsePreview('<p style="color: red">Formatted content</p>');

    expect(doc.querySelector('p')?.getAttribute('style')).toContain(
      'color: red'
    );
  });

  it('removes scripts and event handlers', () => {
    const doc = parsePreview(`
      <script>alert('test')</script>
      <p onclick="alert('test')">Content</p>
    `);

    expect(doc.querySelector('script')).toBeNull();
    expect(doc.querySelector('[onclick]')).toBeNull();
  });

  it('disables links while preserving their text', () => {
    const doc = parsePreview(`
      <a href="https://example.invalid">Book interview</a>
    `);

    const link = doc.querySelector('a');

    expect(link?.textContent).toBe('Book interview');
    expect(link?.hasAttribute('href')).toBe(false);
  });

  it('removes remote images and embedded documents', () => {
    const doc = parsePreview(`
      <img src="https://example.invalid/tracking.png">
      <iframe src="https://example.invalid/frame"></iframe>
      <object data="https://example.invalid/object"></object>
    `);

    expect(doc.querySelector('img')).toBeNull();
    expect(doc.querySelector('iframe')).toBeNull();
    expect(doc.querySelector('object')).toBeNull();
  });

  it('removes interactive forms', () => {
    const doc = parsePreview(`
      <form action="https://example.invalid">
        <input type="text">
        <button>Submit</button>
      </form>
    `);

    expect(doc.querySelector('form')).toBeNull();
    expect(doc.querySelector('input')).toBeNull();
    expect(doc.querySelector('button')).toBeNull();
  });

  it('removes document-level navigation directives', () => {
    const doc = parsePreview(`
      <base href="https://example.invalid">
      <meta http-equiv="refresh" content="0;url=https://example.invalid">
      <link rel="stylesheet" href="https://example.invalid/style.css">
    `);

    expect(doc.querySelector('base')).toBeNull();
    expect(doc.querySelector('meta[http-equiv="refresh"]')).toBeNull();
    expect(doc.querySelector('link')).toBeNull();
  });

  it('includes a restrictive content security policy', () => {
    const doc = parsePreview('<p>Content</p>');

    const policy = doc
      .querySelector('meta[http-equiv="Content-Security-Policy"]')
      ?.getAttribute('content');

    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("script-src 'none'");
    expect(policy).toContain("img-src 'none'");
    expect(policy).toContain("connect-src 'none'");
    expect(policy).toContain("form-action 'none'");
    expect(policy).toContain("base-uri 'none'");
  });
});
