"use strict";
// Screens of Sajhya Vault. All data comes from the C# program through the bridge; nothing is stored in the page, and the page cannot reach the internet.
(function () {
  const P = window.PRESETS;
  const root = document.getElementById("root");

  // appending null or false to the page would print the words "null" or "false": leave such empty slots out everywhere
  const nativeAppend = Element.prototype.append;
  Element.prototype.append = function (...nodes) { return nativeAppend.apply(this, nodes.filter((n) => n != null && n !== false)); };

  // ------------------------------------------------------------------ bridge (webapp build: talks to the Django backend over fetch, same {id,cmd,args} -> {id,ok,data|error} shape the desktop app used)
  let seq = 0;
  const csrfToken = JSON.parse(document.getElementById("csrf-token").textContent);
  // Print, Save as PDF and Email run in the browser: the print dialog doubles as "Save as PDF"; Email opens a draft message
  function browserPrint(args) {
    const old = document.title;
    document.documentElement.style.setProperty("--top-space", topSpaceCm() + "cm");
    document.title = String(args.fileName || args.title || old).replace(/\.pdf$/i, "");   // the print dialog suggests this as the PDF file name
    const restore = () => { document.title = old; window.removeEventListener("afterprint", restore); };
    window.addEventListener("afterprint", restore);
    window.print();
    setTimeout(restore, 60000);
  }
  async function call(cmd, args) {
    if (cmd === "printDoc") { browserPrint(args || {}); return {}; }
    const id = String(++seq);
    const res = await fetch("/api/bridge", { method: "POST", headers: { "Content-Type": "application/json", "X-CSRFToken": csrfToken }, body: JSON.stringify({ id, cmd, args: args || {} }) });
    const m = await res.json();
    if (!m.ok) { if (m.signedOut) { alert(m.error); location.reload(); } throw new Error(m.error || "Something went wrong."); }
    return m.data;
  }

  // ------------------------------------------------------------------ small DOM helpers (text only: never innerHTML)
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === false || v == null) continue;
      if (k === "class") el.className = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "style") el.style.cssText = v;   // set through the style object: allowed by the page policy, unlike an inline attribute
      else if (k === "value") el.value = v;
      else if (k === "checked") el.checked = !!v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return el;
  }
  const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); };
  const show = (...nodes) => { clear(root); root.append(...nodes); };
  const errBox = () => h("div", { class: "err hidden" });
  const setErr = (box, msg) => { box.textContent = msg || ""; box.classList.toggle("hidden", !msg); };
  const today = () => new Date().toISOString().slice(0, 10);
  const field = (label, input, hint) => h("label", { class: "f" }, label, input, hint ? h("span", { class: "hint" }, hint) : null);
  function age(dob) { if (!dob) return ""; const d = new Date(dob), n = new Date(); let a = n.getFullYear() - d.getFullYear(); if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) a--; return a >= 0 && a < 130 ? a + " y" : ""; }
  const ageOf = (p) => { const a = age(p && p.dateOfBirth); return a ? (p.dobEstimated ? "~" : "") + a : ""; };   // "~" when only the age was known
  const who = (p) => [p.code, p.sex, ageOf(p), p.phone, p.address].filter(Boolean).join(" · ");
  // every word typed must be found in the patient's details: name, ID, phone (spaces and dashes ignored), address, sex, age, date of birth, any other saved text
  function matches(p, terms) {
    if (!terms.length) return true;
    const sex = { F: "female woman", M: "male man", O: "other" }[p.sex] || "";
    const text = [p.name, p.code, p.phone, p.address, sex, ageOf(p), p.dateOfBirth, ...Object.values(p).filter((v) => typeof v === "string")].join(" ").toLowerCase();
    const digits = text.replace(/[^0-9]/g, "");
    const squash = (x) => x.replace(/[\s\-_.]/g, "");
    const code = squash(String(p.code || "").toLowerCase());
    return terms.every((t) => text.includes(t) || (code && code.includes(squash(t))) || (/^[0-9+\-]+$/.test(t) && digits.includes(t.replace(/[^0-9]/g, ""))));
  }
  // ---- the clinic's letterhead at the top of every printed page one, and a signature line at the end
  function letterheadEl(visible) {
    const l = state.letterhead || {};
    if (!l.clinicName && !l.address && !l.phone && !l.email && !l.registration && !l.logo && !l.therapistName) return visible ? h("p", { class: "muted" }, "Nothing entered yet.") : document.createDocumentFragment();   // an empty fragment: appending null would print the word "null"
    const lines = [l.address, l.phone, l.email].filter(Boolean).join("  ·  ");
    return h("div", { class: (visible ? "" : "print-only ") + "letterhead" },
      l.logo ? h("img", { class: "lh-logo", src: l.logo, alt: "" }) : null,
      h("div", { class: "lh-text" }, l.clinicName ? h("div", { class: "lh-name" }, l.clinicName) : null, l.tagline ? h("div", { class: "lh-tag" }, l.tagline) : null,
        lines ? h("div", { class: "lh-line" }, lines) : null, l.registration ? h("div", { class: "lh-line" }, l.registration) : null));
  }
  function signatureEl() {
    const l = state.letterhead || {};
    if (!l.therapistName && !l.qualification) return document.createDocumentFragment();
    return h("div", { class: "print-only signature" }, h("div", { class: "sig-line" }), h("div", {}, [l.therapistName, l.qualification].filter(Boolean).join(", ")), l.registration ? h("div", { class: "small" }, l.registration) : null);
  }

  // "Name-code-rest.pdf": the patient's name (without characters Windows does not allow in file names) comes first
  const pdfName = (p, rest) => [String(p.name || "").replace(/[<>:"\/\\|?*\u0000-\u001f]/g, "").replace(/\s+/g, "_").replace(/^[._]+|[._]+$/g, "").slice(0, 60), p.code, rest].filter(Boolean).join("-") + ".pdf";
  // blank space (cm) left at the top of printed and exported pages for a clinic's own letterhead paper; set in Settings
  const topSpaceCm = () => { const v = parseFloat(state.letterhead && state.letterhead.topSpaceCm); return Number.isFinite(v) && v >= 0 ? Math.min(v, 12) : 2; };
  async function printDoc(fileName, title) { try { await call("printDoc", { fileName, title }); } catch (e) { alert(e.message); } }

  // ------------------------------------------------------------------ Share: Print, Save as PDF, Save as DOCX
  // The app holds no patient name or demographics. When a file is made, the clinician types them in a pop-up; they go into that file only and are never stored.
  const val = (x) => (typeof x === "function" ? x() : x);
  async function askDemographics() {
    const name = h("input", { placeholder: "Full name", autocomplete: "off" }), age = h("input", { placeholder: "e.g. 42", autocomplete: "off" });
    const sex = h("select", {}, [["", "-"], ["Female", "Female"], ["Male", "Male"], ["Other", "Other"]].map(([v, l]) => h("option", { value: v }, l)));
    const contact = h("input", { placeholder: "Phone (optional)", autocomplete: "off" }), address = h("input", { placeholder: "Address (optional)", autocomplete: "off" });
    const ok = await dialogBox("Patient details for this file", [
      h("p", { class: "muted small" }, "For the patient's privacy, no name or personal details are stored in this system. Type them here and they are written into this file only. Leave anything blank to leave it out."),
      h("div", { class: "grid" }, field("Name", name), field("Age", age), field("Sex", sex), field("Contact", contact), field("Address", address))],
      "Create file");
    if (!ok) return null;
    return { name: name.value.trim(), age: age.value.trim(), sex: sex.value, contact: contact.value.trim(), address: address.value.trim() };
  }
  const safeName = (x) => String(x || "").replace(/[<>:"\/\\|?*\u0000-\u001f]/g, "").replace(/\s+/g, "_").replace(/^[._]+|[._]+$/g, "").slice(0, 60);
  const demoLines = (d, code) => [["Patient", d.name], ["Patient ID", code], ["Age", d.age], ["Sex", d.sex], ["Contact", d.contact], ["Address", d.address]].filter(([, v]) => v);

  // a clean copy of the screen that is showing (without buttons, tabs and anything hidden), with the typed details at the top
  function exportClone(d, code) {
    const src = state.main, wrap = h("div", { class: "export-root" });
    const copy = src.cloneNode(true);
    const orig = [src, ...src.querySelectorAll("*")], dup = [copy, ...copy.querySelectorAll("*")];
    orig.forEach((o, i) => { if (dup[i] && getComputedStyle(o).display === "none") dup[i].setAttribute("data-drop", "1"); });   // whatever is hidden on screen (a tab that is not open) is left out
    copy.querySelectorAll("[data-drop]").forEach((e) => e.remove());
    copy.querySelectorAll(".letter, .noprint, button, .tabs, input[type=checkbox], script, style, datalist").forEach((e) => e.remove());
    copy.querySelectorAll(".muted").forEach((e) => { if (/^Name:\s*_+/.test(e.textContent.trim())) e.remove(); });   // the blank "Name: ____" line is replaced by the typed details
    copy.querySelectorAll("input, textarea, select").forEach((e) => { const t = h("span", {}, e.tagName === "SELECT" ? (e.selectedOptions[0] ? e.selectedOptions[0].textContent : "") : e.value); e.replaceWith(t); });
    const lines = demoLines(d, copy.textContent.includes(code) ? "" : code);   // the patient ID is added only when the page does not already show it
    const block = lines.length ? h("div", { class: "export-demo" }, h("h3", {}, "Patient details"), h("p", {}, lines.map(([k, v], i) => [i ? "   |   " : "", h("b", {}, k + ": "), v]).flat())) : null;
    const first = copy.querySelector(".letterhead");
    if (block) { if (first && first.parentNode === copy) first.after(block); else copy.prepend(block); }
    wrap.append(copy);
    return wrap;
  }

  // ---- PDF: the page is drawn to a picture and cut into A4 sheets (this also keeps Nepali text exact)
  async function savePdf(wrap, base) {
    if (!window.html2canvas || !window.jspdf) throw new Error("The PDF tools did not load. Reload the page and try again.");
    wrap.classList.add("export-live"); wrap.style.paddingTop = Math.round(24 + topSpaceCm() * 37.8) + "px"; document.body.append(wrap);
    try {
      const cv = await window.html2canvas(wrap, { scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false });
      const doc = new window.jspdf.jsPDF({ unit: "pt", format: "a4" }), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 28;
      const pw = W - 2 * M, ph = H - 2 * M, slicePx = Math.floor(cv.width * ph / pw);
      for (let y = 0, page = 0; y < cv.height; y += slicePx, page++) {
        const hh = Math.min(slicePx, cv.height - y), part = document.createElement("canvas"); part.width = cv.width; part.height = hh;
        const ctx = part.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, part.width, hh); ctx.drawImage(cv, 0, y, cv.width, hh, 0, 0, cv.width, hh);
        if (page) doc.addPage();
        doc.addImage(part.toDataURL("image/jpeg", 0.92), "JPEG", M, M, pw, hh * pw / cv.width);
      }
      doc.save(base + ".pdf");
    } finally { wrap.remove(); }
  }

  // ---- DOCX: a real Word file written here, with no outside library (a .docx is a zip of a few XML files)
  const BLOCK = new Set(["DIV", "P", "H1", "H2", "H3", "H4", "UL", "OL", "LI", "TABLE", "SECTION", "HEADER", "FOOTER", "FIGURE"]);
  const hasBlock = (n) => n.nodeType === 1 && (BLOCK.has(n.tagName) || [...n.children].some(hasBlock));
  const xesc = (t) => String(t).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
  const run = (t, o = {}) => `<w:r><w:rPr>${o.b ? "<w:b/>" : ""}${o.sz ? `<w:sz w:val="${o.sz}"/>` : ""}</w:rPr><w:t xml:space="preserve">${xesc(t)}</w:t></w:r>`;
  function runsOf(n, o = {}) {
    if (n.nodeType === 3) return n.nodeValue.replace(/\s+/g, " ") ? run(n.nodeValue.replace(/\s+/g, " "), o) : "";
    if (n.nodeType !== 1) return "";
    if (n.tagName === "BR") return "<w:r><w:br/></w:r>";
    if (n.tagName === "IMG" || n.tagName === "SVG" || n.tagName === "CANVAS") return "";
    const b = o.b || /^(B|STRONG|H1|H2|H3|H4|TH)$/.test(n.tagName) || (n.classList && n.classList.contains("badge") && false);
    return [...n.childNodes].map((c) => runsOf(c, { ...o, b })).join("");
  }
  const para = (runs, o = {}) => runs.replace(/<w:r>/g, "<w:r>").trim() ? `<w:p><w:pPr><w:spacing w:before="${o.before || 0}" w:after="${o.after == null ? 80 : o.after}"/>${o.ind ? `<w:ind w:left="${o.ind}"/>` : ""}</w:pPr>${runs}</w:p>` : "";
  function tableXml(t) {
    const rows = [...t.querySelectorAll("tr")].filter((tr) => tr.closest("table") === t);
    const w = 9500, ncol = Math.max(1, ...rows.map((tr) => tr.children.length)), cw = Math.floor(w / ncol), bd = (k) => `<w:${k} w:val="single" w:sz="4" w:space="0" w:color="999999"/>`;
    const body = rows.map((tr) => `<w:tr>${[...tr.children].map((c) => {
      const inner = hasBlock(c) ? walk(c) : para(runsOf(c, c.tagName === "TH" ? { b: true } : {}), { after: 20 });
      return `<w:tc><w:tcPr><w:tcW w:w="${cw}" w:type="dxa"/></w:tcPr>${inner || "<w:p/>"}</w:tc>`;
    }).join("")}</w:tr>`).join("");
    return `<w:tbl><w:tblPr><w:tblW w:w="${w}" w:type="dxa"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(bd).join("")}</w:tblBorders></w:tblPr><w:tblGrid>${Array(ncol).fill(`<w:gridCol w:w="${cw}"/>`).join("")}</w:tblGrid>${body}</w:tbl><w:p/>`;
  }
  function walk(node, depth = 0) {
    let out = "", pend = "";
    const flush = () => { out += para(pend); pend = ""; };
    for (const c of node.childNodes) {
      if (c.nodeType === 3 || (c.nodeType === 1 && !hasBlock(c))) { pend += runsOf(c); continue; }
      if (c.nodeType !== 1) continue;
      flush();
      const tag = c.tagName;
      if (/^H[1-4]$/.test(tag)) out += para(runsOf(c, { b: true, sz: tag === "H1" ? 36 : tag === "H2" ? 30 : 26 }), { before: 160, after: 80 });
      else if (tag === "TABLE") out += tableXml(c);
      else if (tag === "UL" || tag === "OL") { [...c.children].forEach((li, i) => { const deep = [...li.children].some(hasBlock); out += deep ? walk(li, depth + 1) : para(run((tag === "OL" ? (i + 1) + ". " : "\u2022 ")) + runsOf(li), { ind: 360 + depth * 360, after: 40 }); }); }
      else if (tag === "LI") out += para(run("\u2022 ") + runsOf(c), { ind: 360 });
      else out += walk(c, depth);
    }
    flush();
    return out;
  }
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (u) => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zipStore(files) {   // files: [[name, string]]; stored without compression
    const enc = new TextEncoder(), parts = [], central = []; let off = 0;
    const u16 = (v) => [v & 255, (v >>> 8) & 255], u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    for (const [name, text] of files) {
      const nb = enc.encode(name), data = enc.encode(text), crc = crc32(data);
      const local = new Uint8Array([0x50, 0x4b, 3, 4, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0)]);
      parts.push(local, nb, data);
      central.push(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nb);
      off += local.length + nb.length + data.length;
    }
    const cl = central.reduce((a, b) => a + b.length, 0), end = new Uint8Array([0x50, 0x4b, 5, 6, ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cl), ...u32(off), ...u16(0)]);
    return new Blob([...parts, ...central, end], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }
  function saveDocx(wrap, base) {
    const body = `<w:p><w:pPr><w:spacing w:before="${Math.round(topSpaceCm() * 567)}" w:after="0"/></w:pPr></w:p>` + walk(wrap);   // blank space at the top of page one, for a clinic letterhead
    const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="1000" w:bottom="1000" w:left="1000" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>`;
    const blob = zipStore([
      ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`],
      ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`],
      ["word/document.xml", doc]]);
    const a = h("a", { href: URL.createObjectURL(blob), download: base + ".docx" }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  // one button that opens a short list: Print, Save as PDF, Save as DOCX. `rest` and `title` name the file and may be given as functions.
  function shareMenu(p, rest, title) {
    const list = h("div", { class: "menu-list hidden" }), btn = h("button", {}, "Share ▾");
    const close = () => list.classList.add("hidden");
    const make = (kind) => async () => {
      try {
        const d = await askDemographics(); if (!d) return;
        const base = [p.code, val(rest)].filter(Boolean).join("-"), wrap = exportClone(d, p.code);
        if (kind === "pdf") await savePdf(wrap, base); else saveDocx(wrap, base);
      } catch (e) { alert(e.message || "Could not create the file."); }
    };
    [["Print", () => printDoc(pdfName(p, val(rest)), val(title))], ["Save as PDF", make("pdf")], ["Save as DOCX", make("docx")]].forEach(([label, fn]) => { const b = h("button", { class: "menu-item" }, label); b.addEventListener("click", () => { close(); fn(); }); list.append(b); });
    btn.addEventListener("click", (e) => { e.stopPropagation(); list.classList.toggle("hidden"); });
    document.addEventListener("click", close);
    window.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    return h("div", { class: "menu noprint" }, btn, list);
  }
  function datalist(id, items) { return h("datalist", { id }, items.map((i) => h("option", { value: i }))); }

  let unlocked = false, localMode = false;   // localMode: no passphrase is asked for (this demo always runs in this mode - see Bridge.status)

  const state = { patients: [], patient: null, tab: "notes", search: "" };

  // ------------------------------------------------------------------ back and forward through the screens already visited
  let hist = [], pos = -1, replaying = false, curEntry = null, viewTurn = 0;
  function paintNav() {
    if (state.navBack) state.navBack.disabled = pos <= 0;
    if (state.navFwd) state.navFwd.disabled = pos >= hist.length - 1;
  }
  function go(step) {
    const to = pos + step;
    if (to < 0 || to >= hist.length || !unlocked) return;
    pos = to; curEntry = hist[pos]; replaying = true;
    try { curEntry.fn(...curEntry.args); } finally { replaying = false; }
    paintNav();
  }
  function track(fn, normalise) {
    return function (...args) {
      viewTurn++;
      if (!replaying) {
        const entry = { fn, args: normalise ? normalise(args) : args };
        hist.splice(pos + 1); hist.push(entry); pos = hist.length - 1; curEntry = entry; paintNav();
        return fn(...entry.args);
      }
      return fn(...args);
    };
  }
  window.addEventListener("keydown", (e) => {
    if (e.altKey && e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    if (e.altKey && e.key === "ArrowRight") { e.preventDefault(); go(1); }
  });
  window.addEventListener("mouseup", (e) => { if (e.button === 3) { e.preventDefault(); go(-1); } if (e.button === 4) { e.preventDefault(); go(1); } });

  // ------------------------------------------------------------------ license: activation, expiry notice
  function licenseBanner(lic) {
    document.querySelectorAll(".lic-banner").forEach((e) => e.remove());
    if (!lic || !lic.enforced || (lic.state !== "ExpiringSoon" && lic.state !== "Expired" && lic.state !== "ClockBehind")) return;
    const bar = h("div", { class: "lic-banner noprint" + (lic.state !== "ExpiringSoon" ? " expired" : "") }, h("span", { class: "grow" }, (lic.state === "Expired" ? "License expired. " : "") + lic.message));
    const enter = h("button", {}, "Enter new key"); enter.addEventListener("click", () => { if (unlocked) settingsScreen(); else activationScreen(lic); });
    if (lic.state !== "ClockBehind") bar.append(enter);
    if (lic.state === "ExpiringSoon") { const x = h("button", { title: "Hide until next start" }, "✕"); x.addEventListener("click", () => bar.remove()); bar.append(x); }
    root.before(bar);
  }
  async function refreshLicense() { state.license = await call("license"); licenseBanner(state.license); return state.license; }
  function activationScreen(lic, done) {
    const err = errBox(), key = h("textarea", { class: "lic-key", spellcheck: "false", placeholder: "SV1.…" }), go = h("button", { class: "primary" }, "Activate");
    if (lic && lic.message && lic.state !== "NotActivated") setErr(err, lic.message);
    go.addEventListener("click", async () => {
      setErr(err, ""); go.disabled = true;
      try { await call("activate", { key: key.value }); await refreshLicense(); if (done) done(); else start(); }
      catch (e) { setErr(err, e.message); go.disabled = false; }
    });
    show(h("div", { class: "center" }, h("div", { class: "card" }, h("div", { class: "brand" }, "Sajhya Vault"), h("h1", {}, "Activate"),
      h("p", { class: "muted" }, "Paste the license key you received. It is checked on this computer; nothing is sent anywhere."), field("License key", key), h("p", { class: "muted" }, "This computer's ID: ", h("b", {}, (lic && lic.machineId) || ""), "  (give it when asking for a key)"), err, h("div", { class: "row" }, go))));
    key.focus();
  }
  function licensePanel(lic) {
    if (!lic || !lic.enforced) return document.createDocumentFragment();
    const err = errBox(), key = h("textarea", { class: "lic-key", spellcheck: "false", placeholder: "SV1.… (paste a renewed key here)" }), go = h("button", {}, "Update license");
    go.addEventListener("click", async () => { setErr(err, ""); try { await call("activate", { key: key.value }); await refreshLicense(); settingsScreen(); } catch (e) { setErr(err, e.message); } });
    return h("div", {}, h("h1", { style: "margin-top:28px" }, "License"),
      h("div", { class: "panel" }, h("p", { class: lic.state === "Expired" || lic.state === "ClockBehind" ? "err" : "" }, lic.message), h("p", { class: "muted" }, "This computer's ID: ", h("b", {}, lic.machineId || "")), lic.clinic ? h("p", { class: "muted" }, "Licensed to " + lic.clinic + (lic.expires ? ", valid until " + lic.expires : "")) : null, field("New license key", key), err, h("div", { class: "row", style: "margin-top:10px" }, go)));
  }

  // ------------------------------------------------------------------ set up, recovery key, unlock
  async function start() {
    const sp = new URLSearchParams(location.search);
    if (sp.get("selftest")) return selftest(sp.get("selftest"));
    const s = await call("status");
    const lic = await refreshLicense();
    if (lic.enforced && (lic.state === "NotActivated" || lic.state === "Invalid")) return activationScreen(lic, () => start());
    if (!s.exists) return setupScreen();
    if (s.localKey) {   // no passphrase: this Windows account opens the vault by itself
      try { await call("unlockLocal"); localMode = true; unlocked = true; return mainScreen(); }
      catch (e) { return recoverScreen(e.message); }
    }
    unlockScreen();
  }

  // the screen shown after the idle time in no-passphrase mode: it hides the records, and one press opens them again
  function localLockScreen(message) {
    const err = errBox(); if (message) { err.textContent = message; err.classList.remove("hidden"); err.style.color = "var(--dark)"; }
    const go = h("button", { class: "primary" }, "Open");
    go.addEventListener("click", async () => { go.disabled = true; try { await call("unlockLocal"); unlocked = true; mainScreen(); } catch (e) { setErr(err, e.message); err.style.color = ""; go.disabled = false; } });
    show(h("div", { class: "center" }, h("div", { class: "card" }, h("div", { class: "brand" }, "Sajhya Vault"), h("h1", {}, "Locked"), h("p", { class: "muted" }, "The records are hidden. They open on this computer for this Windows user."), err, h("div", { class: "row" }, go))));
    go.focus();
  }

  function setupScreen() {
    const err = errBox();
    const create = h("button", { class: "primary" }, "Create the vault");
    create.addEventListener("click", async () => {
      setErr(err, ""); create.disabled = true; create.textContent = "Creating... (a few seconds)";
      try { const r = await call("createLocal"); localMode = true; unlocked = true; recoveryScreen(r.recoveryKey, true); }
      catch (e) { setErr(err, e.message); create.disabled = false; create.textContent = "Create the vault"; }
    });
    const withPass = h("button", {}, "Protect it with a passphrase instead"); withPass.addEventListener("click", passphraseSetupScreen);
    const restoreB = h("button", {}, "Restore from a backup file");
    restoreB.addEventListener("click", async () => { setErr(err, ""); try { const r = await call("restore"); if (r.restored) recoverScreen("Backup restored. Open it with its recovery key."); } catch (e) { setErr(err, e.message); } });
    show(h("div", { class: "center" }, h("div", { class: "card" },
      h("div", { class: "brand" }, "Sajhya Vault"), h("h1", {}, "Set up your private record"),
      h("p", { class: "muted" }, "Notes, treatment plans and outcome measures are kept only on this computer. The program opens by itself for this Windows user, with no passphrase to remember, and the files stay encrypted so a copied folder or backup cannot be read on another computer."),
      err, h("div", { class: "row" }, create), h("div", { class: "row", style: "margin-top:8px" }, withPass, restoreB))));
  }

  function passphraseSetupScreen() {
    const err = errBox();
    const pass = h("input", { type: "password", autocomplete: "off" }), pass2 = h("input", { type: "password", autocomplete: "off" });
    const go = h("button", { class: "primary" }, "Create the vault");
    go.addEventListener("click", async () => {
      setErr(err, "");
      if (pass.value.length < 10) return setErr(err, "Use at least 10 characters. A few ordinary words together make a strong passphrase.");
      if (pass.value !== pass2.value) return setErr(err, "The two passphrases are not the same.");
      go.disabled = true; go.textContent = "Creating... (a few seconds)";
      try { const r = await call("create", { passphrase: pass.value }); localMode = false; unlocked = true; recoveryScreen(r.recoveryKey, false); }
      catch (e) { setErr(err, e.message); go.disabled = false; go.textContent = "Create the vault"; }
    });
    const restore = h("button", {}, "Restore from a backup file");
    restore.addEventListener("click", async () => {
      setErr(err, "");
      try { const r = await call("restore"); if (r.restored) unlockScreen("Backup restored. Enter its passphrase, or press Forgot the passphrase to open it with its recovery key."); } catch (e) { setErr(err, e.message); }
    });
    show(h("div", { class: "center" }, h("div", { class: "card" },
      h("div", { class: "brand" }, "Sajhya Vault"), h("h1", {}, "Set up your private record"),
      h("p", { class: "muted" }, "Notes, treatment plans and outcome measures are kept only on this computer, locked with a passphrase that only you know. Nobody else can read them, including the makers of this program."),
      field("Passphrase", pass, "At least 10 characters"), field("Type it again", pass2), err, h("div", { class: "row" }, go, restore))));
  }

  function recoveryScreen(key, local) {
    const ok = h("input", { type: "checkbox" }), go = h("button", { class: "primary", disabled: true }, "Continue");
    ok.addEventListener("change", () => { go.disabled = !ok.checked; });
    go.addEventListener("click", () => mainScreen());
    const print = h("button", {}, "Print this key");
    print.addEventListener("click", () => window.print());
    show(h("div", { class: "center" }, h("div", { class: "card" },
      h("div", { class: "brand" }, "Sajhya Vault"), h("h1", {}, "Your recovery key"),
      h("p", {}, local ? "This key is the ONLY way into your records on a new computer, or if this Windows account is reset or reinstalled. It is shown once. Print it and keep it somewhere safe, away from this computer."
        : "If you forget your passphrase, this key is the ONLY way back into your records. It is shown once. Print it and keep it somewhere safe, away from this computer."),
      h("div", { class: "recovery" }, key),
      h("p", { class: "muted small" }, "Nobody can recover your records without the passphrase or this key, not even us. That is the point of the lock."),
      h("label", { class: "row" }, ok, "I have saved this key in a safe place"), h("div", { class: "row" }, print, go))));
  }

  function unlockScreen(message) {
    const err = errBox(); if (message) { err.textContent = message; err.classList.remove("hidden"); err.style.color = "var(--dark)"; }
    const pass = h("input", { type: "password", autocomplete: "off" }), go = h("button", { class: "primary" }, "Unlock");
    const doUnlock = async () => {
      setErr(err, ""); err.style.color = ""; go.disabled = true; go.textContent = "Unlocking...";
      try { await call("unlock", { passphrase: pass.value }); localMode = false; unlocked = true; mainScreen(); }
      catch (e) { setErr(err, e.message); go.disabled = false; go.textContent = "Unlock"; pass.select(); }
    };
    go.addEventListener("click", doUnlock);
    pass.addEventListener("keydown", (e) => { if (e.key === "Enter") doUnlock(); });
    const forgot = h("button", {}, "Forgot the passphrase"); forgot.addEventListener("click", () => recoverScreen());
    show(h("div", { class: "center" }, h("div", { class: "card" },
      h("div", { class: "brand" }, "Sajhya Vault"), h("h1", {}, "Unlock"), field("Passphrase", pass), err, h("div", { class: "row" }, go, forgot), h("p", { class: "muted small", style: "margin-top:10px" }, "A vault made without a passphrase on another computer opens here with its recovery key: press Forgot the passphrase."))));
    pass.focus();
  }

  function recoverScreen(message) {
    const err = errBox(), key = h("input", { autocomplete: "off" }), np = h("input", { type: "password" }), np2 = h("input", { type: "password" });
    if (message) { err.textContent = message; err.classList.remove("hidden"); err.style.color = "var(--dark)"; }
    const go = h("button", { class: "primary" }, "Open with the recovery key"), back = h("button", {}, "Back");
    back.addEventListener("click", () => unlockScreen());
    go.addEventListener("click", async () => {
      setErr(err, ""); err.style.color = "";
      go.disabled = true;
      try {
        if (!np.value && !np2.value) { await call("recoverLocal", { recoveryKey: key.value }); localMode = true; }   // no passphrase: this Windows account opens it from now on
        else {
          if (np.value.length < 10) throw new Error("The new passphrase needs at least 10 characters.");
          if (np.value !== np2.value) throw new Error("The two passphrases are not the same.");
          await call("recover", { recoveryKey: key.value, newPassphrase: np.value }); localMode = false;
        }
        unlocked = true; mainScreen();
      } catch (e) { setErr(err, e.message); go.disabled = false; }
    });
    show(h("div", { class: "center" }, h("div", { class: "card" }, h("h1", {}, "Use the recovery key"),
      h("p", { class: "muted small" }, "Leave the passphrase boxes empty to open without a passphrase on this computer. Or type a new passphrase (at least 10 characters) to protect the vault with one."),
      field("Recovery key", key), field("New passphrase (optional)", np), field("Type it again", np2), err, h("div", { class: "row" }, go, back))));
  }

  // ------------------------------------------------------------------ main screen
  async function mainScreen() {
    try { await refreshLicense(); } catch { /* the notice is a courtesy */ }
    state.patients = await call("patients"); state.letterhead = await call("letterhead"); state.reasons = await call("visitReasons");
    const list = h("div", { class: "plist" }), main = h("div", { class: "main" });
    const search = h("input", { type: "search", placeholder: "Search by patient ID...", value: state.search });
    const searchB = h("button", { type: "button" }, "Search");
    const searchRow = h("div", { style: "display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px" }, search, searchB);
    const add = h("button", { class: "primary" }, "New patient");
    const setB = h("button", {}, "Settings"); setB.addEventListener("click", () => settingsScreen());
    const logoutB = h("button", {}, "Log out"); logoutB.addEventListener("click", async () => {
      try { await fetch("/logout/", { method: "POST", headers: { "X-CSRFToken": csrfToken } }); } catch { /* signing out locally still makes sense even if this failed */ }
      location.href = "/login/";
    });
    const brand = h("span", { class: "brand", title: "Dashboard" }, "Sajhya SOAP"); brand.addEventListener("click", () => dashboard());
    add.addEventListener("click", () => patientForm(null));
    const paint = () => {
      clear(list); const terms = state.search.toLowerCase().split(/\s+/).filter(Boolean);
      const rows = state.patients.filter((p) => matches(p, terms));
      if (!rows.length) list.append(h("div", { class: "muted", style: "padding:14px" }, state.patients.length ? "No match." : "No patients yet."));
      rows.forEach((p) => {
        const it = h("div", { class: "pitem" + (state.patient && state.patient.id === p.id ? " on" : "") }, h("div", { class: "n" }, h("span", { class: "badge" }, p.code)), reasonText(p) ? h("div", { class: "c" }, reasonText(p)) : null); it.addEventListener("click", () => openPatient(p.id)); list.append(it); });
    };
    const doSearch = () => { state.search = search.value; paint(); };
    search.addEventListener("input", doSearch);
    search.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); doSearch(); } });
    searchB.addEventListener("click", doSearch);
    // on a phone or tablet the patient list is a slide-in drawer, opened from the top bar and closed again once a patient is chosen
    const menuB = h("button", { class: "menu-btn", type: "button", "aria-label": "Patients" }, "☰ Patients");
    const backdrop = h("div", { class: "side-backdrop" });
    const appEl = h("div", { class: "app" });
    const setDrawer = (on) => appEl.classList.toggle("side-open", on);
    menuB.addEventListener("click", () => setDrawer(!appEl.classList.contains("side-open")));
    backdrop.addEventListener("click", () => setDrawer(false));
    list.addEventListener("click", () => setDrawer(false)); add.addEventListener("click", () => setDrawer(false)); brand.addEventListener("click", () => setDrawer(false));
    show(appEl);
    appEl.append(
      h("div", { class: "top" }, menuB, brand, h("span", { class: "grow" }), setB, logoutB),
      h("div", { class: "body" }, h("div", { class: "side" }, h("div", { class: "tools" }, searchRow, add), list), main), backdrop);
    state.main = main; state.paintList = paint; state.searchBox = search; paint(); paintNav();
    if (state.patient) { const r = replaying; replaying = true; openPatient(state.patient.id); replaying = r; } else { const r = replaying; replaying = true; dashboard(); replaying = r; }
  }

  async function openPatient(id, tab) {
    state.patient = state.patients.find((p) => p.id === id) || (await call("patient", { id }));
    if (tab) state.tab = tab;
    state.paintList();
    const main = state.main; clear(main);
    const p = state.patient;
    const edit = h("button", {}, "Edit details"); edit.addEventListener("click", () => patientForm(p));
    main.append(h("div", { class: "row" }, h("div", { class: "grow" }, h("h1", {}, h("span", { class: "badge" }, p.code)), reasonText(p) ? h("div", { class: "reason" }, h("b", {}, "Reason for visit: "), reasonText(p)) : null), edit));
    const tabs = h("div", { class: "tabs" }), body = h("div", {});
    [["notes", "SOAP notes"], ["plans", "Treatment plans"], ["assess", "Outcome measures"], ["decision", "Decision support"], ["telereha", "Telereha"], ["copm", "Goals (COPM)"]].forEach(([k, label]) => {
      const b = h("button", { class: state.tab === k ? "on" : "" }, label);
      b.addEventListener("click", () => { state.tab = k; openPatient(id); }); tabs.append(b);
    });
    main.append(tabs, body);
    try { await ({ notes: notesTab, plans: plansTab, assess: assessTab, decision: (b, pt) => window.SVDecision.tab(b, pt), telereha: telerehaTab, copm: copmTab })[state.tab](body, p); } catch (e) { body.append(h("div", { class: "err" }, e.message)); }
  }

  // the reasons for a visit are chosen from a list; the text next to them holds the details
  const reasonList = () => state.reasons || [];
  const reasonLabels = (codes) => (codes || []).map((c) => (reasonList().find((r) => r.code === c) || { label: c }).label);
  const reasonText = (p) => [reasonLabels(p && p.visitReasons).join(", "), p && p.reasonForVisit].filter(Boolean).join(" · ");
  function reasonPicker(selected, onChange) {
    const boxes = {};
    const get = () => reasonList().filter((r) => boxes[r.code].checked).map((r) => r.code);
    const el = h("div", { class: "flags reasons" }, reasonList().map((r) => {
      const c = h("input", { type: "checkbox", checked: (selected || []).includes(r.code) }); boxes[r.code] = c;
      c.addEventListener("change", () => onChange && onChange(get()));
      return h("label", {}, c, r.label);
    }));
    return { el, get, set: (code, on) => { if (boxes[code] && boxes[code].checked !== on) { boxes[code].checked = on; if (onChange) onChange(get()); } } };
  }
  // special tests recorded in the note for the reasons that have no structured assessment: a result per test and side, a blank meaning "not done"
  const TEST_RESULTS = [["positive", "Positive"], ["negative", "Negative"], ["inconclusive", "Inconclusive"]];
  const testKeys = (r, t) => (t.sided ? [["left", `${r.code}.${t.id}_l`], ["right", `${r.code}.${t.id}_r`]] : [["", `${r.code}.${t.id}`]]);
  function reasonTestsText(results, codes) {
    const parts = []; let anyBlank = false;
    reasonList().filter((r) => (codes || []).includes(r.code) && r.tests && r.tests.length).forEach((r) => {
      const buckets = { positive: [], negative: [], inconclusive: [] }; let blanks = 0;
      r.tests.forEach((t) => {
        const byResult = {};
        testKeys(r, t).forEach(([side, key]) => { const v = (results || {})[key]; if (!v) blanks++; else (byResult[v] = byResult[v] || []).push(side); });
        Object.entries(byResult).forEach(([v, sides]) => { const s = sides.filter(Boolean); (buckets[v] || []).push(s.length ? `${t.label} (${s.join(", ")})` : t.label); });
      });
      const line = TEST_RESULTS.filter(([v]) => buckets[v].length).map(([v, l]) => `${l}: ${buckets[v].join(", ")}`).join("; ");
      if (line) { parts.push(`${r.label}: ${line}.`); if (blanks) anyBlank = true; }
    });
    return parts.join(String.fromCharCode(10)) + (anyBlank && parts.length ? String.fromCharCode(10) + "Tests not recorded are not done." : "");   // said once, not for every reason
  }
  // a test result is chosen with radio buttons; the small x clears it (the test was not done)
  const RESULT_SHORT = { positive: "Pos", negative: "Neg", inconclusive: "In-con" };   // short on the screen, in full when hovered and in the saved note
  let radioGroups = 0;
  function resultRadios(value, onChange) {
    const name = "rr" + (++radioGroups), wrap = h("div", { class: "rr" });
    const radios = TEST_RESULTS.map(([v, l]) => {
      const r = h("input", { type: "radio", name, value: v }); r.checked = value === v;
      r.addEventListener("change", () => { clearBtn.classList.remove("hidden"); if (onChange) onChange(r.value); });
      wrap.append(h("label", { class: "opt", title: l }, r, RESULT_SHORT[v])); return r;
    });
    const clearBtn = h("button", { class: "rr-clear" + (value ? "" : " hidden"), title: "Clear: the test was not done" }, "×");
    clearBtn.addEventListener("click", () => { radios.forEach((r) => { r.checked = false; }); clearBtn.classList.add("hidden"); if (onChange) onChange(""); wrap.dispatchEvent(new Event("change", { bubbles: true })); });
    wrap.append(clearBtn);
    return { el: wrap, get: () => (radios.find((r) => r.checked) || {}).value || "" };
  }

  // tests that are not in a list: a name, a side and a result, typed by the therapist for a ticked reason
  function otherTestsText(rows, codes) {
    const parts = [];
    reasonList().filter((r) => (codes || []).includes(r.code)).forEach((r) => {
      const mine = (rows || []).filter((x) => x.reason === r.code && x.test);
      if (mine.length) parts.push(`${r.label}, other tests: ` + mine.map((x) => `${x.test}${x.side ? " (" + x.side + ")" : ""}${x.result ? ": " + ((TEST_RESULTS.find((t) => t[0] === x.result) || [0, x.result])[1]) : ": no result recorded"}`).join("; "));
    });
    return parts.join("\n");
  }
  const reasonConditions = (codes) => [...new Set(codes.map((c) => (reasonList().find((r) => r.code === c) || {}).condition).filter(Boolean))];

  // no demographic data is asked for here at all (no name, DOB, age, sex, phone, address) - only a
  // generated code identifies the patient online; the physio adds the patient's real name themselves,
  // by hand, on the exported document for this visit (see exportDoc)
  function patientForm(p) {
    const main = state.main; clear(main);
    const err = errBox();
    const reason = h("textarea", { rows: 2, placeholder: "e.g. for 3 weeks, after lifting (optional)" }, p ? p.reasonForVisit || "" : "");
    const picker = reasonPicker(p && p.visitReasons);
    const save = h("button", { class: "primary" }, p ? "Save" : "Enroll"), cancel = h("button", {}, "Cancel");
    picker.el.classList.add("reasons-wide");   // the reasons run in horizontal rows with larger text
    cancel.addEventListener("click", () => (p ? openPatient(p.id) : mainScreen()));
    save.addEventListener("click", async () => {
      try {
        const r = await call("savePatient", { id: p ? p.id : null, patient: { ...(p || {}), visitReasons: picker.get(), reasonForVisit: reason.value } });
        state.patients = await call("patients"); state.paintList(); openPatient(r.id);
      } catch (e) { setErr(err, e.message); }
    });
    main.append(h("h1", {}, p ? "Edit visit" : "New patient"), p ? null : h("p", { class: "muted" }, "No name or other patient details are collected here - just the reason for the visit. A code is generated to refer back to this patient on a later visit."),
      h("div", { class: "panel" }, h("div", { class: "grid one" }, field("Reason for visit", picker.el), field("Details", reason)), err, h("div", { class: "row" }, save, cancel)));
  }

  // ------------------------------------------------------------------ settings: the letterhead printed on notes and plans
  async function settingsScreen() {
    state.patient = null; state.paintList(); const main = state.main; clear(main);
    const l = { ...(await call("letterhead")) };
    const err = errBox(), preview = h("div", { class: "lh-preview" });
    const drawPreview = () => { clear(preview); const el = letterheadEl(true); if (el) preview.append(el); };
    const text = (key, label, hint) => { const el = h("input", { value: l[key] || "" }); el.addEventListener("input", () => { l[key] = el.value; state.letterhead = { ...l }; drawPreview(); }); return field(label, el, hint); };
    const file = h("input", { type: "file", accept: "image/png,image/jpeg" });
    file.addEventListener("change", () => {
      const f = file.files[0]; if (!f) return;
      const reader = new FileReader();
      reader.onload = () => { const img = new Image(); img.onload = () => {
        const k = Math.min(1, 360 / img.width, 140 / img.height), c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); l.logo = c.toDataURL("image/png"); state.letterhead = { ...l }; drawPreview(); };
        img.onerror = () => setErr(err, "That picture could not be read."); img.src = reader.result; };
      reader.readAsDataURL(f);
    });
    const clearLogo = h("button", {}, "Remove logo"); clearLogo.addEventListener("click", () => { l.logo = ""; state.letterhead = { ...l }; drawPreview(); });
    const save = h("button", { class: "primary" }, "Save letterhead");
    save.addEventListener("click", async () => { try { state.letterhead = await call("saveLetterhead", { letterhead: l }); setErr(err, ""); save.textContent = "Saved ✓"; setTimeout(() => (save.textContent = "Save letterhead"), 1500); } catch (e) { setErr(err, e.message); } });
    drawPreview();
    main.append(h("h1", {}, "Letterhead"), h("p", { class: "muted" }, "Printed at the top of every SOAP note and treatment plan, with a signature line at the end."),
      h("div", { class: "panel" }, h("div", { class: "grid two" }, text("clinicName", "Clinic name"), text("tagline", "Tagline (optional)"), text("address", "Address"), text("phone", "Phone"), text("email", "Email"),
        text("registration", "Registration number", "e.g. NHPC no."), text("therapistName", "Therapist name"), text("qualification", "Qualification", "e.g. BPT, MPT"), text("topSpaceCm", "Blank space at the top when printing (cm)", "Leave room for your own printed letterhead. Used when printing and saving PDF or DOCX. 0 to 12, for example 2.")),
        h("div", { class: "row", style: "margin-top:12px" }, field("Logo (PNG or JPEG)", file), clearLogo)),
      h("h3", {}, "Preview"), h("div", { class: "panel" }, preview), err, h("div", { class: "row" }, save), licensePanel(state.license));
  }

  // ------------------------------------------------------------------ dashboard (home)
  // To add a feature later: add one entry here. "ready" ones are shown as open tiles; the others as planned.
  const MODULES = [
    { title: "Patients", text: "Register people and find them by name, ID or phone.", ready: true, label: "New patient", run: () => patientForm(null) },
    { title: "SOAP notes", text: "Write, finalise and print notes. Finalised notes are locked.", ready: true, label: "Choose a patient", run: () => focusSearch() },
    { title: "Treatment plans", text: "Phases, goals and exercises for each patient.", ready: true, label: "Choose a patient", run: () => focusSearch() },
    { title: "Outcome measures", text: "Standard scales scored by the program, with change over time.", ready: true, label: "Choose a patient", run: () => focusSearch() },
    { title: "Exercise programmes", text: "Illustrated home programmes for patients.", ready: false },
    { title: "Appointments", text: "Daily schedule and reminders.", ready: false },
    { title: "Billing", text: "Bills, payments and dues.", ready: false },
  ];
  function focusSearch() { if (state.searchBox) state.searchBox.focus(); }

  async function dashboard() {
    const turn = viewTurn; state.patient = null; state.paintList(); const main = state.main;
    const d = await call("dashboard");
    if (turn !== viewTurn) return;   // another screen was opened while the numbers were being fetched
    clear(main);
    const stat = (n, label) => h("div", { class: "stat" }, h("div", { class: "num" }, String(n)), h("div", { class: "muted small" }, label));
    const openNote = async (row) => {
      const p = state.patients.find((x) => x.id === row.patientId); if (!p) return;
      state.patient = p; state.tab = "notes"; state.paintList();
      if (row.status === "final") noteView(p, row.id); else noteEditor(p, await call("note", { id: row.id }));
    };
    const rowEl = (row) => { const it = h("div", { class: "item" }, h("div", { class: "grow" }, h("div", { class: "t" }, h("span", { class: "badge" }, row.patientCode), " ", row.patientName), h("div", { class: "s" }, `${row.noteDate}${row.summary ? " · " + row.summary : ""}`)), h("span", { class: "badge " + (row.status === "final" ? "final" : "draft") }, row.status === "final" ? "Finalised" : "Draft")); it.addEventListener("click", () => openNote(row)); return it; };
    const tiles = MODULES.map((m) => { const b = m.ready ? h("button", {}, m.label) : h("span", { class: "badge" }, "Planned"); if (m.ready) b.addEventListener("click", m.run); return h("div", { class: "tile" + (m.ready ? "" : " soon") }, h("h3", {}, m.title), h("div", { class: "muted small grow" }, m.text), b); });
    main.append(h("h1", {}, "Dashboard"), h("p", { class: "muted" }, new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })),
      h("div", { class: "stats" }, stat(d.patients, "Patients"), stat(d.notesThisMonth, "Notes this month"), stat(d.draftNotes, "Drafts to finish"), stat(d.activePlans, "Active plans"), stat(d.assessmentsLast30Days, "Outcome measures, last 30 days")),
      h("div", { class: "cols" },
        h("div", {}, h("h2", {}, "Drafts to finish"), d.drafts.length ? d.drafts.map(rowEl) : h("p", { class: "muted" }, "No unfinished notes.")),
        h("div", {}, h("h2", {}, "Recent notes"), d.recentNotes.length ? d.recentNotes.map(rowEl) : h("p", { class: "muted" }, "No notes yet."))),
      h("h2", { style: "margin-top:18px" }, "Features"), h("div", { class: "tiles" }, tiles));
  }

  // ------------------------------------------------------------------ SOAP notes
  const TEXT = (key, label, rows) => ({ key, label, kind: "text", rows });
  const SECTIONS = [
    { letter: "S", title: "Subjective", fields: [
      { kind: "reasons" }, { ...TEXT("reasonForVisit", "Reason for visit: details", 2), viewOnly: true }, { kind: "heading", label: "Complaint and pain" }, { ...TEXT("chiefComplaint", "Chief complaint"), row: "complaint" }, { ...TEXT("history", "History of the problem"), viewOnly: true }, { ...TEXT("mechanism", "Mechanism of injury / onset"), row: "complaint" },
      { kind: "pain", row: "pain" }, { ...TEXT("painLocation", "Pain location", 1), viewOnly: true }, { key: "painSpread", label: "Pain spread", kind: "radio", options: P.PAIN_SPREAD, row: "pain" },
      { key: "painCharacter", label: "Pain character", kind: "multi", options: P.PAIN_CHARACTERS },
      { key: "aggravating", label: "Aggravating factors", kind: "multi", options: P.AGGRAVATING_FACTORS }, { key: "easing", label: "Relieving factors", kind: "multi", options: P.RELIEVING_FACTORS }, { key: "pattern24h", label: "24-hour pattern", kind: "multi", options: P.PATTERN_24H },
      { ...TEXT("morningStiffnessMin", "Morning stiffness (minutes)", 1), row: "stiffness" },
      { kind: "heading", label: "Red flags and medical history" }, { kind: "flags" }, TEXT("medicalHistory", "Medical history / medicines"), { key: "medicalConditions", label: "Medical conditions", kind: "multi", options: P.MEDICAL_CONDITIONS }, { ...TEXT("functionalLimits", "Functional limits: notes"), viewOnly: true }, { kind: "limits", viewOnly: true }, { kind: "heading", label: "Goals" }, { key: "patientGoals", label: "Patient's goals", kind: "multi", options: P.PATIENT_GOALS, otherLabel: "Specific goals, in the patient's own words" }] },
    { letter: "O", title: "Objective", fields: [
      { ...TEXT("vitals", "Vitals (recorded earlier)", 2), viewOnly: true }, { kind: "vitals" },
      { kind: "heading", label: "Observation" }, { ...TEXT("observation", "Observation findings"), viewOnly: true },
      { key: "posture", label: "Posture", kind: "multi", sections: P.POSTURE_SECTIONS },
      { key: "gaitPattern", label: "Gait pattern", kind: "multi", options: P.GAIT_PATTERNS },
      { key: "limbLengthDiscrepancy", label: "Limb length discrepancy", kind: "radio", options: P.LIMB_LENGTH }, TEXT("limbLengthDetail", "Limb length: measurement (cm), true / apparent", 1),
      { kind: "heading", label: "Palpation" }, { ...TEXT("palpation", "Palpation findings"), viewOnly: true },
      { kind: "table", key: "swellingTemp", need: ["site", "side", "type", "temp"], stack: true, label: "Edema, temperature and texture (by site)", cols: [["site", "Site", "dl-esite"], ["side", "Side", "dl-side"], ["type", "Edema", "dl-edtype"], ["grade", "Grade", "dl-edgrade"], ["girth", "Girth (cm)"], ["temp", "Temperature (compared with the other side)", "dl-etemp"], ["texture", "Tissue texture", "dl-etexture"]] },
      { key: "edema", label: "Edema (recorded earlier)", kind: "multi", options: P.EDEMA_TYPES, viewOnly: true },
      { key: "temperature", label: "Temperature (recorded earlier)", kind: "radio", options: P.TEMPERATURE, viewOnly: true },
      { kind: "table", key: "tendernessSites", need: ["muscle", "side", "grade"], stack: true, label: "Tenderness", cols: [["muscle", "Tender at (muscle)", "dl-tmus"], ["side", "Side", "dl-side"], ["grade", "Grade", "dl-tgrade"]] },
      { ...TEXT("tenderness", "Tenderness (recorded earlier)", 1), viewOnly: true },
      { key: "tissueTexture", label: "Tissue texture (recorded earlier)", kind: "multi", options: P.TISSUE_TEXTURE, viewOnly: true },

      { kind: "heading", label: "Range of motion and strength" },
      { kind: "table", key: "rom", need: ["movement", "side", "motion", "value", "endFeel"], reference: { from: "movement", get: (n) => romNormal(n) }, stack: true, label: "Range of motion", cols: [["movement", "Movement", "dl-rom"], ["side", "Side", "dl-side"], ["motion", "Active / passive", "dl-romtype"], ["normal", "Normal (reference)", "dl-ref"], ["value", "Range at present (degrees / finding)"], ["pain", "Pain", "dl-rompain"], ["endFeel", "End feel", "dl-endfeel"]] },
      { kind: "table", key: "strength", need: ["muscle", "side", "grade"], label: "Muscle strength", cols: [["muscle", "Muscle group (movement)", "dl-mus"], ["side", "Side", "dl-side"], ["grade", "Grade 0-5", "dl-grade"]] },
      { kind: "heading", label: "Neurological" },
      TEXT("neuro", "Neurological findings"),
      { kind: "table", key: "reflexes", need: ["reflex", "side", "grade"], label: "Reflexes", cols: [["reflex", "Reflex", "dl-reflex"], ["side", "Side", "dl-side"], ["grade", "Response", "dl-refgrade"]] },
      { kind: "table", key: "dermatomes", need: ["dermatome", "side", "sensation"], label: "Dermatomes (sensation)", cols: [["dermatome", "Dermatome", "dl-derm"], ["side", "Side", "dl-side"], ["sensation", "Sensation", "dl-sens"]] },
      { kind: "table", key: "myotomes", need: ["myotome", "side", "grade"], label: "Myotomes (power)", cols: [["myotome", "Myotome", "dl-myo"], ["side", "Side", "dl-side"], ["grade", "Grade 0-5", "dl-grade"]] },
      { kind: "table", key: "specialTests", need: ["test", "side", "result"], label: "Special tests", cols: [["test", "Test", "dl-test"], ["side", "Side", "dl-side"], ["result", "Result", "dl-result"]] },
      { viewOnly: true, kind: "table", key: "manualTherapy", label: "Manual therapy: pelvis, sacrum, facet and segmental tests", cols: [["test", "Test", "dl-mt"], ["side", "Side", "dl-side"], ["result", "Finding", "dl-mtres"], ["comment", "Level / comment"]] },
      { viewOnly: true, key: "pelvisSacrumTests", need: ["test", "side", "result"], kind: "table", label: "Special tests: pelvis and sacrum", cols: [["test", "Test", "dl-pelv"], ["side", "Side", "dl-side"], ["result", "Result", "dl-result"], ["comment", "Comment"]] },
      { ...TEXT("gaitFunction", "Gait / function"), viewOnly: true }] },
    { letter: "A", title: "Assessment", fields: [
      { kind: "heading", label: "Diagnosis" }, TEXT("impression", "Clinical impression / provisional diagnosis"), { key: "icd10Code", label: "ICD-10 code (type a code or a word to search)", kind: "list", list: "dl-icd", icd: true },
      { kind: "heading", label: "Problems and contributing factors" }, { key: "problemList", label: "Problem list", kind: "multi", options: P.PROBLEM_LIST }, { key: "contributing", label: "Contributing factors", kind: "multi", options: P.CONTRIBUTING_FACTORS },
      { kind: "heading", label: "Stage and prognosis" }, { key: "stage", label: "Stage of healing", kind: "radio", options: P.STAGE_OF_HEALING }, { key: "irritability", label: "Irritability", kind: "radio", options: P.IRRITABILITY }, { key: "prognosis", label: "Prognosis", kind: "radio", options: P.PROGNOSIS }] },
    { letter: "P", title: "Plan", fields: [
      TEXT("treatmentToday", "Treatment given today"),
      { kind: "table", key: "measures", label: "Outcome measures", cols: [["name", "Measure"], ["value", "Value"], ["unit", "Unit"]] },
      { kind: "table", key: "goals", label: "Goals", cols: [["goal", "Goal"], ["timeframe", "By when"]] },
      TEXT("frequencyPerWeek", "Visits per week", 1), TEXT("durationWeeks", "Weeks", 1), TEXT("hep", "Home exercise programme"), TEXT("education", "Education / advice"),
      TEXT("precautions", "Precautions"), TEXT("referral", "Referral"), TEXT("nextReview", "Next review", 1)] },
  ];
  // the shoulder-to-finger movements are also offered in the note's range-of-motion table
  P.ROM_JOINTS = [...P.ROM_UPPER, ...P.ROM_LOWER];
  // normal range of motion (degrees, common reference values for adults) shown beside each movement and printed with the result; a draft for senior physiotherapists to confirm
  const ROM_SPINE = { "Cervical flexion": 45, "Cervical extension": 45, "Cervical rotation": 80, "Cervical side flexion": 45, "Thoracic rotation": 35, "Lumbar flexion": 60, "Lumbar extension": 25, "Lumbar side flexion": 25 };
  const ROM_NORMAL = { ...ROM_SPINE };
  [...P.ROM_UPPER, ...P.ROM_LOWER].forEach((g) => g[1].forEach((m) => { ROM_NORMAL[m[0].replace(" (0 = straight)", "")] = m[1]; }));
  const romNormal = (name) => { const key = Object.keys(ROM_NORMAL).find((k) => k.toLowerCase() === String(name || "").trim().toLowerCase()); if (!key) return ""; const v = ROM_NORMAL[key]; return v === 0 ? "0° (straight)" : `0-${v}°`; };
  P.ROM_MOVEMENTS = [...new Set([...P.ROM_MOVEMENTS, ...P.ROM_LENGTH_TESTS.map((m) => m[0]), ...P.ROM_JOINTS.flatMap((g) => g[1].map((m) => m[0].replace(" (0 = straight)", "")))])];
  const LISTS = { "dl-esite": P.SWELLING_SITES, "dl-icd": P.ICD10.map(([c, t]) => c + " - " + t), "dl-rom": P.ROM_MOVEMENTS, "dl-side": P.SIDES.filter(Boolean), "dl-mus": P.MUSCLE_GROUPS, "dl-grade": P.MANUAL_GRADES, "dl-test": P.SPECIAL_TESTS, "dl-result": P.TEST_RESULTS, "dl-mt": P.MANUAL_THERAPY_TESTS, "dl-mtres": P.MANUAL_THERAPY_RESULTS, "dl-char": P.PAIN_CHARACTERS, "dl-meas": P.MEASURES.map((m) => m[0]) , "dl-reflex": P.REFLEXES, "dl-refgrade": P.REFLEX_GRADES, "dl-derm": P.DERMATOMES, "dl-sens": P.SENSATION, "dl-myo": P.MYOTOMES, "dl-pelv": P.PELVIS_SACRUM_TESTS , "dl-tmus": P.TENDER_MUSCLES };
  const lists = () => h("div", { class: "hidden" }, Object.entries(LISTS).map(([id, items]) => datalist(id, items)));

  // a group of ticked choices (kind "multi": several can be chosen, plus an "Other" box) or one choice (kind "radio"; click the chosen one again to clear it).
  // The answer is kept as one line of text, "Option, Option, other text", so older notes with free text still open and print.
  let groupId = 0;
  function radioClear(boxes) { boxes.forEach((c) => { c._was = c.checked; c.addEventListener("click", () => { if (c._was) { c.checked = false; c._was = false; } else { boxes.forEach((d) => { d._was = false; }); c._was = true; } }); }); }
  function choiceGroup(fd, value) {
    const multi = fd.kind === "multi", name = "cg" + (++groupId);
    if (fd.sections) fd = { ...fd, options: fd.sections.flatMap((s) => s[1]) };   // options in rows, one row for each part of the body, without headings
    const toks = String(value || "").split(/\s*[,;]\s*/).filter(Boolean);
    // a single choice that older notes recorded as free text keeps that text as one more option, so saving does not lose it
    const opts = !multi && String(value || "").trim() && !fd.options.includes(String(value).trim()) ? [...fd.options, String(value).trim()] : fd.options;
    const boxes = opts.map((o) => ({ o, c: h("input", { type: multi ? "checkbox" : "radio", name, checked: multi ? toks.includes(o) : String(value || "").trim() === o }) }));
    if (!multi) radioClear(boxes.map((b) => b.c));
    const other = multi ? h("input", { class: "other", placeholder: fd.otherLabel || "Other", value: toks.filter((t) => !fd.options.includes(t)).join(", ") }) : null;
    // sections shown as rows without headings (posture), or, with fd.collapse, the first one open and each other one behind its own arrow, closed unless something in it is ticked
    const optsOf = (list) => h("div", { class: "opts" }, boxes.filter((b) => list.includes(b.o)).map((b) => h("label", {}, b.c, b.o)));
    const sectionEl = ([title, list], index) => {
      if (!fd.collapse || index === 0) return optsOf(list);
      const mine = boxes.filter((b) => list.includes(b.o)), count = h("span", { class: "muted small" }), sum = h("summary", { class: "problem-sum" }, title, count);
      const refresh = () => { const n = mine.filter((b) => b.c.checked).length; count.textContent = n ? ` (${n} ticked)` : ""; };
      mine.forEach((b) => b.c.addEventListener("change", refresh)); refresh();
      return h("details", { class: "problem-sec", open: mine.some((b) => b.c.checked) }, sum, optsOf(list));
    };
    // with fd.collapse the specialty lists after the first are behind one "More" button (open when something in them is ticked)
    let body;
    if (fd.sections && fd.collapse) {
      const rest = h("div", { class: "more-box" }, fd.sections.slice(1).map((s, i) => sectionEl(s, i + 1)));
      const moreTicked = () => boxes.filter((b) => fd.sections.slice(1).some((s) => s[1].includes(b.o)) && b.c.checked).length;
      const more = h("button", { type: "button", class: "more-btn", title: fd.sections.slice(1).map((s) => s[0]).join(", ") });
      const draw = () => { const open = !rest.classList.contains("hidden"); const n = moreTicked(); more.textContent = (open ? "Fewer ▴" : "More specialties ▾") + (n && !open ? ` (${n} ticked)` : ""); };
      rest.classList.toggle("hidden", !moreTicked());
      more.addEventListener("click", () => { rest.classList.toggle("hidden"); draw(); });
      boxes.forEach((b) => b.c.addEventListener("change", draw));
      draw();
      body = [sectionEl(fd.sections[0], 0), more, rest];
    } else body = fd.sections ? fd.sections.map(sectionEl) : h("div", { class: "opts" }, boxes.map((b) => h("label", {}, b.c, b.o)));
    const el = h("div", { class: "span choice" }, h("h3", { class: "sub" }, fd.label), ...[].concat(body), other);
    return { el, get: () => [...boxes.filter((b) => b.c.checked).map((b) => b.o), other && other.value.trim()].filter(Boolean).join(", ") };
  }
  // vital signs: each has the normal range as its placeholder and an Include radio (click it again to leave the vital out). Typing a value ticks Include; nothing is recorded unless a value is typed.
  function vitalsBlock(saved) {
    const rows = P.VITALS.map(([name, normal, unit]) => {
      const old = (saved || []).find((r) => r.name === name);
      const inc = h("input", { type: "radio", name: "vit" + (++groupId), checked: !!(old && old.value) });
      const val = h("input", { placeholder: normal, value: old ? old.value : "" });
      radioClear([inc]);
      val.addEventListener("input", () => { inc.checked = val.value.trim() !== ""; inc._was = inc.checked; });
      inc.addEventListener("click", () => { if (!inc.checked) val.value = ""; });
      return { name, unit, inc, val, el: h("div", { class: "vital-row" }, h("label", { class: "vital-inc" }, inc, "Include"), h("b", {}, name), val, h("span", { class: "muted" }, unit)) };
    });
    const count = () => rows.filter((r) => r.inc.checked && r.val.value.trim()).length;
    const sum = h("summary", { class: "vitals-sum" }, "Vitals"), note = h("span", { class: "muted small" });
    const showCount = () => { note.textContent = count() ? ` (${count()} recorded)` : ""; };
    sum.append(note); showCount(); rows.forEach((r) => r.val.addEventListener("input", showCount));
    return { el: h("details", { class: "span vitals-box" }, sum, h("div", { class: "vitals-rows" }, rows.map((r) => r.el))), get: () => rows.filter((r) => r.inc.checked && r.val.value.trim()).map((r) => ({ name: r.name, value: r.val.value.trim(), unit: r.unit })) };
  }
  function optionRadios(options, value, set) {
    const name = "sd" + (++groupId), boxes = options.map((o) => ({ o, c: h("input", { type: "radio", name, checked: value === o }) }));
    radioClear(boxes.map((b) => b.c));
    boxes.forEach((b) => b.c.addEventListener("click", () => set(b.c.checked ? b.o : "")));
    return h("div", { class: "sides" }, boxes.map((b) => h("label", {}, b.c, b.o)));
  }
  const sideRadios = (value, set) => optionRadios(P.SIDES.filter(Boolean), value, set);

  // a table of a Special tests box gets its own scrollbar when it is tall
  const scrollTables = (root) => root.querySelectorAll("table.t").forEach((t) => { const w = h("div", { class: "group-scroll" }); t.replaceWith(w); w.append(t); });
  const RADIO_COLS = { "dl-endfeel": P.END_FEEL, "dl-tgrade": P.TENDERNESS, "dl-edtype": P.EDEMA_KINDS, "dl-edgrade": P.EDEMA_GRADES, "dl-etemp": P.TEMP_COMPARED, "dl-etexture": P.TISSUE_TEXTURE, "dl-rompain": P.ROM_PAIN, "dl-romtype": P.ROM_TYPE };   // table columns shown as radio buttons
  // a small box over the screen that asks for something and waits; resolves true when confirmed, false when cancelled (Cancel, Esc or a click outside)
  function dialogBox(title, bodyEls, confirmLabel, validate) {
    return new Promise((resolve) => {
      const err = errBox(), ok = h("button", { class: "primary" }, confirmLabel), cancel = h("button", {}, "Cancel");
      const back = h("div", { class: "modal-back" }), box = h("div", { class: "modal", role: "dialog", "aria-modal": "true" }, h("h2", {}, title), ...bodyEls, err, h("div", { class: "row end", style: "margin-top:14px" }, cancel, ok));
      const done = (v) => { document.removeEventListener("keydown", onKey, true); back.remove(); resolve(v); };
      const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); done(false); } };
      ok.addEventListener("click", () => { const msg = validate ? validate() : ""; if (msg) { setErr(err, msg); return; } done(true); });
      cancel.addEventListener("click", () => done(false));
      back.addEventListener("mousedown", (e) => { if (e.target === back) done(false); });
      document.addEventListener("keydown", onKey, true);
      back.append(box); document.body.append(back);
      const first = box.querySelector("input, select, textarea"); if (first) first.focus();
    });
  }

  // A table always shows at least one row, and when the last row has every needed column filled in (see spec.need, by default all columns) a new empty row is added below it,
  // so the "Add row" button is rarely needed. Empty rows are left out of what is saved.
  function tableEditor(spec, rows) {
    const body = h("tbody"), data = rows.map((r) => ({ ...r }));
    const need = spec.need || spec.cols.map((c) => c[0]);
    const filled = (r, k) => String(r[k] == null ? "" : r[k]).trim() !== "";
    const complete = (r) => need.every((k) => filled(r, k));
    const blank = (r) => !Object.values(r).some((v) => String(v || "").trim());
    // the new row is brought to the middle of the box and the cursor is put in its first entry box
    const goTo = (tr) => { const first = tr.querySelector("input:not([type=radio])"); if (first) first.focus({ preventScroll: true }); tr.scrollIntoView({ block: "center", behavior: "smooth" }); };
    const rowEl = (row) => {
      const tr = h("tr");
      const changed = () => { const last = data[data.length - 1]; if (last && complete(last)) { const next = {}; data.push(next); const nr = rowEl(next); body.append(nr); goTo(nr); } };
      const refCell = h("span", { class: "ref-label" });   // a label, not an entry box: the normal value for the movement
      const showRef = () => { if (spec.reference) refCell.textContent = spec.reference.get(row[spec.reference.from]) || "-"; };
      spec.cols.forEach(([k, , dl]) => {
        if (dl === "dl-ref") { tr.append(h("td", {}, refCell)); return; }
        if (dl === "dl-side") { tr.append(h("td", {}, sideRadios(row[k], (v) => { row[k] = v; changed(); }))); return; }
        if (RADIO_COLS[dl]) { tr.append(h("td", {}, optionRadios(RADIO_COLS[dl], row[k], (v) => { row[k] = v; changed(); }))); return; }
        const inp = h("input", { value: row[k] == null ? "" : row[k], list: dl }); inp.addEventListener("input", () => { row[k] = inp.value; showRef(); changed(); }); tr.append(h("td", {}, inp));
      });
      showRef();
      const del = h("button", { class: "danger" }, "×"); del.addEventListener("click", () => { data.splice(data.indexOf(row), 1); ensure(); draw(); }); tr.append(h("td", {}, del));
      return tr;
    };
    const ensure = () => { if (!data.length || complete(data[data.length - 1])) data.push({}); };
    const draw = () => { clear(body); data.forEach((row) => body.append(rowEl(row))); };
    ensure(); draw();
    const add = h("button", {}, "+ Add row"); add.addEventListener("click", () => { data.push({}); draw(); goTo(body.lastChild); });
    const el = h("div", { class: "span" }, h("h3", {}, spec.label), h("div", { class: "hscroll" }, h("table", { class: "t stack" }, h("thead", {}, h("tr", {}, spec.cols.map((c) => h("th", {}, c[1])), h("th"))), body)), add);
    return { el, get: () => data.filter((r) => !blank(r)), add: (row) => { while (data.length && blank(data[data.length - 1])) data.pop(); data.push({ ...row }); ensure(); draw(); }, has: (k, v) => data.some((r) => r[k] === v) };
  }

  async function notesTab(body, p) {
    const notes = await call("notes", { patientId: p.id });
    const add = h("button", { class: "primary" }, "New SOAP note"); add.addEventListener("click", () => noteEditor(p, null));
    body.append(h("div", { class: "row" }, h("h2", { class: "grow" }, "SOAP notes"), add));
    if (!notes.length) body.append(h("p", { class: "muted" }, "No notes yet."));
    notes.forEach((n) => {
      const f = n.fields || {};
      const it = h("div", { class: "item" }, h("div", { class: "grow" }, h("div", { class: "t" }, n.noteDate + " · " + (n.noteType || "note")), h("div", { class: "s" }, f.chiefComplaint || f.impression || "")), h("span", { class: "badge " + (n.status === "final" ? "final" : "draft") }, n.status === "final" ? "Finalised" : "Draft"));
      it.addEventListener("click", () => (n.status === "final" ? noteView(p, n.id) : noteEditor(p, n))); body.append(it);
    });
  }

  function noteEditor(p, note) {
    const main = state.main; clear(main);
    const f = (note && note.fields) || {}, err = errBox(), tables = {}, flagBoxes = {}, groups = {};
    if (!note && p.visitReasons) f.visitReasons = p.visitReasons;   // and the reasons chosen at registration
    let reasonsPick = null, onReasons = () => {};
    const reasonResults = { ...(f.reasonTests || {}) };
    reasonsPick = reasonPicker(f.visitReasons, () => onReasons());   // shown in the Special tests tab   // a new note starts with the reason given at registration
    const date = h("input", { type: "date", value: (note && note.noteDate) || today() });
    const type = h("select", {}, [["initial", "Initial assessment"], ["followup", "Follow-up"], ["discharge", "Discharge"]].map(([v, l]) => h("option", { value: v, selected: note && note.noteType === v }, l)));
    const author = h("input", { value: (note && note.authorName) || "" });
    const inputs = {};
    const vitalsEditor = vitalsBlock(f.vitalsItems);
    const doc = h("div", { class: "soap" }, lists());
    const sectionEls = SECTIONS.map((sec) => {
      const grid = h("div", { class: "grid" });
      let rowName = "", rowEl = null, cur = grid;   // cur: the grid new fields go into; a heading starts a box with its own scrollbar
      sec.fields.forEach((fd) => {
        if (fd.viewOnly) return;   // shown in a finalised note that has it, but not asked for any more
        // fields that share a row name are put side by side in one row
        let target = cur;
        if (fd.row) { if (fd.row !== rowName) { rowName = fd.row; rowEl = h("div", { class: "span fields-row row-" + fd.row }); cur.append(rowEl); } target = rowEl; } else rowName = "";
        if (fd.kind === "text") { const t = fd.rows === 1 ? h("input", { value: f[fd.key] || "" }) : h("textarea", { rows: fd.rows || 3 }, f[fd.key] || ""); inputs[fd.key] = t; target.append(h("div", { class: fd.rows === 1 ? "" : "span" }, field(fd.label, t))); }
        else if (fd.kind === "list") { const t = h("input", { value: f[fd.key] || "", list: fd.list }); inputs[fd.key] = t; const hint = h("div", { class: "muted small" }); const show = () => { const e = fd.icd && P.ICD10.find((x) => x[0] === t.value.trim().toUpperCase()); hint.textContent = e ? e[1] : ""; }; if (fd.icd) t.addEventListener("input", () => { const e = P.ICD10.find((x) => t.value === x[0] + " - " + x[1]); if (e) t.value = e[0]; show(); }); show(); target.append(field(fd.label, t), hint); }
        else if (fd.kind === "reasons") { /* the reasons are chosen in the Special tests tab */ }
        else if (fd.kind === "vitals") { target.append(vitalsEditor.el); }
        else if (fd.kind === "heading") { const inner = h("div", { class: "grid group-scroll" }); grid.append(h("div", { class: "span group-box" }, h("h3", { class: "group-head" }, fd.label), inner)); cur = inner; rowName = ""; }
        else if (fd.kind === "multi" || fd.kind === "radio") { const g = choiceGroup(fd, f[fd.key]); groups[fd.key] = g; target.append(g.el); }
        else if (fd.kind === "pain") {
          // a 0-10 slider for each pain score, with a 0-10 ruler under the track; the readout shows "—" (not recorded) until it is moved, and the × button puts it back there
          const painScaleId = "dl-pain-0-10";
          const sliderField = (key, label) => {
            const has = f[key] != null;
            const t = h("input", { type: "range", min: 0, max: 10, step: 1, value: has ? f[key] : 0, list: painScaleId });
            if (has) t.dataset.touched = "1";
            const out = h("output", { class: "pain-out" });
            const refresh = () => { const on = t.dataset.touched === "1"; out.textContent = on ? t.value : "—"; t.classList.toggle("pain-unset", !on); };
            t.addEventListener("input", () => { t.dataset.touched = "1"; refresh(); });
            const clear = h("button", { type: "button", class: "pain-clear", title: "Clear: not recorded" }, "×");
            clear.addEventListener("click", () => { delete t.dataset.touched; t.value = 0; refresh(); });
            refresh();
            inputs[key] = t;
            const scale = h("div", { class: "pain-scale" }, Array.from({ length: 11 }, (_, i) => h("span", {}, String(i))));
            return field(label, h("div", { class: "pain-slider" }, h("div", { class: "pain-track-wrap" }, t, scale), out, clear));
          };
          target.append(datalist(painScaleId, Array.from({ length: 11 }, (_, i) => String(i))), sliderField("painNow", "Pain now (NPRS / VAS, 0-10)"), sliderField("painBest", "Pain at rest / best (0-10)"), sliderField("painWorst", "Pain with activity / worst (0-10)"));
        }
        else if (fd.kind === "flags") { const wrap = h("div", { class: "span" }, h("h3", {}, "Red flags"), h("div", { class: "flags" }, P.RED_FLAGS.map(([k, l]) => { const c = h("input", { type: "checkbox", checked: !!(f.redFlags && f.redFlags[k]) }); flagBoxes[k] = c; return h("label", {}, c, l); }))); target.append(wrap); }
        else if (fd.kind === "table") { const t = tableEditor(fd, f[fd.key] || []); tables[fd.key] = t; target.append(t.el); }
      });
      return h("div", { class: "panel soap" }, h("h2", {}, h("span", { class: "letter" }, sec.letter), sec.title), grid);
    });
    const [secS, secO, secA, secP] = sectionEls;
    // the speciality (a drop-down at the top of the Subjective tab, orthopaedic by default) decides which history (Subjective) and observation (Objective) questions are asked (P.SPECIALTY_FORMS)
    const specCtl = {}, specBoxes = {};
    const headBox = (root, text) => [...root.querySelectorAll(".group-box")].find((b) => { const g = b.querySelector(".group-head"); return g && g.textContent === text; });
    const buildSpec = (code, part) => {
      const form = P.SPECIALTY_FORMS[code], defs = form && form[part];
      if (!defs || !defs.length) return;
      const inner = h("div", { class: "grid group-scroll" });
      defs.forEach((d) => {
        if (d.kind === "text") { const t = d.rows > 1 ? h("textarea", { rows: d.rows }, f[d.key] || "") : h("input", { value: f[d.key] || "" }); specCtl[d.key] = { get: () => t.value.trim() }; inner.append(field(d.label, t)); }
        else { const g = choiceGroup(d, f[d.key]); specCtl[d.key] = g; inner.append(g.el); }
      });
      const box = h("div", { class: "span group-box hidden" }, h("h3", { class: "group-head" }, (part === "history" ? "History: " : "Observation: ") + form.title), inner);
      specBoxes[part + ":" + code] = box;
      const anchor = headBox(part === "history" ? secS : secO, part === "history" ? "Red flags and medical history" : "Observation");
      if (anchor) anchor.parentNode.insertBefore(box, part === "history" ? anchor : anchor.nextSibling);
    };
    Object.keys(P.SPECIALTY_FORMS).forEach((code) => { buildSpec(code, "history"); buildSpec(code, "observation"); });
    // for every speciality except Orthopaedic, Neurological findings come before Range of motion and strength in the Objective tab (swapped by CSS order, not moved in the DOM)
    const romBox = headBox(secO, "Range of motion and strength"), neuroBox = headBox(secO, "Neurological"), secOGrid = secO.querySelector(".grid");
    if (romBox) romBox.classList.add("box-romstrength");
    if (neuroBox) neuroBox.classList.add("box-neuro");
    // the general Red flags / medical history / medical conditions box is Orthopaedic's own list; every other speciality has its own under its History box instead, so this one hides for them
    const generalRFBox = headBox(secS, "Red flags and medical history");
    // the pain questions and the posture and limb length questions are for orthopaedic problems: when only neurological, paediatric or cardiopulmonary reasons are ticked they are
    // kept behind a button (and stay shown if something is already filled in)
    const PAINLESS = ["neuro", "paediatric", "cardiopulmonary", "geriatric", "womens_health"];   // pain is not the main complaint here; Orthopaedic and Sports keep it on show
    const SPECIALITIES = [["ortho", "Orthopaedic"], ["sports", "Sports"], ["neuro", "Neurological"], ["paediatric", "Paediatric"], ["cardiopulmonary", "Cardiopulmonary"], ["geriatric", "Geriatric"], ["womens_health", "Women's health"]];
    const specSelect = h("select", {}, SPECIALITIES.map(([v, l]) => h("option", { value: v, selected: (f.speciality || "ortho") === v }, l)));
    secS.querySelector(".grid").prepend(h("div", { class: "span" }, field("Speciality", specSelect, "Orthopaedic is the usual form. The other specialities change the history and observation questions.")));
    let showPain = false, showOrtho = false;
    const choicesTitled = (root, titles) => [...root.querySelectorAll(".choice")].filter((c) => titles.includes((c.querySelector("h3") || {}).textContent));
    const painEls = () => [...secS.querySelectorAll(".fields-row.row-pain, .fields-row.row-stiffness"), ...choicesTitled(secS, ["Pain character", "Aggravating factors", "Relieving factors", "24-hour pattern"])];
    const orthoEls = () => [...choicesTitled(secO, ["Posture", "Limb length discrepancy"]), ...[...secO.querySelectorAll("label.f")].filter((l) => l.innerText.trim().startsWith("Limb length:"))];
    const painBtn = h("button", { type: "button", class: "more-btn hidden" }, "Show the pain questions"), orthoBtn = h("button", { type: "button", class: "more-btn hidden" }, "Show posture and limb length");
    const firstPain = secS.querySelector(".fields-row.row-pain"), firstOrtho = choicesTitled(secO, ["Posture"])[0];
    if (firstPain) firstPain.parentNode.insertBefore(painBtn, firstPain);
    if (firstOrtho) firstOrtho.parentNode.insertBefore(orthoBtn, firstOrtho);
    const painTouched = (k) => !!(inputs[k] && inputs[k].dataset.touched === "1");
    const painFilled = () => painTouched("painNow") || painTouched("painBest") || painTouched("painWorst") || ["painSpread", "painCharacter", "aggravating", "easing", "pattern24h"].some((k) => groups[k] && groups[k].get()) || !!(inputs.morningStiffnessMin && inputs.morningStiffnessMin.value.trim());
    const orthoFilled = () => ["posture", "limbLengthDiscrepancy"].some((k) => groups[k] && groups[k].get()) || !!(inputs.limbLengthDetail && inputs.limbLengthDetail.value.trim());
    // Irritability (the Severity/Irritability/Nature concept from orthopedic manual therapy) is an Orthopaedic-specific
    // idea, not a general one, so - like the general Red flags/medical history box above - it hides for every other speciality
    const irritabilityEls = () => choicesTitled(secA, ["Irritability"]);
    const applySpecialty = () => {
      const spec = specSelect.value;
      Object.entries(specBoxes).forEach(([k, box]) => box.classList.toggle("hidden", k.split(":")[1] !== spec));
      const painless = PAINLESS.includes(spec);
      const hidePain = painless && !showPain && !painFilled(), hideOrtho = painless && !showOrtho && !orthoFilled();
      painEls().forEach((e) => e.classList.toggle("hidden", hidePain)); orthoEls().forEach((e) => e.classList.toggle("hidden", hideOrtho));
      painBtn.classList.toggle("hidden", !hidePain); orthoBtn.classList.toggle("hidden", !hideOrtho);
      if (secOGrid) secOGrid.classList.toggle("neuro-first", spec !== "ortho");
      if (generalRFBox) generalRFBox.classList.toggle("hidden", spec !== "ortho");
      irritabilityEls().forEach((e) => e.classList.toggle("hidden", spec !== "ortho"));
    };
    painBtn.addEventListener("click", () => { showPain = true; applySpecialty(); }); orthoBtn.addEventListener("click", () => { showOrtho = true; applySpecialty(); });
    // a field whose ticked options follow the speciality: the usual (orthopaedic) list is the one already on the form, and a list of its own replaces it for each other
    // speciality (one is shown at a time, and what is saved comes from the one shown); used for the patient's goals, the problem list and the contributing factors
    const bindToSpeciality = (key, otherLabel, byCode, kind = "multi") => {
      const base = groups[key], all = { ortho: base };
      Object.entries(byCode).forEach(([code, list]) => {
        if (code === "ortho") return;   // the orthopaedic list is already the field built from the form
        const g = choiceGroup({ key, label: base.label, kind, options: list, otherLabel }, (f.speciality || "ortho") === code ? f[key] : "");
        g.el.classList.add("hidden"); all[code] = g; base.el.parentNode.insertBefore(g.el, base.el.nextSibling);
      });
      const active = () => all[specSelect.value] || base;
      groups[key] = { el: base.el, get: () => active().get() };
      return () => Object.entries(all).forEach(([code, g]) => g.el.classList.toggle("hidden", code !== (all[specSelect.value] ? specSelect.value : "ortho")));
    };
    groups.patientGoals.label = "Patient's goals";   // base.label is read by bindToSpeciality above
    const showGoals = bindToSpeciality("patientGoals", "Specific goals, in the patient's own words", P.GOALS_BY_SPECIALITY);
    const TITLE_TO_CODE = { "Orthopaedic and general": "ortho", "Sports": "sports", "Paediatric": "paediatric", "Neurological": "neuro", "Cardiopulmonary": "cardiopulmonary", "Geriatric": "geriatric", "Gynaecological and obstetric": "womens_health" };
    const byTitle = (sections) => Object.fromEntries(sections.map(([title, list]) => [TITLE_TO_CODE[title] || title, list]));
    groups.problemList.label = "Problem list"; groups.contributing.label = "Contributing factors";
    const showProblemList = bindToSpeciality("problemList", undefined, byTitle(P.PROBLEM_LIST_GROUPS));
    const showContributing = bindToSpeciality("contributing", undefined, byTitle(P.CONTRIBUTING_GROUPS));
    // Prognosis is "radio" (one choice), not "multi" - Neurology gets its own recovery-trajectory wording
    // (stroke/SCI/progressive conditions don't map well to Orthopaedic's Excellent..Poor), everyone else keeps the Orthopaedic list
    groups.prognosis.label = "Prognosis";
    const showPrognosis = bindToSpeciality("prognosis", undefined, P.PROGNOSIS_BY_SPECIALITY, "radio");
    // choosing a speciality also ticks its reason for the special tests, and choosing another one unticks it again (a reason ticked by hand is left alone)
    const SPEC_REASON = { sports: "sports", neuro: "neuro", paediatric: "paediatric", cardiopulmonary: "cardiopulmonary", geriatric: "geriatric", womens_health: "womens_health" };
    let autoReason = null;
    const syncReason = () => {
      if (!reasonsPick) return;
      if (autoReason) { reasonsPick.set(autoReason, false); autoReason = null; }
      const want = SPEC_REASON[specSelect.value];
      if (want && !reasonsPick.get().includes(want)) { reasonsPick.set(want, true); autoReason = want; }
    };
    specSelect.addEventListener("change", () => { showPain = false; showOrtho = false; syncReason(); showGoals(); showProblemList(); showContributing(); showPrognosis(); applySpecialty(); });
    showGoals(); showProblemList(); showContributing(); showPrognosis();
    applySpecialty();
    // the structured assessment of decision support sits inside the note, in the Objective tab; its answers are stored once, in the episode
    const testsHost = h("div");   // the special tests of the structured assessment are placed here by the assessment block
    let drawPlanHints = () => {};
    const structured = null;   // the structured assessment tab has been removed
    // the special tests of the chosen reasons that have no structured assessment, below it
    const testsBox = h("div", { class: "panel soap" });
    // the Plan tab offers outcome measures and goals for the ticked reasons; a click adds one to the table below, nothing is added by itself
    const planHints = h("div", { class: "ds-note" });
    secP.insertBefore(planHints, secP.children[1]);
    drawPlanHints = () => {
      clear(planHints);
      const chosen = reasonList().filter((r) => reasonsPick.get().includes(r.code) && r.suggestions && (r.suggestions.measures.length || r.suggestions.goals.length));
      planHints.classList.toggle("hidden", !chosen.length);
      if (!chosen.length) return;
      planHints.append(h("b", {}, "Suggestions for the reasons chosen. "), "Click one to add it to the table below, where you can change or remove it. These are drafts for senior physiotherapists to confirm.");
      chosen.forEach((r) => {
        const line = h("div", { class: "sugg" }, h("b", {}, r.label + ": "));
        r.suggestions.measures.forEach((m) => { const b = h("button", { title: m.name }, "+ " + m.abbreviation); b.addEventListener("click", () => { if (!tables.measures.has("name", m.name)) tables.measures.add({ name: m.name, value: "", unit: m.unit }); }); line.append(b); });
        r.suggestions.goals.forEach((g) => { const b = h("button", { title: "By " + g.timeframe }, "+ " + g.goal); b.addEventListener("click", () => { if (!tables.goals.has("goal", g.goal)) tables.goals.add({ goal: g.goal, timeframe: g.timeframe }); }); line.append(b); });
        planHints.append(line);
      });
    };
    // other tests, for each ticked reason, when the test done is not in the lists
    const otherRows = (f.otherTests || []).map((r) => ({ ...r }));
    const otherBox = h("div", { class: "panel soap" });
    const drawOther = () => {
      clear(otherBox);
      const chosen = reasonList().filter((r) => reasonsPick.get().includes(r.code));
      otherBox.classList.toggle("hidden", !chosen.length);
      if (!chosen.length) return;
      otherBox.append(h("h2", {}, h("span", { class: "letter" }, "T"), "Other tests"),
        h("p", { class: "muted small" }, "A test that is not in the lists: type its name, choose the side and the result. These are kept in the note only; no rule reads them."));
      chosen.forEach((r) => {
        const body = h("tbody");
        const mine = () => otherRows.filter((x) => x.reason === r.code);
        const complete = (x) => String(x.test || "").trim() && x.side && x.result;
        const ensure = () => { const m = mine(); if (!m.length || complete(m[m.length - 1])) otherRows.push({ reason: r.code, test: "", side: "", result: "" }); };
        // the new row is brought to the middle of the box and the cursor is put in its test name box
        const goTo = (tr) => { const first = tr.querySelector("input:not([type=radio])"); if (first) first.focus({ preventScroll: true }); tr.scrollIntoView({ block: "center", behavior: "smooth" }); };
        const rowEl = (row) => {
          const changed = () => { const m = mine(); if (m.length && complete(m[m.length - 1]) && m[m.length - 1] === row) { const next = { reason: r.code, test: "", side: "", result: "" }; otherRows.push(next); const nr = rowEl(next); body.append(nr); goTo(nr); } };
          const name = h("input", { value: row.test || "", list: "dl-test", placeholder: "Name of the test" }); name.addEventListener("input", () => { row.test = name.value; changed(); });
          const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "");
          const side = optionRadios(["Left", "Right", "Both"], cap(row.side), (v) => { row.side = v.toLowerCase(); changed(); });
          const res = resultRadios(row.result || "", (v) => { row.result = v; changed(); });
          const del = h("button", { class: "danger" }, "×"); del.addEventListener("click", () => { otherRows.splice(otherRows.indexOf(row), 1); ensure(); draw(); });
          return h("tr", {}, h("td", {}, name), h("td", {}, side), h("td", {}, res.el), h("td", {}, del));
        };
        const draw = () => { clear(body); mine().forEach((row) => body.append(rowEl(row))); };
        ensure(); draw();
        const add = h("button", {}, "+ Add a test"); add.addEventListener("click", () => { otherRows.push({ reason: r.code, test: "", side: "", result: "" }); draw(); goTo(body.lastChild); });
        otherBox.append(h("div", { class: "group-box" }, h("h3", { class: "group-head" }, r.label), h("table", { class: "t stack" }, h("thead", {}, h("tr", {}, ["Test", "Side", "Result", ""].map((t) => h("th", {}, t)))), body), add));
      });
    };
    const reasonsPanel = h("div", { class: "panel soap" }, h("h2", {}, h("span", { class: "letter" }, "T"), "Reason for visit"),
      field("Reasons", reasonsPick.el, "Tick every reason for this visit. Each musculoskeletal reason brings its special tests below and its structured assessment (see the Structured assessment tab); the Plan tab then offers measures and goals for it."));
    const legacyPanel = h("div", { class: "panel soap" }, tables.specialTests.el);   // the free-text table, for reasons that have no list of their own
    const chosenWithTests = () => { const chosen = reasonsPick ? reasonsPick.get() : []; return reasonList().filter((r) => chosen.includes(r.code) && r.tests && r.tests.length); };
    // a reason with a structured assessment shows its tests here only when the assessment of this note covers another condition
    const shownTests = () => chosenWithTests().filter((r) => !(r.condition && structured && structured.activeCondition() === r.condition));
    const drawReasonTests = () => {
      clear(testsBox);
      const shown = shownTests();
      testsBox.classList.toggle("hidden", !shown.length);
      if (!shown.length) return;
      testsBox.append(h("h2", {}, h("span", { class: "letter" }, "T"), "Special tests"),
        h("p", { class: "muted small" }, "Record the result of each test that was done. Leave a test blank if it was not done: blank is not the same as Negative. The lists are drafts until they have been confirmed by senior physiotherapists."));
      shown.forEach((r) => {
        const body = h("tbody");
        const rows = [];
        r.tests.forEach((t) => {
          const tr = h("tr", {}, h("td", {}, t.label));
          const cells = testKeys(r, t).map(([, key]) => {
            const rr = resultRadios(reasonResults[key] || "", (v) => { if (v) reasonResults[key] = v; else delete reasonResults[key]; });
            return h("td", t.sided ? {} : { colspan: 2 }, rr.el);
          });
          tr.append(...cells); tr.dataset.label = t.label.toLowerCase(); rows.push(tr); body.append(tr);
        });
        // a long list (shoulder, knee...) is filtered by name as you type, instead of scrolling to find one
        const none = h("tr", { class: "hidden" }, h("td", { colspan: 3, class: "muted small" }, "No test matches that search."));
        body.append(none);
        const search = h("input", { type: "search", class: "ds-test-search", placeholder: `Search ${rows.length} tests by name...` });
        search.addEventListener("input", () => {
          const q = search.value.trim().toLowerCase();
          let shownCount = 0;
          rows.forEach((row) => { const match = !q || row.dataset.label.includes(q); row.classList.toggle("hidden", !match); if (match) shownCount++; });
          none.classList.toggle("hidden", shownCount !== 0);
        });
        testsBox.append(h("div", { class: "group-box" }, h("h3", { class: "group-head" }, r.label), r.condition && structured ? h("p", { class: "muted small" }, "Recorded in the note itself, because the structured assessment of this note does not cover this condition.") : null,
          r.tests.length > 5 ? search : null, h("table", { class: "t ds-tests" }, h("thead", {}, h("tr", {}, h("th", {}, "Test"), h("th", {}, "Left"), h("th", {}, "Right"))), body)));
      });
    };
    // the chosen reasons decide which structured assessment, and so which special tests, the note shows; the free-text table is only for other reasons
    const syncReasons = () => {
      const conds = reasonsPick ? reasonConditions(reasonsPick.get()) : [];
      drawReasonTests(); scrollTables(testsBox); drawOther(); scrollTables(otherBox); drawPlanHints();
      const assessed = !!(structured && structured.activeCondition());   // an open or saved structured assessment brings its own tests
      legacyPanel.classList.toggle("hidden", (conds.length > 0 || chosenWithTests().length > 0 || assessed) && !tables.specialTests.get().length);
    };
    onReasons = () => { syncReasons(); if (structured) structured.setReasons(); if (typeof drawLimits === "function") drawLimits(); applySpecialty(); };
    syncReasons();
    // the parts of the note are shown one at a time; the reasons for the visit, the special tests and the structured assessment have tabs of their own, after Plan
    // the Functional limits tab: tick what the patient cannot do, say how much, and add notes. The sets shown are those of the ticked reasons for the visit, after a short general set.
    // Stored as a list of { item, level }, with the notes in the old functionalLimits field; anything recorded earlier stays visible so it can be unticked.
    const limitRows = (f.functionalLimitItems || []).map((x) => ({ ...x }));
    const funcNotes = h("textarea", { rows: 3, placeholder: "Anything else the patient cannot do, or more detail" }, f.functionalLimits || "");
    const limitsBody = h("div");
    const functionalBox = h("div", { class: "panel soap" }, h("h2", {}, h("span", { class: "letter" }, "F"), "Functional limits"),
      h("p", { class: "muted small" }, "Choose how limited the patient is in each activity that is affected; click a chosen button again to clear it. It gives a baseline to compare at the next visit. The list follows the reasons ticked in the Special tests tab."), limitsBody);
    const drawLimits = () => {
      clear(limitsBody);
      const shown = new Set();
      const ticked = reasonsPick ? reasonsPick.get() : [];
      const sets = [["General", P.FUNCTIONAL_LIMITS.general], ...reasonList().filter((r) => ticked.includes(r.code) && P.FUNCTIONAL_LIMITS[r.code]).map((r) => [r.label, P.FUNCTIONAL_LIMITS[r.code]])];
      const levels = P.FUNCTIONAL_LIMIT_LEVELS;
      const row = (item) => {
        shown.add(item);
        const found = limitRows.find((x) => x.item === item);
        const name = "fl" + (++groupId);
        const radios = levels.map((l) => { const c = h("input", { type: "radio", name, title: l }); c.checked = !!found && found.level === l; return { l, c }; });
        radioClear(radios.map((r) => r.c));
        radios.forEach((r) => r.c.addEventListener("click", () => {
          const at = limitRows.findIndex((x) => x.item === item);
          if (r.c.checked) { if (at < 0) limitRows.push({ item, level: r.l }); else { limitRows[at].level = r.l; delete limitRows[at].detail; } } else if (at >= 0) limitRows.splice(at, 1);
        }));
        const earlier = found && !found.level && found.detail ? h("span", { class: "muted small" }, ` (earlier note: ${found.detail})`) : null;
        return h("div", { class: "fl-row" }, h("span", { class: "fl-name" }, item, earlier), ...radios.map((r) => h("label", { class: "fl-cell", title: r.l }, r.c)));
      };
      const head = () => h("div", { class: "fl-row fl-head" }, h("span", {}, "Limited in"), ...levels.map((l) => h("span", { class: "fl-cell" }, l)));
      sets.forEach(([title, groups]) => {
        const inner = h("div", { class: "group-scroll" });
        limitsBody.append(h("div", { class: "group-box" }, h("h3", { class: "group-head" }, title), head(), inner));
        groups.forEach(([group, items]) => {
          const fresh = items.filter((i) => !shown.has(i));   // an item that two sets share is shown once
          if (!fresh.length) return;
          inner.append(h("div", { class: "fl-sub" }, group), ...fresh.map(row));
        });
      });
      const rest = limitRows.filter((x) => !shown.has(x.item));
      if (rest.length) limitsBody.append(h("h3", { class: "group-head" }, "Recorded earlier"), head(), ...rest.map((x) => row(x.item)));
    };
    drawLimits();
    functionalBox.append(h("h3", { class: "group-head" }, "Other"), field("Notes", funcNotes));
    const tabGroups = [["Subjective", [secS]], ["Objective", [secO]], ["Assessment", [secA]], ["Special tests", [reasonsPanel, testsHost, testsBox, otherBox, legacyPanel]], ["Functional limits", [functionalBox]], ...(structured ? [["Structured assessment", [structured]]] : [])];
    const tabPanels = tabGroups.flatMap(([, els]) => els);
    const tabButtons = tabGroups.map(([label, els]) => { const b = h("button", {}, label); b.addEventListener("click", () => selectTab(label, true)); b.els = els; return b; });
    const selectTab = (label, scroll) => {
      tabGroups.forEach(([l, els], i) => { tabButtons[i].classList.toggle("on", l === label); els.forEach((el) => el.classList.toggle("tab-off", l !== label)); });
      if (scroll) soapTabs.scrollIntoView({ block: "start", behavior: "smooth" });   // the page scrolls up so only the chosen part is in view
    };
    const soapTabs = h("div", { class: "tabs soap-tabs" }, ...tabButtons);
    selectTab("Subjective");
    const collect = () => {
      const fields = {};
      if (note && f.reasonForVisit) fields.reasonForVisit = f.reasonForVisit;
      if (note && f.history) fields.history = f.history;   // a note written before the box was removed keeps its history
      if (note && f.painLocation) fields.painLocation = f.painLocation;   // a note written before the box was removed keeps its pain location
      if (note && f.tenderness) fields.tenderness = f.tenderness;   // the single grade recorded before the muscle table existed
      if (note && Array.isArray(f.manualTherapy) && f.manualTherapy.length) fields.manualTherapy = f.manualTherapy;   // rows recorded before the manual therapy table was removed
      if (note && f.vitals) fields.vitals = f.vitals;   // the single text box recorded before the vitals list existed
      { const vi = vitalsEditor.get(); if (vi.length) fields.vitalsItems = vi; }
      if (note && f.observation) fields.observation = f.observation;   // findings recorded before the box was removed
      if (note && f.palpation) fields.palpation = f.palpation;
      if (note && Array.isArray(f.pelvisSacrumTests) && f.pelvisSacrumTests.length) fields.pelvisSacrumTests = f.pelvisSacrumTests;   // rows recorded before this table was removed (the sacroiliac tests are in the low back pain list)
      if (note && f.edema) fields.edema = f.edema;   // recorded before the site table existed
      if (note && f.temperature) fields.temperature = f.temperature;
      if (note && f.tissueTexture) fields.tissueTexture = f.tissueTexture;
      if (note && f.gaitFunction) fields.gaitFunction = f.gaitFunction;   // a note written before the box was removed keeps its gait / function text
      if (funcNotes.value.trim()) fields.functionalLimits = funcNotes.value.trim();
      if (specSelect.value !== "ortho") fields.speciality = specSelect.value;
      for (const part of ["history", "observation"]) for (const d of ((P.SPECIALTY_FORMS[specSelect.value] || {})[part] || [])) { const v = specCtl[d.key] && specCtl[d.key].get(); if (v) fields[d.key] = v; }   // the history and observation of the speciality chosen
      if (limitRows.length) fields.functionalLimitItems = limitRows.map((x) => (x.level ? { item: x.item, level: x.level } : { item: x.item, detail: x.detail || "" }));   // a draft written before keeps its old details
      const PAIN_KEYS = ["painNow", "painBest", "painWorst"];
      for (const [k, el] of Object.entries(inputs)) {
        if (PAIN_KEYS.includes(k)) { if (el.dataset.touched === "1") fields[k] = Number(el.value); continue; }   // a slider left untouched is not recorded
        const v = el.value.trim(); if (v !== "") fields[k] = v;
      }
      for (const [k, t] of Object.entries(tables)) { const rows = t.get(); if (rows.length) fields[k] = rows; }
      for (const [k, g] of Object.entries(groups)) { const v = g.get(); if (v) fields[k] = v; }
      if (reasonsPick) {
        fields.visitReasons = reasonsPick.get();
        const rt = {}; const keep = shownTests().map((r) => r.code);   // results of a reason that was unticked are dropped
        Object.entries(reasonResults).forEach(([k, v]) => { if (v && keep.includes(k.split(".")[0])) rt[k] = v; });
        if (Object.keys(rt).length) fields.reasonTests = rt;
        const ticked = reasonsPick.get();   // other tests of an unticked reason are dropped, and a row without a name is empty
        const ot = otherRows.filter((x) => String(x.test || "").trim() && ticked.includes(x.reason)).map((x) => ({ reason: x.reason, test: x.test.trim(), side: x.side || "", result: x.result || "" }));
        if (ot.length) fields.otherTests = ot;
      }
      const flags = {}; for (const [k, c] of Object.entries(flagBoxes)) if (c.checked) flags[k] = true; if (Object.keys(flags).length) fields.redFlags = flags;
      return { noteType: type.value, noteDate: date.value, authorName: author.value.trim(), fields };
    };
    const persist = async () => { const r = await call("saveNote", { patientId: p.id, id: note ? note.id : null, note: collect() }); note = r; if (curEntry && curEntry.fn === noteEditorRaw) curEntry.args[1] = r; return r; };
    const save = h("button", { class: "primary" }, "Save draft"), fin = h("button", {}, "Finalise and lock"), del = h("button", { class: "danger" }, "Delete draft"), back = h("button", {}, "Back");
    save.addEventListener("click", async () => { try { await persist(); setErr(err, ""); save.textContent = "Saved ✓"; setTimeout(() => (save.textContent = "Save draft"), 1500); const at = tabButtons.findIndex((b) => b.classList.contains("on")); if (at >= 0 && at < tabButtons.length - 1) selectTab(tabGroups[at + 1][0], true); } catch (e) { setErr(err, e.message); } });   // after saving, the next tab opens
    fin.addEventListener("click", async () => {
      if (structured && structured.pending()) { selectTab("Structured assessment", true); return setErr(err, "The structured assessment is open and not saved. Save it (or cancel it) before finalising, because it is locked with the note."); }
      const noScreen = structured && structured.missing();   // treated for a condition, but no structured assessment in this note
      // the date, the type of note and who wrote it are asked here, at the end, not at the top of the note
      const dDate = h("input", { type: "date", value: date.value || today() });
      const dType = h("select", {}, [["initial", "Initial assessment"], ["followup", "Follow-up"], ["discharge", "Discharge"]].map(([v, l]) => h("option", { value: v, selected: type.value === v }, l)));
      const dBy = h("input", { value: author.value || (state.letterhead && state.letterhead.therapistName) || "", placeholder: "Name of the therapist" });
      const go = await dialogBox("Finalise and lock this note", [
        noScreen ? h("p", { class: "err" }, "This note has no structured assessment, so no red flag screen is recorded for this visit.") : null,
        h("p", { class: "muted small" }, "Once finalised, the note is locked. Only a dated addendum can be added."),
        h("div", { class: "grid" }, field("Date of the visit", dDate), field("Type of note", dType), field("Written by", dBy))],
        "Finalise and lock", () => (dDate.value ? "" : "Choose the date of the visit."));
      if (!go) return;
      date.value = dDate.value; type.value = dType.value; author.value = dBy.value.trim();
      try { const r = await persist(); await call("finaliseNote", { id: r.id }); noteView(p, r.id); } catch (e) { setErr(err, e.message); } });
    del.addEventListener("click", async () => { if (!note || !confirm(structured && structured.linked() ? "Delete this draft? Its structured assessment, and any alerts it raised, stay in the episode." : "Delete this draft?")) return; try { await call("deleteNote", { id: note.id }); openPatient(p.id, "notes"); } catch (e) { setErr(err, e.message); } });
    back.addEventListener("click", () => openPatient(p.id, "notes"));
    main.append(h("div", { class: "row" }, h("div", { class: "grow" }, h("h1", {}, "SOAP note · " + p.code)), back),
      doc, soapTabs, ...tabPanels, err, h("div", { class: "row" }, save, fin, note ? del : null));
  }

  function viewValue(v) {
    if (Array.isArray(v)) return v.map((r) => Object.values(r).filter((x) => x !== "" && x != null).join(" · ")).join("\n");
    return String(v);
  }

  // ---- the finalised note as short paragraphs instead of one line per field (saves paper). It only joins what was written, in the therapist's own words:
  // each field becomes "Label: text." inside a paragraph, a list becomes one sentence, and the pain scores become one sentence. Nothing is reworded or added.
  // functional limits chosen in the Functional limits tab, stored as a list of { item, level } (older notes may have { item, detail })
  const limitsText = (items) => (Array.isArray(items) ? items : []).filter((x) => x && x.item).map((x) => x.item + (x.level ? ` (${x.level.toLowerCase()})` : x.detail ? ` (${x.detail})` : "")).join("; ");
  // the limits as sentences grouped by level, worst first: "Functional limits: Unable: a; b. Severe: c. Mild: d." (an older note's limit with a detail goes under Other)
  function limitsParts(items, notes) {
    const list = (Array.isArray(items) ? items : []).filter((x) => x && x.item);
    const order = ["Unable", "Severe", "Moderate", "Mild"];
    // within a level the words that start many items are said once: "Cannot lie flat; bend forward (...). Difficulty washing; dressing (...)."
    const clauses = (names) => {
      const cannot = names.filter((n) => n.startsWith("Cannot ")).map((n) => n.slice(7));
      const diff = names.filter((n) => n.startsWith("Difficulty ")).map((n) => n.slice(11));
      const rest = names.filter((n) => !n.startsWith("Cannot ") && !n.startsWith("Difficulty "));
      return [cannot.length ? "Cannot " + cannot.join("; ") : "", diff.length ? "Difficulty " + diff.join("; ") : "", rest.length ? rest.join("; ") : ""].filter(Boolean).join(". ");
    };
    const groups = order.map((lvl) => [lvl, list.filter((x) => x.level === lvl).map((x) => x.item)]);
    groups.push(["Other", list.filter((x) => !x.level).map((x) => x.item + (x.detail ? ` (${x.detail})` : ""))]);
    const parts = [];
    groups.filter(([, xs]) => xs.length).forEach(([name, xs]) => parts.push(h("b", {}, name + ": "), clauses(xs) + ". "));
    const text = flatText(notes || "");
    if (text) parts.push(h("b", {}, "Notes: "), text + " ");
    return parts.length ? [h("b", {}, "Functional limits. "), ...parts] : null;
  }
  const count = (n, word) => `${n} ${word}${Number(n) === 1 ? "" : "s"}`;   // "1 week", "4 weeks"
  let viewCompact = true;
  const flatText = (v) => String(v).split(/\r?\n/).map((x) => x.trim()).filter(Boolean).map((x) => (/[.!?;:]$/.test(x) ? x : x + ".")).join(" ");
  const joinAnd = (items) => (items.length > 1 ? items.slice(0, -1).join(", ") + " and " + items[items.length - 1] : items.join(""));
  const withSide = (name, side) => `${name}${side ? " (" + side + ")" : ""}`;
  const has = (v) => v != null && v !== "" && !(Array.isArray(v) && !v.length);
  function narrativeSection(sec, f, flagNames) {
    const para = (...bits) => { const parts = bits.flat().filter(Boolean); return parts.length ? h("p", { class: "narr" }, ...parts) : null; };
    const lab = (label, v) => (has(v) && flatText(viewValue(v)) ? [h("b", {}, label + ": "), flatText(viewValue(v)) + " "] : null);
    const rows = (list, fn) => (list || []).map(fn).filter(Boolean).join("; ");
    const tableLab = (label, list, fn) => { const t = rows(list, fn); return t ? [h("b", {}, label + ": "), t + ". "] : null; };
    let blocks = [];
    if (sec.letter === "S") {
      // everything up to the red flags reads as one paragraph about the pain: the complaint, history and mechanism, then the pain in sentences built from the ticked options
      const lcw = (v) => (/^[A-Z][a-z]/.test(v) ? v[0].toLowerCase() + v.slice(1) : v);   // "Sharp" -> "sharp", but not "NSAIDs"
      const bare = (v) => flatText(v).replace(/[.]$/, "");
      const PATTERN_WORDS = { "more in morning": "worse in the morning", "more in evening": "worse in the evening", "more in night": "worse at night" };
      const items = (v, map) => joinAnd(String(v || "").split(/\s*[,;]\s*/).filter(Boolean).map((t) => (map && map[t.toLowerCase()]) || lcw(t)));
      const scores = [f.painNow != null ? `${f.painNow}/10 now` : "", f.painBest != null ? `${f.painBest}/10 at best` : "", f.painWorst != null ? `${f.painWorst}/10 at its worst` : ""].filter(Boolean);
      const sentences = [];
      if (has(f.chiefComplaint)) sentences.push(`The patient complains of ${lcw(bare(f.chiefComplaint))}.`);
      if (has(f.history)) sentences.push(`History: ${lcw(bare(f.history))}.`);
      if (has(f.mechanism)) sentences.push(`Mechanism of injury / onset: ${lcw(bare(f.mechanism))}.`);
      let subject = "The pain";
      if (scores.length) { sentences.push(`The pain is ${joinAnd(scores)}.`); subject = "It"; }
      const how = [has(f.painLocation) && `located at ${bare(f.painLocation)}`, has(f.painSpread) && String(f.painSpread).toLowerCase(), has(f.painCharacter) && `described as ${items(f.painCharacter)}`].filter(Boolean);
      if (how.length) { sentences.push(`${subject} is ${joinAnd(how)}.`); subject = "It"; }
      if (has(f.aggravating)) { sentences.push(`${subject} is aggravated by ${items(f.aggravating)}.`); subject = "It"; }
      if (has(f.easing)) sentences.push(`${subject} is relieved by ${items(f.easing)}.`);
      if (has(f.pattern24h)) sentences.push(`The 24-hour pattern is ${items(f.pattern24h, PATTERN_WORDS)}.`);
      if (has(f.morningStiffnessMin)) sentences.push(`Morning stiffness lasts about ${bare(f.morningStiffnessMin)} minutes.`);
      const reasons = reasonLabels(f.visitReasons).join(", ");
      blocks = [para(reasons ? [h("b", {}, "Reason for visit: "), reasons + (has(f.reasonForVisit) ? "; " + flatText(f.reasonForVisit) : ".") + " "] : lab("Reason for visit", f.reasonForVisit), sentences.length ? sentences.join(" ") + " " : null),
        para(Object.keys(f.redFlags || {}).length ? [h("b", {}, "Red flags reported: "), Object.keys(f.redFlags).map((k) => flagNames[k] || k).join(", ") + ". "] : null, lab("Medical conditions", f.medicalConditions), lab("Medical history / medicines", f.medicalHistory)),
        para(limitsParts(f.functionalLimitItems, f.functionalLimits)), para(lab("Patient's goals", f.patientGoals))];
    } else if (sec.letter === "O") {
      blocks = [para(lab("Vitals", [(f.vitalsItems || []).map((v) => `${v.name} ${v.value}${v.unit ? " " + v.unit : ""}`).join(", "), f.vitals].filter(Boolean).join("; "))),
        para(lab("Observation", f.observation), lab("Posture", f.posture), lab("Limb length discrepancy", [f.limbLengthDiscrepancy, f.limbLengthDetail].filter(Boolean).join(" ")), lab("Gait pattern", f.gaitPattern), lab("Gait / function", f.gaitFunction)),
        para(lab("Palpation", f.palpation), tableLab("Edema, temperature and texture", f.swellingTemp, (r) => { const bits = [[r.type, r.grade].filter(Boolean).join(" ").toLowerCase(), r.girth ? `girth ${r.girth} cm` : "", r.temp ? `temperature ${r.temp.toLowerCase()}` : "", r.texture ? `texture ${r.texture.toLowerCase()}` : ""].filter(Boolean).join(", "); return bits ? `${withSide(r.site || "", r.side)}: ${bits}` : ""; }), lab("Edema", f.edema), lab("Temperature", f.temperature), lab("Tenderness", f.tenderness), tableLab("Tenderness", f.tendernessSites, (r) => `${withSide(r.muscle || "", r.side)}${r.grade ? " " + r.grade.toLowerCase() : ""}`.trim()), lab("Tissue texture", f.tissueTexture)),
        para(lab("Neurological", f.neuro), tableLab("Reflexes", f.reflexes, (r) => `${withSide(r.reflex || "", r.side)}${r.grade ? " " + r.grade : ""}`.trim()), tableLab("Dermatomes", f.dermatomes, (r) => `${withSide(r.dermatome || "", r.side)}${r.sensation ? " " + r.sensation : ""}`.trim()), tableLab("Myotomes", f.myotomes, (r) => `${withSide(r.myotome || "", r.side)}${r.grade ? " " + r.grade : ""}`.trim())),
        para(tableLab("Range of motion", f.rom, (r) => `${withSide(r.movement || "", r.side)}${r.motion ? " " + r.motion.toLowerCase() : ""}${r.value ? " " + r.value + (/^-?[0-9]+([.][0-9]+)?$/.test(String(r.value).trim()) ? "°" : "") : ""}${romNormal(r.movement) ? " (normal " + romNormal(r.movement) + ")" : ""}${r.pain ? (P.ROM_PAIN.includes(r.pain) ? ", " + r.pain.toLowerCase() : ", pain: " + r.pain) : ""}${r.endFeel ? ", end feel: " + r.endFeel.toLowerCase() : ""}`.trim())),
        para(tableLab("Muscle strength", f.strength, (r) => `${withSide(r.muscle || "", r.side)}${r.grade ? " " + r.grade : ""}`.trim())),
        para(tableLab("Special tests", f.specialTests, (r) => `${withSide(r.test || "", r.side)}${r.result ? ": " + r.result : ""}`), tableLab("Special tests: pelvis and sacrum", f.pelvisSacrumTests, (r) => `${withSide(r.test || "", r.side)}${r.result ? ": " + r.result : ""}${r.comment ? " (" + r.comment + ")" : ""}`), tableLab("Manual therapy tests", f.manualTherapy, (r) => `${withSide(r.test || "", r.side)}${r.result ? ": " + r.result : ""}${r.comment ? " (" + r.comment + ")" : ""}`))];
    } else if (sec.letter === "A") {
      blocks = [para(lab("Clinical impression / provisional diagnosis", f.impression), lab("ICD-10 code", f.icd10Code)), para(lab("Problem list", f.problemList), lab("Contributing factors", f.contributing)), para(lab("Stage of healing", f.stage), lab("Irritability", f.irritability), lab("Prognosis", f.prognosis))];
    } else {
      blocks = [para(lab("Treatment given today", f.treatmentToday), tableLab("Outcome measures", f.measures, (r) => `${r.name || ""}${r.value ? " " + r.value : ""}${r.unit ? " " + r.unit : ""}`.trim()), tableLab("Goals", f.goals, (r) => `${r.goal || ""}${r.timeframe ? " (by " + r.timeframe + ")" : ""}`.trim())),
        para(has(f.frequencyPerWeek) || has(f.durationWeeks) ? [h("b", {}, "Plan: "), `${has(f.frequencyPerWeek) ? count(f.frequencyPerWeek, "visit") + " per week" : ""}${has(f.frequencyPerWeek) && has(f.durationWeeks) ? " for " : ""}${has(f.durationWeeks) ? count(f.durationWeeks, "week") : ""}. `] : null,
          lab("Home exercise programme", f.hep), lab("Education / advice", f.education), lab("Precautions", f.precautions), lab("Referral", f.referral), lab("Next review", f.nextReview))];
    }
    // the history and observation of each ticked reason (neurological, paediatric ...), as a paragraph of its own
    const specParas = (part) => (f.speciality ? [f.speciality] : []).map((code) => {
      const form = P.SPECIALTY_FORMS[code], defs = form && form[part];
      if (!defs || !defs.length) return null;
      const bits = defs.map((d) => lab(d.label, f[d.key])).filter(Boolean);
      return bits.length ? para(h("b", {}, (part === "history" ? "History" : "Observation") + " (" + form.title.toLowerCase() + "). "), ...bits) : null;
    });
    if (sec.letter === "S") blocks.splice(1, 0, ...specParas("history")); else if (sec.letter === "O") blocks.splice(2, 0, ...specParas("observation"));
    blocks = blocks.filter(Boolean);
    if (!blocks.length) return null;   // a part with nothing recorded is left out (the plan is added from the treatment plan screen)
    return h("div", { class: "panel view soap" }, h("h2", {}, sec.title), ...blocks);
  }

  async function noteView(p, id) {
    const n = await call("note", { id }), main = state.main; clear(main);
    const f = n.fields || {}, flagNames = Object.fromEntries(P.RED_FLAGS);
    const back = h("button", {}, "Back"); back.addEventListener("click", () => openPatient(p.id, "notes"));
    const share = shareMenu(p, n.noteDate + "-SOAP", "SOAP note");
    const layoutToggle = h("button", { class: "noprint", title: "Sentences use less paper; the list shows one line per field" }, viewCompact ? "Show as a list" : "Show as sentences");
    layoutToggle.addEventListener("click", () => { viewCompact = !viewCompact; noteView(p, id); });
    const secs = SECTIONS.map((sec) => {
      if (viewCompact) return narrativeSection(sec, f, flagNames);
      const box = h("div", { class: "panel view soap" }, h("h2", {}, sec.title));
      let any = false;
      sec.fields.forEach((fd) => {
        if (fd.kind === "limits") { const t = limitsText(f.functionalLimitItems); if (t) { any = true; box.append(h("div", { class: "lab" }, "Limited activities"), h("div", { class: "val" }, t.split("; ").join(String.fromCharCode(10)))); } }
        else if (fd.kind === "pain") { const t = [["now", f.painNow], ["best", f.painBest], ["worst", f.painWorst]].filter((x) => x[1] != null).map((x) => `${x[0]} ${x[1]}/10`).join(", "); if (t) { any = true; box.append(h("div", { class: "lab" }, "Pain"), h("div", { class: "val" }, t)); } }
        else if (fd.kind === "reasons") { const t = reasonLabels(f.visitReasons).join(", "); if (t) { any = true; box.append(h("div", { class: "lab" }, "Reason for visit"), h("div", { class: "val" }, t)); } }
        else if (fd.kind === "flags") { const t = Object.keys(f.redFlags || {}).map((k) => flagNames[k] || k).join("\n"); if (t) { any = true; box.append(h("div", { class: "lab" }, "Red flags"), h("div", { class: "val" }, t)); } }
        else if (f[fd.key] != null && f[fd.key] !== "" && !(Array.isArray(f[fd.key]) && !f[fd.key].length)) { any = true; box.append(h("div", { class: "lab" }, fd.label), h("div", { class: "val" }, viewValue(f[fd.key]))); }
      });
      if (sec.letter === "S" || sec.letter === "O") (f.speciality ? [f.speciality] : []).forEach((code) => {
        const form = P.SPECIALTY_FORMS[code], defs = form && form[sec.letter === "S" ? "history" : "observation"];
        (defs || []).forEach((d) => { if (has(f[d.key])) { any = true; box.append(h("div", { class: "lab" }, form.title + ": " + d.label), h("div", { class: "val" }, viewValue(f[d.key]))); } });
      });
      return any ? box : null;   // a part with nothing recorded is left out
    });
    const structured = null;
    if (structured) secs.splice(2, 0, structured);
    const testsText = [reasonTestsText(f.reasonTests, f.visitReasons), otherTestsText(f.otherTests, f.visitReasons)].filter(Boolean).join("\n");
    if (testsText) {
      const tb = h("div", { class: "panel view soap" }, h("h2", {}, "Special tests"), viewCompact ? h("div", {}, ...testsText.split(String.fromCharCode(10)).filter((x) => x.trim()).map((x) => h("p", { class: "narr" }, flatText(x)))) : h("div", { class: "val" }, testsText));
      secs.splice(structured ? 3 : 2, 0, tb);
    }
    const adds = (n.addenda || []).map((a) => h("div", { class: "addendum" }, h("div", { class: "small muted" }, "Addendum · " + a.createdAt.slice(0, 16).replace("T", " ") + (a.author ? " · " + a.author : "")), h("div", { class: "val" }, a.text)));
    const addText = h("textarea", { placeholder: "Write an addendum (a dated correction or addition)" }), addBy = h("input", { placeholder: "Your name" }), err = errBox();
    const addB = h("button", {}, "Add addendum"); addB.addEventListener("click", async () => { try { await call("addendum", { id, text: addText.value, author: addBy.value }); noteView(p, id); } catch (e) { setErr(err, e.message); } });
    main.append(letterheadEl(false), h("div", { class: "row" }, h("div", { class: "grow" }, h("h1", {}, "Patient " + (p.code || "")), h("div", { class: "muted" }, "Name: _______________________________"), h("div", { class: "muted" }, `Therapist: ${n.authorName || (state.letterhead && state.letterhead.therapistName) || "-"} · Date: ${n.noteDate}`), h("span", { class: "badge final noprint" }, "Finalised " + (n.finalizedAt || "").slice(0, 10))), layoutToggle, share, back),
      ...secs, adds.length ? h("div", { class: "panel" }, h("h2", {}, "Addenda"), adds) : null,
      signatureEl(), h("div", { class: "panel noprint" }, h("h3", {}, "Add an addendum"), addText, h("div", { class: "row" }, addBy, addB), err));
    document.fonts.ready.then(() => { document.body.dataset.ready = "1"; });
  }

  // ------------------------------------------------------------------ treatment plans (same layout and steps as the web program)
  const SUGGESTIONS = [
    "Passive ROM mobilization (Grade I/II)", "Active-assisted ROM (AAROM)", "Soft tissue release", "Joint mobilization (Grade III/IV)", "Manual therapy", "Cryotherapy", "Heat therapy",
    "IFC / TENS for pain gating", "Therapeutic ultrasound", "Joint stabilization drills", "Isometric strengthening", "Progressive eccentric loading", "PNF patterns for neuromuscular control",
    "Balance and proprioception training", "Gait training", "Core stabilization", "Taping / bracing", "Dry needling", "Postural re-education", "Functional task training",
    "Pendulum exercises", "Table slides for flexion", "Scapular squeezes", "Wand exercises (flexion/ER)", "Wall crawls", "TheraBand rows", "TheraBand abduction", "Sleeper stretch",
    "Dumbbell scaption", "Quadriceps sets", "Straight leg raises", "Heel slides", "Bridging", "Cat-camel", "Pelvic tilts", "Hamstring stretch", "Calf raises", "Sit-to-stand",
    "Single-leg balance", "Walking program"];
  const DOSES = ["1 set x 10 reps", "2 sets x 10 reps", "3 sets x 10 reps", "3 sets x 12 reps", "3 sets x 15 reps", "4 sets x 10 reps", "5 reps", "10 reps", "15 reps", "20 reps",
    "hold 5s", "hold 10s", "hold 15s", "hold 30s", "hold 60s", "2 min", "5 min", "10 min", "15 min", "20 min",
    "once a day", "twice a day", "3x/day", "4x/day", "every hour", "every 2 hours", "alternate days", "3x/week", "daily for 2 weeks", "as tolerated, pain-free range"];
  LISTS["dl-suggest"] = SUGGESTIONS; LISTS["dl-dose"] = DOSES;
  // exercise library pictures are read live from sajhya.com by the program, a few at a time, and kept in memory for the session
  let libraryCache = null;
  const libImages = new Map(), libImageQueue = [];
  let libImageActive = 0;
  function libImage(path, img) {
    if (libImages.has(path)) { img.src = libImages.get(path); return; }
    libImageQueue.push({ path, img }); pumpLibImages();
  }
  function pumpLibImages() {
    while (libImageActive < 4 && libImageQueue.length) {
      const { path, img } = libImageQueue.shift(); libImageActive++;
      call("exerciseImage", { path }).then((r) => { libImages.set(path, r.dataUrl); img.src = r.dataUrl; img.classList.remove("lib-missing"); })
        .catch(() => { img.classList.add("lib-missing"); img.title = "The picture could not be loaded (no internet?)"; })
        .finally(() => { libImageActive--; pumpLibImages(); });
    }
  }
  const libThumb = (path) => { const img = h("img", { class: "lib-thumb", alt: "" }); libImage(path, img); return img; };
  const PLAN_STATUS = { draft: "Draft", active: "Active", completed: "Completed", discontinued: "Discontinued" };
  const PLAN_BADGE = { draft: "draft", active: "final", completed: "good", discontinued: "bad" };
  const PHASE_STATUS = { upcoming: "Upcoming", current: "In progress", completed: "Completed" };
  const PHASE_BADGE = { upcoming: "", current: "final", completed: "good" };

  const num = (v) => { const x = parseFloat(v); return Number.isFinite(x) ? x : null; };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const totalWeeks = (pl) => Math.max(0, ...(pl.phases || []).map((x) => +x.weekEnd || 0));

  // ------------------------------------------------------------------ the patient handout: the home exercises of a plan, printed for the patient
  // Headings, doses and advice are in Nepali; the exercise names stay as they are in the plan (the draft wording is for the physiotherapists to check).
  const DEV = ["\u0966", "\u0967", "\u0968", "\u0969", "\u096a", "\u096b", "\u096c", "\u096d", "\u096e", "\u096f"];
  const devDigits = (s) => String(s).replace(/[0-9]/g, (d) => DEV[+d]);
  // "2 sets x 10 reps, hold 30s" becomes "2 set x 10 pataka, 30 second samaune" in Devanagari; any part that is not recognised is kept as written
  function nepDose(dose) {
    return String(dose || "").split(/\s*[,;]\s*/).filter(Boolean).map((part) => {
      let m;
      if ((m = /^(\d+)\s*sets?\s*[x\u00d7]\s*(\d+)\s*reps?$/i.exec(part))) return devDigits(m[1]) + " \u0938\u0947\u091f \u00d7 " + devDigits(m[2]) + " \u092a\u091f\u0915";
      if ((m = /^(\d+)\s*reps?\s*[x×]\s*(\d+)\s*s(ec(onds?)?)?\s*hold$/i.exec(part))) return devDigits(m[1]) + " पटक × " + devDigits(m[2]) + " सेकेन्ड समाउने";
      if ((m = /^(\d+)\s*reps?\s*[x×]\s*(\d+)\s*min(ute)?s?$/i.exec(part))) return devDigits(m[1]) + " पटक × " + devDigits(m[2]) + " मिनेट";
      if ((m = /^(\d+)\s*-\s*(\d+)\s*s(ec(onds?)?)?\s*hold$/i.exec(part))) return devDigits(m[1]) + "-" + devDigits(m[2]) + " सेकेन्ड समाउने";
      if ((m = /^(\d+)\s*-\s*(\d+)\s*min(ute)?s?$/i.exec(part))) return devDigits(m[1]) + "-" + devDigits(m[2]) + " मिनेट";
      if ((m = /^(\d+)\s*reps?\s*each side$/i.exec(part))) return "प्रत्येक तर्फ " + devDigits(m[1]) + " पटक";
      if ((m = /^(\d+)\s*cycles?$/i.exec(part))) return devDigits(m[1]) + " चक्र";
      if ((m = /^(\d+)\s*rounds?$/i.exec(part))) return devDigits(m[1]) + " चोटि";
      if ((m = /^(\d+)\s*times a day$/i.exec(part))) return "दिनमा " + devDigits(m[1]) + " पटक";
      if ((m = /^every\s*(\d+)\s*min(ute)?s?$/i.exec(part))) return "प्रत्येक " + devDigits(m[1]) + " मिनेटमा";
      if (/^(daily|each day)$/i.test(part)) return "दिनहुँ";
      if (/^each time$/i.test(part)) return "प्रत्येक पटक";
      if (/^several times a day$/i.test(part)) return "दिनमा धेरै पटक";
      if (/^twice a day$/i.test(part)) return "दिनमा दुई पटक";
      if (/^as needed$/i.test(part)) return "आवश्यक परेमा";
      if (/^each feed$/i.test(part)) return "प्रत्येक दूध खुवाउँदा";
      if ((m = /^each stage (\d+)-(\d+) sessions$/i.exec(part))) return "प्रत्येक चरणमा " + devDigits(m[1]) + "-" + devDigits(m[2]) + " पटक";
      if ((m = /^hold\s*(\d+)\s*s(ec(onds?)?)?$/i.exec(part))) return devDigits(m[1]) + " \u0938\u0947\u0915\u0947\u0928\u094d\u0921 \u0938\u092e\u093e\u0909\u0928\u0947";
      if ((m = /^(\d+)\s*min(ute)?s?$/i.exec(part))) return devDigits(m[1]) + " \u092e\u093f\u0928\u0947\u091f";
      if ((m = /^(\d+)\s*reps?$/i.exec(part))) return devDigits(m[1]) + " \u092a\u091f\u0915";
      if (/^as tolerated$/i.test(part)) return "\u0938\u0939\u0928 \u0938\u0915\u0947\u0938\u092e\u094d\u092e";
      if (/^pain-free range$/i.test(part)) return "\u0926\u0941\u0916\u093e\u0907 \u0928\u0939\u0941\u0928\u0947 \u0926\u093e\u092f\u0930\u093e\u092e\u093e";
      return devDigits(part);
    }).join(" \u00b7 ");
  }
  const normName = (s) => String(s || "").toLowerCase().replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
  // the whole library, read once and kept for the session (shared with the Exercise library tab)
  async function wholeLibrary() {
    if (libraryCache) return libraryCache;
    const all = []; let first = 1, empty = 0;
    while (first <= 200 && empty < 2) { const r = await call("exerciseLibrary", { firstId: first, count: 8 }); all.push(...r.exercises); first += 8; empty = r.exercises.length ? 0 : empty + 1; }
    libraryCache = all; return all;
  }
  // an exercise of the plan is matched to a library picture by its saved library picture, or else by its name
  function pictureFor(item, library) {
    if (item.imagePath) return item.imagePath;
    const want = normName(item.text.split(" (")[0]);
    if (!want || !library) return "";
    const withPic = library.filter((x) => x.imagePath);
    const same = withPic.find((x) => normName(x.name) === want);
    if (same) return same.imagePath;
    const near = withPic.filter((x) => want.length >= 6 && (normName(x.name).startsWith(want) || want.startsWith(normName(x.name)) && normName(x.name).length >= 6)).sort((x, y) => x.name.length - y.name.length)[0];
    return near ? near.imagePath : "";
  }

  async function handoutView(p, plan) {
    const main = state.main;
    // advice lines (ergonomics, occupational therapy) and every precaution line can be left out of the handout with a tick (some lines are written for the therapist)
    const lineItem = (text) => { const pick = h("input", { type: "checkbox", checked: true, title: "Include this line in the handout" }); const li = h("li", {}, h("label", { class: "hand-incl-li noprint" }, pick), text); pick.addEventListener("change", () => li.classList.toggle("hand-off", !pick.checked)); return li; };
    const strip = (re) => [...new Set(plan.phases.flatMap((ph) => ph.items).filter((i) => re.test(i.text) && (re.source.includes("ergonomics") ? i.kind === "hep" : i.kind === "clinic")).map((i) => i.text.replace(re, "").trim()))];
    const ots = strip(/^occupational therapy:\s*/i), ergos = strip(/^ergonomics:\s*/i);
    const phases = plan.phases.map((ph) => ({ ph, items: ph.items.filter((i) => i.kind === "hep" && !/^ergonomics:/i.test(i.text)) })).filter((x) => x.items.length);
    const back = h("button", {}, "Back"); back.addEventListener("click", () => planView(p, plan.id));
    if (!phases.length && !ergos.length && !ots.length) { clear(main); main.append(h("div", { class: "row" }, h("h1", { class: "grow" }, "Patient handout"), back), h("p", { class: "muted" }, "This plan has no home exercises yet. Add exercises in the Plan or Algorithm tab, then make the handout.")); return; }
    const status = h("div", { class: "muted small noprint" }, "Reading the library pictures...");
    // Print, Save as PDF and Email act on whichever tab (sheet) is on screen, so the file name and title match it
    let activeTab = "Exercises";
    const tabTitle = () => (activeTab === "Ergonomics" ? "Ergonomics advice" : "Home exercises");
    const tabFile = () => (activeTab === "Ergonomics" ? "ergonomics" : "home-exercises");
    const share = shareMenu(p, tabFile, tabTitle);
    const cards = [];   // { item, img, card }
    const body = h("div", { class: "hand" });
    phases.forEach(({ ph, items }) => {
      if (phases.length > 1) body.append(h("h3", { class: "hand-phase" }, `${ph.name || "\u091a\u0930\u0923"} \u00b7 \u0939\u092a\u094d\u0924\u093e ${devDigits(ph.weekStart)}${+ph.weekStart === +ph.weekEnd ? "" : "-" + devDigits(ph.weekEnd)}`));
      const grid = h("div", { class: "hand-grid" });
      items.forEach((item) => {
        const img = h("img", { class: "hand-img hidden", alt: "" });
        const pick = h("input", { type: "checkbox", checked: true, title: "Include this exercise in the handout" });
        const card = h("div", { class: "hand-card" }, h("label", { class: "hand-incl noprint" }, pick, " Include"),
          h("div", { class: "hand-pic" }, img), h("div", { class: "hand-text" }, h("div", { class: "hand-name" }, item.text), item.dosage ? h("div", { class: "hand-dose" }, nepDose(item.dosage)) : null));
        pick.addEventListener("change", () => card.classList.toggle("hand-off", !pick.checked));
        grid.append(card); cards.push({ item, img, card });
      });
      body.append(grid);
    });
    const precautions = String(plan.precautions || "").split(String.fromCharCode(10)).map((x) => x.replace(/^\s*[\u2022*-]\s*/, "").trim()).filter(Boolean);
    const who = h("div", { class: "hand-who" }, h("span", {}, h("b", {}, "\u092c\u093f\u0930\u093e\u092e\u0940: "), "_______________________"), h("span", {}, h("b", {}, "\u092e\u093f\u0924\u093f: "), today()));
    const signOff = h("div", { class: "hand-sign" }, h("span", {}, "\u092b\u093f\u091c\u093f\u092f\u094b\u0925\u0947\u0930\u093e\u092a\u093f\u0938\u094d\u091f: "), h("span", { class: "hand-line" }, (state.letterhead && state.letterhead.therapistName) || ""));
    // two separate printable sheets, each its own tab: the exercises on their own, and the ergonomics / occupational therapy advice on their own
    const exerciseSheet = h("div", { class: "hand-sheet" },
      h("div", { class: "hand-title" }, h("div", { class: "hand-title-ne" }, "\u0918\u0930\u092e\u0948 \u0917\u0930\u094d\u0928\u0947 \u0935\u094d\u092f\u093e\u092f\u093e\u092e"), h("div", { class: "hand-title-en" }, "Home exercise programme")),
      who, body,
      h("div", { class: "hand-care" }, h("h3", {}, "\u0938\u093e\u0935\u0927\u093e\u0928\u0940"),
        h("ul", {}, h("li", {}, "\u0926\u0941\u0916\u093e\u0907 \u0927\u0947\u0930\u0948 \u092c\u0922\u0947\u092e\u093e \u0935\u094d\u092f\u093e\u092f\u093e\u092e \u0930\u094b\u0915\u0947\u0930 \u0906\u092b\u094d\u0928\u094b \u092b\u093f\u091c\u093f\u092f\u094b\u0925\u0947\u0930\u093e\u092a\u093f\u0938\u094d\u091f\u0932\u093e\u0908 \u092d\u0928\u094d\u0928\u0941\u0939\u094b\u0938\u094d\u0964"), ...precautions.map((x) => lineItem(x)))),
      signOff);
    const hasErgo = ergos.length || ots.length;
    const ergoSheet = h("div", { class: "hand-sheet" },
      h("div", { class: "hand-title" }, h("div", { class: "hand-title-ne" }, "\u0938\u0939\u0940 \u092c\u0938\u094d\u0928\u0947 \u0930 \u0915\u093e\u092e \u0917\u0930\u094d\u0928\u0947 \u0924\u0930\u093f\u0915\u093e"), h("div", { class: "hand-title-en" }, "Ergonomics and daily-life advice")),
      who.cloneNode(true),
      hasErgo ? null : h("p", { class: "muted" }, "No ergonomic or occupational therapy advice is in this plan yet. Add it in the Algorithm tab of the treatment plan, then remake the handout."),
      ergos.length ? h("div", { class: "hand-care hand-ot" }, h("h3", {}, "\u0938\u0939\u0940 \u092c\u0938\u094d\u0928\u0947 \u0930 \u0915\u093e\u092e \u0917\u0930\u094d\u0928\u0947 \u0924\u0930\u093f\u0915\u093e (Ergonomics)"), h("ul", {}, ...ergos.map((x) => lineItem(x)))) : null,
      ots.length ? h("div", { class: "hand-care hand-ot" }, h("h3", {}, "\u0935\u094d\u092f\u093e\u0935\u0938\u093e\u092f\u093f\u0915 \u091a\u093f\u0915\u093f\u0924\u094d\u0938\u093e (Occupational therapy)"), h("ul", {}, ...ots.map((x) => lineItem(x)))) : null,
      signOff.cloneNode(true));
    const tabPanes = { Exercises: [exerciseSheet], Ergonomics: [ergoSheet] };
    const tabLabels = { Exercises: "Home exercises", Ergonomics: "Ergonomics advice" };
    const tabsEl = h("div", { class: "tabs soap-tabs noprint" });
    const selectTab = (name) => {
      activeTab = name;
      Object.entries(tabPanes).forEach(([k, els]) => els.forEach((el) => el.classList.toggle("tab-off", k !== name)));
      [...tabsEl.children].forEach((b) => b.classList.toggle("on", b.dataset.tab === name));
    };
    Object.keys(tabPanes).forEach((name) => { const b = h("button", {}, tabLabels[name]); b.dataset.tab = name; b.addEventListener("click", () => selectTab(name)); tabsEl.append(b); });
    clear(main);
    main.append(letterheadEl(false), h("div", { class: "row noprint" }, h("h1", { class: "grow" }, "Patient handout"), share, back), status, tabsEl, exerciseSheet, ergoSheet);
    selectTab(phases.length ? "Exercises" : "Ergonomics");
    // the pictures: read the library once (it needs the key and the internet), then fetch the picture of each exercise
    try {
      const library = cards.some((c) => !c.item.imagePath) ? await wholeLibrary() : null;
      let shown = 0;
      for (const c of cards) {
        const path = pictureFor(c.item, library); if (!path) continue;
        try { const r = await call("exerciseImage", { path }); c.img.src = r.dataUrl; c.img.classList.remove("hidden"); c.card.classList.add("has-pic"); shown++; } catch (e) { /* this picture only */ }
      }
      status.textContent = shown ? `${shown} of ${cards.length} exercises have a picture, matched from the library by name. Check them before printing; untick an exercise to leave it out.` : "No pictures were found for these exercises. The handout prints without them.";
    } catch (e) { status.className = "err noprint"; status.textContent = e.message + " The handout can still be printed without pictures."; }
  }

  const weeksLabel = (x) => (+x.weekStart === +x.weekEnd ? `Week ${x.weekStart}` : `Weeks ${x.weekStart}-${x.weekEnd}`);
  const plannedSessions = (pl) => (pl.phases || []).reduce((s, x) => s + (+x.frequencyPerWeek || 0) * ((+x.weekEnd || 0) - (+x.weekStart || 0) + 1), 0);
  function currentWeek(pl) { const tw = totalWeeks(pl); if (!tw) return 0; const wk = Math.floor((Date.now() - new Date(pl.startDate).getTime()) / (7 * 864e5)) + 1; return Math.max(0, Math.min(wk, tw)); }
  function latestValue(m) { const rs = (m.readings || []).slice().sort((a, b) => (a.date || "").localeCompare(b.date || "")); return rs.length ? num(rs[rs.length - 1].value) : num(m.baseline); }
  function progressPct(m) { const b = num(m.baseline), t = num(m.target), c = latestValue(m); if (b == null || t == null || b === t || c == null) return null; return Math.round(Math.max(0, Math.min(100, ((c - b) / (t - b)) * 100))); }

  // plans written by an earlier version of the app have a simpler shape: bring them to this one when they are opened
  function normLoaded(pl) {
    const x = clone(pl);
    x.status = x.status || "draft"; x.title = x.title || "Treatment Plan"; x.icd10Code = x.icd10Code || ""; x.onsetDate = x.onsetDate || ""; x.education = x.education || ""; x.precautions = x.precautions || "";
    x.goals = (x.goals || []).map((g) => ({ id: g.id || "", text: g.text || g.goal || "", term: g.term || "short", targetDate: g.targetDate || "", achieved: !!g.achieved }));
    x.measures = (x.measures || []).map((m) => ({ id: m.id || "", name: m.name || "", unit: m.unit || "", baseline: m.baseline == null ? "" : String(m.baseline), target: m.target == null ? "" : String(m.target), readings: m.readings || [] }));
    x.phases = (x.phases || []).map((ph, i) => ({ id: ph.id || "", name: ph.name || "Phase " + (i + 1), weekStart: ph.weekStart ?? 1, weekEnd: ph.weekEnd ?? 2, frequencyPerWeek: ph.frequencyPerWeek ?? 2, frequencyNote: ph.frequencyNote || "", goal: ph.goal || "", status: ph.status || "upcoming",
      items: (ph.items || []).map((it) => ({ kind: it.kind === "hep" ? "hep" : "clinic", text: it.text || "", dosage: it.dosage || "", ...(it.libraryId ? { libraryId: it.libraryId } : {}), ...(it.imagePath ? { imagePath: it.imagePath } : {}) })) }));
    return x;
  }
  const needsIds = (x) => [...x.goals, ...x.measures, ...x.phases].some((e) => !e.id);

  async function plansTab(body, p) {
    const plans = (await call("plans", { patientId: p.id })).map(normLoaded);
    const add = h("button", { class: "primary" }, "New treatment plan"); add.addEventListener("click", () => planEditor(p, null));
    body.append(h("div", { class: "row" }, h("h2", { class: "grow" }, "Treatment plans"), add));
    if (!plans.length) body.append(h("p", { class: "muted" }, "No plans yet."));
    plans.forEach((pl) => {
      const tw = totalWeeks(pl), goalsDone = pl.goals.filter((g) => g.achieved).length;
      const it = h("div", { class: "item" }, h("div", { class: "grow" }, h("div", { class: "t" }, pl.title), h("div", { class: "s" }, `${pl.diagnosis ? pl.diagnosis + " · " : ""}started ${pl.startDate} · ${pl.phases.length} phase${pl.phases.length === 1 ? "" : "s"}${tw ? ", " + tw + " weeks" : ""}${pl.goals.length ? " · goals " + goalsDone + "/" + pl.goals.length : ""}`)), h("span", { class: "badge " + PLAN_BADGE[pl.status] }, PLAN_STATUS[pl.status] || pl.status));
      it.addEventListener("click", () => planView(p, pl.id)); body.append(it);
    });
  }

  // ---- the plan as read by the therapist (and printed for the patient)
  async function planView(p, id) {
    const turn = viewTurn;
    let plan = normLoaded(await call("plan", { id }));
    if (needsIds(plan)) plan = normLoaded(await call("savePlan", { patientId: p.id, id, plan }));   // gives goals, measures and phases the ids the buttons need
    if (turn !== viewTurn) return;
    const main = state.main;
    const act = async (action, extra) => { try { plan = normLoaded(await call("planAction", { id, action, ...(extra || {}) })); draw(); } catch (e) { alert(e.message); } };
    const sexName = { F: "Female", M: "Male", O: "Other" }[p.sex] || "—";
    function draw() {
      clear(main);
      const canEdit = plan.status === "draft" || plan.status === "active";
      const back = h("button", {}, "Back"), edit = h("button", {}, "✎ Edit plan"), pub = h("button", { class: "primary" }, "Finalize & Publish");
      const handoutB = h("button", {}, "Patient handout"); handoutB.addEventListener("click", () => handoutView(p, plan));
      back.addEventListener("click", () => openPatient(p.id, "plans")); edit.addEventListener("click", () => planEditor(p, plan));
      const share = shareMenu(p, "plan", plan.title); pub.addEventListener("click", () => act("publish"));
      main.append(letterheadEl(false), h("div", { class: "row" }, h("div", { class: "grow" }, h("h1", {}, plan.title), h("span", { class: "badge " + PLAN_BADGE[plan.status] }, PLAN_STATUS[plan.status]), h("span", { class: "muted small" }, `  Started ${plan.startDate}`)),
        h("div", { class: "row noprint" }, canEdit ? edit : null, handoutB, share, plan.status === "draft" ? pub : null, back)));
      main.append(h("div", { class: "p-ctx" },
        h("div", {}, h("div", { class: "k" }, "Case ID"), h("div", { class: "v" }, p.code)), h("div", {}, h("div", { class: "k" }, "Onset date"), h("div", { class: "v" }, plan.onsetDate || "—")),
        h("div", { class: "wide" }, h("div", { class: "k" }, "Primary diagnosis"), h("div", { class: "v" }, (plan.diagnosis || "—") + (plan.icd10Code ? ` (ICD-10 ${plan.icd10Code})` : "")))));

      const tw = totalWeeks(plan), cw = currentWeek(plan), gd = plan.goals.filter((g) => g.achieved).length;
      const meter = (k, v, pct) => h("div", { class: "meter" }, h("div", { class: "muted small" }, k), h("div", { class: "mv" }, v), h("div", { class: "bar" }, h("div", { style: `width:${pct}%` })));
      main.append(h("div", { class: "meters" },
        meter("Plan timeline", cw ? `Week ${cw} of ${tw}` : new Date(plan.startDate) > new Date() ? `Starts ${plan.startDate}` : `${tw} weeks`, tw ? Math.round((cw / tw) * 100) : 0),
        meter("Planned sessions", String(plannedSessions(plan)), 0),
        meter("Goals achieved", `${gd} of ${plan.goals.length}`, plan.goals.length ? Math.round((gd / plan.goals.length) * 100) : 0)));

      // measures with a place to log a new reading
      main.append(h("div", { class: "p-step" }, "Baseline Metrics & Progress"));
      const mrows = plan.measures.map((m) => {
        const pct = progressPct(m), lv = latestValue(m), u = m.unit ? " " + m.unit : "";
        const dt = h("input", { type: "date", value: today(), style: "width:150px" }), val = h("input", { type: "number", step: "any", placeholder: "Value", style: "width:90px" }), nt = h("input", { placeholder: "Note", style: "width:110px" });
        const log = h("button", {}, "Log"); log.addEventListener("click", () => act("logReading", { measureId: m.id, value: val.value, date: dt.value, note: nt.value }));
        const rows = [h("tr", {}, h("td", {}, h("b", {}, m.name)), h("td", {}, m.baseline ? m.baseline + u : "—"), h("td", {}, h("b", {}, lv == null ? "—" : lv + u)), h("td", {}, m.target ? m.target + u : "—"),
          h("td", {}, pct == null ? h("span", { class: "muted small" }, "set baseline and target") : [h("div", { class: "bar" }, h("div", { style: `width:${pct}%` })), h("span", { class: "muted small" }, pct + "% to target")]),
          h("td", { class: "noprint" }, h("div", { class: "row" }, dt, val, nt, log)))];
        if ((m.readings || []).length) rows.push(h("tr", {}, h("td", { colspan: 6, class: "muted small" }, "History: " + m.readings.slice().sort((a, b) => a.date.localeCompare(b.date)).map((r) => `${r.date}: ${r.value}`).join(" → "))));
        return rows;
      });
      main.append(h("div", { class: "p-sect" }, h("table", { class: "t" }, h("thead", {}, h("tr", {}, ["MEASURE", "BASELINE", "LATEST", "TARGET", "PROGRESS", ""].map((t) => h("th", { class: t ? "" : "noprint" }, t)))),
        h("tbody", {}, mrows.length ? mrows.flat() : h("tr", {}, h("td", { colspan: 6, class: "muted" }, "No baseline metrics recorded. Edit the plan to add pain scores, ROM or strength measures."))))));

      main.append(h("div", { class: "p-step" }, "Goals"));
      main.append(h("div", { class: "p-sect" }, plan.goals.length ? plan.goals.map((g) => {
        const chk = h("button", { class: "chk" + (g.achieved ? " on" : ""), title: "Mark achieved" }, g.achieved ? "✓" : ""); chk.addEventListener("click", () => act("goalToggle", { goalId: g.id }));
        return h("div", { class: "goal" + (g.achieved ? " done" : "") }, h("span", { class: "noprint" }, chk), h("span", { class: "gt" }, g.text), h("span", { class: "gm" }, (g.term === "long" ? "Long-term" : "Short-term") + (g.targetDate ? " · by " + g.targetDate : "")));
      }) : h("div", { class: "muted", style: "padding:14px;text-align:center" }, "No goals set yet.")));

      main.append(h("div", { class: "p-step" }, "Interventions & Plan Breakdown ", h("span", { class: "muted small" }, `${plan.phases.length} phase${plan.phases.length === 1 ? "" : "s"}`)));
      plan.phases.forEach((ph) => {
        const tools = h("div", { class: "row noprint", style: "margin-left:auto" });
        if (plan.status === "active") {
          if (ph.status !== "current") { const b = h("button", {}, ph.status === "completed" ? "Reopen" : "Start phase"); b.addEventListener("click", () => act("phaseStatus", { phaseId: ph.id, status: "current" })); tools.append(b); }
          if (ph.status !== "completed") { const b = h("button", {}, "Mark complete"); b.addEventListener("click", () => act("phaseStatus", { phaseId: ph.id, status: "completed" })); tools.append(b); }
        }
        const clinic = ph.items.filter((i) => i.kind === "clinic"), hep = ph.items.filter((i) => i.kind === "hep");
        main.append(h("div", { class: "p-phase is-" + ph.status },
          h("div", { class: "p-phase-head" }, h("b", {}, ph.name), h("span", {}, weeksLabel(ph)), h("span", {}, `${ph.frequencyPerWeek}× per week${ph.frequencyNote ? " (" + ph.frequencyNote + ")" : ""}`), h("span", { class: "badge " + PHASE_BADGE[ph.status] }, PHASE_STATUS[ph.status]), tools),
          h("div", { class: "p-phase-body" },
            h("div", {}, h("h5", {}, "Clinical interventions (in-clinic)"), clinic.length ? h("ul", {}, clinic.map((i) => h("li", {}, i.text))) : h("span", { class: "muted small" }, "None listed")),
            h("div", {}, h("h5", {}, "Home exercise program (HEP)"), hep.length ? h("ul", {}, hep.map((i) => h("li", {}, i.imagePath ? libThumb(i.imagePath) : null, i.text, i.dosage ? h("small", { class: "muted" }, ` (${i.dosage})`) : null))) : h("span", { class: "muted small" }, "None listed"))),
          ph.goal ? h("div", { class: "p-phase-foot" }, h("b", {}, "Progress when: "), ph.goal) : null));
      });
      if (!plan.phases.length) main.append(h("div", { class: "p-sect muted", style: "padding:16px;text-align:center" }, "No phases yet."));
      if (plan.precautions) main.append(h("div", { class: "p-step" }, "Precautions / Contraindications"), h("div", { class: "p-precaution" }, plan.precautions));
      // what was taken from the plan algorithm (draft rules), and whether it was changed first
      if ((plan.algorithm || []).length) main.append(h("div", { class: "p-step" }, "Suggested by the algorithm (draft rules)"), h("div", { class: "p-sect" }, plan.algorithm.map((x) =>
        h("div", { class: "small", style: "margin:3px 0" }, `${x.kind.replace("_", " ")}: ${x.final.replace(/[.]$/, "")}${x.dose ? " (" + x.dose + ")" : ""}. ${x.action === "modified" ? "Changed from \"" + x.suggested + "\"" : "Accepted as suggested"}. ${x.ruleIds}`))));
      if (plan.education) main.append(h("div", { class: "p-step" }, "Patient education & notes"), h("div", { class: "p-sect", style: "padding:12px 16px;white-space:pre-wrap" }, plan.education));

      const foot = h("div", { class: "row noprint", style: "margin:20px 0 40px" });
      const mk = (label, cls, fn) => { const b = h("button", { class: cls }, label); b.addEventListener("click", fn); foot.append(b); };
      if (plan.status === "active") { mk("Mark plan completed", "primary", () => act("complete")); mk("Discontinue", "", () => confirm("Discontinue this plan?") && act("discontinue")); }
      else if (plan.status === "completed" || plan.status === "discontinued") mk("Reopen plan", "", () => act("reopen"));
      else if (plan.status === "draft") mk("Delete draft", "danger", async () => { if (!confirm("Delete this draft?")) return; try { await call("deletePlan", { id }); openPatient(p.id, "plans"); } catch (e) { alert(e.message); } });
      main.append(signatureEl(), foot);
    }
    draw();
  }

  // ---- the plan builder: step 1 metrics and goals, step 2 phases with interventions and home exercises
  const pickSoap = (notes) => notes.find((n) => (n.fields && ((n.fields.measures || []).length || (n.fields.goals || []).length))) || notes[0] || null;
  function planFromNote(p, note) {
    const s = { id: null, title: "Treatment Plan", diagnosis: "", icd10Code: "", onsetDate: "", startDate: today(), precautions: "", education: "", goals: [{ id: "", text: "", term: "short", targetDate: "", achieved: false }], measures: [],
      phases: [{ id: "", name: "Phase 1", weekStart: 1, weekEnd: 2, frequencyPerWeek: 3, frequencyNote: "Clinic", goal: "", status: "upcoming", items: [] }] };
    if (!note) return s;
    const f = note.fields || {};
    s.diagnosis = ((f.impression || "").split("\n")[0] || "").slice(0, 200); s.icd10Code = f.icd10Code || ""; s.precautions = f.precautions || ""; s.education = f.education || "";
    if ((f.measures || []).length) s.measures = f.measures.map((m) => ({ id: "", name: m.name || "", unit: m.unit || "", baseline: m.value == null ? "" : String(m.value), target: "", readings: [] }));
    if ((f.goals || []).length) s.goals = f.goals.map((g) => ({ id: "", text: g.goal || "", term: "short", targetDate: "", achieved: false }));
    if (num(f.frequencyPerWeek)) s.phases[0].frequencyPerWeek = num(f.frequencyPerWeek);
    if (num(f.durationWeeks)) s.phases[0].weekEnd = Math.min(num(f.durationWeeks), 12);
    if (f.stage === "post_op") s.title = "Post-op rehabilitation";
    return s;
  }

  async function planEditor(p, plan) {
    const turn = viewTurn, existing = plan ? normLoaded(plan) : null;
    const notes = existing ? [] : await call("notes", { patientId: p.id });
    if (turn !== viewTurn) return;
    let source = existing ? null : pickSoap(notes);
    const main = state.main, isPublished = !!existing && existing.status !== "draft";
    let S = existing ? clone(existing) : planFromNote(p, source);
    const err = errBox();

    const bindInput = (obj, key, attrs) => { const el = h("input", { value: obj[key] == null ? "" : obj[key], ...(attrs || {}) }); el.addEventListener("input", () => { obj[key] = el.value; update(); }); return el; };
    const delBtn = (fn) => { const b = h("button", { class: "icon-btn", title: "Remove" }, "✕"); b.addEventListener("click", fn); return b; };
    const link = (text, fn) => { const b = h("button", { class: "add-link" }, text); b.addEventListener("click", fn); return b; };
    const measuresBox = h("div"), goalsBox = h("div"), phasesBox = h("div"), summary = h("div", { class: "p-summary" }), top = h("div"), fields = h("div");

    function renderTop() {
      clear(top);
      if (!existing) {
        if (source) { const blank = link("Start blank instead", () => { source = null; S = planFromNote(p, null); renderAll(); }); top.append(h("div", { class: "p-note noprint" }, `Started from the SOAP note of ${source.noteDate}: baseline metrics, goals, frequency, precautions and education are pre-filled - review and edit. `, blank)); }
        else if (notes.length) top.append(h("div", { class: "noprint", style: "margin-bottom:10px" }, link("Start from the latest SOAP note instead", () => { source = pickSoap(notes); S = planFromNote(p, source); renderAll(); })));
      }
      const sexName = { F: "Female", M: "Male", O: "Other" }[p.sex] || "—";
      const f = (label, el, cls) => h("div", { class: cls || "" }, h("div", { class: "k" }, label), el);
      const wrapField = (key, attrs) => { const el = bindInput(S, key, attrs); return el; };
      top.append(h("div", { class: "p-ctx" },
        f("Case ID", h("div", { class: "v" }, p.code)),
        f("Plan status", h("div", { class: "v" }, existing ? PLAN_STATUS[existing.status] : "New draft")),
        f("Plan title", wrapField("title", { placeholder: "e.g. Right shoulder rehabilitation" }), "wide"), f("Onset date", wrapField("onsetDate", { type: "date" })), f("Plan start date", wrapField("startDate", { type: "date" })),
        f("Primary diagnosis", wrapField("diagnosis"), "wide"), f("ICD-10", wrapField("icd10Code"))));
    }

    function renderMeasures() {
      clear(measuresBox);
      const chips = h("div", { class: "chips" });
      P.MEASURES.forEach(([name, unit]) => { const c = h("button", { class: "chip" }, "+ " + name); c.addEventListener("click", () => { S.measures.push({ id: "", name, unit, baseline: "", target: "", readings: [] }); renderMeasures(); }); chips.append(c); });
      // range of motion from shoulder to fingers: pick a movement and it is added with its normal value as the target
      // searchable: type to filter (e.g. "knee", "hip ext"), pick one and it is added with its normal value as the target
      const romItems = [
        ...P.ROM_JOINTS.flatMap(([group, list]) => list.map(([n, normal]) => ({ label: `${n}  (normal ${normal}°)`, name: n.replace(" (0 = straight)", "") + " ROM", unit: "°", normal }))),
        ...P.ROM_LENGTH_TESTS.concat(P.ROM_HAND_FUNCTION).map(([n, normal, unit]) => ({ label: `${n}  (normal ${normal}${unit})`, name: n, unit, normal }))];
      const romList = h("datalist", { id: "dl-rom-pick" }, romItems.map((r) => h("option", { value: r.label })));
      const rom = h("input", { class: "rom-pick", list: "dl-rom-pick", placeholder: "+ Add range of motion: type to search (shoulder to toes)...", autocomplete: "off" });
      rom.addEventListener("change", () => {
        const r = romItems.find((x) => x.label === rom.value);
        if (!r) return;
        S.measures.push({ id: "", name: r.name, unit: r.unit, baseline: "", target: String(r.normal), readings: [] });
        renderMeasures();
      });
      measuresBox.append(chips, h("div", { style: "margin-bottom:12px" }, rom, romList));
      if (S.measures.length) measuresBox.append(h("div", { class: "row-grid row-measure row-head" }, ["Measure", "Unit", "Baseline", "Target", ""].map((t) => h("div", {}, t))));
      S.measures.forEach((m) => measuresBox.append(h("div", { class: "row-grid row-measure" },
        bindInput(m, "name", { placeholder: "e.g. Shoulder abduction ROM" }), bindInput(m, "unit", m.custom || !m.unit ? { placeholder: "Unit" } : { readonly: "readonly", tabindex: "-1" }), bindInput(m, "baseline", { type: "number", step: "any", placeholder: "Now" }), bindInput(m, "target", { type: "number", step: "any", placeholder: "Goal" }),
        delBtn(() => { S.measures.splice(S.measures.indexOf(m), 1); renderMeasures(); }))));
      measuresBox.append(link("+ Add custom measure", () => { S.measures.push({ id: "", name: "", unit: "", custom: true, baseline: "", target: "", readings: [] }); renderMeasures(); }));
    }

    function renderGoals() {
      clear(goalsBox);
      S.goals.forEach((g) => {
        const term = h("select", {}, h("option", { value: "short" }, "Short-term"), h("option", { value: "long" }, "Long-term")); term.value = g.term; term.addEventListener("change", () => { g.term = term.value; });
        goalsBox.append(h("div", { class: "row-grid row-goal" }, bindInput(g, "text", { placeholder: "e.g. Achieve 170° pain-free passive abduction" }), term, bindInput(g, "targetDate", { type: "date" }), delBtn(() => { S.goals.splice(S.goals.indexOf(g), 1); renderGoals(); })));
      });
      const goalLinks = h("div", { class: "row", style: "gap:18px" });
      goalLinks.append(link("+ Goals from the measures above", () => {
        const have = S.goals.map((g) => g.text.toLowerCase());
        S.measures.filter((m) => m.name && m.target !== "" && m.target != null && !have.some((t) => t.includes(m.name.toLowerCase()))).forEach((m) => {
          const blank = S.goals.findIndex((g) => !g.text.trim());
          const goal = { id: "", text: `Restore ${m.name} to ${m.target}${m.unit ? " " + m.unit : ""}`, term: "short", targetDate: "", achieved: false };
          if (blank >= 0) S.goals[blank] = goal; else S.goals.push(goal);
        });
        renderGoals();
      }));
      goalLinks.append(link("+ Add goal", () => { S.goals.push({ id: "", text: "", term: "short", targetDate: "", achieved: false }); renderGoals(); }));
      goalsBox.append(goalLinks);
    }

    function itemList(phase, kind) {
      const wrap = h("div");
      phase.items.filter((i) => i.kind === kind).forEach((it) => {
        const row = h("div", { class: "item-row" + (kind === "hep" ? " hep" : "") }, bindInput(it, "text", { list: "dl-suggest", placeholder: kind === "hep" ? "Exercise" : "Intervention" }));
        if (kind === "hep") row.append(bindInput(it, "dosage", { list: "dl-dose", autocomplete: "off", placeholder: "Dose: type or pick (3 sets x 10, hold 10s...)" }));
        row.append(delBtn(() => { phase.items.splice(phase.items.indexOf(it), 1); renderPhases(); }));
        wrap.append(row);
      });
      wrap.append(link(kind === "hep" ? "+ Add exercise" : "+ Add intervention", () => { phase.items.push({ kind, text: "", dosage: "" }); renderPhases(); }));
      return wrap;
    }

    function renderPhases() {
      clear(phasesBox);
      S.phases.forEach((ph, idx) => {
        const up = h("button", { title: "Move up" }, "↑"), down = h("button", { title: "Move down" }, "↓"), rm = h("button", { title: "Remove phase" }, "✕");
        up.addEventListener("click", () => { if (idx) { S.phases.splice(idx - 1, 0, S.phases.splice(idx, 1)[0]); renderPhases(); } });
        down.addEventListener("click", () => { if (idx < S.phases.length - 1) { S.phases.splice(idx + 1, 0, S.phases.splice(idx, 1)[0]); renderPhases(); } });
        rm.addEventListener("click", () => { if (!ph.items.length || confirm("Remove this phase and its interventions?")) { S.phases.splice(idx, 1); renderPhases(); } });
        const lab = (t, el) => h("label", {}, t, el);
        phasesBox.append(h("div", { class: "p-phase" },
          h("div", { class: "p-phase-edit-head" }, lab("Phase", bindInput(ph, "name", { placeholder: "Phase name" })), lab("From wk", bindInput(ph, "weekStart", { type: "number", min: 1 })), lab("To wk", bindInput(ph, "weekEnd", { type: "number", min: 1 })),
            lab("Per week", bindInput(ph, "frequencyPerWeek", { type: "number", min: 0, max: 14 })), lab("Frequency note", bindInput(ph, "frequencyNote", { placeholder: "Clinic / Home" })), h("div", { class: "phase-tools" }, up, down, rm)),
          h("div", { class: "p-phase-body" }, h("div", {}, h("h5", {}, "Clinical interventions (in-clinic)"), itemList(ph, "clinic")), h("div", {}, h("h5", {}, "Home exercise program (HEP)"), itemList(ph, "hep"))),
          h("div", { class: "phase-goal" }, h("label", { class: "f" }, "Phase goal / criteria to progress", bindInput(ph, "goal", { placeholder: "e.g. Pain < 3/10 and 140° abduction before moving on" })))));
      });
      phasesBox.append(link("+ Add phase", () => {
        const last = S.phases[S.phases.length - 1], start = last ? (parseInt(last.weekEnd, 10) || 0) + 1 : 1;
        S.phases.push({ id: "", name: "Phase " + (S.phases.length + 1), weekStart: start, weekEnd: start + 1, frequencyPerWeek: last ? Math.max(1, (+last.frequencyPerWeek || 1) - 1) : 3, frequencyNote: "Clinic", goal: "", status: "upcoming", items: [] });
        renderPhases();
      }));
      update();
    }

    function update() {
      let weeks = 0, sessions = 0;
      S.phases.forEach((x) => { const a = parseInt(x.weekStart, 10), b = parseInt(x.weekEnd, 10); if (a && b && b >= a) { weeks = Math.max(weeks, b); sessions += (b - a + 1) * (parseInt(x.frequencyPerWeek, 10) || 0); } });
      summary.textContent = `Plan length: ${weeks} week${weeks === 1 ? "" : "s"} · ${sessions} planned sessions across ${S.phases.length} phase${S.phases.length === 1 ? "" : "s"}`;
    }

    function renderAll() {
      renderTop(); clear(fields);
      const prec = h("textarea", { rows: 3, placeholder: "Strictly avoid: e.g. overhead lifting > 5 lbs, sudden ballistic movements, pushing into sharp pain. Stop if ... is triggered." }, S.precautions || ""); prec.addEventListener("input", () => { S.precautions = prec.value; });
      const edu = h("textarea", { rows: 3, placeholder: "Advice given to the patient: activity modification, posture, flare-up plan, when to call..." }, S.education || ""); edu.addEventListener("input", () => { S.education = edu.value; });
      renderMeasures(); renderGoals(); renderPhases();
      fields.append(
        h("div", { class: "p-step" }, h("span", { class: "p-tag" }, "STEP 1"), "Baseline Metrics & Clinical Goals"),
        h("div", { class: "p-sect" }, h("h4", {}, "Baseline metrics"), measuresBox), h("div", { class: "p-sect" }, h("h4", {}, "Goals (SMART: specific, measurable, achievable, relevant, time-bound)"), goalsBox),
        h("div", { class: "p-step" }, h("span", { class: "p-tag" }, "STEP 2"), "Prescribe Interventions & Plan Breakdown"), phasesBox, summary,
        h("div", { class: "p-step" }, "Precautions / Contraindications"), h("div", { class: "p-precaution" }, prec),
        h("div", { class: "p-step" }, "Patient education & notes"), h("div", { class: "p-sect" }, edu));
    }

    // ---- the algorithm tab: modalities, exercises and precautions suggested by the positive special tests; the therapist edits, chooses and adds them to the plan
    const algoBox = h("div", { class: "panel" });
    let algoPending = null;   // set by the algorithm tab: adds the ticked items to the plan
    let algoLoaded = false;
    const ALGO_GROUPS = [["modalities", "Electrotherapy and other modalities that could be used", "modality"], ["taping", "Taping", "taping"], ["dryNeedling", "Dry needling technique (by a trained therapist)", "dry_needling"],
      ["exercises", "Exercises that could be done", "exercise"], ["selfRelease", "Self-release techniques (taught to the patient)", "self_release"], ["selfStretch", "Self-stretching techniques (taught to the patient)", "self_stretch"], ["occupational", "Occupational therapy (referral or advice)", "ot"], ["ergonomics", "Ergonomic advice (taught to the patient)", "ergo"], ["precautions", "Precautions to take", "precaution"]];
    const HEP_KINDS = ["exercise", "self_release", "self_stretch", "ergo"];   // what the patient does goes to the home programme; the rest are done in the clinic
    async function renderAlgo() {
      clear(algoBox); algoLoaded = true;
      algoBox.append(h("h2", {}, "Treatment plan algorithm"), h("p", { class: "muted" }, "Loading..."));
      let data;
      try { data = await call("planAlgorithm", { patientId: p.id }); } catch (e) { clear(algoBox); algoBox.append(h("h2", {}, "Treatment plan algorithm"), h("div", { class: "err" }, e.message)); return; }
      clear(algoBox);
      const refresh = h("button", {}, "Refresh from the latest tests"); refresh.addEventListener("click", renderAlgo);
      algoBox.append(h("div", { class: "row" }, h("h2", { class: "grow" }, "Treatment plan algorithm"), refresh),
        h("div", { class: "ds-note" }, h("b", {}, "Draft rules. "), data.disclaimer + " The rules are drafts written for review and have not been checked by senior physiotherapists. Nothing is added to the plan until you choose it."));
      algoBox.append(h("div", { class: "group-box" }, h("h3", { class: "group-head" }, "Based on"), h("div", { class: "group-scroll" },
        h("p", { class: "small" }, h("b", {}, "Notes and assessments: "), data.basedOn.length ? data.basedOn.join("; ") : "no recorded special tests"),
        h("p", { class: "small" }, h("b", {}, "Positive tests and findings used: "), data.positives.length ? data.positives.join(", ") : "none"),
        data.notCovered.length ? h("p", { class: "small muted" }, "Other tests that were positive but have no rule: " + data.notCovered.join(", ") + ".") : null)));
      if (!data.positives.length) { algoBox.append(h("p", { class: "muted" }, "Nothing positive is recorded for this patient yet. Record special tests (Special tests tab), the problem list, the speciality history and observation, or functional limits in the SOAP note, then refresh.")); return; }
      const rows = [];
      const target = h("select", {}, S.phases.map((ph, i) => h("option", { value: String(i) }, ph.name || "Phase " + (i + 1))));
      const msg = h("div", { class: "ok", style: "margin-top:8px" });
      // one row of a box: a tick, the text (and dose) the therapist can change, and why it was suggested; a row the therapist adds has no rule behind it
      const makeRow = (kind, inner, it, custom) => {
        const box = h("input", { type: "checkbox" }), text = h("input", { value: it.text, placeholder: custom ? (kind === "dry_needling" ? "Type the site, for example lower trapezius" : kind === "taping" ? "Type the taping, for example lumbar support" : "Type the item to add") : "" }), dose = HEP_KINDS.includes(kind) && kind !== "ergo" ? h("input", { value: it.dose, placeholder: "Dose", list: "dl-dose" }) : null;
        const why = `Because: ${it.because.join(", ")} · ${it.rules.map((r) => r.ruleId + " v" + r.version + " (draft)").join(", ")}`;
        const find = HEP_KINDS.includes(kind) && kind !== "ergo" ? h("button", { class: "add-link small" }, "Find in the exercise library") : null;
        if (find) find.addEventListener("click", () => { libSearch.value = text.value.split("(")[0].trim(); libLimit = 24; selectPlanTab("Library"); });
        const remove = custom ? h("button", { class: "add-link small danger-link", title: "Remove this row" }, "Remove") : null;
        const whyEl = custom ? h("div", { class: "muted small algo-why" }, "Added by the therapist (no rule behind it) · ", remove, find ? " · " : null, find)
          : h("div", { class: "muted small algo-why" }, h("details", {}, h("summary", {}, `Why: ${it.because.length} positive test${it.because.length === 1 ? "" : "s"}, ${it.rules.length} rule${it.rules.length === 1 ? "" : "s"}`), why), find);
        const row = h("div", { class: "algo-row" }, h("label", { class: "algo-pick" }, box), text, dose, whyEl);
        inner.append(row);
        const entry = { kind, box, text, dose, it, custom: !!custom };
        rows.push(entry);
        if (custom) {
          text.addEventListener("input", () => { box.checked = text.value.trim() !== ""; });   // a row of the therapist's own is ticked once something is typed in it
          remove.addEventListener("click", () => { rows.splice(rows.indexOf(entry), 1); row.remove(); });
        }
        return { row, entry };
      };
      ALGO_GROUPS.forEach(([key, title, kind]) => {
        const inner = h("div", { class: "group-scroll" });
        const mine = () => rows.filter((r) => r.kind === kind);
        const all = h("button", { class: "small" }, "Select all"), none = h("button", { class: "small" }, "Clear");
        all.addEventListener("click", () => mine().forEach((r) => { r.box.checked = !!r.text.value.trim(); })); none.addEventListener("click", () => mine().forEach((r) => { r.box.checked = false; }));
        const addOne = h("button", { class: "small" }, "+ Add another");
        addOne.addEventListener("click", () => { const { row, entry } = makeRow(kind, inner, { text: "", dose: "", because: [], rules: [] }, true); inner.scrollTop = inner.scrollHeight; row.scrollIntoView({ block: "center", behavior: "smooth" }); entry.text.focus({ preventScroll: true }); });
        algoBox.append(h("div", { class: "group-box" }, h("div", { class: "group-bar" }, h("h3", { class: "group-head" }, title), h("span", { class: "grow" }), all, none), inner, h("div", { class: "group-foot" }, addOne)));   // each kind of suggestion is its own box
        (data[key] || []).forEach((it) => makeRow(kind, inner, it, false));
      });
      // what a therapist types in the Taping or Dry needling box gets the same start as the suggested items: "Dry needling: lower trapezius"
      const PREFIX = { taping: "Taping: ", dry_needling: "Dry needling: ", ot: "Occupational therapy: ", ergo: "Ergonomics: " };
      const withPrefix = (kind, s) => { const p = PREFIX[kind]; return !p || s.toLowerCase().startsWith(p.toLowerCase()) ? s : p + s; };
      // puts every ticked item in the plan; returns how many were added
      const addChosen = () => {
        const chosen = rows.filter((r) => r.box.checked && r.text.value.trim());
        if (!chosen.length) return 0;
        if (!S.phases.length) S.phases.push({ id: "", name: "Phase 1", weekStart: 1, weekEnd: 2, frequencyPerWeek: 3, frequencyNote: "Clinic", goal: "", status: "upcoming", items: [] });
        const phase = S.phases[Math.min(+target.value || 0, S.phases.length - 1)];
        S.algorithm = S.algorithm || [];
        let n = 0;
        chosen.forEach((r) => {
          const final = r.custom ? withPrefix(r.kind, r.text.value.trim()) : r.text.value.trim(), dosage = r.dose ? r.dose.value.trim() : "";
          const modified = r.custom || final !== r.it.text || (r.dose ? dosage !== r.it.dose : false);
          if (r.kind === "precaution") { if (!(S.precautions || "").includes(final)) S.precautions = ((S.precautions || "").trim() ? S.precautions.trim() + String.fromCharCode(10) : "") + "• " + final; }
          else if (!phase.items.some((x) => x.text.toLowerCase() === final.toLowerCase() && x.kind === (HEP_KINDS.includes(r.kind) ? "hep" : "clinic"))) phase.items.push({ kind: HEP_KINDS.includes(r.kind) ? "hep" : "clinic", text: final, dosage });
          S.algorithm.push({ kind: r.kind, suggested: r.custom ? "" : r.it.text + (r.it.dose ? " (" + r.it.dose + ")" : ""), final, dose: dosage, ruleIds: r.it.rules.map((x) => x.ruleId + " v" + x.version).join(", "), because: r.custom ? "added by the therapist" : r.it.because.join("; "), action: modified ? "modified" : "accepted", at: new Date().toISOString().slice(0, 16) });
          r.box.checked = false; if (r.custom) { r.text.value = ""; } n++;
        });
        renderAll();
        return n;
      };
      algoPending = addChosen;   // a ticked item that was not added yet is added when the plan is saved, so nothing ticked is left out
      const add = h("button", { class: "primary" }, "Add the chosen items to the plan");
      add.addEventListener("click", () => {
        const n = addChosen();
        if (!n) { msg.className = "err"; msg.textContent = "Tick the items you want to add first."; return; }
        msg.className = "ok"; msg.textContent = `Added ${n} item${n === 1 ? "" : "s"} to the plan. Open the Plan tab to edit them, then Finalize & Publish Plan.`;
      });
      const everything = h("button", {}, "Select all suggestions");
      everything.addEventListener("click", () => rows.forEach((r) => { r.box.checked = !!r.text.value.trim(); }));
      algoBox.insertBefore(h("div", { class: "row", style: "margin:10px 0" }, everything, h("span", { class: "muted small" }, "Ticks every suggestion; untick what you do not want, then add them to the plan.")), algoBox.children[2] || null);
      algoBox.append(h("div", { class: "row", style: "margin-top:14px" }, h("label", {}, "Add the interventions and exercises to: "), target, add), msg);
    }
    // ---- the exercise library tab: the Sajhya exercise library, read live from sajhya.com by the program (needs the internet; nothing about the patient is sent)
    const libBox = h("div", { class: "panel" });
    const libSearch = h("input", { type: "search", placeholder: "Search exercises: name, type, body part (for example bridge, knee, stretching)" });
    const libRegion = h("select", {}), libType = h("select", {});
    const libGrid = h("div", { class: "lib-grid" }), libStatus = h("div", { class: "muted small", style: "margin:6px 0" }), libMsg = h("div", { style: "margin-top:8px" });
    const libTarget = h("select", {});
    let libStarted = false, libLimit = 24, libItems = [];
    const libLevel = ["", "Beginner", "Intermediate", "Advanced", "Super level"];
    const libDose = (x) => `${x.sets || 3} sets x ${x.reps || 10} reps${x.holdSec ? ", hold " + x.holdSec + "s" : ""}`;
    const libWords = () => libSearch.value.toLowerCase().split(/\s+/).filter(Boolean);
    const libStarts = (text, w) => text.startsWith(w) || [" ", "-", "/", "(", ",", ".", ":"].some((sep) => text.includes(sep + w));
    function libFiltered() {
      const words = libWords();
      return libItems.filter((x) => (!libRegion.value || x.region === libRegion.value) && (!libType.value || x.type === libType.value)
        && words.every((w) => libStarts([x.name, x.type, x.region, x.description].join(" ").toLowerCase(), w)));
    }
    function libFill(select, first, values) {
      const keep = select.value; clear(select);
      select.append(h("option", { value: "" }, first), ...values.map((v) => h("option", { value: v }, v)));   // spread: append does not flatten an array
      select.value = values.includes(keep) ? keep : "";
    }
    function libDraw() {
      libFill(libRegion, "All body regions", [...new Set(libItems.map((x) => x.region))].sort());
      libFill(libType, "All types", [...new Set(libItems.map((x) => x.type).filter(Boolean))].sort());
      clear(libTarget); S.phases.forEach((ph, i) => libTarget.append(h("option", { value: String(i) }, ph.name || "Phase " + (i + 1))));
      const found = libFiltered(), shown = found.slice(0, libLimit);
      libStatus.textContent = libItems.length ? `${found.length} of ${libItems.length} exercises${found.length > shown.length ? " (showing " + shown.length + ")" : ""}` : "";
      clear(libGrid);
      const seen = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { seen.unobserve(e.target); libImage(e.target.dataset.path, e.target); } }), { rootMargin: "200px" }) : null;
      shown.forEach((x) => {
        const img = h("img", { class: "lib-img", alt: "" });
        if (x.imagePath) { img.dataset.path = x.imagePath; if (seen) seen.observe(img); else libImage(x.imagePath, img); } else img.classList.add("lib-missing");
        const add = h("button", { class: "primary" }, "Add to plan");
        add.addEventListener("click", () => {
          if (!S.phases.length) S.phases.push({ id: "", name: "Phase 1", weekStart: 1, weekEnd: 2, frequencyPerWeek: 3, frequencyNote: "Clinic", goal: "", status: "upcoming", items: [] });
          const phase = S.phases[Math.min(+libTarget.value || 0, S.phases.length - 1)];
          if (phase.items.some((i) => i.libraryId === x.id)) { libMsg.className = "err"; libMsg.textContent = `${x.name} is already in ${phase.name}.`; return; }
          phase.items.push({ kind: "hep", text: x.name, dosage: libDose(x), libraryId: x.id, imagePath: x.imagePath });
          renderAll();
          libMsg.className = "ok"; libMsg.textContent = `Added ${x.name} to the home exercise programme (${phase.name}). Edit the dose in the Plan tab.`;
        });
        libGrid.append(h("div", { class: "lib-card" }, img, h("div", { class: "lib-body" }, h("div", { class: "t" }, x.name),
          h("div", { class: "muted small" }, [x.region, x.type, libLevel[x.difficulty] || "", libDose(x)].filter(Boolean).join(" · ")),
          h("div", { class: "small" }, (x.description || "").slice(0, 160)), h("div", { style: "margin-top:6px" }, add))));
      });
      if (found.length > shown.length) { const more = h("button", {}, "Show more"); more.addEventListener("click", () => { libLimit += 24; libDraw(); }); libGrid.append(h("div", { style: "grid-column:1/-1" }, more)); }
      if (libItems.length && !found.length) libGrid.append(h("div", { class: "muted", style: "grid-column:1/-1" }, "No exercise matches. Try fewer or different words."));
    }
    async function libLoad(force) {
      if (libraryCache && !force) { libItems = libraryCache; libDraw(); return; }
      libItems = []; libraryCache = null; libStatus.textContent = "Reading the library from sajhya.com..."; libMsg.textContent = "";
      const all = []; let first = 1, emptyBatches = 0;
      try {
        while (first <= 200 && emptyBatches < 2) {
          const r = await call("exerciseLibrary", { firstId: first, count: 8 });
          all.push(...r.exercises); first += 8; emptyBatches = r.exercises.length ? 0 : emptyBatches + 1;
          libItems = all.slice(); libStatus.textContent = `Reading the library from sajhya.com... ${all.length} exercises so far`;
          libDraw();
        }
        libraryCache = all; libDraw();
      } catch (e) { libStatus.textContent = ""; libMsg.className = "err"; libMsg.textContent = e.message; libDraw(); }
    }
    [libSearch, libRegion, libType].forEach((el) => el.addEventListener("input", () => { libLimit = 24; libDraw(); }));
    const libRefresh = h("button", {}, "Reload from sajhya.com"); libRefresh.addEventListener("click", () => libLoad(true));
    libBox.append(h("div", { class: "row" }, h("h2", { class: "grow" }, "Exercise library"), libRefresh),
      h("div", { class: "ds-note" }, "The Sajhya exercise library is read live from sajhya.com when you open this tab, so it needs the internet. Nothing about the patient is sent. Pictures are not saved on this computer."),
      h("div", { class: "grid" }, libSearch, libRegion, libType), h("div", { class: "row", style: "margin:8px 0" }, h("label", {}, "Add to: "), libTarget), libStatus, libMsg, libGrid);
    const planTabs = h("div", { class: "tabs soap-tabs noprint" });
    const planPanes = { Plan: [top, fields], Algorithm: [algoBox], Library: [libBox] };
    const planTabLabels = { Plan: "Plan", Algorithm: "Algorithm", Library: "Exercise library" };
    const selectPlanTab = (name) => {
      Object.entries(planPanes).forEach(([k, els]) => els.forEach((el) => el.classList.toggle("tab-off", k !== name)));
      [...planTabs.children].forEach((b) => b.classList.toggle("on", b.dataset.tab === name));
      if (name === "Algorithm" && !algoLoaded) renderAlgo();
      if (name === "Library") { libDraw(); if (!libStarted) { libStarted = true; libLoad(false); } }
    };
    Object.keys(planPanes).forEach((name) => { const b = h("button", {}, planTabLabels[name]); b.dataset.tab = name; b.addEventListener("click", () => selectPlanTab(name)); planTabs.append(b); });

    async function save(action) {
      setErr(err, ""); S.action = action;
      if (algoPending) algoPending();   // anything ticked in the Algorithm tab but not added yet goes into the plan first
      try {
        const r = await call("savePlan", { patientId: p.id, id: existing ? existing.id : null, plan: S });
        if (curEntry && curEntry.fn === planEditorRaw) curEntry.args[1] = r;
        planView(p, r.id);
      } catch (e) { setErr(err, e.message); err.scrollIntoView({ block: "center" }); }
    }
    const back = h("button", {}, "Back"), saveDraft = h("button", {}, "Save Draft"), publish = h("button", { class: "primary" }, isPublished ? "Save Changes" : "Finalize & Publish Plan");
    back.addEventListener("click", () => (existing ? planView(p, existing.id) : openPatient(p.id, "plans")));
    saveDraft.addEventListener("click", () => save("draft")); publish.addEventListener("click", () => save(isPublished ? "draft" : "publish"));
    clear(main);
    main.append(h("div", { class: "row" }, h("h1", { class: "grow" }, existing ? "Edit treatment plan" : "New treatment plan"), back), lists(), planTabs, top, fields, algoBox, libBox, err,
      h("div", { class: "row end noprint", style: "margin:20px 0 40px" }, isPublished ? null : saveDraft, publish));
    renderAll(); selectPlanTab("Plan");
  }

  // ------------------------------------------------------------------ assessments
  async function assessTab(body, p) {
    const [scales, done] = await Promise.all([call("scales"), call("assessments", { patientId: p.id })]);
    // a scale is found by typing: every word typed must appear in its name, abbreviation, category or description
    const search = h("input", { type: "search", placeholder: "Search scales: name, abbreviation or keyword (for example back, balance, stroke, ODI)" });
    const list = h("div", { class: "scale-pick" });
    let chosen = null;
    const label = (sc) => `${sc.name}${sc.abbreviation && sc.abbreviation !== sc.name ? " (" + sc.abbreviation + ")" : ""}`;
    const go = h("button", { class: "primary" }, "Start outcome measure"); go.disabled = true;
    const start = () => { if (chosen) assessForm(p, chosen.code); };
    go.addEventListener("click", start);
    // each word typed must start a word in the name, abbreviation, category or description; abbreviation and name matches come first
    const startsWord = (text, w) => text.startsWith(w) || [" ", "-", "/", "(", ",", ".", ":"].some((sep) => text.includes(sep + w));
    const matches = () => {
      const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
      const rank = (sc) => (words.length && (sc.abbreviation || "").toLowerCase().startsWith(words[0]) ? 0 : words.length && startsWord((sc.name || "").toLowerCase(), words[0]) ? 1 : 2);
      return scales.filter((sc) => { const hay = [sc.name, sc.abbreviation, sc.category, sc.description].join(" ").toLowerCase(); return words.every((w) => startsWord(hay, w)); }).sort((a, b) => rank(a) - rank(b));
    };
    const draw = () => {
      clear(list);
      const found = matches();
      if (!found.length) { list.append(h("div", { class: "muted small", style: "padding:8px" }, "No scale matches. Try fewer or different words.")); return; }
      found.forEach((sc) => {
        const row = h("div", { class: "pick-row" + (chosen && chosen.code === sc.code ? " on" : "") }, h("div", { class: "t" }, label(sc)), h("div", { class: "s" }, [sc.category, (sc.description || "").slice(0, 110)].filter(Boolean).join(" · ")));
        row.addEventListener("click", () => { chosen = sc; go.disabled = false; go.textContent = "Start: " + (sc.abbreviation || sc.name); draw(); });
        row.addEventListener("dblclick", start);
        list.append(row);
      });
    };
    search.addEventListener("input", () => { draw(); });
    search.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); const f = matches(); if (f.length === 1) { chosen = f[0]; start(); } else if (chosen) start(); } });
    draw();
    body.append(h("div", { class: "panel" }, h("h2", {}, "New outcome measure"), h("div", { class: "row" }, h("div", { class: "grow" }, search), go), list), h("h2", {}, "History"));
    if (!done.length) body.append(h("p", { class: "muted" }, "No outcome measures recorded yet."));
    done.forEach((a) => {
      const del = h("button", { class: "danger" }, "Delete"); del.addEventListener("click", async (e) => { e.stopPropagation(); if (confirm("Delete this outcome measure?")) { await call("deleteAssessment", { id: a.id }); openPatient(p.id, "assess"); } });
      body.append(h("div", { class: "item" }, h("div", { class: "grow" }, h("div", { class: "t" }, `${a.abbreviation || a.scaleName} · ${a.score}${a.maxScore != null ? " / " + a.maxScore : ""} ${a.unit || ""}`), h("div", { class: "s" }, `${a.date} · ${a.band || ""}${a.change ? " · " + a.change : ""}${a.note ? " · " + a.note : ""}`)), del));
    });
  }

  // ------------------------------------------------------------------ telerehabilitation: a video call (Jitsi Meet's free public instance, embedded - nothing self-hosted),
  // the patient's own home exercises shown alongside it, and quick links to the forms a session usually ends with
  async function telerehaTab(body, p) {
    const [sessions, plans] = await Promise.all([call("telerehaSessions", { patientId: p.id }), call("plans", { patientId: p.id })]);
    const activePlan = plans.find((pl) => pl.status === "active");
    const hepItems = activePlan ? (activePlan.phases || []).flatMap((ph) => (ph.items || []).filter((i) => i.kind === "hep").map((i) => ({ ...i, phase: ph.name }))) : [];

    const callBox = h("div", { class: "panel" });
    const start = h("button", { class: "primary" }, "Start video call");
    const err = errBox();
    start.addEventListener("click", async () => {
      setErr(err, ""); start.disabled = true;
      try {
        const s = await call("telerehaStart", { patientId: p.id });
        clear(callBox);
        const therapistName = (state.letterhead && state.letterhead.therapistName) || "Therapist";
        const patientUrl = `https://meet.jit.si/${s.room}`;
        const frame = h("iframe", {
          src: `${patientUrl}#config.prejoinPageEnabled=false&config.disableDeepLinking=true&userInfo.displayName="${encodeURIComponent(therapistName)}"`,
          allow: "camera; microphone; display-capture; fullscreen", class: "telereha-frame",
        });
        const end = h("button", {}, "End and close");
        end.addEventListener("click", () => { clear(callBox); callBox.append(h("h2", {}, "Video call"), start, err); openPatient(p.id, "telereha"); });
        const linkBox = h("input", { readonly: true, value: patientUrl, class: "grow" });
        linkBox.addEventListener("click", () => linkBox.select());
        const copyBtn = h("button", {}, "Copy patient link");
        copyBtn.addEventListener("click", async () => {
          try { await navigator.clipboard.writeText(patientUrl); copyBtn.textContent = "Copied!"; }
          catch { linkBox.select(); document.execCommand("copy"); copyBtn.textContent = "Copied!"; }
          setTimeout(() => { copyBtn.textContent = "Copy patient link"; }, 2000);
        });
        callBox.append(h("div", { class: "row" }, h("h2", { class: "grow" }, "Video call"), end), frame,
          h("p", { class: "muted small" }, "Send this link to the patient (WhatsApp, SMS, ...) - opening it joins the same call, no app or account needed."),
          h("div", { class: "row" }, linkBox, copyBtn));
      } catch (e) { setErr(err, e.message); start.disabled = false; }
    });
    callBox.append(h("h2", {}, "Video call"), h("p", { class: "muted small" }, "Runs on Jitsi Meet's free public video service (meet.jit.si): no account, no recording. Each session gets its own private link; nobody can join without it."), start, err);

    const exBox = h("div", { class: "panel" });
    exBox.append(h("h2", {}, "Show the patient their exercises"));
    if (!activePlan) {
      exBox.append(h("p", { class: "muted small" }, "This patient has no active treatment plan yet."));
    } else if (!hepItems.length) {
      exBox.append(h("p", { class: "muted small" }, `The active plan (${activePlan.title || "Treatment Plan"}) has no home exercises listed yet.`));
    } else {
      exBox.append(h("p", { class: "muted small" }, `From ${activePlan.title || "Treatment Plan"}. Share your screen in the call and step through these with the patient.`));
      const grid = h("div", { class: "lib-grid" });
      hepItems.forEach((it) => {
        const img = h("img", { class: "lib-img", alt: "" });
        if (it.imagePath) libImage(it.imagePath, img); else img.classList.add("lib-missing");
        grid.append(h("div", { class: "lib-card" }, img, h("div", { class: "lib-body" }, h("div", { class: "t" }, it.text), h("div", { class: "muted small" }, [it.phase, it.dosage].filter(Boolean).join(" · ")))));
      });
      exBox.append(grid);
    }

    const formsBox = h("div", { class: "panel" });
    const toAssess = h("button", {}, "Record an outcome measure"); toAssess.addEventListener("click", () => openPatient(p.id, "assess"));
    const toDecision = h("button", {}, "Open decision support (structured assessment)"); toDecision.addEventListener("click", () => openPatient(p.id, "decision"));
    const toCopm = h("button", {}, "COPM goal setting"); toCopm.addEventListener("click", () => openPatient(p.id, "copm"));
    formsBox.append(h("h2", {}, "Forms for this visit"), h("p", { class: "muted small" }, "The same outcome-measure scales and structured assessments used in clinic - nothing new to fill in, just reached from here."),
      h("div", { class: "row" }, toAssess, toDecision, toCopm));

    const histBox = h("div", {});
    histBox.append(h("h2", {}, "Past sessions"));
    if (!sessions.length) histBox.append(h("p", { class: "muted" }, "No video sessions yet."));
    sessions.forEach((s) => histBox.append(h("div", { class: "item" }, h("div", { class: "grow" }, h("div", { class: "t" }, new Date(s.startedAt).toLocaleString())))));

    body.append(callBox, exBox, formsBox, histBox);
  }

  // ------------------------------------------------------------------ COPM-style goal setting: the patient (or a parent/caregiver speaking for a
  // child) names their own problem activities, rates importance/performance/satisfaction (1-10), and re-rates performance/satisfaction later to see real change
  const COPM_AREA_LABEL = { selfcare: "Self-care", productivity: "Productivity", leisure: "Leisure" };
  const COPM_RESPONDENT_LABEL = { patient: "Patient", parent: "Parent / caregiver", both: "Patient and parent / caregiver" };
  const fmtDelta = (n) => (n > 0 ? "+" : "") + n.toFixed(1);
  const blankCopmGoal = () => ({ area: "selfcare", description: "", importance: null, performanceInitial: null, satisfactionInitial: null, performanceReassess: null, satisfactionReassess: null });

  // writes straight through to g[key] on every change, so a goal's own data survives when adding or
  // removing another goal forces every card (including this one) to be torn down and rebuilt
  function copmRatingSlider(g, key, label, optional) {
    const has = g[key] != null;
    if (!optional || has) g[key] = has ? g[key] : 5;
    const t = h("input", { type: "range", min: 1, max: 10, step: 1, value: has ? g[key] : 5, list: "dl-copm-1-10" });
    if (!optional || has) t.dataset.touched = "1";
    const out = h("output", { class: "pain-out" });
    const refresh = () => { const on = !optional || t.dataset.touched === "1"; out.textContent = on ? t.value : "—"; t.classList.toggle("pain-unset", !on); };
    t.addEventListener("input", () => { t.dataset.touched = "1"; g[key] = Number(t.value); refresh(); });
    const clearBtn = optional ? h("button", { type: "button", class: "pain-clear", title: "Clear: not recorded" }, "×") : null;
    if (clearBtn) clearBtn.addEventListener("click", () => { delete t.dataset.touched; t.value = 5; g[key] = null; refresh(); });
    refresh();
    const scale = h("div", { class: "pain-scale" }, Array.from({ length: 10 }, (_, i) => h("span", {}, String(i + 1))));
    return field(label, h("div", { class: "pain-slider" }, h("div", { class: "pain-track-wrap" }, t, scale), out, clearBtn));
  }

  function copmGoalCard(g, idx, onRemove) {
    const areaSel = h("select", {}, Object.entries(COPM_AREA_LABEL).map(([k, v]) => h("option", { value: k, selected: g.area === k }, v)));
    areaSel.addEventListener("change", () => { g.area = areaSel.value; });
    const desc = h("textarea", { rows: 2, placeholder: 'In the patient’s (or parent’s) own words, e.g. "Getting dressed by myself" or "Playing football with friends"' }, g.description || "");
    desc.addEventListener("input", () => { g.description = desc.value; });
    const del = h("button", { class: "icon-btn", title: "Remove this goal" }, "✕"); del.addEventListener("click", onRemove);
    return h("div", { class: "panel", style: "margin-bottom:12px" },
      h("div", { class: "row" }, h("b", { class: "grow" }, `Goal ${idx + 1}`), del),
      h("div", { class: "grid" }, field("Area", areaSel)),
      field("Activity", desc),
      copmRatingSlider(g, "importance", "Importance (1-10)", false),
      copmRatingSlider(g, "performanceInitial", "Performance now (1-10)", false),
      copmRatingSlider(g, "satisfactionInitial", "Satisfaction with performance now (1-10)", false),
      h("h4", { class: "muted small", style: "margin-top:14px" }, "Reassessment (fill in at a later visit, once the same goal has been worked on)"),
      copmRatingSlider(g, "performanceReassess", "Performance at reassessment (1-10)", true),
      copmRatingSlider(g, "satisfactionReassess", "Satisfaction at reassessment (1-10)", true));
  }

  async function copmTab(body, p) {
    const list = await call("copmList", { patientId: p.id });
    const add = h("button", { class: "primary" }, "New COPM goal set"); add.addEventListener("click", () => copmEditor(p, null));
    body.append(h("div", { class: "row" }, h("h2", { class: "grow" }, "Goal setting (COPM)"), add),
      h("p", { class: "muted small" }, "Modelled on the Canadian Occupational Performance Measure's structure: the patient - or a parent/caregiver speaking for a child - names up to five everyday activities that matter to them, rates how important each is, then rates their current performance and satisfaction (1-10). The same goals are re-rated at a later visit to see whether performance and satisfaction actually changed; a change of 2 or more points is considered clinically important."));
    if (!list.length) body.append(h("p", { class: "muted" }, "No COPM goal sets yet."));
    list.forEach((c) => {
      const n = c.goals.length;
      const change = c.performanceChange != null ? `Reassessed: performance Δ ${fmtDelta(c.performanceChange)}, satisfaction Δ ${fmtDelta(c.satisfactionChange)}${c.clinicallyImportant ? " · clinically important change" : ""}` : "Not yet reassessed";
      const del = h("button", { class: "danger" }, "Delete");
      del.addEventListener("click", async (e) => { e.stopPropagation(); if (confirm("Delete this COPM goal set?")) { await call("deleteCopm", { id: c.id }); openPatient(p.id, "copm"); } });
      const it = h("div", { class: "item" }, h("div", { class: "grow" }, h("div", { class: "t" }, `${c.date} · ${n} goal${n === 1 ? "" : "s"} · ${COPM_RESPONDENT_LABEL[c.respondent] || c.respondent}`), h("div", { class: "s" }, change)), del);
      it.addEventListener("click", () => copmEditor(p, c));
      body.append(it);
    });
  }

  async function copmEditor(p, existing) {
    const main = state.main; clear(main);
    const S = existing ? { date: existing.date, reassessDate: existing.reassessDate || "", respondent: existing.respondent, goals: existing.goals.map((g) => ({ ...g })) }
      : { date: today(), reassessDate: "", respondent: "patient", goals: [blankCopmGoal()] };
    const err = errBox();
    const date = h("input", { type: "date", value: S.date });
    const reassessDate = h("input", { type: "date", value: S.reassessDate });
    const respondent = h("select", {}, Object.entries(COPM_RESPONDENT_LABEL).map(([k, v]) => h("option", { value: k, selected: S.respondent === k }, v)));
    const goalsBox = h("div");
    function renderGoals() {
      clear(goalsBox);
      S.goals.forEach((g, i) => goalsBox.append(copmGoalCard(g, i, () => { S.goals.splice(i, 1); renderGoals(); })));
      if (S.goals.length < 5) {
        const addGoal = h("button", { class: "add-link" }, "+ Add goal (up to 5)");
        addGoal.addEventListener("click", () => { S.goals.push(blankCopmGoal()); renderGoals(); });
        goalsBox.append(addGoal);
      }
    }
    renderGoals();
    const back = h("button", {}, "Back"); back.addEventListener("click", () => openPatient(p.id, "copm"));
    const save = h("button", { class: "primary" }, "Save COPM goal set");
    save.addEventListener("click", async () => {
      try {
        const copmData = { date: date.value, reassessDate: reassessDate.value, respondent: respondent.value,
          goals: S.goals.map((g) => ({ area: g.area, description: (g.description || "").trim(), importance: g.importance, performanceInitial: g.performanceInitial, satisfactionInitial: g.satisfactionInitial, performanceReassess: g.performanceReassess, satisfactionReassess: g.satisfactionReassess })) };
        await call("saveCopm", { patientId: p.id, copm: copmData, id: existing ? existing.id : null });
        openPatient(p.id, "copm");
      } catch (e) { setErr(err, e.message); }
    });
    main.append(h("div", { class: "row" }, h("h1", { class: "grow" }, existing ? "Edit COPM goal set" : "New COPM goal set"), back),
      datalist("dl-copm-1-10", Array.from({ length: 10 }, (_, i) => String(i + 1))),
      h("div", { class: "panel" }, h("div", { class: "grid" }, field("Date", date), field("Who is rating", respondent), field("Reassessment date (optional, fill in later)", reassessDate))),
      goalsBox, err, h("div", { class: "row", style: "margin-top:10px" }, save));
  }

  /// <param name="ctx">Set when the scale is an outcome measure of an episode of care (decision support): { episodeId, onDone }.</param>
  async function assessForm(p, code, ctx) {
    const scale = await call("scale", { code }), main = state.main; clear(main);
    const finish = () => (ctx && ctx.onDone ? ctx.onDone() : openPatient(p.id, "assess"));
    const answers = {}, err = errBox(), score = h("div", { class: "score" }, h("span", { class: "muted" }, "Answer the items to see the score."));
    const date = h("input", { type: "date", value: today() }), note = h("input", { placeholder: "Note (optional)" });
    let timer;
    const refresh = () => { clearTimeout(timer); timer = setTimeout(async () => {
      try { const r = await call("preview", { scaleCode: code, answers }); clear(score);
        if (r.ok) score.append(h("span", { class: "big" }, `${r.score}${r.maxScore != null ? " / " + r.maxScore : ""}`), h("span", { class: "badge " + (r.tone || "") }, r.band || ""));
        else score.append(h("span", { class: "muted" }, (r.errors && r.errors[0]) || "Answer all items.")); } catch (e) { setErr(err, e.message); } }, 150); };
    let section = null; const items = [];
    scale.items.forEach((it) => {
      if (it.section && it.section !== section) { section = it.section; items.push(h("h3", { style: "margin-top:14px" }, section)); }
      const box = h("div", { class: "scale-item" }, h("div", { class: "q" }, it.label), it.helpText ? h("div", { class: "muted small" }, it.helpText) : null);
      if (it.inputType === "number") { const n = h("input", { type: "number", min: it.minValue, max: it.maxValue, style: "max-width:160px" }); n.addEventListener("input", () => { if (n.value === "") delete answers[it.code]; else answers[it.code] = n.value; refresh(); }); box.append(n); }
      else (it.options || []).forEach((o) => { const r = h("input", { type: "radio", name: it.code, value: o.value }); r.addEventListener("change", () => { answers[it.code] = String(o.value); refresh(); }); box.append(h("label", { class: "opt" }, r, `${o.value} — ${o.label}`)); });
      items.push(box);
    });
    const save = h("button", { class: "primary" }, "Save outcome measure"), back = h("button", {}, "Back");
    back.addEventListener("click", () => finish());
    save.addEventListener("click", async () => { try { await call("saveAssessment", { patientId: p.id, scaleCode: code, answers, date: date.value, note: note.value, episodeId: (ctx && ctx.episodeId) || "" }); finish(); } catch (e) { setErr(err, e.message); } });
    main.append(h("div", { class: "row" }, h("h1", { class: "grow" }, scale.name), back), ctx && ctx.episodeId ? h("p", { class: "muted small" }, "Outcome measure for the episode of care.") : null, h("p", { class: "muted" }, scale.instructions || scale.description),
      h("div", { class: "panel" }, h("div", { class: "grid" }, field("Date", date), field("Note", note))), h("div", { class: "panel" }, items), score, err, h("div", { class: "row", style: "margin-top:10px" }, save));
  }

  // ------------------------------------------------------------------ automatic check: open one finalised note so the program can print it to PDF
  async function selftest(arg) {
    const [pid, nid, planId] = arg.split(":");
    unlocked = true; state.patients = await call("patients"); state.letterhead = await call("letterhead"); state.reasons = await call("visitReasons");
    await mainScreen(); const p = state.patients.find((x) => x.id === pid);
    state.patient = p; state.tab = "notes";
    if (new URLSearchParams(location.search).get("view") === "plan") await planView(p, planId); else await noteView(p, nid);
    await document.fonts.ready;
    setTimeout(() => window.chrome.webview.postMessage(JSON.stringify({ id: "x", cmd: "selftestReady", args: {} })), 400);
  }

  const noteEditorRaw = noteEditor, planEditorRaw = planEditor;
  openPatient = track(openPatient, (a) => [a[0], a[1] || state.tab]);
  dashboard = track(dashboard); settingsScreen = track(settingsScreen); noteView = track(noteView); noteEditor = track(noteEditor); planEditor = track(planEditor); planView = track(planView); assessForm = track(assessForm); patientForm = track(patientForm);

  // what the decision support screens (decision-support.js) may use of this page; they are a separate module and reach nothing else
  window.SV = { resultRadios, call, h, clear, errBox, setErr, field, today, track, get state() { return state; }, openPatient: (...a) => openPatient(...a), assessForm: (...a) => assessForm(...a) };

  start().catch((e) => show(h("div", { class: "center" }, h("div", { class: "card" }, h("h1", {}, "The program could not start"), h("div", { class: "err" }, e.message)))));
})();
