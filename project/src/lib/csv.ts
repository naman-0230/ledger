// Minimal, robust CSV parser — handles quoted fields, escaped quotes, commas inside quotes

export type CsvRow = Record<string, string>;

export function parseCSV(text: string): { headers: string[]; rows: CsvRow[] } {
  const lines = splitLines(text);
  if (lines.length === 0) return { headers: [], rows: [] };

  const headers = parseLine(lines[0]).map((h) => h.trim());
  const rows: CsvRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const values = parseLine(line);
    const row: CsvRow = {};
    headers.forEach((h, idx) => {
      row[h] = (values[idx] ?? "").trim();
    });
    rows.push(row);
  }

  return { headers, rows };
}

// Split into lines while respecting quoted newlines
function splitLines(text: string): string[] {
  const lines: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      // Check for escaped quote ""
      if (inQuotes && text[i + 1] === '"') {
        current += '""';
        i++;
      } else {
        inQuotes = !inQuotes;
        current += c;
      }
    } else if ((c === "\n" || c === "\r") && !inQuotes) {
      if (current) lines.push(current);
      current = "";
      if (c === "\r" && text[i + 1] === "\n") i++;
    } else {
      current += c;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function parseLine(line: string): string[] {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (c === "," && !inQuotes) {
      values.push(current);
      current = "";
    } else {
      current += c;
    }
  }
  values.push(current);
  return values;
}

// Attempt to parse a date string from various formats
export function parseFlexibleDate(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;

  // Already ISO
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);

  // DD/MM/YYYY or MM/DD/YYYY or DD-MM-YYYY
  const m = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/.exec(s);
  if (m) {
    let [_, a, b, y] = m;
    let year = Number(y);
    if (year < 100) year += 2000;
    // Assume DD/MM/YYYY (most common outside US)
    const day = Number(a);
    const month = Number(b);
    if (month > 12) {
      // Definitely MM/DD if month > 12 in first position — swap
      return `${year}-${String(day).padStart(2, "0")}-${String(month).padStart(2, "0")}`;
    }
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  // Fallback — let Date try
  const d = new Date(s);
  if (!Number.isNaN(d.valueOf())) return d.toISOString().slice(0, 10);
  return null;
}

// Attempt to parse an amount — handles $, commas, parentheses (negatives)
export function parseFlexibleAmount(raw: string): number | null {
  if (!raw || !raw.trim()) return null;
  let s = raw.trim();
  let negative = false;

  // Parentheses = negative (accounting style)
  if (s.startsWith("(") && s.endsWith(")")) {
    negative = true;
    s = s.slice(1, -1);
  }
  // Leading minus
  if (s.startsWith("-")) {
    negative = true;
    s = s.slice(1);
  }
  // Strip currency symbols and commas
  s = s.replace(/[$€£¥₹,\s]/g, "");
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return negative ? -n : n;
}