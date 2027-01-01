/** Part of a table cell. */
export type Words = { text: string; url?: string };

const columns = {
  what: "What",
  source: "Source",
  author: "Author",
  licence: "Licence",
  copyright: "Copyright",
} as const;

export type Asset = Record<keyof typeof columns, Words[]>;

/** Reads the table in ASSETS.md. Links in it are relative to `base`. */
export function parseAssets(markdown: string, base: string): Asset[] {
  const [head = [], , ...rows] = markdown
    .split("\n")
    .filter((line) => line.startsWith("|"))
    .map(cellsOf);

  const places = Object.entries(columns).map(([key, title]) => {
    const place = head.indexOf(title);
    if (place < 0) throw new Error(`The table in ASSETS.md has no ${title} column.`);
    return { key, title, place };
  });

  return rows.map((cells) => {
    const entries = places.map(({ key, title, place }) => {
      const cell = cells[place];
      if (!cell) throw new Error(`In ASSETS.md, ${cells[0]} has no ${title}.`);
      return [key, parseWords(cell, base)];
    });
    return Object.fromEntries(entries) as Asset;
  });
}

function cellsOf(row: string) {
  return row.split("|").slice(1, -1).map((cell) => cell.trim());
}

/** Understands links and code, which is all the table uses. */
function parseWords(cell: string, base: string): Words[] {
  const pieces = cell.replaceAll("`", "").split(/(\[[^\]]+\]\([^)]+\))/);
  return pieces.filter(Boolean).map((piece) => {
    const [, text, url] = /^\[(.+)\]\((.+)\)$/.exec(piece) ?? [];
    return text && url ? { text, url: new URL(url, base).href } : { text: piece };
  });
}
