import ts from 'typescript';
import fs from 'node:fs';
import path from 'node:path';
import { validateMessages } from './i18n-validate.mjs';

const args = new Set(process.argv.slice(2));

const supportedArgs = new Set([
  '--all',
  '--summary',
  '--files',
  '--duplicates',
  '--json',
  '--strict',
  '--unused',
  '--validate',
  '--help',
]);

for (const arg of args) {
  if (!supportedArgs.has(arg)) {
    console.error(`Unknown argument: ${arg}`);
    process.exit(1);
  }
}

if (args.has('--help')) {
  console.log(`
Usage: pnpm i18n:scan [options]

Options:
  --all         Scan all string literals
  --summary     Show summary only
  --files       Group occurrences by file
  --duplicates  Show repeated strings
  --unused      Detect unused and missing translation keys
  --validate    Validate JSON dictionaries and ICU messages
  --json        Output a JSON report
  --strict      Exit with code 1 if issues are found
  --help        Show this help
`);
  process.exit(0);
}

if (args.has('--unused') && args.has('--validate')) {
  console.error('--unused and --validate are mutually exclusive');
  process.exit(1);
}
const results = [];
const seen = new Set();
const exhaustive = args.has('--all');

const attributes = new Set([
  'title',
  'placeholder',
  'alt',
  'aria-label',
  'aria-description',
  'label',
  'description',
  'tooltip',
  'message',
  'header',
  'emptyMessage',
  'errorMessage',
  'helperText',
  'aria-valuetext',
]);

const properties = new Set([
  'title',
  'label',
  'description',
  'message',
  'header',
  'placeholder',
  'errorMessage',
  'successMessage',
  'tooltip',
  'text',
  'subject',
  'body',
  'messageRequired',
  'heading',
]);

function isText(node) {
  return (
    node &&
    (ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateExpression(node))
  );
}

function scanFile(file) {
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true
  );

  function add(node, type, value) {
    value = value.replace(/\s+/g, ' ').trim();

    if (!value || !/\p{L}/u.test(value)) return;

    const position = node.getStart(source);
    const key = `${file}:${position}`;

    if (seen.has(key)) return;
    seen.add(key);

    const { line, character } = source.getLineAndCharacterOfPosition(position);

    results.push({
      file,
      line: line + 1,
      column: character + 1,
      type,
      text: value,
    });
  }

  function getText(node) {
    return ts.isTemplateExpression(node) ? node.getText(source) : node.text;
  }

  function scanExpression(node, type) {
    if (!node) return;

    if (isText(node)) {
      add(node, type, getText(node));
    } else if (ts.isConditionalExpression(node)) {
      scanExpression(node.whenTrue, type);
      scanExpression(node.whenFalse, type);
    } else if (ts.isParenthesizedExpression(node)) {
      scanExpression(node.expression, type);
    } else if (ts.isBinaryExpression(node)) {
      const operator = node.operatorToken.kind;

      if (operator === ts.SyntaxKind.AmpersandAmpersandToken) {
        scanExpression(node.right, type);
      } else if (
        [
          ts.SyntaxKind.PlusToken,
          ts.SyntaxKind.BarBarToken,
          ts.SyntaxKind.QuestionQuestionToken,
        ].includes(operator)
      ) {
        scanExpression(node.left, type);
        scanExpression(node.right, type);
      }
    }
  }

  function visit(node) {
    if (ts.isJsxText(node)) {
      add(node, 'JSX_TEXT', node.getText(source));
    }

    if (ts.isJsxAttribute(node) && attributes.has(node.name.getText(source))) {
      const value = node.initializer;

      if (value && ts.isJsxExpression(value)) {
        scanExpression(value.expression, 'JSX_ATTRIBUTE');
      } else {
        scanExpression(value, 'JSX_ATTRIBUTE');
      }
    }

    if (ts.isJsxExpression(node) && !ts.isJsxAttribute(node.parent)) {
      scanExpression(node.expression, 'JSX_EXPRESSION');
    }

    if (ts.isPropertyAssignment(node)) {
      const name = node.name.text ?? node.name.getText(source);

      if (properties.has(name)) {
        scanExpression(node.initializer, 'OBJECT_PROPERTY');
      }
    }

    if (ts.isCallExpression(node)) {
      const callee = node.expression.getText(source);

      if (/^toast(?:\.\w+)?$/.test(callee)) {
        node.arguments.forEach((arg) => scanExpression(arg, 'TOAST'));
      }

      if (
        /\.(min|max|email|regex|refine|length|nonempty|url|uuid)$/.test(callee)
      ) {
        node.arguments.forEach((arg) =>
          scanExpression(arg, 'POSSIBLE_VALIDATION')
        );
      }
    }

    if (exhaustive && isText(node)) {
      if (
        !ts.isImportDeclaration(node.parent) &&
        !ts.isExportDeclaration(node.parent)
      ) {
        add(node, 'OTHER_LITERAL', getText(node));
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(source);
}

function walk(dir) {
  const ignoredDirectories = [
    'node_modules',
    '.next',
    '.git',
    '__tests__',
    '__mocks__',
  ];

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (!ignoredDirectories.includes(entry.name)) {
        walk(file);
      }
    } else if (
      /\.[jt]sx?$/.test(file) &&
      !/\.(test|spec)\.[jt]sx?$/.test(entry.name)
    ) {
      scanFile(file);
    }
  }
}

