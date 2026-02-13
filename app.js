const FB_NS = "http://www.gribuser.ru/xml/fictionbook/2.0";

const el = (id) => document.getElementById(id);
const tocEl = el("toc");
const contentEl = el("content");
const prevBtn = el("prevBtn");
const nextBtn = el("nextBtn");

let parts = [];
let currentIndex = 0;

init();

async function init() {
  const xmlText = await fetch("book.fb2").then(r => r.text());
  const xml = new DOMParser().parseFromString(xmlText, "application/xml");

  // Basic metadata
  const bookTitle = textOfFirst(xml, "book-title");
  const author = authorName(xml);
  el("bookTitle").textContent = bookTitle || "FB2 Book";
  el("bookMeta").textContent = [author].filter(Boolean).join(" • ");

  // Get body + top-level sections (the 4 big parts in your file)
  const body = xml.getElementsByTagNameNS(FB_NS, "body")[0];
  const allSections = Array.from(body.getElementsByTagNameNS(FB_NS, "section"));
  parts = allSections.filter(s => s.parentNode === body);

  buildTOC();
  hookNav();
  showPart(0);
}

function buildTOC() {
  tocEl.innerHTML = "";
  parts.forEach((section, i) => {
    const btn = document.createElement("button");
    btn.className = "tocItem";
    btn.textContent = sectionTitle(section) || `Part ${i + 1}`;
    btn.addEventListener("click", () => showPart(i));
    tocEl.appendChild(btn);
  });
}

function hookNav() {
  prevBtn.addEventListener("click", () => showPart(currentIndex - 1));
  nextBtn.addEventListener("click", () => showPart(currentIndex + 1));
}

function showPart(i) {
  if (i < 0 || i >= parts.length) return;
  currentIndex = i;

  // TOC active state
  [...tocEl.children].forEach((b, idx) => b.classList.toggle("active", idx === i));

  // Buttons disabled at ends
  prevBtn.disabled = (i === 0);
  nextBtn.disabled = (i === parts.length - 1);

  // Render
  contentEl.innerHTML = "";
  renderSection(parts[i], contentEl, 2);

  // Scroll top
  document.getElementById("reader").scrollTop = 0;
}

function renderSection(sectionNode, mount, headingLevel) {
  // Title
  const t = sectionTitle(sectionNode);
  if (t) {
    const h = document.createElement(headingLevel <= 2 ? "h2" : "h3");
    h.textContent = t;
    mount.appendChild(h);
  }

  // Walk children in order
  for (const child of Array.from(sectionNode.childNodes)) {
    if (child.nodeType === Node.ELEMENT_NODE) {
      const name = child.localName;

      if (name === "title") continue;

      if (name === "p") {
        const p = document.createElement("p");
        appendInline(child, p);
        mount.appendChild(p);
      }

      else if (name === "empty-line") {
        const s = document.createElement("div");
        s.className = "spacer";
        mount.appendChild(s);
      }

      else if (name === "cite") {
        const bq = document.createElement("blockquote");
        // cite can contain p / text-author etc
        for (const c of Array.from(child.childNodes)) {
          if (c.nodeType === Node.ELEMENT_NODE && c.localName === "p") {
            const p = document.createElement("p");
            appendInline(c, p);
            bq.appendChild(p);
          }
        }
        mount.appendChild(bq);
      }

      else if (name === "poem") {
        const box = document.createElement("div");
        box.className = "poem";
        const lines = child.getElementsByTagNameNS(FB_NS, "v");
        Array.from(lines).forEach(v => {
          const line = document.createElement("div");
          line.className = "line";
          line.textContent = v.textContent || "";
          box.appendChild(line);
        });
        mount.appendChild(box);
      }

      else if (name === "section") {
        mount.appendChild(document.createElement("hr"));
        renderSection(child, mount, headingLevel + 1);
      }
    }
  }
}

function appendInline(fromNode, toEl) {
  for (const node of Array.from(fromNode.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      toEl.appendChild(document.createTextNode(node.nodeValue));
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const name = node.localName;

      if (name === "emphasis") {
        const em = document.createElement("em");
        appendInline(node, em);
        toEl.appendChild(em);
      } else {
        // fallback: just keep the text
        toEl.appendChild(document.createTextNode(node.textContent || ""));
      }
    }
  }
}

function sectionTitle(sectionNode) {
  const titleEl = sectionNode.getElementsByTagNameNS(FB_NS, "title")[0];
  if (!titleEl) return "";
  const ps = Array.from(titleEl.getElementsByTagNameNS(FB_NS, "p"));
  const t = ps.map(p => (p.textContent || "").trim()).filter(Boolean).join(" ");
  return t;
}

function textOfFirst(xml, tagLocal) {
  const node = xml.getElementsByTagNameNS(FB_NS, tagLocal)[0];
  return node?.textContent?.trim() || "";
}

function authorName(xml) {
  const a = xml.getElementsByTagNameNS(FB_NS, "author")[0];
  if (!a) return "";
  const first = a.getElementsByTagNameNS(FB_NS, "first-name")[0]?.textContent?.trim() || "";
  const last = a.getElementsByTagNameNS(FB_NS, "last-name")[0]?.textContent?.trim() || "";
  return [first, last].filter(Boolean).join(" ");
}
