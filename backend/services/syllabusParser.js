// Turns raw syllabus text into modules and topics. Pure functions, no I/O.

const ROMAN = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10, xi: 11, xii: 12 };

// "Module I: Title (10 Hours)", "UNIT - 2", "Chapter 3. Title", "MODULE–IV [12 Hrs] Title"
const HEADING = /^\s*(module|unit|chapter)\s*[-–—:.]?\s*(\d{1,2}|xii|xi|x|ix|viii|vii|vi|iv|v|iii|ii|i)(?![a-z0-9])\s*(.*)$/i;

// Lines that end the taught content.
const SECTION_END = /^\s*(course\s+outcomes?|text\s*books?|reference\s*books?|references|suggested\s+(readings?|books)|e-?resources|course\s+objectives?|laboratory|list\s+of\s+experiments)\b/i;

const HOURS = /[([]?\s*\b\d{1,3}\s*(?:lecture\s*)?(?:hours?|hrs?\.?|lectures?|classes)\b\s*[)\]]?/gi;
const MARKS = /[([]?\s*\b\d{1,3}\s*marks?\b\s*[)\]]?/gi;

const toNumber = (token) => (/^\d+$/.test(token) ? Number(token) : ROMAN[token.toLowerCase()]);

const clean = (s) => s
  .replace(HOURS, ' ')
  .replace(MARKS, ' ')
  .replace(/\s+/g, ' ')
  .replace(/^[\s\-–—:;,.•▪●*]+/, '')
  .replace(/[\s\-–—:;,.]+$/, '')
  .trim();

// Split on separators that are not inside brackets.
const splitTopics = (text) => {
  const parts = [];
  let depth = 0;
  let current = '';
  const push = () => {
    parts.push(current);
    current = '';
  };

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const prev = text[i - 1] || '';
    const next = text[i + 1] || '';
    if (ch === '(' || ch === '[') depth += 1;
    if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);

    const isSeparator = depth === 0 && (
      ch === ',' && !(/\d/.test(prev) && /\d/.test(next)) ||
      ch === ';' || ch === '•' || ch === '▪' || ch === '●' ||
      (ch === '–' || ch === '—') && !(/\d/.test(prev) && /\d/.test(next)) ||
      ch === '-' && prev === ' ' && next === ' ' ||
      // sentence end, but not "e.g." or "3.5"
      ch === '.' && /\s/.test(next) && /[a-z)\]]{3}$/i.test(current)
    );

    if (isSeparator) push();
    else current += ch;
  }
  push();

  const seen = new Set();
  return parts
    .map(clean)
    .map((t) => t.replace(/^(and|&)\s+/i, '').replace(/^\d{1,2}[.)]\s*/, ''))
    .filter((t) => {
      const key = t.toLowerCase();
      if (t.length < 3 || t.length > 140 || !/[a-z]/i.test(t) || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 40);
};

// Join wrapped PDF lines; a new bullet or numbered line starts a new topic.
const joinLines = (lines) => lines.reduce((acc, raw) => {
  const line = raw.trim();
  if (!line) return acc;
  if (!acc) return line;
  if (/^([•▪●*]|\d{1,2}[.)]\s|[-–]\s)/.test(line)) return `${acc}; ${line.replace(/^([•▪●*]|\d{1,2}[.)]|[-–])\s*/, '')}`;
  if (/-$/.test(acc) && /^[a-z]/.test(line)) return acc.slice(0, -1) + line;
  return `${acc} ${line}`;
}, '');

const listAfter = (lines, pattern) => {
  const start = lines.findIndex((l) => pattern.test(l));
  if (start === -1) return [];
  const out = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (SECTION_END.test(line) || HEADING.test(line)) break;
    if (line) out.push(line.replace(/^(\d{1,2}[.)]|[•▪●*-]|CO\s*\d\s*[:.-]?)\s*/i, ''));
    if (out.length >= 10) break;
  }
  return out;
};

const parseSyllabusText = (raw) => {
  const lines = String(raw || '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((l) => !/^\s*(page\s*)?\d{1,3}(\s*(of|\/)\s*\d{1,3})?\s*$/i.test(l));

  const blocks = [];
  let block = null;
  lines.forEach((line) => {
    const heading = line.match(HEADING);
    if (heading) {
      block = { number: toNumber(heading[2]), kind: heading[1], rest: heading[3], body: [] };
      blocks.push(block);
    } else if (SECTION_END.test(line)) {
      block = null;
    } else if (block) {
      block.body.push(line);
    }
  });

  const modules = blocks.map((b) => {
    const body = b.body.slice();
    let rest = clean(b.rest);
    let title = '';

    // "Module 1: Introduction: a, b, c" carries the title and topics on one line.
    const colon = rest.indexOf(':');
    if (colon > 2 && colon < 80) {
      title = clean(rest.slice(0, colon));
      body.unshift(rest.slice(colon + 1));
      rest = '';
    } else if (rest && rest.length <= 80 && !/[,;]/.test(rest)) {
      title = rest;
    } else if (rest) {
      body.unshift(rest);
    }

    // Title on the next line: short, no list punctuation, followed by more text.
    if (!title) {
      const first = body.findIndex((l) => clean(l));
      if (first !== -1) {
        const candidate = clean(body[first]);
        const hasMore = body.slice(first + 1).some((l) => clean(l));
        if (hasMore && candidate.length <= 60 && !/[,;.]/.test(candidate)) {
          title = candidate;
          body.splice(first, 1);
        }
      }
    }

    const content = joinLines(body).replace(HOURS, ' ').replace(/\s+/g, ' ').trim();
    const topics = splitTopics(content);
    const label = `${b.kind[0].toUpperCase()}${b.kind.slice(1).toLowerCase()} ${b.number}`;
    return {
      moduleNumber: b.number,
      title: title || topics[0] || label,
      content: (content || title || label).slice(0, 4000),
      topics: topics.length ? topics : title ? [title] : []
    };
  }).filter((m) => m.topics.length);

  // Syllabi often list modules twice (contents table, then detail): keep the richest of each number.
  const best = new Map();
  modules.forEach((m) => {
    const existing = best.get(m.moduleNumber);
    if (!existing || m.content.length > existing.content.length) best.set(m.moduleNumber, m);
  });

  return {
    modules: [...best.values()].sort((a, b) => a.moduleNumber - b.moduleNumber),
    textbooks: listAfter(lines, /^\s*text\s*books?\b/i),
    outcomes: listAfter(lines, /^\s*course\s+outcomes?\b/i)
  };
};

module.exports = { parseSyllabusText, splitTopics };