function groupBy(key) {
  const groups = new Map();

  for (const result of results) {
    const value = result[key];
    if (!groups.has(value)) groups.set(value, []);
    groups.get(value).push(result);
  }

  return [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
}

// Audit the source dictionary without modifying it.
// Dynamic translation references protect their possible namespaces
// from potentially incorrect unused-key reports.

function auditUnused() {
  const dictionaryPath = 'messages/en.json';
  const dictionary = JSON.parse(fs.readFileSync(dictionaryPath, 'utf8'));
  const messages = new Map();

  function flatten(value, prefix = '') {
    if (typeof value === 'string') {
      messages.set(prefix, value);
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [key, child] of Object.entries(value)) {
        flatten(child, prefix ? `${prefix}.${key}` : key);
      }
    } else {
      throw new Error(`Invalid message at ${prefix || '<root>'}`);
    }
  }

  flatten(dictionary);

  const configPath = ts.findConfigFile(process.cwd(), ts.sys.fileExists);

  if (!configPath) {
    throw new Error('tsconfig.json not found');
  }

  const config = ts.readConfigFile(configPath, ts.sys.readFile);

  if (config.error) {
    throw new Error(
      ts.flattenDiagnosticMessageText(config.error.messageText, '\n')
    );
  }

  const parsed = ts.parseJsonConfigFileContent(
    config.config,
    ts.sys,
    path.dirname(configPath)
  );

  const program = ts.createProgram(parsed.fileNames, {
    ...parsed.options,
    noEmit: true,
  });

  const checker = program.getTypeChecker();
  const sourceRoot = path.resolve('src');

  const files = program
    .getSourceFiles()
    .filter(
      (source) =>
        !source.isDeclarationFile &&
        path.resolve(source.fileName).startsWith(sourceRoot + path.sep)
    );

  const used = new Set();
  const possible = new Set();
  const missing = new Map();
  const dynamicReferences = [];

  const factories = new Set([
    'useTranslations',
    'getTranslations',
    'createTranslator',
  ]);

  const wholeDictionary = new Set(['useMessages', 'getMessages']);

  const methods = new Set(['rich', 'markup', 'raw', 'has']);

  function unwrap(node) {
    while (
      node &&
      (ts.isParenthesizedExpression(node) ||
        ts.isAwaitExpression(node) ||
        ts.isAsExpression(node) ||
        ts.isNonNullExpression(node) ||
        ts.isSatisfiesExpression(node))
    ) {
      node = node.expression;
    }

    return node;
  }

  function strings(node) {
    node = unwrap(node);

    if (!node) return null;

    if (ts.isStringLiteralLike(node)) {
      return [node.text];
    }

    if (ts.isConditionalExpression(node)) {
      const a = strings(node.whenTrue);
      const b = strings(node.whenFalse);

      return a && b ? [...new Set([...a, ...b])] : null;
    }

    const type = checker.getTypeAtLocation(node);
    const parts = type.isUnion() ? type.types : [type];

    return parts.length && parts.every((part) => part.isStringLiteral())
      ? [...new Set(parts.map((part) => part.value))]
      : null;
  }

  function importedName(node, modulePattern = /^next-intl(?:\/|$)/) {
    node = unwrap(node);

    if (!node) return null;

    if (ts.isIdentifier(node)) {
      for (const declaration of checker.getSymbolAtLocation(node)
        ?.declarations ?? []) {
        if (!ts.isImportSpecifier(declaration)) continue;

        const moduleSpecifier =
          declaration.parent.parent.parent.moduleSpecifier;

        if (
          ts.isStringLiteral(moduleSpecifier) &&
          modulePattern.test(moduleSpecifier.text)
        ) {
          return (declaration.propertyName ?? declaration.name).text;
        }
      }
    } else if (
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression)
    ) {
      for (const declaration of checker.getSymbolAtLocation(node.expression)
        ?.declarations ?? []) {
        if (!ts.isNamespaceImport(declaration)) continue;

        const moduleSpecifier = declaration.parent.parent.moduleSpecifier;

        if (
          ts.isStringLiteral(moduleSpecifier) &&
          modulePattern.test(moduleSpecifier.text)
        ) {
          return node.name.text;
        }
      }
    }

    return null;
  }

  function namespaces(call, factory) {
    const arg = unwrap(call.arguments[0]);

    if (!arg) return [''];

    if (ts.isObjectLiteralExpression(arg)) {
      const prop = arg.properties.find(
        (p) =>
          ts.isPropertyAssignment(p) &&
          (p.name.text ?? p.name.getText()) === 'namespace'
      );

      if (prop) return strings(prop.initializer);

      if (
        arg.properties.some(
          (p) => ts.isSpreadAssignment(p) || ts.isShorthandPropertyAssignment(p)
        )
      ) {
        return null;
      }

      return [''];
    }

    if (factory === 'createTranslator') return null;

    return strings(arg);
  }

  // Resolve the translator through its lexical binding.
  //
  // undefined: unrelated function
  // null: unknown namespace
  // array: known namespaces
  // ['']: root namespace

  function translator(node, visited = new Set()) {
    node = unwrap(node);

    if (!node) return undefined;

    if (ts.isCallExpression(node)) {
      const factory = importedName(node.expression);

      return factories.has(factory) ? namespaces(node, factory) : undefined;
    }

    if (!ts.isIdentifier(node)) return undefined;

    const symbol = checker.getSymbolAtLocation(node);

    if (!symbol || visited.has(symbol)) return undefined;

    visited.add(symbol);

    for (const declaration of symbol.declarations ?? []) {
      if (ts.isVariableDeclaration(declaration) && declaration.initializer) {
        const resolved = translator(declaration.initializer, visited);

        if (resolved !== undefined) return resolved;
      }
    }

    return undefined;
  }

  function location(node) {
    const source = node.getSourceFile();

    const { line, character } = source.getLineAndCharacterOfPosition(
      node.getStart(source)
    );

    return {
      file: path.relative(process.cwd(), source.fileName),
      line: line + 1,
      column: character + 1,
    };
  }

  function protect(ns, node, reason) {
    dynamicReferences.push({
      ...location(node),
      namespaces: ns,
      reason,
      expression: node.getText(),
    });

    for (const key of messages.keys()) {
      if (
        ns === null ||
        ns.some((prefix) => !prefix || key.startsWith(`${prefix}.`))
      ) {
        possible.add(key);
      }
    }
  }

  function mark(ns, keys, node, checkOnly = false) {
    if (ns === null || keys === null) {
      protect(ns, node, 'dynamic translation key or namespace');
      return;
    }

    for (const prefix of ns) {
      for (const key of keys) {
        const full = prefix ? `${prefix}.${key}` : key;

        if (messages.has(full)) {
          used.add(full);
        } else if (!checkOnly) {
          if (!missing.has(full)) missing.set(full, []);
          missing.get(full).push(location(node));
        }
      }
    }
  }

  function isReactDependency(node) {
    const array = node.parent;

    if (
      !ts.isArrayLiteralExpression(array) ||
      !ts.isCallExpression(array.parent)
    ) {
      return false;
    }

    const call = array.parent;
    const hook = importedName(call.expression, /^react$/);

    return (
      call.arguments[1] === array &&
      [
        'useMemo',
        'useCallback',
        'useEffect',
        'useLayoutEffect',
        'useInsertionEffect',
      ].includes(hook)
    );
  }

  function visit(node) {
    if (ts.isCallExpression(node)) {
      const callee = unwrap(node.expression);
      const imported = importedName(callee);

      if (wholeDictionary.has(imported)) {
        protect(null, node, 'direct dictionary access');
      } else {
        const method =
          ts.isPropertyAccessExpression(callee) && methods.has(callee.name.text)
            ? callee.name.text
            : null;

        const ns = translator(method ? callee.expression : callee);

        if (ns !== undefined) {
          mark(ns, strings(node.arguments[0]), node, method === 'has');
        }
      }
    }

    // Passing a translator into a helper, returning it, or storing it
    // in an object may hide references from static analysis.

    if (ts.isIdentifier(node)) {
      const ns = translator(node);

      if (ns !== undefined) {
        const parent = node.parent;

        const declarationName =
          ts.isVariableDeclaration(parent) && parent.name === node;

        const alias =
          ts.isVariableDeclaration(parent) && parent.initializer === node;

        const directCall =
          ts.isCallExpression(parent) && parent.expression === node;

        const methodCall =
          ts.isPropertyAccessExpression(parent) &&
          parent.expression === node &&
          methods.has(parent.name.text) &&
          ts.isCallExpression(parent.parent) &&
          parent.parent.expression === parent;

        if (
          !declarationName &&
          !alias &&
          !directCall &&
          !methodCall &&
          !isReactDependency(node)
        ) {
          protect(ns, node, 'translator used indirectly');
        }
      }
    }

    ts.forEachChild(node, visit);
  }

  for (const source of files) {
    visit(source);
  }

  const unused = [];
  const uncertain = [];
  const referenced = [];

  for (const [key, text] of [...messages].sort(([a], [b]) =>
    a.localeCompare(b)
  )) {
    const item = { key, text };

    if (used.has(key)) {
      referenced.push(item);
    } else if (possible.has(key)) {
      uncertain.push(item);
    } else {
      unused.push(item);
    }
  }

  const report = {
    dictionary: dictionaryPath,
    scannedFiles: files.length,
    summary: {
      total: messages.size,
      referenced: referenced.length,
      uncertain: uncertain.length,
      unused: unused.length,
      missing: missing.size,
    },
    unused,
    uncertain,
    referenced,
    missing: [...missing].map(([key, locations]) => ({
      key,
      locations,
    })),
    dynamicReferences,
  };

  if (args.has('--json')) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    if (!args.has('--summary')) {
      console.log('\n=== POTENTIALLY UNUSED MESSAGES ===');

      if (!unused.length) console.log('None');

      for (const { key, text } of unused) {
        console.log(`${key}: ${JSON.stringify(text)}`);
      }

      if (uncertain.length) {
        console.log('\n=== UNCERTAIN (DYNAMIC REFERENCES) ===');

        for (const { key } of uncertain) {
          console.log(key);
        }
      }

      if (missing.size) {
        console.log('\n=== MISSING MESSAGE REFERENCES ===');

        for (const { key, locations } of report.missing) {
          for (const loc of locations) {
            console.log(`${key} at ${loc.file}:${loc.line}:${loc.column}`);
          }
        }
      }

      if (dynamicReferences.length) {
        console.log('\n=== DYNAMIC OR INDIRECT REFERENCES ===');

        for (const loc of dynamicReferences) {
          console.log(
            `${loc.file}:${loc.line}:${loc.column} ` +
              `${loc.reason} ` +
              `(${loc.namespaces?.join(', ') || '<root or unknown>'})`
          );
        }
      }
    }

    console.log('\n=== SUMMARY ===');
    console.log('Dictionary:', dictionaryPath);
    console.log('Scanned files:', files.length);
    console.table(report.summary);
  }

  if (args.has('--strict') && (unused.length || missing.size)) {
    process.exitCode = 1;
  }
}

