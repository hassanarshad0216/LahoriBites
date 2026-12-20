import { formatRs } from "../../lib/api.js";

function fmt_receipt_date(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" });
}

function print_receipt(size) {
  document.documentElement.dataset.printSize = size;
  window.addEventListener("afterprint", () => {
    delete document.documentElement.dataset.printSize;
  }, { once: true });
  window.print();
}

export default function Receipt({ order, compact = false }) {
  if (!order) return null;
  const subtotal = order.subtotalPKR ?? 0;
  const discount = order.discountPKR ?? 0;
  const tax = order.taxPKR ?? 0;
  const tax_rate = order.taxRate ?? 0;
  const grand_total = order.grandTotalPKR ?? (subtotal - discount + tax);

  return (
    <div className="receipt-print-area">
      <div className={`receipt-paper bg-white border border-border rounded-xl ${compact ? "p-4" : "p-5"}`}>
        <div className="text-center border-b border-dashed border-border pb-4">
          <p className="text-lg font-extrabold tracking-wide text-ink">LAHORI BITES</p>
          <p className="text-[11px] text-muted mt-1">Taste of Lahore · Restaurant Management System</p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
          <div><span className="text-muted">Order #</span><p className="font-semibold text-ink">{order.orderNumber}</p></div>
          <div><span className="text-muted">Status</span><p className="font-semibold text-ink capitalize">{order.status}</p></div>
          <div><span className="text-muted">Date</span><p className="font-semibold text-ink">{fmt_receipt_date(order.createdAt)}</p></div>
          <div><span className="text-muted">Type</span><p className="font-semibold text-ink capitalize">{order.orderType}</p></div>
          <div className="col-span-2"><span className="text-muted">Payment</span><p className="font-semibold text-ink capitalize">{order.paymentMethod}</p></div>
        </div>

        <div className="mt-4 border-t border-dashed border-border pt-3">
          <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 text-[11px] font-semibold text-muted uppercase tracking-wide pb-2">
            <span>Item</span><span className="text-center">Qty</span><span className="text-right">Amount</span>
          </div>
          <div className="divide-y divide-border">
            {(order.items || []).map((item, index) => (
              <div key={index} className="grid grid-cols-[1fr_auto_auto] gap-x-3 py-2 text-[12px]">
                <span className="text-ink">{item.name}</span>
                <span className="text-muted text-center">{item.quantity}</span>
                <span className="text-ink text-right font-medium">{formatRs(item.lineTotalPKR)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 border-t border-dashed border-border pt-3 space-y-1.5 text-[12px]">
          <div className="flex justify-between"><span className="text-muted">Subtotal</span><span className="text-ink">{formatRs(subtotal)}</span></div>
          {discount > 0 && <div className="flex justify-between"><span className="text-muted">Discount</span><span className="text-success">-{formatRs(discount)}</span></div>}
          {tax > 0 && <div className="flex justify-between"><span className="text-muted">Tax ({tax_rate}%)</span><span className="text-ink">{formatRs(tax)}</span></div>}
          <div className="flex justify-between border-t border-border pt-2 text-sm font-bold text-ink">
            <span>Grand total</span><span className="text-accent">{formatRs(grand_total)}</span>
          </div>
        </div>

        {order.paymentMethod === "khata" && (
          <div className="mt-4 rounded-lg bg-danger-soft px-3 py-2 text-[11px] text-danger">
            Charged to khata. Balance after: {formatRs(order.khataTransactionId?.balanceAfter ?? 0)}
          </div>
        )}

        <div className="mt-5 border-t border-dashed border-border pt-3 text-center text-[11px] text-muted">
          Thank you for dining with us.
        </div>
      </div>

      <div className="mt-4 flex flex-wrap justify-end gap-2 no-print">
        <button
          onClick={() => print_receipt("thermal")}
          className="px-4 py-2 rounded-xl border border-border bg-white text-ink text-sm font-semibold hover:bg-cream"
        >
          Print 80mm
        </button>
        <button
          onClick={() => print_receipt("a4")}
          className="px-4 py-2 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent-hover"
        >
          Print A4
        </button>
      </div>
    </div>
  );
}
