// Downloads made in the browser: revision packs, calendars, data exports.
export function saveFile(name, content, type = 'text/plain') {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name.replace(/[^\w.-]+/g, '_');
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A single self-contained page that opens without any connection. */
export function offlinePack(title, text) {
  saveFile(`${title}.html`, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(title)}</title><body style="font-family:monospace;max-width:40em;margin:2em auto;padding:0 1em;white-space:pre-wrap"><h1>${escapeHtml(title)}</h1>${escapeHtml(text)}`, 'text/html');
}

const stamp = (d) => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, '');

/** Standard calendar file that phone calendars can import. */
export function calendarFile(events) {
  const body = events.map((e, i) => [
    'BEGIN:VEVENT',
    `UID:lrnnest-${i}-${stamp(e.at)}`,
    `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(e.at)}`,
    `SUMMARY:${String(`${e.type}: ${e.title}`).replace(/[\r\n,;]+/g, ' ')}`,
    'END:VEVENT'
  ].join('\r\n'));
  saveFile('lrnnest.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LrnNest//EN', ...body, 'END:VCALENDAR'].join('\r\n'), 'text/calendar');
}
