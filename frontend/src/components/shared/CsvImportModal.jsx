import { AlertCircle, CheckCircle2, FileText, Upload, X } from "lucide-react";
import { useState } from "react";
import { CURRENCIES } from "../../lib/constants";
import { parseCSV, parseFlexibleAmount, parseFlexibleDate } from "../../lib/csv";
import Button from "./Button";
import Dropdown from "./Dropdown";

const API_URL = import.meta.env.VITE_API_URL;

export default function CsvImportModal({ onClose, onComplete }) {
  const [step, setStep] = useState("upload");
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState([]);
  const [rows, setRows] = useState([]);
  const [mapping, setMapping] = useState({
    date: "",
    description: "",
    amount: "",
    category: "",
    type: "auto",
  });
  const [currency, setCurrency] = useState("USD");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  async function handleFile(file) {
    setError("");
    try {
      const text = await file.text();
      const { headers, rows } = parseCSV(text);
      if (headers.length === 0 || rows.length === 0) {
        setError("This file doesn't look like a valid CSV.");
        return;
      }
      setFileName(file.name);
      setHeaders(headers);
      setRows(rows);
      // Auto-guess mappings
      setMapping((m) => ({
        ...m,
        date: guessColumn(headers, ["date", "posted", "transaction date"]) ?? "",
        description:
          guessColumn(headers, [
            "description",
            "narration",
            "memo",
            "details",
            "particulars",
          ]) ?? "",
        amount: guessColumn(headers, ["amount", "value"]) ?? "",
        category: guessColumn(headers, ["category", "type", "class"]) ?? "",
      }));
      setStep("map");
    } catch {
      setError("Could not read this file.");
    }
  }

  async function doImport() {
    setError("");
    setBusy(true);
    try {
      // Normalize dates and amounts client-side
      const cleanRows = rows.map((r) => {
        const dateVal = parseFlexibleDate(r[mapping.date] ?? "");
        const amountVal = parseFlexibleAmount(r[mapping.amount] ?? "");
        return {
          ...r,
          [mapping.date]: dateVal ?? "",
          [mapping.amount]: amountVal !== null ? String(amountVal) : "",
        };
      });

      const res = await fetch(`${API_URL}/import/csv`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: cleanRows,
          mapping,
          currency,
        }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setResult({ imported: data.imported, skipped: data.skipped });
      setStep("done");
      await onComplete();
    } catch {
      setError("Import failed. Check your column mappings.");
    } finally {
      setBusy(false);
    }
  }

  const canProceed = mapping.date && mapping.description && mapping.amount;
  const previewRows = rows.slice(0, 5);

  return (
    <div
      className="modal-overlay"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="entry-modal modal-lg">
        <header className="modal-head modal-head-emerald">
          <div className="modal-tone-accent tone-emerald-bg" />
          <div>
            <span className="eyebrow">CSV Import · Finance</span>
            <h2>
              {step === "upload" && "Import from your bank"}
              {step === "map" && "Map your columns"}
              {step === "preview" && "Preview before import"}
              {step === "done" && "Import complete"}
            </h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </header>

        <div className="modal-body">
          {step === "upload" && (
            <div className="csv-upload">
              <label className="csv-drop">
                <Upload size={26} />
                <span>Choose a CSV file</span>
                <small>Export from your bank as CSV, then upload here.</small>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFile(file);
                  }}
                  hidden
                />
              </label>

              <div className="csv-tips">
                <h4>Tips</h4>
                <ul>
                  <li>Most banks: Statements → Export → CSV</li>
                  <li>Common columns: date, description, amount</li>
                  <li>
                    Amounts can be positive (income) or negative (expense) — we'll figure it out
                  </li>
                  <li>Max 2000 rows per import</li>
                </ul>
              </div>
            </div>
          )}

          {step === "map" && (
            <div className="csv-map">
              <div className="csv-file-info">
                <FileText size={14} />
                <span>{fileName}</span>
                <em>{rows.length} rows</em>
              </div>

              <div className="csv-map-grid">
                <label className="field">
                  <span>Date column *</span>
                  <Dropdown
                    options={headers.map((h) => ({ value: h, label: h }))}
                    value={mapping.date}
                    onChange={(v) => setMapping({ ...mapping, date: v })}
                    fullWidth
                    placeholder="Select column…"
                  />
                </label>
                <label className="field">
                  <span>Description column *</span>
                  <Dropdown
                    options={headers.map((h) => ({ value: h, label: h }))}
                    value={mapping.description}
                    onChange={(v) => setMapping({ ...mapping, description: v })}
                    fullWidth
                    placeholder="Select column…"
                  />
                </label>
                <label className="field">
                  <span>Amount column *</span>
                  <Dropdown
                    options={headers.map((h) => ({ value: h, label: h }))}
                    value={mapping.amount}
                    onChange={(v) => setMapping({ ...mapping, amount: v })}
                    fullWidth
                    placeholder="Select column…"
                  />
                </label>
                <label className="field">
                  <span>Category column (optional)</span>
                  <Dropdown
                    options={[
                      { value: "", label: "— none —" },
                      ...headers.map((h) => ({ value: h, label: h })),
                    ]}
                    value={mapping.category}
                    onChange={(v) => setMapping({ ...mapping, category: v })}
                    fullWidth
                  />
                </label>
                <label className="field">
                  <span>Income/Expense</span>
                  <Dropdown
                    options={[
                      { value: "auto", label: "Auto (from sign)", hint: "Negative = expense" },
                      ...headers.map((h) => ({ value: h, label: `Use column: ${h}` })),
                    ]}
                    value={mapping.type}
                    onChange={(v) => setMapping({ ...mapping, type: v })}
                    fullWidth
                  />
                </label>
                <label className="field">
                  <span>Currency</span>
                  <Dropdown
                    options={CURRENCIES.map((c) => ({ value: c, label: c }))}
                    value={currency}
                    onChange={setCurrency}
                    fullWidth
                  />
                </label>
              </div>

              <div className="csv-preview-section">
                <h4>Preview (first 5 rows)</h4>
                <div className="csv-preview-table-wrap">
                  <table className="csv-preview-table">
                    <thead>
                      <tr>
                        {mapping.date && <th>Date</th>}
                        {mapping.description && <th>Description</th>}
                        {mapping.amount && <th>Amount</th>}
                        {mapping.category && <th>Category</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {previewRows.map((r, i) => {
                        const parsedDate = parseFlexibleDate(r[mapping.date] ?? "");
                        const parsedAmount = parseFlexibleAmount(r[mapping.amount] ?? "");
                        return (
                          <tr key={i}>
                            {mapping.date && (
                              <td>
                                {parsedDate ?? <span className="csv-warn">invalid</span>}
                              </td>
                            )}
                            {mapping.description && (
                              <td>{r[mapping.description]?.slice(0, 40)}</td>
                            )}
                            {mapping.amount && (
                              <td>
                                {parsedAmount !== null ? (
                                  <span
                                    className={parsedAmount < 0 ? "negative" : "positive"}
                                  >
                                    {parsedAmount.toFixed(2)}
                                  </span>
                                ) : (
                                  <span className="csv-warn">invalid</span>
                                )}
                              </td>
                            )}
                            {mapping.category && <td>{r[mapping.category]}</td>}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {step === "done" && result && (
            <div className="csv-done">
              <CheckCircle2 size={40} color="#4a8a5e" />
              <h3>Imported {result.imported} transactions</h3>
              {result.skipped > 0 && (
                <p>
                  Skipped <b>{result.skipped}</b> rows with invalid data.
                </p>
              )}
              <p className="detail-muted">Your ledger is updated. Close this to see them.</p>
            </div>
          )}

          {error && (
            <div className="modal-error" style={{ marginTop: 12 }}>
              <AlertCircle size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />
              {error}
            </div>
          )}
        </div>

        <footer className="modal-actions">
          {step === "upload" && (
            <Button variant="soft" onClick={onClose}>
              Cancel
            </Button>
          )}
          {step === "map" && (
            <>
              <Button variant="soft" onClick={() => setStep("upload")}>
                Back
              </Button>
              <Button
                variant="primary"
                tone="emerald"
                onClick={doImport}
                disabled={!canProceed || busy}
              >
                {busy ? "Importing…" : `Import ${rows.length} rows`}
              </Button>
            </>
          )}
          {step === "done" && (
            <Button variant="primary" tone="emerald" onClick={onClose}>
              Done
            </Button>
          )}
        </footer>
      </div>
    </div>
  );
}

function guessColumn(headers, candidates) {
  for (const cand of candidates) {
    const found = headers.find((h) => h.toLowerCase().trim() === cand.toLowerCase());
    if (found) return found;
  }
  for (const cand of candidates) {
    const found = headers.find((h) => h.toLowerCase().includes(cand.toLowerCase()));
    if (found) return found;
  }
  return null;
}