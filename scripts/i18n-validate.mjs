import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { parse, TYPE } from '@formatjs/icu-messageformat-parser';

const MESSAGES_DIR = 'messages';
const SOURCE_LOCALE = 'en';

export function validateMessages(args = new Set()) {
  const issues = [];
  const dictionaries = new Map();

  function report(locale, key, type, message) {
    issues.push({ locale, key, type, message });
  }

  function checkDuplicateKeys(source, locale) {
    const ast = ts.parseJsonText(`${locale}.json`, source);

    function visit(node, prefix = '') {
      if (!ts.isObjectLiteralExpression(node)) return;

      const seen = new Set();

      for (const property of node.properties) {
        if (!ts.isPropertyAssignment(property)) continue;

        const name = property.name.text;
        const key = prefix ? `${prefix}.${name}` : name;

        if (seen.has(name)) {
          report(locale, key, 'DUPLICATE_KEY', 'Duplicate JSON key');
        }

        seen.add(name);
        visit(property.initializer, key);
      }
    }

    for (const statement of ast.statements) {
      if (ts.isExpressionStatement(statement)) {
        visit(statement.expression);
      }
    }
  }

  function flatten(value, locale, prefix = '', result = new Map()) {
    if (typeof value === 'string') {
      result.set(prefix, value);

      if (!value.trim()) {
        report(locale, prefix, 'EMPTY_MESSAGE', 'Empty translation');
      }
    } else if (
      value !== null &&
      typeof value === 'object' &&
      !Array.isArray(value)
    ) {
      const entries = Object.entries(value);

      if (!entries.length) {
        report(locale, prefix, 'EMPTY_NAMESPACE', 'Empty namespace');
      }

      for (const [name, child] of entries) {
        const key = prefix ? `${prefix}.${name}` : name;

        if (!name.trim() || name.includes('.')) {
          report(
            locale,
            key,
            'INVALID_KEY',
            'Empty key or key containing a dot'
          );
          continue;
        }

        flatten(child, locale, key, result);
      }
    } else {
      report(
        locale,
        prefix,
        'INVALID_VALUE',
        'Expected a string or nested object'
      );
    }

    return result;
  }

  function messageSignature(ast) {
    const variables = new Map();
    const tags = new Set();

    function addVariable(name, type) {
      if (!variables.has(name)) {
        variables.set(name, new Set());
      }

      variables.get(name).add(type);
    }

    function visit(nodes) {
      for (const node of nodes) {
        switch (node.type) {
          case TYPE.argument:
            addVariable(node.value, 'argument');
            break;

          case TYPE.number:
            addVariable(node.value, 'number');
            break;

          case TYPE.date:
            addVariable(node.value, 'date');
            break;

          case TYPE.time:
            addVariable(node.value, 'time');
            break;

          case TYPE.select:
            addVariable(node.value, 'select');

            for (const option of Object.values(node.options)) {
              visit(option.value);
            }
            break;

          case TYPE.plural:
            addVariable(
              node.value,
              node.pluralType === 'ordinal' ? 'ordinal' : 'plural'
            );

            for (const option of Object.values(node.options)) {
              visit(option.value);
            }
            break;

          case TYPE.tag:
            tags.add(node.value);
            visit(node.children);
            break;
        }
      }
    }

    visit(ast);

    return { variables, tags };
  }

  function parseMessage(locale, key, message) {
    try {
      const ast = parse(message, {
        requiresOtherClause: true,
      });

      return messageSignature(ast);
    } catch (error) {
      report(
        locale,
        key,
        'INVALID_ICU',
        error instanceof Error ? error.message : String(error)
      );

      return null;
    }
  }

  function compareSets(locale, key, source, target, missingType, extraType) {
    for (const value of source) {
      if (!target.has(value)) {
        report(locale, key, missingType, `Missing: ${value}`);
      }
    }

    for (const value of target) {
      if (!source.has(value)) {
        report(locale, key, extraType, `Unexpected: ${value}`);
      }
    }
  }

  function compareSignatures(locale, key, source, target) {
    compareSets(
      locale,
      key,
      new Set(source.variables.keys()),
      new Set(target.variables.keys()),
      'MISSING_VARIABLE',
      'EXTRA_VARIABLE'
    );

    compareSets(
      locale,
      key,
      source.tags,
      target.tags,
      'MISSING_TAG',
      'EXTRA_TAG'
    );

    for (const [name, sourceTypes] of source.variables) {
      const targetTypes = target.variables.get(name);

      if (!targetTypes) continue;

      const expected = [...sourceTypes].sort().join(', ');
      const actual = [...targetTypes].sort().join(', ');

      if (expected !== actual) {
        report(
          locale,
          key,
          'VARIABLE_TYPE_MISMATCH',
          `Variable "${name}": expected ${expected}, found ${actual}`
        );
      }
    }
  }

  if (!fs.existsSync(MESSAGES_DIR)) {
    throw new Error(`Missing directory: ${MESSAGES_DIR}`);
  }

  const files = fs
    .readdirSync(MESSAGES_DIR, {
      withFileTypes: true,
    })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => entry.name)
    .sort();

  for (const file of files) {
    const locale = path.basename(file, '.json');
    const filename = path.join(MESSAGES_DIR, file);
    const raw = fs.readFileSync(filename, 'utf8');

    let dictionary;

    try {
      dictionary = JSON.parse(raw);
    } catch (error) {
      report(locale, '', 'INVALID_JSON', error.message);
      continue;
    }

    checkDuplicateKeys(raw, locale);

    if (
      !dictionary ||
      typeof dictionary !== 'object' ||
      Array.isArray(dictionary)
    ) {
      report(
        locale,
        '',
        'INVALID_DICTIONARY',
        'Dictionary root must be an object'
      );

      continue;
    }

    const messages = flatten(dictionary, locale);
    const signatures = new Map();

    for (const [key, message] of messages) {
      const signature = parseMessage(locale, key, message);

      if (signature) {
        signatures.set(key, signature);
      }
    }

    dictionaries.set(locale, { messages, signatures });
  }

  const source = dictionaries.get(SOURCE_LOCALE);

  if (!source) {
    report(
      SOURCE_LOCALE,
      '',
      'MISSING_SOURCE_LOCALE',
      `Missing or invalid ${SOURCE_LOCALE}.json`
    );
  } else {
    for (const [locale, target] of dictionaries) {
      if (locale === SOURCE_LOCALE) continue;

      compareSets(
        locale,
        '',
        new Set(source.messages.keys()),
        new Set(target.messages.keys()),
        'MISSING_KEY',
        'EXTRA_KEY'
      );

      for (const [key, sourceSignature] of source.signatures) {
        const targetSignature = target.signatures.get(key);

        if (!targetSignature) continue;

        compareSignatures(locale, key, sourceSignature, targetSignature);
      }
    }
  }

  issues.sort(
    (a, b) =>
      a.locale.localeCompare(b.locale) ||
      a.key.localeCompare(b.key) ||
      a.type.localeCompare(b.type) ||
      a.message.localeCompare(b.message)
  );

  const categories = {};

  for (const issue of issues) {
    categories[issue.type] = (categories[issue.type] ?? 0) + 1;
  }

  const locales = files.map((file) => {
    const locale = path.basename(file, '.json');
    const dictionary = dictionaries.get(locale);

    return {
      locale,
      messages: dictionary?.messages.size ?? 0,
      validICU: dictionary?.signatures.size ?? 0,
      issues: issues.filter((issue) => issue.locale === locale).length,
    };
  });

  const summary = {
    sourceLocale: SOURCE_LOCALE,
    locales: files.length,
    loadedDictionaries: dictionaries.size,
    sourceMessages: source?.messages.size ?? 0,
    totalMessages: [...dictionaries.values()].reduce(
      (sum, item) => sum + item.messages.size,
      0
    ),
    issues: issues.length,
    valid: issues.length === 0,
  };

  const result = {
    summary,
    locales,
    categories,
    issues,
  };

  if (args.has('--json')) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log('\n=== DICTIONARY VALIDATION ===');
    console.table(locales);

    if (!args.has('--summary') && issues.length) {
      console.log('\n=== VALIDATION ISSUES ===');

      for (const issue of issues) {
        console.log(
          `${issue.locale}:${issue.key || '<root>'} ` +
            `[${issue.type}] ${issue.message}`
        );
      }
    }

    if (issues.length) {
      console.log('\n=== ISSUE CATEGORIES ===');
      console.table(categories);
    }

    console.log('\n=== SUMMARY ===');
    console.table(summary);

    if (issues.length === 0) {
      console.log('\nAll dictionaries are valid.');
    }
  }

  if (args.has('--strict') && issues.length > 0) {
    process.exitCode = 1;
  }

  return result;
}
