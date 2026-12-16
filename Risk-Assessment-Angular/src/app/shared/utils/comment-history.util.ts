export interface CommentEntry {
  author: string;
  date: string;   // as stored, e.g. 15.12.2026
  text: string;
}

// Entry header: "<name> - <d.m.yyyy> : <comment>". Spacing around "-" and ":" varies, e.g. "Inspector- 15.12.2026: reject".
const ENTRY_HEADER = /^(.*?)\s*-\s*(\d{1,2}[./]\d{1,2}[./]\d{4})\s*:\s*(.*)$/;
// Older entries were joined with commas instead of new lines; split at a comma only when a new header follows it.
const LEGACY_COMMA_SPLIT = /,(?=[^,\n]*?\s*-\s*\d{1,2}[./]\d{1,2}[./]\d{4}\s*:)/;

function toTime(date: string): number {
  const m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(date || '');
  return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getTime() : 0;
}

/**
 * Turns the stored comment history (one string, or an array of lines) into entries, newest first.
 * A line without a header continues the previous comment. Comments of the same day keep their stored
 * order, so the one stored last (the newest) comes first.
 */
export function parseCommentHistory(history: string | string[] | null | undefined): CommentEntry[] {
  const raw = Array.isArray(history) ? history.join('\n') : history;
  if (!raw || typeof raw !== 'string' || raw.trim().toLowerCase() === 'null') return [];

  const entries: CommentEntry[] = [];
  raw.split(/\r?\n/).forEach(rawLine => {
    rawLine.split(LEGACY_COMMA_SPLIT).forEach(line => {
      const match = ENTRY_HEADER.exec(line);
      if (match) {
        entries.push({ author: match[1].trim(), date: match[2], text: match[3] });
      } else if (entries.length) {
        entries[entries.length - 1].text += '\n' + line;
      } else if (line.trim()) {
        entries.push({ author: '', date: '', text: line });
      }
    });
  });

  entries.forEach(e => e.text = e.text.trim());
  return entries
    .map((entry, index) => ({ entry, index, time: toTime(entry.date) }))
    .sort((a, b) => (b.time - a.time) || (b.index - a.index))
    .map(x => x.entry);
}
