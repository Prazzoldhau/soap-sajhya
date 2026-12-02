"use strict";
// Decision support screens: episodes of care, the structured assessment forms for low back pain and knee osteoarthritis, and the outcome measures.
// A separate module on purpose: it uses only what app.js hands it (window.SV) and talks to the program through the ds* commands. The forms are drawn
// from the definitions the program sends (dsCatalogue), so a field is added or changed in one place, in the C# form definitions.
(function () {
  const SV = window.SV;
  const { call, h, clear, errBox, setErr, field } = SV;

  let catalogue = null;
  async function load() { if (!catalogue) catalogue = await call("dsCatalogue"); return catalogue; }

  const label = (code) => (code === "initial" ? "Initial assessment" : "Reassessment");
  const showScore = (v) => (v == null ? "" : String(Number(v)));

  function yearsOld(p) {
    if (!p || !p.dateOfBirth) return "";
    const d = new Date(p.dateOfBirth), n = new Date();
    let a = n.getFullYear() - d.getFullYear();
    if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) a--;
    return a >= 0 && a <= 120 ? String(a) : "";
  }

  // many missing answers make a very long message: say how many are missing and name the first few, and keep any other problems in full
  function tidy(message) {
    const lines = message.split("\n");
    const missing = lines.filter((l) => /: please answer\.$/.test(l));
    if (missing.length <= 6) return message;
    const names = missing.slice(0, 3).map((l) => l.replace(/^• /, "").replace(/: please answer\.$/, ""));
    const others = lines.slice(1).filter((l) => !/: please answer\.$/.test(l));
    return [`${missing.length} required answers are missing (they are marked * on the form), starting with ${names.join(", ")}.`, ...others].join("\n");
  }

  // the name given with the last recorded action, kept only while the page is open, so the next action does not need it typed again
  let lastActor = "";
  const when = (iso) => (iso || "").slice(0, 16).replace("T", " ");

  // ------------------------------------------------------------------ classification and risk: the result, how it was reached, and which rule gave it
  function resultCard(r) {
    // a result that comes from two rules names each one with its own source
    const rules = r.rules ? r.rules.map((x) => `${x.ruleId} v${x.version} (draft): ${x.source}`) : [`${r.ruleId} v${r.version} (draft): ${r.source}`];
    return h("div", { class: "ds-result " + (r.tone || "") + (r.status === "incomplete" ? " incomplete" : "") },
      h("div", { class: "t" }, r.title, r.riskLabel ? h("span", { class: "badge " + (r.tone || ""), style: "margin-left:8px" }, r.riskLabel) : null),
      h("div", { class: "ds-summary" }, r.summary),
      (r.lines || []).length ? h("ul", { class: "ds-lines" }, (r.lines || []).map((l) => h("li", {}, l))) : null,
      r.assessmentDate ? h("div", { class: "muted small" }, `From the ${label(r.assessmentType).toLowerCase()} on ${r.assessmentDate}`) : null,
      r.status !== "incomplete" ? h("div", { class: "muted small" }, rules.map((line) => h("div", {}, line))) : null);
  }

  // the wellbeing re-check: a prompt that the wellbeing measure is due again; it decides nothing
  function reminderPanel(ep) {
    return (ep.reminders || []).map((r) => h("div", { class: "ds-result " + (r.status === "due" ? "warn" : "ok") },
      h("div", { class: "t" }, r.title, h("span", { class: "badge " + (r.status === "due" ? "warn" : ""), style: "margin-left:8px" }, r.status === "due" ? "Due" : "Not yet due")),
      h("div", { class: "ds-summary" }, r.text),
      h("div", { class: "muted small" }, `${r.ruleId} v${r.version} (draft): ${r.source}`)));
  }

  function resultsPanel(ep) {
    const cur = ep.current || {};
    const cards = [cur.lbpClassification, cur.startBack, cur.kneeOaDiagnosis].filter(Boolean).map(resultCard);
    if (cur.specialTests) cards.push(h("div", { class: "ds-result" }, h("div", { class: "t" }, "Special tests"), h("div", { class: "ds-summary" }, cur.specialTests.text),
      h("div", { class: "muted small" }, `From the ${label(cur.specialTests.assessmentType).toLowerCase()} on ${cur.specialTests.assessmentDate}. Shown as recorded: no rule interprets these results yet.`)));
    if (!cards.length) return null;
    return h("div", { class: "panel" }, h("h2", {}, "Classification and risk"),
      h("p", { class: "muted small" }, "Worked out by the program from the structured answers, with the rule that gave each result. It supports your judgement; it is not a diagnosis."), ...cards);
  }

  // visits during the episode whose SOAP note has no structured assessment: for those no red flag screen is recorded, and the episode says so
  function missingPanel(p, ep) {
    const notes = ep.notesWithoutAssessment || [];
    if (!notes.length) return null;
    const open = h("button", {}, "Open the SOAP notes"); open.addEventListener("click", () => SV.openPatient(p.id, "notes"));
    return h("div", { class: "ds-note" }, h("b", {}, `No red flag screen is recorded for ${notes.length === 1 ? "this visit" : "these " + notes.length + " visits"}: `),
      notes.map((n) => `${n.date} (${n.status === "final" ? "finalised note" : "draft note"})`).join(", "), ". Their SOAP notes have no structured assessment. A draft can still have one added; a finalised note is locked, so record a stand-alone assessment instead. ", open);
  }

  // ------------------------------------------------------------------ red flag alerts: what was raised, and what the therapist did about it
  function alertCard(a, cat, refresh) {
    const A = cat.alertActions;
    const err = errBox();
    const action = h("select", {}, h("option", { value: "" }, "What did you do?"), A.actions.map((o) => h("option", { value: o.value }, o.label)));
    const sub = h("select", {}), subLabel = h("span", { class: "muted small" });
    const subWrap = h("div", { class: "hidden" }, subLabel, sub);
    const choicesFor = { referred: [A.destinations, "Referred to"], discussed: [A.discussedWith, "Discussed with"], override: [A.overrideReasons, "Reason for continuing"] };
    action.addEventListener("change", () => {
      clear(sub);
      const c = choicesFor[action.value];
      subWrap.classList.toggle("hidden", !c);
      if (!c) return;
      subLabel.textContent = c[1]; sub.append(h("option", { value: "" }, "Choose..."), ...c[0].map((o) => h("option", { value: o.value }, o.label)));
    });
    const note = h("input", { placeholder: "Note (optional; required if the reason is Other)", maxlength: 300 });
    const actor = h("input", { placeholder: "Your name", value: lastActor || ((SV.state.letterhead && SV.state.letterhead.therapistName) || "") });
    const save = h("button", { class: "primary" }, "Record action");
    save.addEventListener("click", async () => {
      setErr(err, "");
      const body = { action: action.value, actor: actor.value, note: note.value };
      if (action.value === "referred") body.destination = sub.value; else if (action.value === "discussed") body.with = sub.value; else if (action.value === "override") body.reason = sub.value;
      try { await call("dsRecordAction", { episodeId: a.episodeId, assessmentId: a.assessmentId, ruleId: a.ruleId, action: body }); lastActor = actor.value.trim(); refresh(); } catch (e) { setErr(err, e.message); }
    });
    return h("div", { class: "ds-alert-card" },
      h("div", { class: "t" }, a.title, a.severity === "urgent" ? h("span", { class: "badge bad", style: "margin-left:8px" }, "URGENT") : null, h("span", { class: "badge", style: "margin-left:6px", title: "This rule has not yet been reviewed by senior physiotherapists" }, "draft rule")),
      h("div", { class: "small" }, `${a.assessmentDate} · ${label(a.assessmentType)}`),
      h("div", { class: "small" }, h("b", {}, "Because: "), a.triggers.map((t) => t.label).join("; ")),
      h("div", { class: "small" }, a.text),
      h("div", { class: "muted small" }, `Rule ${a.ruleId} v${a.version} · Source: ${a.source}`),
      h("div", { class: "grid", style: "margin-top:8px" }, field("Action", action), h("div", {}, subWrap)), h("div", { class: "grid" }, field("Note", note), field("Your name", actor)),
      err, h("div", { class: "row", style: "margin-top:8px" }, save));
  }

  function alertsPanel(ep, cat, refresh) {
    const open = ep.alerts.filter((a) => a.status === "open"), handled = ep.alerts.filter((a) => a.status === "handled");
    const nodes = [];
    if (open.length) {
      const urgent = open.some((a) => a.severity === "urgent");
      const box = h("div", { class: "ds-alert" + (urgent ? " urgent" : "") },
        h("h2", {}, urgent ? cat.alertActions.headlineUrgent : cat.alertActions.headlineAlert),
        h("p", { class: "small" }, "Record what you did about each alert below. Nothing here stops you from treating; the program keeps a record of the alert and of your action."));
      open.forEach((a) => box.append(alertCard({ ...a, episodeId: ep.id }, cat, refresh)));
      nodes.push(box);
    }
    if (handled.length) {
      const rows = handled.map((a) => h("tr", {}, h("td", { class: "nowrap" }, a.assessmentDate), h("td", {}, a.title, a.severity === "urgent" ? h("span", { class: "badge bad", style: "margin-left:6px" }, "URGENT") : null),
        h("td", {}, `${a.action.actionLabel}: ${a.action.detail}`, a.action.note ? h("div", { class: "muted small" }, a.action.note) : null), h("td", {}, a.action.actor), h("td", { class: "nowrap small muted" }, when(a.action.at))));
      nodes.push(h("div", { class: "panel" }, h("h2", {}, "Handled alerts"), h("table", { class: "t" }, h("thead", {}, h("tr", {}, ["Assessment", "Alert", "Action", "By", "When"].map((t) => h("th", {}, t)))), h("tbody", {}, rows))));
    }
    return nodes;
  }

  function auditPanel(entries) {
    if (!entries.length) return null;
    const rows = entries.map((e) => h("tr", {}, h("td", { class: "nowrap small muted" }, when(e.at)), h("td", {}, e.actor), h("td", {}, e.eventLabel),
      h("td", {}, e.title || "", e.ruleId ? h("div", { class: "muted small" }, `${e.ruleId} v${e.ruleVersion}${e.assessmentDate ? " · assessment " + e.assessmentDate : ""}`) : null), h("td", { class: "small" }, e.detail || "")));
    return h("div", { class: "panel" }, h("h2", {}, "Alert activity"), h("p", { class: "muted small" }, "Who raised and who handled which alert, and when. Names are the ones typed in the forms."),
      h("table", { class: "t" }, h("thead", {}, h("tr", {}, ["When", "Who", "What", "Alert", "Detail"].map((t) => h("th", {}, t)))), h("tbody", {}, rows)));
  }

  // shown on every screen of the module
  function notice(cat) {
    return h("div", { class: "ds-note" }, h("b", {}, "Decision support is in development. "), "The rules are drafts and have not yet been reviewed by senior physiotherapists. ", cat.disclaimer);
  }

  // ------------------------------------------------------------------ the tab on the patient: start an episode, list the episodes
  async function tab(body, p) {
    const cat = await load();
    const episodes = await call("dsEpisodes", { patientId: p.id });
    const cond = h("select", {}, cat.conditions.map((c) => h("option", { value: c.code }, c.name)));
    const date = h("input", { type: "date", value: SV.today() });
    const err = errBox(), go = h("button", { class: "primary" }, "Start episode");
    go.addEventListener("click", async () => {
      setErr(err, "");
      try { const e = await call("dsStartEpisode", { patientId: p.id, condition: cond.value, startDate: date.value }); episodeView(p, e.id); } catch (e) { setErr(err, e.message); }
    });
    body.append(notice(cat),
      h("div", { class: "panel" }, h("h2", {}, "Start an episode of care"), h("p", { class: "muted small" }, "An episode follows one condition from the first assessment to discharge. A patient can have one active episode per condition."),
        h("div", { class: "grid" }, field("Condition", cond), field("Start date", date)), err, h("div", { class: "row", style: "margin-top:10px" }, go)),
      h("h2", {}, "Episodes"));
    if (!episodes.length) body.append(h("p", { class: "muted" }, "No episodes yet."));
    episodes.forEach((e) => {
      const item = h("div", { class: "item" }, h("div", { class: "grow" },
        h("div", { class: "t" }, e.conditionName, " ", h("span", { class: "badge " + (e.status === "active" ? "good" : "") }, e.status === "active" ? "Active" : "Discharged"),
          e.reminderDue ? h("span", { class: "badge warn", style: "margin-left:6px" }, "Wellbeing re-check due") : null,
          e.openAlerts > 0 ? h("span", { class: "badge " + (e.urgentOpen ? "bad" : "warn"), style: "margin-left:6px" }, `${e.urgentOpen ? "URGENT: " : ""}${e.openAlerts} open alert${e.openAlerts === 1 ? "" : "s"}`) : null),
        h("div", { class: "s" }, [`Started ${e.startDate}`, e.dischargeDate ? `discharged ${e.dischargeDate}` : "", `${e.assessmentCount} assessment${e.assessmentCount === 1 ? "" : "s"}`, e.lastAssessmentDate ? `last on ${e.lastAssessmentDate}` : ""].filter(Boolean).join(" · "))));
      item.addEventListener("click", () => episodeView(p, e.id));
      body.append(item);
    });
  }

  // ------------------------------------------------------------------ one episode: its assessments and its outcome measures
  async function episodeView(p, id) {
    const main = SV.state.main; clear(main);
    const [cat, ep, audit] = await Promise.all([load(), call("dsEpisode", { id }), call("dsAudit", { episodeId: id })]);
    const err = errBox();
    const back = h("button", {}, "Back"); back.addEventListener("click", () => SV.openPatient(p.id, "decision"));
    const active = ep.status === "active";
    const toggle = h("button", { class: active ? "" : "primary" }, active ? "Discharge" : "Reopen");
    toggle.addEventListener("click", async () => {
      setErr(err, "");
      if (active && !confirm("Discharge this episode? You can reopen it later.")) return;
      try { await call("dsSetStatus", { id, status: active ? "discharged" : "active" }); episodeView(p, id); } catch (e) { setErr(err, e.message); }
    });
    main.append(h("div", { class: "row" }, h("div", { class: "grow" }, h("h1", {}, ep.conditionName), h("div", { class: "muted" }, [p.code, `Started ${ep.startDate}`, active ? "Active" : `Discharged ${ep.dischargeDate}`].join(" · "))), toggle, back), notice(cat), err, ...alertsPanel(ep, cat, () => episodeView(p, id)), ...reminderPanel(ep), resultsPanel(ep), missingPanel(p, ep));

    // assessments
    const start = h("button", { class: "primary" }, ep.nextType === "initial" ? "Start the initial assessment" : "New reassessment");
    start.disabled = !ep.canAddAssessment;
    start.addEventListener("click", () => assessmentForm(p, id));
    const list = h("div", {});
    if (!ep.assessments.length) list.append(h("p", { class: "muted" }, "No assessments yet."));
    ep.assessments.forEach((a) => {
      const row = h("div", { class: "item" }, h("div", { class: "grow" }, h("div", { class: "t" }, `${a.date} · ${label(a.type)}`),
        h("div", { class: "s" }, [a.painNprs != null ? `Pain ${showScore(a.painNprs)}/10` : "", a.therapist ? `by ${a.therapist}` : "", a.noteId ? "from a SOAP note" : "", a.frozen ? "locked with the finalised note" : ""].filter(Boolean).join(" · "))));
      row.addEventListener("click", () => assessmentForm(p, id, a.id));
      list.append(row);
    });
    main.append(h("div", { class: "panel" }, h("div", { class: "row" }, h("h2", { class: "grow" }, "Assessments"), start), !ep.canAddAssessment ? h("p", { class: "muted small" }, "This episode is discharged. Reopen it to add assessments or measures.") : null, list));

    // outcome measures, grouped
    const table = h("table", { class: "t" }, h("thead", {}, h("tr", {}, ["Measure", "At the start", "Latest", "Change", ""].map((t) => h("th", {}, t)))));
    const body = h("tbody", {});
    let group = null;
    ep.outcomes.forEach((m) => {
      if (m.group !== group) { group = m.group; body.append(h("tr", {}, h("td", { colspan: 5, class: "ds-group-row" }, group))); }
      const cell = (x) => (x ? `${showScore(x.score)} ${m.unit || ""}`.trim() + ` (${x.date})` : "");
      const record = m.scaleCode ? h("button", {}, "Record") : h("span", { class: "muted small" }, "In each assessment");
      if (m.scaleCode) { record.disabled = !active; record.addEventListener("click", () => SV.assessForm(p, m.scaleCode, { episodeId: id, onDone: () => episodeView(p, id) })); }
      body.append(h("tr", {}, h("td", {}, h("div", {}, m.name), h("div", { class: "muted small" }, m.frequency)), h("td", {}, cell(m.baseline)), h("td", {}, cell(m.latest)),
        h("td", {}, m.change ? h("span", { class: "badge " + (m.changeTone || "") }, m.change) : (m.entries.length === 1 ? h("span", { class: "muted small" }, "one result so far") : "")), h("td", { class: "nowrap" }, record)));
    });
    table.append(body);
    main.append(h("div", { class: "panel" }, h("h2", {}, "Outcome measures"), h("p", { class: "muted small" }, "Change is from the first result to the latest. Pain is taken from each assessment; the other measures are recorded here."), table), auditPanel(audit));
  }

  // ------------------------------------------------------------------ the structured assessment form, drawn from the definitions
  // One builder serves both the stand-alone form and the block inside a SOAP note, so the two can never differ.
  // opts: { form, condition, type, saved, p, prefill }   returns { panel, collect(), get(id), onChange(fn), readOnly() }
  // splitTests: the special tests are returned as a panel of their own (testsPanel) for a screen that shows them elsewhere, and are left out of the main panel
  function fieldsBuilder({ form, condition, type, saved, p, prefill, splitTests }) {
    const controls = {};   // field id -> { get(): string }
    const onNumber = [];   // run whenever a number changes (the BMI display)
    const isRequired = (f) => f.need === "always" || (f.need === "initial" && type === "initial");
    const prior = (id) => (saved && saved.fields && saved.fields[id] != null ? String(saved.fields[id]) : "");

    function control(f) {
      const start = prior(f.id) || (!saved && prefill && prefill[f.id]) || (!saved && f.id === "ko_age" ? yearsOld(p) : "");
      if (f.type === "yesno") {
        const wrap = h("div", { class: "yn" });
        // a red flag answered Yes says at once that it will raise an alert
        const hint = f.redFlag ? h("div", { class: "ds-flag-hint" + (f.urgent ? " urgent" : "") + (start === "yes" ? "" : " hidden") }, f.urgent ? "A Yes raises an URGENT, same-day referral alert when you save." : "A Yes raises a referral alert when you save.") : null;
        const radios = f.options.map((o) => {
          const r = h("input", { type: "radio", name: "f_" + f.id, value: o.value }); if (start === o.value) r.checked = true;
          r.addEventListener("change", () => { if (hint) hint.classList.toggle("hidden", controls[f.id].get() !== "yes"); });
          wrap.append(h("label", { class: "opt" }, r, o.label)); return r;
        });
        const lockNote = h("div", { class: "muted small hidden" }, splitTests ? "Worked out from the special tests (see the Special tests tab)." : "Worked out from the special tests below.");
        controls[f.id] = {
          get: () => (radios.find((r) => r.checked) || {}).value || "",
          // an answer the program works out from other answers is shown and locked; when it cannot be worked out any more the person answers it again
          // when a worked-out answer goes away the question is open again, not left at the old answer
          set: (v, locked) => { const was = radios.some((r) => r.disabled); radios.forEach((r) => { if (v) r.checked = r.value === v; else if (was && !locked) r.checked = false; r.disabled = !!locked; }); lockNote.classList.toggle("hidden", !locked); if (hint) hint.classList.toggle("hidden", controls[f.id].get() !== "yes"); },
        };
        wrap.append(lockNote);
        if (hint) wrap.append(hint);
        return wrap;
      }
      if (f.type === "choice" && f.test) {
        // a special test result: radio buttons, and a small x for "not done"
        const rr = SV.resultRadios(start, null);
        controls[f.id] = { get: rr.get };
        return rr.el;
      }
      if (f.type === "choice") {
        const sel = h("select", {}, h("option", { value: "" }, f.test ? "Not done" : "—"), f.options.map((o) => h("option", { value: o.value }, o.label)));
        sel.value = start;
        controls[f.id] = { get: () => sel.value };
        return sel;
      }
      const n = h("input", { type: "number", min: f.min, max: f.max, step: f.whole ? 1 : "any", style: "max-width:140px", value: start });
      n.addEventListener("input", () => onNumber.forEach((fn) => fn()));
      controls[f.id] = { get: () => n.value.trim() };
      return f.unit ? h("div", { class: "row" }, n, h("span", { class: "muted" }, f.unit)) : n;
    }

    // results worked out by the program appear under the section they come from, and update as the answers are entered
    const resultFor = { classification: "lbpClassification", startback: "startBack", diagnosis: "kneeOaDiagnosis" };
    const holders = {};
    const parts = [], testParts = [];
    form.sections.forEach((s) => {
      if (s.id === "special-tests" && splitTests) {
        testParts.push(h("h2", {}, h("span", { class: "letter" }, "T"), s.title + " (" + (catalogue.conditions.find((c) => c.code === condition) || { name: "" }).name.toLowerCase() + " assessment)"), s.intro ? h("p", { class: "muted small" }, s.intro) : null, testGrid(s));
        parts.push(h("p", { class: "muted small", style: "margin-top:14px" }, "The special tests of this assessment are in the Special tests tab."));
        return;
      }
      parts.push(h("h2", { style: "margin-top:18px" }, s.title));
      if (s.intro) parts.push(h("p", { class: "muted small" }, s.intro));
      if (s.id === "special-tests") { parts.push(testGrid(s)); return; }
      let group = null;
      s.fields.forEach((f) => {
        if (f.group && f.group !== group) {
          group = f.group;
          const g = form.groups.find((x) => x.code === group);
          if (g) parts.push(h("h3", { style: "margin-top:14px" }, g.title), g.intro ? h("p", { class: "muted small" }, g.intro) : null);
        }
        parts.push(h("div", { class: "scale-item" }, h("div", { class: "q" }, f.label, isRequired(f) ? h("span", { class: "req", title: "Required" }, " *") : null, f.urgent ? h("span", { class: "badge warn", style: "margin-left:8px" }, "urgent if yes") : null),
          f.help ? h("div", { class: "muted small" }, f.help) : null, control(f)));
      });
      if (resultFor[s.id]) { holders[resultFor[s.id]] = h("div", { class: "ds-preview" }); parts.push(holders[resultFor[s.id]]); }
    });

    // one row per test; a sided test has a Left and a Right result, any other test one result across both columns; blank means the test was not done
    // a long list (shoulder, knee...) is filtered by name as you type, instead of scrolling to find one
    function testGrid(section) {
      const byTest = new Map();
      section.fields.forEach((f) => { if (!byTest.has(f.test)) byTest.set(f.test, []); byTest.get(f.test).push(f); });
      const entries = [...byTest.values()];
      const rows = entries.map((fs) => {
        const row = h("tr", {}, h("td", {}, fs[0].testLabel), ...(fs[0].side ? fs.map((f) => h("td", {}, control(f))) : [h("td", { colspan: 2 }, control(fs[0]))]));
        row.dataset.label = fs[0].testLabel.toLowerCase();
        return row;
      });
      const none = h("tr", { class: "hidden" }, h("td", { colspan: 3, class: "muted small" }, "No test matches that search."));
      const search = h("input", { type: "search", class: "ds-test-search", placeholder: `Search ${entries.length} tests by name...` });
      const filter = () => {
        const q = search.value.trim().toLowerCase();
        let shown = 0;
        rows.forEach((row) => { const match = !q || row.dataset.label.includes(q); row.classList.toggle("hidden", !match); if (match) shown++; });
        none.classList.toggle("hidden", shown !== 0);
      };
      search.addEventListener("input", filter);
      return entries.length > 5
        ? h("div", {}, search, h("table", { class: "t ds-tests" }, h("thead", {}, h("tr", {}, ["Test", "Left", "Right"].map((t) => h("th", {}, t)))), h("tbody", {}, rows, none)))
        : h("table", { class: "t ds-tests" }, h("thead", {}, h("tr", {}, ["Test", "Left", "Right"].map((t) => h("th", {}, t)))), h("tbody", {}, rows));
    }

    const collect = () => { const fields = {}; Object.entries(controls).forEach(([id, c]) => { const v = c.get(); if (v !== "") fields[id] = v; }); return fields; };

    let previewTimer;
    const refreshPreview = () => {
      clearTimeout(previewTimer);
      previewTimer = setTimeout(async () => {
        try {
          const shown = await call("dsPreview", { condition, fields: collect() });
          Object.entries(holders).forEach(([key, box]) => { clear(box); if (shown[key]) box.append(resultCard(shown[key])); });
          const worked = shown.derivedAnswers || {};
          ["neuro_slr_slump"].forEach((fid) => { if (controls[fid] && controls[fid].set) controls[fid].set(worked[fid] || null, !!worked[fid]); });
        } catch { /* a preview is a courtesy: the real checks run when the assessment is saved */ }
      }, 250);
    };

    // the BMI is worked out again by the program when it saves; this is only to show it while typing
    let bmiBox = null;
    if (controls.height_cm && controls.weight_kg) {
      bmiBox = h("div", { class: "muted small", style: "margin-top:6px" });
      const upd = () => { const hh = Number(controls.height_cm.get()), ww = Number(controls.weight_kg.get()); bmiBox.textContent = hh >= 100 && ww > 0 ? `BMI: ${(ww / ((hh / 100) ** 2)).toFixed(1)} (worked out by the program)` : "BMI is worked out from height and weight."; };
      onNumber.push(upd); upd();
    }

    const panel = h("div", { class: "panel" }, parts, bmiBox);
    panel.addEventListener("input", refreshPreview); panel.addEventListener("change", refreshPreview);
    const testsPanel = testParts.length ? h("div", { class: "panel soap" }, testParts) : null;
    if (testsPanel) { testsPanel.addEventListener("input", refreshPreview); testsPanel.addEventListener("change", refreshPreview); }
    refreshPreview();
    return {
      panel, testsPanel, collect, get: (id) => (controls[id] ? controls[id].get() : ""),
      onChange: (fn) => [panel, testsPanel].filter(Boolean).forEach((el) => { el.addEventListener("input", fn); el.addEventListener("change", fn); }),
      readOnly: () => [panel, testsPanel].filter(Boolean).forEach((root) => root.querySelectorAll("input,select,textarea,.rr-clear").forEach((el) => { el.disabled = true; })),
    };
  }

  // ------------------------------------------------------------------ the stand-alone form (from the episode)
  async function assessmentForm(p, episodeId, assessmentId) {
    const main = SV.state.main; clear(main);
    const [cat, ep, saved] = await Promise.all([load(), call("dsEpisode", { id: episodeId }), assessmentId ? call("dsAssessment", { id: assessmentId }) : Promise.resolve(null)]);
    const type = saved ? saved.type : ep.nextType;
    const form = cat.forms.find((f) => f.condition === ep.condition);
    const err = errBox(); err.classList.add("ds-err");
    const frozen = !!(saved && saved.frozen);
    const built = fieldsBuilder({ form, condition: ep.condition, type, saved, p });

    const date = h("input", { type: "date", value: saved ? saved.date : SV.today() });
    const therapist = h("input", { placeholder: "Therapist's name", value: saved ? saved.therapist : ((SV.state.letterhead && SV.state.letterhead.therapistName) || "") });
    const notes = h("textarea", { rows: 3, placeholder: "Optional. Nothing in the decision support reads this note.", maxlength: 1000 }); notes.value = saved ? saved.notes : "";
    const save = h("button", { class: "primary" }, saved ? "Save changes" : "Save assessment"), cancel = h("button", {}, frozen ? "Back" : "Cancel");
    cancel.addEventListener("click", () => episodeView(p, episodeId));
    save.addEventListener("click", async () => {
      setErr(err, "");
      try { await call("dsSaveAssessment", { episodeId, id: assessmentId || undefined, assessment: { date: date.value, therapist: therapist.value, fields: built.collect(), notes: notes.value } }); episodeView(p, episodeId); }
      catch (e) { setErr(err, tidy(e.message)); err.scrollIntoView({ block: "center" }); }
    });
    if (frozen) { built.readOnly(); date.disabled = therapist.disabled = notes.disabled = true; save.classList.add("hidden"); }
    main.append(h("div", { class: "row" }, h("div", { class: "grow" }, h("h1", {}, form.title), h("div", { class: "muted" }, `${label(type)} · ${ep.conditionName} · ${p.code}`)), cancel),
      notice(cat), frozen ? h("div", { class: "ds-note" }, h("b", {}, "Locked. "), "This assessment is part of a finalised SOAP note, so its answers cannot be changed. Record a new assessment to update it.") : null,
      h("p", { class: "muted small" }, "Source: " + form.source),
      h("div", { class: "panel" }, h("div", { class: "grid" }, field("Date", date), field("Therapist", therapist))),
      built.panel,
      h("div", { class: "panel" }, field("Notes", notes)), err, h("div", { class: "row", style: "margin-top:10px" }, save));
  }

  // ------------------------------------------------------------------ inside a SOAP note
  // The note's own red flag tick boxes (older notes) and the matching questions of the structured screen: only pairs that ask exactly the same thing are compared.
  const SAME_QUESTION = {
    LBP: [["weight_loss", "rf_ca_weight_loss"], ["fever", "rf_inf_fever"], ["cancer_history", "rf_ca_history"], ["trauma", "rf_fx_major_trauma"], ["bladder_bowel", "rf_ces_bladder_bowel"], ["saddle", "rf_ces_saddle"], ["steroids", "rf_fx_steroids"]],
    KNEE_OA: [["dvt", "ko_dvt"]],
  };

  /// ctx: { p, getNote(), ensureSaved(), getDate(), getAuthor(), getPain(), legacyFlags(), legacyFlagLabel(key) }
  function noteBlock(ctx) {
    const box = h("div", { class: "panel soap ds-noteblock" });
    const state = { data: null, episodes: null, mode: "summary", condition: "", dirty: false, skipped: false };
    const activeEpisodes = () => (state.episodes || []).filter((e) => e.status === "active");
    // an open form with answers in it that are not saved yet: the note must not be finalised over it
    box.pending = () => state.mode === "form" && state.dirty;
    box.linked = () => !!(state.data && state.data.linked);
    // the reasons chosen in the note changed: show the structured assessment they call for, unless there is unsaved work or a saved assessment
    box.setReasons = () => {
      if (state.data && state.data.linked) return;
      if (state.mode === "form" && state.dirty) return;
      state.skipped = false; state.mode = "summary"; show();
    };
    // the patient is being treated for a condition but this note has no structured assessment, so no red flag screen would be recorded for the visit
    box.missing = () => !box.linked() && activeEpisodes().length > 0;
    const head = () => [h("h2", {}, h("span", { class: "letter" }, "◆"), "Structured assessment (decision support)"),
      h("p", { class: "muted small" }, "The answers here are stored once, are part of this note, and feed the red flag alerts and the classification. When the note is finalised they are locked with it. Without them no red flag screen is recorded for this visit.")];

    // the condition this note's structured assessment covers right now (open form or saved), so the note can show the special tests of its other reasons itself
    box.activeCondition = () => (state.data && state.data.linked ? state.data.condition : state.mode === "form" ? state.condition : "");
    async function show() { await showInner(); if (ctx.changed) ctx.changed(); }

    async function showInner() {
      clear(box); box.append(...head());
      if (ctx.testsHost) clear(ctx.testsHost);   // the special tests of this assessment are shown in the note's Special tests tab
      const note = ctx.getNote();
      if (note && note.id && !state.data) {
        try { state.data = await call("dsNoteStructured", { noteId: note.id }); } catch (e) { box.append(h("div", { class: "err" }, e.message)); return; }
      }
      if (!state.episodes) {
        try { state.episodes = await call("dsEpisodes", { patientId: ctx.p.id }); } catch { state.episodes = []; }
      }
      if (state.mode === "form") return showForm();
      if (state.data && state.data.linked) return showSummary(state.data);
      // open by default for a patient with exactly one active episode: filling it in is the easy path, leaving it out takes a click
      const active = activeEpisodes();
      // the reasons chosen in the note decide the condition: one structured reason opens its form, two ask which, and reasons without one open nothing
      const wanted = ctx.getConditions ? ctx.getConditions() : [];
      const chosen = ctx.reasonsChosen ? ctx.reasonsChosen() : 0;
      if (!state.skipped && wanted.length === 1) { state.condition = wanted[0]; state.mode = "form"; return showForm(); }
      if (wanted.length > 1) return showStart(active, wanted);
      if (chosen > 0) return showStart(active, null, "None of the reasons chosen has a structured assessment yet (only the musculoskeletal reasons have one; neurological and other do not yet). " + (ctx.testsListed && ctx.testsListed() ? "The special tests for them are in the Special tests tab." : "Use the free-text table in the Special tests tab.") + " Or choose a condition here.");
      // no reason is ticked: nothing opens by itself; the reasons chosen in the note decide what is shown
      return showStart(active, null, chosen === 0 ? "No reason for the visit is ticked yet. Tick one in the Special tests tab to bring its structured assessment, or choose a condition here." : "");
    }

    function showStart(active, only, lead0) {
      const sel = h("select", {}, h("option", { value: "" }, "Choose a condition..."), catalogue.conditions.filter((c) => !only || only.includes(c.code)).map((c) => {
        const ep = active.find((e) => e.condition === c.code);
        return h("option", { value: c.code }, c.name + (ep ? ` (adds to the active episode started ${ep.startDate})` : " (starts a new episode)"));
      }));
      if (active.length > 1 && !state.skipped) sel.value = "";
      const err = errBox(), go = h("button", { class: "primary" }, "Fill in the structured assessment");
      go.addEventListener("click", () => {
        setErr(err, "");
        if (!sel.value) return setErr(err, "Choose a condition first.");
        state.condition = sel.value; state.mode = "form"; state.dirty = false; show();
      });
      const lead = state.skipped ? "Skipped for this note: no red flag screen will be recorded for this visit unless you fill it in." : lead0 ? lead0 : only ? "Two of the reasons chosen have a structured assessment. Choose the one this note covers." : active.length > 1 ? "This patient has more than one active episode. Choose the condition this visit is about." : "";
      box.append(lead ? h("p", { class: "small" }, h("b", {}, lead)) : null, h("div", { class: "row" }, h("div", { class: "grow" }, sel), go),
        h("p", { class: "muted small" }, "The note is saved as a draft when you save the structured assessment, so the two can be linked."), err);
    }

    async function showForm() {
      const d = state.data && state.data.linked ? state.data : null;
      const condition = d ? d.condition : state.condition;
      const form = catalogue.forms.find((f) => f.condition === condition);
      const active = activeEpisodes().find((e) => e.condition === condition);
      const type = d ? d.type : (active && active.assessmentCount > 0 ? "reassessment" : "initial");
      const pain = ctx.getPain();
      const built = fieldsBuilder({ form, condition, type, saved: d ? { fields: d.fields, type: d.type } : null, p: ctx.p, prefill: pain !== "" ? { pain_nprs: String(pain) } : {}, splitTests: !!ctx.testsHost });
      if (ctx.testsHost && built.testsPanel) ctx.testsHost.append(built.testsPanel);
      built.onChange(() => { state.dirty = true; });
      const therapist = h("input", { placeholder: "Therapist's name", value: (d && d.therapist) || ctx.getAuthor() || ((SV.state.letterhead && SV.state.letterhead.therapistName) || "") });
      const err = errBox(); err.classList.add("ds-err");
      // the note's own red flag boxes, where one asks exactly what a screen question asks, must agree with it
      const mismatch = h("div", { class: "ds-note hidden" });
      const checkMismatch = () => {
        const ticked = new Set(ctx.legacyFlags());
        const clashes = (SAME_QUESTION[condition] || []).filter(([legacy, id]) => ticked.has(legacy) && built.get(id) === "no");
        mismatch.classList.toggle("hidden", !clashes.length);
        clear(mismatch);
        if (clashes.length) mismatch.append(h("b", {}, "Check this: "), `the note's red flag boxes tick ${clashes.map(([legacy]) => `"${ctx.legacyFlagLabel(legacy)}"`).join(", ")}, but the structured screen answers No. Decide which is right and correct the other.`);
      };
      built.onChange(checkMismatch); checkMismatch();
      const save = h("button", { class: "primary" }, d ? "Save changes" : "Save structured assessment");
      const leave = h("button", {}, d ? "Cancel" : "Skip for this note");
      leave.addEventListener("click", () => { state.mode = "summary"; state.dirty = false; if (!d) state.skipped = true; show(); });
      save.addEventListener("click", async () => {
        setErr(err, "");
        try {
          await ctx.ensureSaved();   // the note is saved as a draft first, so the assessment can be linked to it
          await call("dsSaveForNote", { noteId: ctx.getNote().id, condition, assessment: { date: ctx.getDate(), therapist: therapist.value, fields: built.collect() } });
          state.data = null; state.episodes = null; state.mode = "summary"; state.dirty = false; await show();
        } catch (e) { setErr(err, tidy(e.message)); err.scrollIntoView({ block: "center" }); }
      });
      box.append(h("div", { class: "muted small" }, `${catalogue.conditions.find((c) => c.code === condition).name} · ${label(type)} · ${active ? "in the active episode started " + active.startDate : d ? "in the episode started " + d.episodeStart : "a new episode starts on the date of the note"}`),
        mismatch, built.panel, h("div", { class: "panel" }, field("Therapist", therapist)), err, h("div", { class: "row", style: "margin-top:10px" }, save, leave));
    }

    function showSummary(d) {
      const cur = d.derived || {};
      const refreshHere = async () => { state.data = null; await show(); };
      const open = d.alerts.filter((a) => a.status === "open"), handled = d.alerts.filter((a) => a.status === "handled");
      const edit = h("button", {}, "Edit"); edit.addEventListener("click", () => { state.mode = "form"; state.dirty = false; show(); });
      if (ctx.testsHost) ctx.testsHost.append(h("div", { class: "panel soap" }, h("h2", {}, h("span", { class: "letter" }, "T"), `Special tests (${d.conditionName.toLowerCase()} assessment)`), h("p", {}, d.specialTestsText), h("div", { class: "muted small" }, d.frozen ? "Locked with the note." : "To change them, use Edit in the Structured assessment tab.")));
      box.append(h("div", { class: "row" }, h("div", { class: "grow" }, h("b", {}, `${d.conditionName} · ${label(d.type)} · ${d.date}`), h("div", { class: "muted small" }, `Episode started ${d.episodeStart}${d.therapist ? " · by " + d.therapist : ""}`)), d.frozen ? h("span", { class: "badge final" }, "Locked with the note") : edit),
        h("div", { class: "small", style: "margin-top:6px" }, h("b", {}, "Red flags: "), d.redFlagText));
      if (open.length) {
        const urgent = open.some((a) => a.severity === "urgent");
        const alerts = h("div", { class: "ds-alert" + (urgent ? " urgent" : "") }, h("h2", {}, urgent ? catalogue.alertActions.headlineUrgent : catalogue.alertActions.headlineAlert),
          h("p", { class: "small" }, "Record what you did about each alert. Nothing here stops you from treating; the program keeps a record."));
        open.forEach((a) => alerts.append(alertCard({ ...a, episodeId: d.episodeId }, catalogue, refreshHere)));
        box.append(alerts);
      }
      if (handled.length) box.append(h("div", { class: "small", style: "margin-top:6px" }, h("b", {}, "Handled alerts: "), handled.map((a) => `${a.title}: ${a.action.actionLabel}, ${a.action.detail} (${a.action.actor}, ${when(a.action.at)})`).join("; ")));
      [cur.lbpClassification, cur.startBack, cur.kneeOaDiagnosis].filter(Boolean).forEach((r) => box.append(resultCard({ ...r, assessmentDate: undefined })));
    }

    load().then(show);
    return box;
  }

  // what a note shows (and prints) of its structured assessment; null when it has none
  // compact: each part as one short paragraph ("Label: text.") instead of one line per field, to save paper; the words are the ones recorded
  async function noteSummary(p, noteId, compact) {
    const d = await call("dsNoteStructured", { noteId });
    if (!d.linked) return null;
    const box = h("div", { class: "panel view soap" }, h("h2", {}, "Structured assessment"));
    const flat = (v) => String(v).split(String.fromCharCode(10)).map((x) => x.trim()).filter(Boolean).map((x) => (".!?;:]".includes(x[x.length - 1]) ? x : x + ".")).join(" ");
    const row = (lab, val) => (compact ? box.append(h("p", { class: "narr" }, h("b", {}, lab + ": "), flat(val))) : box.append(h("div", { class: "lab" }, lab), h("div", { class: "val" }, val)));
    row("Assessment", `${d.conditionName} · ${label(d.type)} · ${d.date}${d.therapist ? " · " + d.therapist : ""}`);
    row("Red flags", d.redFlagText);
    row("Special tests", d.specialTestsText);
    const cur = d.derived || {};
    const results = [cur.lbpClassification, cur.startBack, cur.kneeOaDiagnosis].filter(Boolean).map((r) => `${r.summary}  [${r.rules ? r.rules.map((x) => x.ruleId + " v" + x.version).join(", ") : r.ruleId + " v" + r.version}]`);
    if (results.length) row("Classification and risk", results.join("\n"));
    if (d.alerts.length) row("Alerts", d.alerts.map((a) => `${a.title}${a.severity === "urgent" ? " (URGENT)" : ""}: ${a.status === "open" ? "no action recorded yet" : `${a.action.actionLabel}, ${a.action.detail}, ${a.action.actor}, ${when(a.action.at)}`}`).join("\n"));
    const bySection = {};
    d.answers.forEach((a) => { (bySection[a.section] = bySection[a.section] || []).push(`${a.label}: ${a.value}`); });
    Object.entries(bySection).forEach(([section, lines]) => row(section, compact ? lines.join("; ") + "." : lines.join(String.fromCharCode(10))));
    return box;
  }

  // back and forward through these screens, like the others (the calls above resolve to the tracked versions)
  episodeView = SV.track(episodeView);
  assessmentForm = SV.track(assessmentForm);

  window.SVDecision = { tab, noteBlock, noteSummary };
})();
