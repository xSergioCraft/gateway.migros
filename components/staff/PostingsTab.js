"use client";

import { useEffect, useRef, useState } from "react";
import { questionsToPages, sleep } from "@/components/shared";

export function PostingsTab({ onPostingsChanged }) {
  const [postings, setPostings] = useState(null);
  const [canCreate, setCanCreate] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [scheduleFor, setScheduleFor] = useState({}); // slug -> datetime string
  const [editingSlug, setEditingSlug] = useState(null);

  useEffect(() => { load(); }, []);

  async function load() {
    const res = await fetch("/api/staff/postings");
    const data = await res.json();
    setPostings(data.postings || []);
    setCanCreate(data.canCreate !== false);
  }

  async function act(slug, action, scheduledOpenAt) {
    const res = await fetch(`/api/staff/postings/${slug}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, scheduledOpenAt }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert("Couldn't update this form: " + (data.error || "unknown error"));
      return;
    }
    await load();
    onPostingsChanged?.();
  }

  async function remove(posting) {
    if (!window.confirm(`Delete the form "${posting.title}"? This can't be undone.`)) return;
    const res = await fetch(`/api/staff/postings/${posting.slug}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      alert("Couldn't delete this form: " + (data.error || "unknown error"));
      return;
    }
    if (editingSlug === posting.slug) setEditingSlug(null);
    await load();
    onPostingsChanged?.();
  }

  async function handleCreate(payload) {
    const res = await fetch("/api/staff/postings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      alert("Couldn't create the form: " + (data.error || "unknown error"));
      return;
    }
    setShowForm(false);
    await load();
    onPostingsChanged?.();
  }

  async function handleUpdate(slug, payload) {
    const res = await fetch(`/api/staff/postings/${slug}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      alert("Couldn't save changes: " + (data.error || "unknown error"));
      return;
    }
    setEditingSlug(null);
    await load();
    onPostingsChanged?.();
  }

  if (postings === null) return <p className="auth-hint">Loading...</p>;

  const editingPosting = postings.find((p) => p.slug === editingSlug);

  return (
    <div>
      {canCreate ? (
        <div className="staff-actions" style={{ marginBottom: 16 }}>
          <button className="btn btn-amber btn-sm" onClick={() => { setShowForm((v) => !v); setEditingSlug(null); }}>
            {showForm ? "Cancel" : "+ New form"}
          </button>
        </div>
      ) : (
        <p className="auth-hint" style={{ marginBottom: 16 }}>
          You have access to specific form(s) below, but not permission to create new ones.
        </p>
      )}

      {showForm && canCreate && <PostingForm onSubmit={handleCreate} submitLabel="Create form" />}

      {editingPosting && (
        <div style={{ marginBottom: 20 }}>
          <div className="section-label">EDITING · {editingPosting.title}</div>
          <PostingForm
            key={editingPosting.slug}
            initial={editingPosting}
            onSubmit={(payload) => handleUpdate(editingPosting.slug, payload)}
            submitLabel="Save changes"
            onCancel={() => setEditingSlug(null)}
          />
        </div>
      )}

      <div className="staff-table-wrap">
        <table className="staff-table">
          <thead>
            <tr><th>Title</th><th>Slug</th><th>Status</th><th>Scheduled for</th><th></th></tr>
          </thead>
          <tbody>
            {postings.map((p) => (
              <tr key={p.slug}>
                <td>{p.title}</td>
                <td className="mono">{p.slug}</td>
                <td><span className={"status-chip " + p.status}>{p.status}</span></td>
                <td>{p.scheduled_open_at ? new Date(p.scheduled_open_at).toLocaleString() : "—"}</td>
                <td>
                  <div className="staff-actions">
                    <button className="btn btn-ghost btn-sm" onClick={() => { setEditingSlug(p.slug); setShowForm(false); }}>
                      Edit
                    </button>
                    {p.status !== "open" && (
                      <button className="btn btn-primary btn-sm" onClick={() => act(p.slug, "open")}>Open</button>
                    )}
                    {p.status !== "closed" && (
                      <button className="btn btn-ghost btn-sm" onClick={() => act(p.slug, "close")}>Close</button>
                    )}
                    <input
                      type="datetime-local"
                      className="mini-datetime"
                      value={scheduleFor[p.slug] || ""}
                      onChange={(e) => setScheduleFor({ ...scheduleFor, [p.slug]: e.target.value })}
                    />
                    <button
                      className="btn btn-ghost btn-sm"
                      disabled={!scheduleFor[p.slug]}
                      onClick={() => act(p.slug, "schedule", new Date(scheduleFor[p.slug]).toISOString())}
                    >
                      Schedule
                    </button>
                    {canCreate && (
                      <button className="btn btn-danger btn-sm" onClick={() => remove(p)}>Delete</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const IMPORT_STEPS = [
  { key: "connecting", label: "Connecting to Google Forms" },
  { key: "parsing", label: "Reading questions" },
  { key: "grouping", label: "Grouping into pages" },
  { key: "scanning", label: "Scanning for images" },
];

const QUESTION_TYPES = [
  ["short_answer", "Short answer"],
  ["paragraph", "Paragraph"],
  ["multiple_choice", "Single choice"],
  ["checkboxes", "Multiple select"],
  ["dropdown", "Dropdown"],
  ["date", "Date"],
  ["number", "Number"],
];

function questionsForEditor(questions) {
  return questionsToPages(Array.isArray(questions) ? questions : []).flatMap((page, pageIndex) =>
    page.map((question, index) => ({
      id: question.id || `q${pageIndex + 1}_${index + 1}`,
      label: question.label || "",
      type: QUESTION_TYPES.some(([type]) => type === question.type) ? question.type : "paragraph",
      options: Array.isArray(question.options) ? question.options : [],
      required: question.required !== false,
      page: question.page || pageIndex + 1,
      description: question.description || "",
      sectionTitle: question.sectionTitle || "",
      sectionDescription: question.sectionDescription || "",
    }))
  );
}

function QuestionLabelEditor({ question, onChange }) {
  const inputRef = useRef(null);

  function format(marker) {
    const input = inputRef.current;
    if (!input) return;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const selected = question.label.slice(start, end) || "text";
    onChange(`${question.label.slice(0, start)}${marker}${selected}${marker}${question.label.slice(end)}`);
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(start + marker.length, start + marker.length + selected.length);
    });
  }

  return (
    <>
      <div className="staff-actions" style={{ marginBottom: 6 }}>
        <button type="button" className="btn btn-ghost btn-sm" onMouseDown={(e) => e.preventDefault()} onClick={() => format("**")} aria-label="Bold question text"><strong>B</strong></button>
        <button type="button" className="btn btn-ghost btn-sm" onMouseDown={(e) => e.preventDefault()} onClick={() => format("*")} aria-label="Italic question text"><em>I</em></button>
        <button type="button" className="btn btn-ghost btn-sm" onMouseDown={(e) => e.preventDefault()} onClick={() => format("__")} aria-label="Underline question text"><u>U</u></button>
      </div>
      <textarea
        ref={inputRef}
        rows={2}
        value={question.label}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Enter your question"
      />
    </>
  );
}

function PostingForm({ initial, onSubmit, submitLabel, onCancel }) {
  const [form, setForm] = useState({
    title: initial?.title || "",
    dept: initial?.dept || "",
    location: initial?.location || "Migros Corporation Stores",
    pay: initial?.pay || "Not Paid",
    jobType: initial?.job_type || "Full time",
    about: initial?.about || "",
    signoff: initial?.signoff || "",
    activity: initial?.activity || "",
    responsibilitiesText: (initial?.responsibilities || []).join("\n"),
    requirementsText: (initial?.requirements || []).join("\n"),
    status: initial?.status === "open" ? "open" : "draft",
  });
  const [questions, setQuestions] = useState(() => questionsForEditor(initial?.questions));
  const [questionError, setQuestionError] = useState("");

  const [showImport, setShowImport] = useState(false);
  const [importUrl, setImportUrl] = useState("");
  const [importStep, setImportStep] = useState(null); // null | one of IMPORT_STEPS keys | "error" | "done"
  const [importError, setImportError] = useState("");
  const [importResult, setImportResult] = useState(null);
  const [excluded, setExcluded] = useState(new Set());
  const [imageAssignments, setImageAssignments] = useState({}); // imageUrl -> pageKey ("0", "1".."N", "final")
  const [pageImages, setPageImages] = useState(initial?.page_images || {}); // pageKey -> imageUrl, applied to the posting on submit

  async function runImport() {
    setImportError("");
    setImportResult(null);
    setExcluded(new Set());


    setImportStep("connecting");
    let res;
    try {
      res = await fetch("/api/staff/postings/import-google-form", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: importUrl }),
      });
    } catch {
      setImportError("Network error reaching the server.");
      setImportStep("error");
      return;
    }
    await sleep(500);

    setImportStep("parsing");
    const data = await res.json();
    await sleep(400);

    if (!res.ok) {
      setImportError(data.error || "Import failed.");
      setImportStep("error");
      return;
    }

    setImportStep("grouping");
    await sleep(400);

    setImportStep("scanning");
    await sleep(400);

    setImportResult(data);
    setImportStep("done");
    if (data.title) setForm((f) => ({ ...f, title: f.title || data.title }));
  }

  function applyImportedQuestions() {
    if (!importResult) return;
    setQuestions(importResult.pages.flatMap((page, pageIndex) =>
      page.filter((q) => !excluded.has(q.id)).map((q, questionIndex) => ({
        id: q.id || `q${pageIndex + 1}_${questionIndex + 1}`,
        label: q.label,
        type: "paragraph",
        options: [],
        required: true,
        page: q.page || pageIndex + 1,
        description: "",
        sectionTitle: "",
        sectionDescription: "",
      }))
    ));
    setQuestionError("");

    // Merge any image-to-page assignments the staff member picked.
    setPageImages((prev) => {
      const next = { ...prev };
      for (const [url, pageKey] of Object.entries(imageAssignments)) {
        if (pageKey && pageKey !== "none") next[pageKey] = url;
      }
      return next;
    });

    setShowImport(false);
  }

  function toggleExcluded(id) {
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function setPageImage(pageKey, url) {
    setPageImages((prev) => {
      const next = { ...prev };
      if (url) next[pageKey] = url; else delete next[pageKey];
      return next;
    });
  }

  function updateQuestion(id, changes) {
    setQuestions((current) => current.map((question) => question.id === id ? { ...question, ...changes } : question));
  }

  function moveQuestionToPage(id, page) {
    setQuestions((current) => {
      const question = current.find((item) => item.id === id);
      if (question?.page === page) return current;
      const destination = current.find((item) => item.id !== id && item.page === page);
      return current.map((item) => item.id === id
        ? {
            ...item,
            page,
            sectionTitle: destination?.sectionTitle || "",
            sectionDescription: destination?.sectionDescription || "",
          }
        : item
      );
    });
  }

  function addQuestion(onNewPage = false) {
    const lastPage = questions.reduce((max, question) => Math.max(max, question.page || 1), 0);
    setQuestions((current) => [...current, {
      id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      label: "",
      type: "paragraph",
      options: [],
      required: true,
      page: onNewPage && questions.length ? lastPage + 1 : Math.max(lastPage, 1),
      description: "",
      sectionTitle: "",
      sectionDescription: "",
    }]);
    setQuestionError("");
  }

  function submit(e) {
    e.preventDefault();
    const responsibilities = form.responsibilitiesText.split("\n").map((s) => s.trim()).filter(Boolean);
    const requirements = form.requirementsText.split("\n").map((s) => s.trim()).filter(Boolean);
    const cleanedQuestions = questions.map((question) => ({
      ...question,
      label: question.label.trim(),
      options: [...new Set((question.options || []).map((option) => option.trim()).filter(Boolean))],
      page: Number(question.page) || 1,
      description: question.description.trim(),
    }));
    if (cleanedQuestions.some((question) => !question.label)) {
      setQuestionError("Add a question label or remove the blank question.");
      return;
    }
    if (cleanedQuestions.some((question) => ["multiple_choice", "checkboxes", "dropdown"].includes(question.type) && question.options.length < 1)) {
      setQuestionError("Choice questions need at least one answer option.");
      return;
    }
    const pageOrder = [...new Set(cleanedQuestions.map((question) => question.page))].sort((a, b) => a - b);
    const pageRemap = Object.fromEntries(pageOrder.map((page, index) => [page, index + 1]));
    const normalizedQuestions = cleanedQuestions.map((question) => ({
      ...question,
      page: pageRemap[question.page],
      sectionTitle: question.sectionTitle.trim(),
      sectionDescription: question.sectionDescription.trim(),
    }));
    const normalizedPageImages = Object.fromEntries(
      Object.entries(pageImages)
        .filter(([page]) => page === "0" || page === "final" || pageRemap[Number(page)])
        .map(([page, url]) => [page === "0" || page === "final" ? page : String(pageRemap[Number(page)]), url])
    );
    setQuestionError("");

    onSubmit({
      title: form.title, dept: form.dept, location: form.location, pay: form.pay, jobType: form.jobType,
      about: form.about, signoff: form.signoff, activity: form.activity,
      responsibilities, requirements, questions: normalizedQuestions, status: form.status,
      pageImages: normalizedPageImages,
    });
  }

  return (
    <form className="posting-form" onSubmit={submit}>
      <div className="posting-grid">
        <div className="field-sm"><label>Title</label><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></div>
        <div className="field-sm"><label>Department</label><input value={form.dept} onChange={(e) => setForm({ ...form, dept: e.target.value })} /></div>
        <div className="field-sm"><label>Location</label><input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
        <div className="field-sm"><label>Pay</label><input value={form.pay} onChange={(e) => setForm({ ...form, pay: e.target.value })} /></div>
        <div className="field-sm"><label>Type</label><input value={form.jobType} onChange={(e) => setForm({ ...form, jobType: e.target.value })} /></div>
        <div className="field-sm">
          <label>Initial status</label>
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="draft">Draft</option>
            <option value="open">Open now</option>
          </select>
        </div>
      </div>
      <div className="field-sm"><label>About the role</label><textarea value={form.about} onChange={(e) => setForm({ ...form, about: e.target.value })} /></div>
      <div className="field-sm"><label>Signoff (one line per director)</label><textarea value={form.signoff} onChange={(e) => setForm({ ...form, signoff: e.target.value })} /></div>
      <div className="field-sm"><label>Activity requirements</label><input value={form.activity} onChange={(e) => setForm({ ...form, activity: e.target.value })} /></div>
      <div className="field-sm"><label>Responsibilities (one per line)</label><textarea value={form.responsibilitiesText} onChange={(e) => setForm({ ...form, responsibilitiesText: e.target.value })} /></div>
      <div className="field-sm"><label>Requirements (one per line)</label><textarea value={form.requirementsText} onChange={(e) => setForm({ ...form, requirementsText: e.target.value })} /></div>
      <div className="field-sm">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <label style={{ marginBottom: 0 }}>Application questions</label>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowImport((v) => !v)}>
            {showImport ? "Close" : "Import from Google Form"}
          </button>
        </div>

        {showImport && (
          <div className="posting-form" style={{ marginBottom: 14 }}>
            <div className="field-sm">
              <label>Google Form URL (must be shared as "Anyone with the link")</label>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  style={{ flex: 1 }}
                  value={importUrl}
                  onChange={(e) => setImportUrl(e.target.value)}
                  placeholder="https://docs.google.com/forms/d/e/.../viewform"
                />
                <button type="button" className="btn btn-primary btn-sm" onClick={runImport} disabled={!importUrl || (importStep && importStep !== "done" && importStep !== "error")}>
                  Import
                </button>
              </div>
            </div>

            {importStep && importStep !== "error" && (
              <div style={{ margin: "14px 0" }}>
                {IMPORT_STEPS.map((s, i) => {
                  const currentIndex = IMPORT_STEPS.findIndex((x) => x.key === importStep);
                  const state = importStep === "done" || i < currentIndex ? "done" : i === currentIndex ? "current" : "";
                  return (
                    <div key={s.key} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                      <div className={"step-dot " + state} style={{ flex: "0 0 24px", height: 5 }}></div>
                      <span style={{ fontSize: 12.5, color: state === "" ? "var(--muted)" : "var(--ink)" }}>{s.label}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {importStep === "error" && <div className="auth-error">{importError}</div>}

            {importStep === "done" && importResult && (
              <div style={{ marginTop: 14 }}>
                <p className="auth-hint">
                  Found {importResult.questionCount} question(s) across {importResult.pages.length} page(s).
                  Uncheck anything you don't want to bring over, then apply.
                </p>
                {importResult.pages.map((page, pi) => (
                  <div key={pi} style={{ marginBottom: 12 }}>
                    <div className="section-label">PAGE {pi + 1}</div>
                    {page.map((q) => (
                      <label key={q.id} style={{ display: "flex", gap: 8, fontSize: 13.5, marginBottom: 6, alignItems: "flex-start" }}>
                        <input
                          type="checkbox"
                          checked={!excluded.has(q.id)}
                          onChange={() => toggleExcluded(q.id)}
                          style={{ marginTop: 3 }}
                        />
                        <span>{q.label}</span>
                      </label>
                    ))}
                  </div>
                ))}

                {importResult.images?.length > 0 && (
                  <div style={{ marginTop: 10 }}>
                    <div className="section-label">
                      FOUND {importResult.images.length} IMAGE(S) — ASSIGN TO A PAGE OR SKIP
                    </div>
                    {importResult.images.map((url, i) => (
                      <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                        <img src={url} alt="" style={{ width: 56, height: 40, objectFit: "cover", borderRadius: 6, border: "1px solid var(--line)" }} />
                        <select
                          value={imageAssignments[url] || "none"}
                          onChange={(e) => setImageAssignments((prev) => ({ ...prev, [url]: e.target.value }))}
                        >
                          <option value="none">Don't use</option>
                          <option value="0">Intro page</option>
                          {importResult.pages.map((_, pi) => (
                            <option key={pi} value={String(pi + 1)}>Page {pi + 1}</option>
                          ))}
                          <option value="final">Final / confirmation page</option>
                        </select>
                      </div>
                    ))}
                  </div>
                )}

                <button type="button" className="btn btn-amber btn-sm" onClick={applyImportedQuestions}>
                  Apply to this form
                </button>
              </div>
            )}
          </div>
        )}

        {[...new Set(questions.map((question) => question.page || 1))].sort((a, b) => a - b).map((page) => {
          const section = questions.find((question) => (question.page || 1) === page);
          return (
            <div key={page} className="posting-form" style={{ padding: 12, marginBottom: 10 }}>
              <strong style={{ display: "block", fontSize: 12.5, marginBottom: 8 }}>Section {page}</strong>
              <div className="field-sm">
                <label>Section name</label>
                <input
                  value={section.sectionTitle}
                  onChange={(e) => setQuestions((current) => current.map((question) =>
                    (question.page || 1) === page ? { ...question, sectionTitle: e.target.value } : question
                  ))}
                  placeholder={`Section ${page}`}
                />
              </div>
              <div className="field-sm" style={{ marginBottom: 0 }}>
                <label>Section description or instructions</label>
                <textarea
                  rows={2}
                  value={section.sectionDescription}
                  onChange={(e) => setQuestions((current) => current.map((question) =>
                    (question.page || 1) === page ? { ...question, sectionDescription: e.target.value } : question
                  ))}
                  placeholder="Optional guidance shown above this section's questions"
                />
              </div>
            </div>
          );
        })}

        {questions.map((question, index) => (
          <div key={question.id} style={{ border: "1px solid var(--line)", borderRadius: 9, padding: 12, marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", marginBottom: 8 }}>
              <strong style={{ fontSize: 12.5 }}>Question {index + 1}</strong>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQuestions((current) => current.filter((item) => item.id !== question.id))}>
                Remove
              </button>
            </div>
            <div className="field-sm">
              <label>Question Q{index + 1}</label>
              <QuestionLabelEditor question={question} onChange={(label) => updateQuestion(question.id, { label })} />
            </div>
            <div className="field-sm">
              <label>Question guidance (optional)</label>
              <textarea
                rows={2}
                value={question.description}
                onChange={(e) => updateQuestion(question.id, { description: e.target.value })}
                placeholder="For example: Negative answers will get you rejected."
              />
            </div>
            <div className="posting-grid">
              <div className="field-sm">
                <label>Answer type</label>
                <select value={question.type} onChange={(e) => updateQuestion(question.id, { type: e.target.value })}>
                  {QUESTION_TYPES.map(([type, label]) => <option key={type} value={type}>{label}</option>)}
                </select>
              </div>
              <div className="field-sm">
                <label>Page</label>
                <select value={question.page || 1} onChange={(e) => moveQuestionToPage(question.id, Number(e.target.value))}>
                  {Array.from({ length: Math.max(1, questions.reduce((max, item) => Math.max(max, item.page || 1), 1) + 1) }, (_, i) => (
                    <option key={i + 1} value={i + 1}>Page {i + 1}</option>
                  ))}
                </select>
              </div>
            </div>
            {["multiple_choice", "checkboxes", "dropdown"].includes(question.type) && (
              <div className="field-sm">
                <label>Answer options (one per line)</label>
                <textarea
                  rows={3}
                  value={(question.options || []).join("\n")}
                  onChange={(e) => updateQuestion(question.id, { options: e.target.value.split("\n") })}
                  placeholder={"Option 1\nOption 2"}
                />
              </div>
            )}
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 500 }}>
              <input type="checkbox" checked={question.required !== false} onChange={(e) => updateQuestion(question.id, { required: e.target.checked })} />
              Required
            </label>
          </div>
        ))}
        {questionError && <div className="auth-error">{questionError}</div>}
        <div className="staff-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={addQuestion}>+ Add question</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => addQuestion(true)}>+ Add question to new page</button>
        </div>
      </div>

      <div className="field-sm">
        <label>Page images (optional — shown while the applicant fills that page)</label>
        <div className="hint">Paste an image URL for any page you want illustrated. Leave blank to skip.</div>
        {(() => {
          const pageCount = questions.reduce((max, question) => Math.max(max, question.page || 1), 0);
          const pageOptions = [
            { key: "0", label: "Intro page" },
            ...Array.from({ length: pageCount }, (_, i) => ({ key: String(i + 1), label: `Page ${i + 1}` })),
            { key: "final", label: "Final / confirmation page" },
          ];
          return pageOptions.map((opt) => (
            <div key={opt.key} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
              <span style={{ width: 130, fontSize: 12.5, color: "var(--muted)", flexShrink: 0 }}>{opt.label}</span>
              <input
                style={{ flex: 1 }}
                placeholder="https://..."
                value={pageImages[opt.key] || ""}
                onChange={(e) => setPageImage(opt.key, e.target.value)}
              />
            </div>
          ));
        })()}
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn btn-primary">{submitLabel || "Create form"}</button>
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        )}
      </div>
    </form>
  );
}