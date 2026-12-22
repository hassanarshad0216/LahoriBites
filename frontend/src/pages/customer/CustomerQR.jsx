import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { api, formatRs } from "../../lib/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import Card from "../../components/ui/Card.jsx";
import Button from "../../components/ui/Button.jsx";
import Input from "../../components/ui/Input.jsx";
import StatusBadge from "../../components/ui/StatusBadge.jsx";
import LoadingState from "../../components/ui/LoadingState.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";

function fmt_date(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" });
}

function items_label(items) {
  if (!items || items.length === 0) return "";
  return items.map((i) => `${i.name} x${i.quantity}`).join(", ");
}

export default function CustomerQR() {
  const { refresh } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form_error, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [scanned_token, setScannedToken] = useState("");
  const [scan_meta, setScanMeta] = useState(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [items_text, setItemsText] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [camera_error, setCameraError] = useState("");
  const scannerRef = useRef(null);
  const regionId = "lb-qr-reader";

  const load = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const res = await api("/qr/me");
      setTransactions(res.transactions || []);
    } catch (err) {
      setError(err.message || "Unable to load QR transactions.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(() => load({ silent: true }), 6000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    return () => {
      const s = scannerRef.current;
      if (s) { s.stop().catch(() => {}); scannerRef.current = null; }
    };
  }, []);

  const parseToken = (text) => {
    const raw = String(text || "").trim();
    try {
      const body = raw.includes(".") ? raw.split(".")[0] : raw;
      const b64 = body.replace(/-/g, "+").replace(/_/g, "/");
      const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
      const parsed = JSON.parse(atob(padded));
      if (parsed?.type === "lahori-bites-khata-charge") return { raw, parsed };
    } catch { /* ignore */ }
    return { raw, parsed: null };
  };

  const onScanSuccess = async (decodedText) => {
    const { raw, parsed } = parseToken(decodedText);
    setScannedToken(raw);
    setScanMeta(parsed);
    setCameraError("");
    setFormError("");
    if (parsed) {
      if (parsed.amountPKR !== undefined && parsed.amountPKR !== null) setAmount(String(parsed.amountPKR));
      if (parsed.note !== undefined) setNote(String(parsed.note || ""));
      if (Array.isArray(parsed.items)) {
        setItemsText(parsed.items.map((i) => `${i.name} x${i.quantity}${i.unitPricePKR ? ` @${i.unitPricePKR}` : ""}`).join("\n"));
      }
      const hasAmount = Number(parsed.amountPKR) > 0;
      setNotice(hasAmount ? "QR scanned. Bill details are set by admin — review and confirm to pay from your khata." : "QR scanned. Enter the bill amount told by admin, then confirm.");
    } else {
      setNotice("QR scanned, but it doesn't look like a Lahori Bites khata QR.");
    }
    if (scannerRef.current) {
      try { await scannerRef.current.stop(); } catch {}
      try { scannerRef.current.clear(); } catch {}
      scannerRef.current = null;
      setScanning(false);
    }
  };

  const startScan = async () => {
    setCameraError("");
    setFormError("");
    setNotice("");
    try {
      if (scannerRef.current) {
        try { await scannerRef.current.stop(); } catch {}
        try { scannerRef.current.clear(); } catch {}
        scannerRef.current = null;
      }
      const scanner = new Html5Qrcode(regionId);
      scannerRef.current = scanner;
      setScanning(true);
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        onScanSuccess,
        () => {}
      );
    } catch (err) {
      setScanning(false);
      scannerRef.current = null;
      setCameraError(err?.message || "Unable to access camera. Allow camera permission or use manual paste.");
    }
  };

  const stopScan = async () => {
    if (scannerRef.current) {
      try { await scannerRef.current.stop(); } catch {}
      try { scannerRef.current.clear(); } catch {}
      scannerRef.current = null;
    }
    setScanning(false);
  };

  const parseItemsText = (textVal) => {
    return textVal.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
      const m = line.match(/^(.+?)\s+x\s*(\d+)(?:\s*@\s*(\d+(?:\.\d+)?))?$/i) || line.match(/^(.+?)\s+(\d+)(?:\s+(\d+(?:\.\d+)?))?$/);
      if (m) return { name: m[1].trim(), quantity: Number(m[2]), unitPricePKR: m[3] ? Number(m[3]) : 0 };
      return { name: line, quantity: 1, unitPricePKR: 0 };
    });
  };

  const confirm = async (event) => {
    event.preventDefault();
    setFormError("");
    setNotice("");
    if (!scanned_token) { setFormError("Scan the admin QR code first."); return; }
    const amt = Number(scan_meta?.amountPKR ?? amount);
    if (!Number.isFinite(amt) || amt <= 0) { setFormError("This QR has no valid amount. Ask admin to regenerate the QR."); return; }
    setSaving(true);
    try {
      const res = await api("/qr/confirm-charge", {
        method: "POST",
        body: JSON.stringify({ token: scanned_token }),
      });
      setNotice(`${res.message} (Ref: ${res.transaction?.referenceId}, New balance: ${formatRs(res.balance)})`);
      setAmount(""); setNote(""); setItemsText(""); setScannedToken(""); setScanMeta(null);
      await load();
      await refresh();
    } catch (err) {
      setFormError(err.message || "Unable to confirm payment.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-accent text-xs font-semibold tracking-[0.2em] uppercase">Scan & confirm</p>
        <h1 className="text-2xl font-bold text-ink mt-1">QR Scanner</h1>
        <p className="text-sm text-muted mt-1">Scan the QR shown by admin. Bill amount/details are set by admin ? review and confirm to add it to your udhaar khata.</p>
      </div>

      {notice && <div className="rounded-xl border border-[#CBE6D9] bg-success-soft px-4 py-3 text-sm text-success">{notice}</div>}
      {error && <div className="rounded-xl border border-[#F0D2D6] bg-danger-soft px-4 py-3 text-sm text-danger flex justify-between gap-3"><span>{error}</span><button onClick={() => load()} className="underline font-semibold">Retry</button></div>}
      {error && !loading && transactions.length === 0 && <ErrorState title="Unable to load QR history" message={error} onRetry={() => load()} />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h2 className="text-base font-semibold text-ink">Scan admin QR</h2>
          <p className="text-xs text-muted mt-1">Point your camera at the QR code on the admin's screen. The bill details will appear below.</p>

          <div className="mt-4">
            <div id={regionId} className="w-full overflow-hidden rounded-xl border border-border bg-cream min-h-[260px]" />
            {camera_error && <p className="text-xs text-danger mt-2">{camera_error}</p>}
            <div className="flex gap-2 mt-3">
              {!scanning ? (
                <Button type="button" variant="secondary" onClick={startScan}>Start camera scan</Button>
              ) : (
                <Button type="button" variant="outline" onClick={stopScan}>Stop scan</Button>
              )}
              {scanned_token && <Button type="button" variant="ghost" onClick={() => { setScannedToken(""); setScanMeta(null); setNotice(""); }}>Clear scanned QR</Button>}
            </div>
          </div>

          <div className="mt-5 border-t border-border pt-4">
            <p className="text-sm font-medium text-ink">Scanned QR</p>
            {scanned_token ? (
              <div className="mt-2 rounded-lg bg-cream border border-border px-3 py-2 text-xs text-muted break-all">
                {scan_meta ? <><span className="font-semibold text-ink">{scan_meta.name}</span> · Khata #{scan_meta.khataNumber} · Ref {scan_meta.ref}</> : "Token captured"}
              </div>
            ) : (
              <p className="text-xs text-muted mt-1">No QR scanned yet.</p>
            )}
          </div>

          <form onSubmit={confirm} className="mt-5 space-y-4">
            <div className="rounded-xl border border-border bg-cream p-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Bill details (set by admin)</p>
              <div className="flex justify-between text-sm"><span className="text-muted">Amount</span><span className="font-bold text-accent">{amount ? formatRs(Number(amount)) : "-"}</span></div>
              {items_text.trim() && <div className="text-sm"><span className="text-muted">Items</span><p className="text-ink mt-1 whitespace-pre-line">{items_text}</p></div>}
              {note.trim() && <div className="text-sm"><span className="text-muted">Note</span><p className="text-ink mt-1">{note}</p></div>}
              {!scanned_token && <p className="text-xs text-muted">Scan an admin QR to see the bill details here.</p>}
            </div>
            {form_error && <div className="rounded-lg border border-[#F0D2D6] bg-danger-soft px-3 py-2 text-xs text-danger">{form_error}</div>}
            <Button type="submit" className="w-full" disabled={saving || !scanned_token}>{saving ? "Confirming..." : "Confirm udhaar on my khata"}</Button>
            <p className="text-[11px] text-muted">Amount and details are set by admin in the QR. By confirming, this amount is added to your outstanding udhaar and recorded in your history.</p>
          </form>
        </Card>

        <Card padded={false}>
          <div className="px-6 py-4 border-b border-border">
            <h2 className="text-base font-semibold text-ink">My QR / udhaar charges</h2>
            <p className="text-xs text-muted mt-1">Udhaar charges confirmed by you or recorded by admin.</p>
          </div>
          {loading ? <LoadingState label="Loading..." /> : transactions.length === 0 ? (
            <EmptyState title="No QR transactions yet" description="Scan an admin QR to confirm udhaar on your khata." />
          ) : (
            <div className="divide-y divide-border max-h-[640px] overflow-auto">
              {transactions.map((transaction) => (
                <div key={transaction.id} className="px-6 py-4 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">{transaction.referenceId}</p>
                    <p className="text-xs text-muted mt-1">{fmt_date(transaction.createdAt)} · {transaction.kind} · {transaction.method}</p>
                    {items_label(transaction.items) && <p className="text-xs text-ink mt-1">{items_label(transaction.items)}</p>}
                    {transaction.note && <p className="text-[11px] text-muted mt-1">{transaction.note}</p>}
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-danger">+{formatRs(transaction.amountPKR)}</p>
                    <div className="mt-1"><StatusBadge status={transaction.status} /></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