// Main entry point

if (args.has('--validate')) {
  validateMessages(args);
} else if (args.has('--unused')) {
  auditUnused();
} else {
  walk('src');

  results.sort(
    (a, b) =>
      a.file.localeCompare(b.file) || a.line - b.line || a.column - b.column
  );

  const byText = groupBy('text');
  const byFile = groupBy('file');
  const byType = groupBy('type');

  const summary = {
    occurrences: results.length,
    uniqueStrings: byText.length,
    affectedFiles: byFile.length,
    duplicates: byText.filter(([, items]) => items.length > 1).length,
    categories: Object.fromEntries(
      byType.map(([type, items]) => [type, items.length])
    ),
  };

  if (args.has('--json')) {
    console.log(JSON.stringify({ summary, results }, null, 2));
  } else if (args.has('--duplicates')) {
    for (const [text, items] of byText) {
      if (items.length < 2) continue;

      console.log(`\n[${items.length} occurrences] ${text}`);

      for (const item of items) {
        console.log(`  ${item.file}:${item.line}:${item.column}`);
      }
    }
  } else if (args.has('--files')) {
    console.table(
      byFile.map(([file, items]) => ({
        file,
        occurrences: items.length,
      }))
    );
  } else if (!args.has('--summary')) {
    for (const item of results) {
      console.log(
        `${item.file}:${item.line}:${item.column} ` +
          `[${item.type}] ${item.text}`
      );
    }
  }

  if (!args.has('--json')) {
    console.log('\n=== SUMMARY ===');
    console.table(summary.categories);
    console.log('Total occurrences:', summary.occurrences);
    console.log('Unique strings:', summary.uniqueStrings);
    console.log('Affected files:', summary.affectedFiles);
    console.log('Repeated strings:', summary.duplicates);
  }

  if (args.has('--strict') && results.length > 0) {
    process.exitCode = 1;
  }
}
