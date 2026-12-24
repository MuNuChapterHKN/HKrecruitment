import DOMPurify from 'dompurify';

export function createEmailPreviewDocument(html: string): string {
  const sanitized = DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: [
      'script',
      'iframe',
      'object',
      'embed',
      'form',
      'input',
      'button',
      'textarea',
      'select',
      'link',
      'meta',
      'base',
      'style',
      'video',
      'audio',
      'source',
      'img',
    ],
    FORBID_ATTR: [
      'href',
      'src',
      'srcset',
      'ping',
      'action',
      'formaction',
      'background',
    ],
    ALLOW_DATA_ATTR: false,
  });

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="
    default-src 'none';
    script-src 'none';
    style-src 'unsafe-inline';
    img-src 'none';
    font-src 'none';
    connect-src 'none';
    frame-src 'none';
    object-src 'none';
    form-action 'none';
    base-uri 'none';
  ">
  <style>
    html {
      color-scheme: light;
    }
    body {
      margin: 0;
      padding: 24px;
      background: #ffffff;
      color: #171717;
      font-family: Arial, sans-serif;
      font-size: 14px;
      line-height: 1.6;
      overflow-wrap: anywhere;
    }
    a {
      color: #2563eb;
      text-decoration: underline;
      cursor: default;
    }
    table {
      max-width: 100%;
    }
  </style>
</head>
<body>${sanitized}</body>
</html>`;
}
