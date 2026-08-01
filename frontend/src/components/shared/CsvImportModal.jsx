import { AlertCircle, CheckCircle2, FileText, Save, Upload, X } from "lucide-react";
import { useEffect, useState } from "react";
import { CURRENCIES, DEFAULT_CURRENCY } from "../../lib/constants";
import { parseCSV, parseFlexibleAmount, parseFlexibleDate } from "../../lib/csv";
import { lsGet, lsSet } from "../../lib/utils";
import Button from "./Button";
import Dropdown from "./Dropdown";
import AccountPicker from "./AccountPicker";

const API_URL = import.meta.env.VITE_API_URL;
const LS_MAPPINGS_KEY = "daybook-csv-mappings";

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
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY);
  const [accountId, setAccountId] = useState(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  // Saved mappings
  const [savedMappings, setSavedMappings] = useState(() => {
    const saved = lsGet(LS_MAPPINGS_KEY);
    try {
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [mappingName, setMappingName] = useState("");

  // Auto-categorization patterns
  const [autoCategories, setAutoCategories] = useState({});
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    fetch(`${API_URL}/finance/categories`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setCategories(d.categories ?? []))
      .catch(() => {});
  }, []);

  function saveMapping() {
    if (!mappingName.trim()) return;
    const newMappings = [
      ...savedMappings.filter((m) => m.name !== mappingName.trim()),
      { name: mappingName.trim(), mapping, currency },
    ].slice(-10);
    setSavedMappings(newMappings);
    lsSet(LS_MAPPINGS_KEY, JSON.stringify(newMappings));
    setMappingName("");
  }

  function loadMapping(saved) {
    setMapping(saved.mapping);
    setCurrency(saved.currency);
  }

  async function handleFile(file) {
    setError("");
    try {
      const text = await file.text();
      const { headers: h, rows: r } = parseCSV(text);
      if (h.length === 0 || r.length === 0) {
        setError("This file doesn't look like a valid CSV.");
        return;
      }
      setFileName(file.name);
      setHeaders(h);
      setRows(r);
      setMapping((m) => ({
        ...m,
        date: guessColumn(h, ["date", "posted", "transaction date"]) ?? "",
        description:
          guessColumn(h, [
            "description",
            "narration",
            "memo",
            "details",
            "particulars",
          ]) ?? "",
        amount: guessColumn(h, ["amount", "value"]) ?? "",
        category: guessColumn(h, ["category", "type", "class"]) ?? "",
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
          accountId,
          skipDuplicates,
          autoCategories,
        }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setResult({
        imported: data.imported,
        skipped: data.skipped,
        duplicates: data.duplicates ?? 0,
      });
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
        <header className="modal-head">
          <div className="modal-tone-accent tone-emerald-bg" />
          <div>
            <span className="eyebrow">CSV Import · Finance</span>
            <h2>
              {step === "upload" && "Import from your bank"}
              {step === "map" && "Map your columns"}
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

              {/* Saved mappings */}
              {savedMappings.length > 0 && (
                <div className="csv-saved-mappings">
                  <h4>Saved column mappings</h4>
                  <div className="csv-saved-list">
                    {savedMappings.map((m) => (
                      <button
                        key={m.name}
                        className="csv-saved-btn"
                        onClick={() => loadMapping(m)}
                      >
                        <FileText size={12} />
                        {m.name}
                      </button>
                    ))}
                  </div>
                  <small className="field-hint">
                    Click to pre-fill column mappings for a bank you've used before.
                  </small>
                </div>
              )}

              <div className="csv-tips">
                <h4>Tips</h4>
                <ul>
                  <li>Most banks: Statements → Export → CSV</li>
                  <li>Common columns: date, description, amount</li>
                  <li>Duplicates are auto-detected and skipped</li>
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
                      { value: "auto", label: "Auto (from sign)" },
                      ...headers.map((h) => ({ value: h, label: `Column: ${h}` })),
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

              {/* Account assignment */}
              <label className="field full" style={{ marginTop: 12 }}>
                <span>Import into account (optional)</span>
                <AccountPicker value={accountId} onChange={setAccountId} />
              </label>

              {/* Options */}
              <div className="csv-options">
                <label className="pin-line">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                  />
                  <span>Skip duplicate transactions (same title + date + amount)</span>
                </label>
              </div>

              {/* Save mapping for reuse */}
              <div className="csv-save-mapping">
                <input
                  value={mappingName}
                  onChange={(e) => setMappingName(e.target.value)}
                  placeholder="Save as… (e.g. HDFC, SBI)"
                  maxLength={40}
                />
                <button
                  className="btn btn-outline btn-sm"
                  onClick={saveMapping}
                  disabled={!mappingName.trim()}
                >
                  <Save size={12} /> Save mapping
                </button>
              </div>

              {/* Preview */}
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
                                  <span className={parsedAmount < 0 ? "negative" : "positive"}>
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
              {result.duplicates > 0 && (
                <p>
                  Skipped <b>{result.duplicates}</b> duplicate transactions.
                </p>
              )}
              <p className="detail-muted">Your ledger is updated.</p>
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
            <Button variant="soft" onClick={onClose}>Cancel</Button>
          )}
          {step === "map" && (
            <>
              <Button variant="soft" onClick={() => setStep("upload")}>Back</Button>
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