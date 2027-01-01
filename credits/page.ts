import type { Asset, Words } from "./assets.ts";
import type { Library } from "./libraries.ts";

type Details = {
  author: string;
  /** The address of the source code. */
  repository: string;
  /** The app's own licence. */
  licence: string;
  css: string;
  assets: Asset[];
  libraries: Library[];
};

/** A whole page, with no scripts, so that it opens wherever the galaxy can't. */
export function renderPage({ author, repository, licence, css, assets, libraries }: Details) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Credits - Gitlactica</title>
    <style>${css}</style>
  </head>
  <body>
    <main>
      <h1>Credits</h1>
      <p>
        Gitlactica is by ${escape(author)}.
        Its ${link("source code", repository)} is free to use under the
        ${link(`${licence} licence`, `${repository}/blob/HEAD/LICENSE`)}.
      </p>
      <p>${link("Open the galaxy from the start", "/")}</p>

      <h2>Assets</h2>
      <p>These were made by other people, and keep their own licences.</p>
      <ul>${assets.map(renderAsset).join("")}</ul>

      <h2>Libraries</h2>
      <p>Gitlactica includes these open source libraries. Open one to read its licence.</p>
      ${libraries.map(renderLibrary).join("")}
    </main>
  </body>
</html>
`;
}

function renderAsset({ what, source, author, licence, copyright }: Asset) {
  const details = { Source: source, Author: author, Licence: licence, Copyright: copyright };
  const rows = Object.entries(details).map(
    ([name, words]) => `<div><dt>${name}</dt><dd>${renderWords(words)}</dd></div>`,
  );
  return `<li><h3>${renderWords(what)}</h3><dl>${rows.join("")}</dl></li>`;
}

function renderLibrary({ name, version, identifier, text, within }: Library) {
  const licence = identifier ? ` <span>${escape(identifier)}</span>` : "";
  const origin = within ? `<p>Included in ${escape(within)}.</p>` : "";
  // A browser drops one line break at the start of <pre>, so this keeps any in the text.
  return `<details>
        <summary>${escape(`${name} ${version}`)}${licence}</summary>
        ${origin}<pre>\n${escape(text)}</pre>
      </details>`;
}

function renderWords(words: Words[]) {
  return words.map(({ text, url }) => (url ? link(text, url) : escape(text))).join("");
}

function link(text: string, url: string) {
  return `<a href="${escape(url)}">${escape(text)}</a>`;
}

function escape(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
