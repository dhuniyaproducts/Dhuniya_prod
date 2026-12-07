"use client";

import { useRef, useState } from "react";
import { Image as ImageIcon, MessageCircle, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useModalBackHandler } from "@/lib/modalBackHandler";
import {
  Customer,
  dateLabel,
  formatWhatsAppPhone,
  getOrderItems,
  getTodayStr,
  isWholeNumberUnit,
  lookupProduct,
  money,
  Order,
  parseDhuniyaData,
  Product,
} from "@/lib/adminOrderUtils";

async function generateBillImage(order: Order, products: Product[]): Promise<{ blob: Blob; dataUrl: string }> {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const items = getOrderItems(order);
  const rawLineItems = items.map((item) => {
    const prod = lookupProduct(productMap, item.productId);
    const standardPrice = prod?.price ?? 0;
    const unitPrice = item.rate ?? standardPrice;
    const amount = item.qty * unitPrice;
    const actualAmount = item.qty * (standardPrice > 0 ? standardPrice : unitPrice);
    const isWhole = isWholeNumberUnit(prod?.unit);
    const displayQty = isWhole ? Math.round(Number(item.qty)) : item.qty;
    return {
      productId: item.productId,
      name: prod?.name ?? "Sweet Item",
      unit: prod?.unit ?? "kg",
      qty: displayQty as number,
      rate: unitPrice,
      standardPrice,
      amount,
      actualAmount,
    };
  });

  const lineItems = rawLineItems.reduce((acc, item) => {
    const existing = acc.find((i) => i.productId === item.productId && i.name === item.name);
    if (existing) {
      existing.qty += item.qty;
      existing.amount += item.amount;
      existing.actualAmount += item.actualAmount;
    } else {
      acc.push({ ...item });
    }
    return acc;
  }, [] as typeof rawLineItems);

  const total = lineItems.reduce((sum, item) => sum + item.amount, 0);
  const actualTotal = lineItems.reduce((sum, item) => sum + item.actualAmount, 0);
  const discountAmount = Math.max(0, actualTotal - total);
  const amtPaid = order.amountPaid ?? 0;
  const balance = Math.max(0, total - amtPaid);
  const isFullyPaid = amtPaid >= total && total > 0;
  const cleanNotes = parseDhuniyaData(order.notes).cleanNotes;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  const width = 900;
  const rowHeight = 44;
  const baseHeight = 440;
  const notesHeight = cleanNotes ? 44 : 0;
  const discountHeight = discountAmount > 0 ? 54 : 0;
  const totalHeight = baseHeight + lineItems.length * rowHeight + notesHeight + discountHeight;

  canvas.width = width;
  canvas.height = totalHeight;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, totalHeight);

  const topGrad = ctx.createLinearGradient(0, 0, width, 0);
  topGrad.addColorStop(0, "#d97706");
  topGrad.addColorStop(1, "#b45309");
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, width, 8);

  ctx.fillStyle = "#78350f";
  ctx.font = "bold 34px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("DUNIYA PRODUCTS", 48, 62);

  ctx.fillStyle = "#b45309";
  ctx.font = "bold 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("EASTERN TRADITIONAL SWEETS · REG: KDS/1597", 48, 88);

  ctx.fillStyle = "#64748b";
  ctx.font = "14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("Mobile: 0756656135 · 138, France City, Maruthamunai", 48, 112);

  ctx.fillStyle = "#fef3c7";
  ctx.beginPath();
  ctx.roundRect(width - 240, 32, 192, 34, 8);
  ctx.fill();
  ctx.strokeStyle = "#fde68a";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = "#92400e";
  ctx.font = "bold 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("CUSTOMER INVOICE", width - 240 + 96, 54);

  ctx.textAlign = "right";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "bold 11px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("PRINTED DATE", width - 48, 88);
  ctx.fillStyle = "#334155";
  ctx.font = "bold 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText(dateLabel(getTodayStr()), width - 48, 108);
  ctx.textAlign = "left";

  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(48, 134);
  ctx.lineTo(width - 48, 134);
  ctx.stroke();

  ctx.fillStyle = "#94a3b8";
  ctx.font = "bold 12px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("CUSTOMER NAME", 48, 162);

  ctx.textAlign = "right";
  ctx.fillText("ORDERED DATE", width - 220, 162);
  ctx.fillText("HANDOVER DATE", width - 48, 162);
  ctx.textAlign = "left";

  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 24px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText(order.customer, 48, 192);

  ctx.textAlign = "right";
  ctx.font = "bold 16px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillStyle = "#334155";
  ctx.fillText(dateLabel(order.date) || "—", width - 220, 192);
  ctx.fillStyle = "#b45309";
  ctx.fillText(dateLabel(order.deliveryDate) || "—", width - 48, 192);
  ctx.textAlign = "left";

  let currentY = 216;
  if (cleanNotes) {
    ctx.fillStyle = "#fffbeb";
    ctx.beginPath();
    ctx.roundRect(48, currentY, width - 96, 32, 6);
    ctx.fill();
    ctx.strokeStyle = "#fef3c7";
    ctx.stroke();

    ctx.fillStyle = "#92400e";
    ctx.font = "12px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(`Special Note: ${cleanNotes}`, 58, currentY + 21);
    currentY += 44;
  }

  currentY += 10;
  ctx.fillStyle = "#f1f5f9";
  ctx.beginPath();
  ctx.roundRect(48, currentY, width - 96, 36, 6);
  ctx.fill();

  ctx.fillStyle = "#475569";
  ctx.font = "bold 12px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("#", 64, currentY + 23);
  ctx.fillText("SWEET PRODUCT", 110, currentY + 23);

  ctx.textAlign = "right";
  ctx.fillText("QUANTITY", width - 320, currentY + 23);
  ctx.fillText("RATE", width - 180, currentY + 23);
  ctx.fillText("AMOUNT", width - 68, currentY + 23);
  ctx.textAlign = "left";

  currentY += 36;

  lineItems.forEach((item, idx) => {
    if (idx % 2 === 1) {
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(48, currentY, width - 96, rowHeight);
    }

    ctx.strokeStyle = "#f1f5f9";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(48, currentY + rowHeight);
    ctx.lineTo(width - 48, currentY + rowHeight);
    ctx.stroke();

    ctx.fillStyle = "#64748b";
    ctx.font = "bold 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(String(idx + 1), 64, currentY + 27);

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 15px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(item.name, 110, currentY + 27);
    if (item.standardPrice > 0 && item.rate !== item.standardPrice) {
      const nameWidth = ctx.measureText(item.name).width;
      ctx.fillStyle = "#64748b";
      ctx.font = "13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
      ctx.fillText(` (${money(item.standardPrice)})`, 110 + nameWidth, currentY + 27);
    }

    ctx.textAlign = "right";
    ctx.fillStyle = "#334155";
    ctx.font = "bold 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(`${item.qty} ${item.unit}`, width - 320, currentY + 27);

    ctx.fillStyle = "#64748b";
    ctx.font = "14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(money(item.rate), width - 180, currentY + 27);

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 15px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(money(item.amount), width - 68, currentY + 27);
    ctx.textAlign = "left";

    currentY += rowHeight;
  });

  currentY += 18;
  if (discountAmount > 0) {
    ctx.fillStyle = "#64748b";
    ctx.font = "14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText("Actual Total:", width - 360, currentY + 4);

    ctx.textAlign = "right";
    ctx.fillStyle = "#475569";
    ctx.font = "600 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(money(actualTotal), width - 48, currentY + 4);
    ctx.textAlign = "left";

    currentY += 24;
    ctx.fillStyle = "#059669";
    ctx.font = "bold 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText("Discount:", width - 360, currentY + 4);

    ctx.textAlign = "right";
    ctx.fillText(`- ${money(discountAmount)}`, width - 48, currentY + 4);
    ctx.textAlign = "left";

    currentY += 16;
  }

  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width - 360, currentY);
  ctx.lineTo(width - 48, currentY);
  ctx.stroke();

  currentY += 28;
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 16px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("Grand Total:", width - 360, currentY);

  ctx.textAlign = "right";
  ctx.fillStyle = "#b45309";
  ctx.font = "bold 26px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText(money(total), width - 48, currentY + 2);
  ctx.textAlign = "left";

  if (isFullyPaid) {
    currentY += 34;
    ctx.fillStyle = "#ecfdf5";
    ctx.beginPath();
    ctx.roundRect(width - 360, currentY - 18, 312, 34, 6);
    ctx.fill();
    ctx.strokeStyle = "#a7f3d0";
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#047857";
    ctx.font = "bold 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText("✓ PAID IN FULL", width - 360 + 156, currentY + 4);
    ctx.textAlign = "left";
  } else if (amtPaid > 0) {
    currentY += 28;
    ctx.fillStyle = "#64748b";
    ctx.font = "14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText("Advance Paid:", width - 360, currentY);

    ctx.textAlign = "right";
    ctx.fillStyle = "#059669";
    ctx.font = "bold 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(money(amtPaid), width - 48, currentY);
    ctx.textAlign = "left";

    currentY += 26;
    ctx.fillStyle = "#be123c";
    ctx.font = "bold 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText("Balance Due:", width - 360, currentY);

    ctx.textAlign = "right";
    ctx.fillText(money(balance), width - 48, currentY);
    ctx.textAlign = "left";
  } else {
    currentY += 26;
    ctx.textAlign = "right";
    ctx.fillStyle = "#64748b";
    ctx.font = "italic 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText("Payment Due on Receipt", width - 48, currentY);
    ctx.textAlign = "left";
  }

  const footerY = totalHeight - 26;
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(48, footerY - 18);
  ctx.lineTo(width - 48, footerY - 18);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "italic 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("Thank you for choosing Duniya Products! Sweetening your special moments.", width / 2, footerY);
  ctx.textAlign = "left";

  const dataUrl = canvas.toDataURL("image/png");
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Canvas blob failed"))), "image/png");
  });

  return { blob, dataUrl };
}

export default function AdminInvoiceModal({
  order,
  products,
  customers,
  onClose,
}: {
  order: Order;
  products: Product[];
  customers?: Customer[];
  onClose: () => void;
}) {
  useModalBackHandler(true, onClose);
  const [isGenerating, setIsGenerating] = useState(false);
  const [waNotice, setWaNotice] = useState<string | null>(null);
  const cachedBillRef = useRef<{ cacheKey: string; blob: Blob; dataUrl: string } | null>(null);

  const matchedCustomer = customers?.find(
    (c) => c.name.trim().toLowerCase() === order.customer.trim().toLowerCase()
  );
  const customerPhone = (order.phone || matchedCustomer?.phone || "").trim();
  const waPhone = formatWhatsAppPhone(customerPhone);

  const getBillImage = async () => {
    const cacheKey = `${order.id}-${order.amountPaid ?? 0}-${order.items?.length ?? 0}`;
    if (cachedBillRef.current && cachedBillRef.current.cacheKey === cacheKey) {
      return cachedBillRef.current;
    }
    const generated = await generateBillImage(order, products);
    const entry = { cacheKey, ...generated };
    cachedBillRef.current = entry;
    return entry;
  };

  const productMap = new Map(products.map((p) => [p.id, p]));
  const items = getOrderItems(order);
  const rawLineItems = items.map((item) => {
    const prod = lookupProduct(productMap, item.productId);
    const standardPrice = prod?.price ?? 0;
    const unitPrice = item.rate ?? standardPrice;
    const amount = item.qty * unitPrice;
    const actualAmount = item.qty * (standardPrice > 0 ? standardPrice : unitPrice);
    const isWhole = isWholeNumberUnit(prod?.unit);
    const displayQty = isWhole ? Math.round(Number(item.qty)) : item.qty;
    return {
      product: prod,
      productId: item.productId,
      name: prod?.name ?? "Sweet Item",
      unit: prod?.unit ?? "kg",
      qty: displayQty as number,
      rate: unitPrice,
      standardPrice,
      amount,
      actualAmount,
    };
  });

  const lineItems = rawLineItems.reduce((acc, item) => {
    const existing = acc.find((i) => i.productId === item.productId && i.name === item.name);
    if (existing) {
      existing.qty += item.qty;
      existing.amount += item.amount;
      existing.actualAmount += item.actualAmount;
    } else {
      acc.push({ ...item });
    }
    return acc;
  }, [] as typeof rawLineItems);

  const total = lineItems.reduce((sum, item) => sum + item.amount, 0);
  const actualTotal = lineItems.reduce((sum, item) => sum + item.actualAmount, 0);
  const discountAmount = Math.max(0, actualTotal - total);

  const handleSaveImage = async () => {
    setIsGenerating(true);
    try {
      const { dataUrl } = await getBillImage();
      const safeName = order.customer.trim().replace(/[^a-zA-Z0-9]/g, "_");
      const fileName = `Duniya-Bill-${safeName}.png`;
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      console.error("Failed to generate bill image:", err);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleShareBill = async () => {
    setIsGenerating(true);
    try {
      const { blob, dataUrl } = await getBillImage();
      const safeName = order.customer.trim().replace(/[^a-zA-Z0-9]/g, "_");
      const fileName = `Duniya-Bill-${safeName}.png`;
      const file = new File([blob], fileName, { type: "image/png" });

      if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Duniya Bill - ${order.customer}`,
          text: `Customer Bill for ${order.customer} · Total: ${money(total)}`,
          files: [file],
        });
      } else {
        const a = document.createElement("a");
        a.href = dataUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
    } catch (err: any) {
      if (err.name !== "AbortError") {
        console.error("Failed to share bill image:", err);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleWhatsAppBill = async () => {
    if (!waPhone) return;
    setIsGenerating(true);
    setWaNotice(null);
    try {
      const img = await getBillImage();
      const safeName = order.customer.trim().replace(/[^a-zA-Z0-9]/g, "_");
      const fileName = `Duniya-Bill-${safeName}.png`;

      let copiedToClipboard = false;
      if (
        typeof navigator !== "undefined" &&
        navigator.clipboard &&
        typeof navigator.clipboard.write === "function" &&
        typeof ClipboardItem !== "undefined"
      ) {
        try {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": img.blob })]);
          copiedToClipboard = true;
        } catch {
          copiedToClipboard = false;
        }
      }

      if (!copiedToClipboard) {
        const a = document.createElement("a");
        a.href = img.dataUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }

      const amtPaid = order.amountPaid ?? 0;
      const balance = Math.max(0, total - amtPaid);
      const paymentLine =
        amtPaid >= total && total > 0
          ? "Status: Paid in Full"
          : amtPaid > 0
          ? `Advance Paid: ${money(amtPaid)} | Balance Due: ${money(balance)}`
          : `Total Amount: ${money(total)}`;

      const discountLine =
        discountAmount > 0 ? `\nActual Total: ${money(actualTotal)}\nDiscount: - ${money(discountAmount)}` : "";
      const dateSummary = `Ordered: ${dateLabel(order.date) || "—"} | Handover: ${dateLabel(order.deliveryDate) || "—"}`;
      const msg = `Assalamu Alaikum ${order.customer},\nHere is your bill from *Duniya Products*.\n${dateSummary}\nPrinted: ${dateLabel(getTodayStr())}${discountLine}\nTotal: ${money(total)}\n${paymentLine}\n\nThank you for your order!`;
      const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`;
      window.open(waUrl, "_blank", "noopener,noreferrer");

      setWaNotice(
        copiedToClipboard
          ? `Bill image copied! In ${order.customer}'s WhatsApp chat, press Paste (Ctrl+V) to send the bill image.`
          : `Bill image downloaded (${fileName})! Attach it in ${order.customer}'s opened WhatsApp chat.`
      );
    } catch (err) {
      console.error("Failed to send WhatsApp bill:", err);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div
      className="invoice-modal-overlay fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 p-2.5 sm:p-4 backdrop-blur-xs flex items-center justify-center"
      onClick={onClose}
    >
      <div
        className="invoice-card my-auto w-full max-w-[680px] max-h-[92vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 border-b border-slate-200 p-3.5 sm:px-6 sm:py-4 bg-slate-50 space-y-2.5 sm:space-y-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-amber-600">Customer Bill</p>
              <h2 className="text-base sm:text-lg font-black text-slate-900 truncate leading-tight">{order.customer}</h2>
            </div>

            <div className="hidden sm:flex items-center gap-2">
              {waPhone && (
                <Button
                  size="sm"
                  disabled={isGenerating}
                  onClick={handleWhatsAppBill}
                  className="bg-[#25D366] text-white hover:bg-[#1ebe5d] text-xs font-bold h-8 px-3 gap-1.5 shadow-xs transition-colors"
                  title={`Send bill image to ${order.customer} (${customerPhone}) on WhatsApp`}
                >
                  <MessageCircle className="size-3.5" />
                  <span>WhatsApp</span>
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                disabled={isGenerating}
                onClick={handleShareBill}
                className="border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-bold h-8 px-3 gap-1.5 transition-colors"
                title="Share bill image to WhatsApp or other apps"
              >
                <Share2 className="size-3.5 text-emerald-700" />
                <span>Share Bill</span>
              </Button>
              <Button
                size="sm"
                disabled={isGenerating}
                onClick={handleSaveImage}
                className="bg-amber-600 text-white hover:bg-amber-700 text-xs font-bold h-8 px-3 gap-1.5 shadow-xs transition-colors"
                title="Download bill image (PNG)"
              >
                <ImageIcon className="size-3.5" />
                <span>{isGenerating ? "Saving..." : "Save Image"}</span>
              </Button>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition-colors"
                aria-label="Close bill"
              >
                <X className="size-4" />
              </button>
            </div>

            <button
              onClick={onClose}
              className="sm:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition-colors"
              aria-label="Close bill"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="flex sm:hidden items-center gap-1.5 pt-0.5">
            {waPhone && (
              <Button
                size="sm"
                disabled={isGenerating}
                onClick={handleWhatsAppBill}
                className="flex-1 bg-[#25D366] text-white hover:bg-[#1ebe5d] text-xs font-bold h-8.5 px-2 gap-1 justify-center shadow-2xs"
                title={`Send bill to ${customerPhone} on WhatsApp`}
              >
                <MessageCircle className="size-3.5" />
                <span>WhatsApp</span>
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              disabled={isGenerating}
              onClick={handleShareBill}
              className="flex-1 border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-bold h-8.5 px-2 gap-1 justify-center shadow-2xs"
            >
              <Share2 className="size-3.5 text-emerald-700" />
              <span>Share</span>
            </Button>
            <Button
              size="sm"
              disabled={isGenerating}
              onClick={handleSaveImage}
              className="flex-1 bg-amber-600 text-white hover:bg-amber-700 text-xs font-bold h-8.5 px-2 gap-1 shadow-2xs justify-center"
            >
              <ImageIcon className="size-3.5" />
              <span>{isGenerating ? "Saving..." : "Save"}</span>
            </Button>
          </div>
        </div>

        {waNotice && (
          <div className="shrink-0 bg-emerald-50 border-b border-emerald-200 px-4 py-2 text-xs font-medium text-emerald-900 flex items-center justify-between gap-2">
            <span>{waNotice}</span>
            <button
              type="button"
              onClick={() => setWaNotice(null)}
              className="text-emerald-700 hover:text-emerald-950 font-bold shrink-0"
              aria-label="Dismiss message"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )}

        <article className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/60 px-3.5 py-2.5">
            <div>
              <p className="text-xs sm:text-sm font-black tracking-wide text-amber-950">DUNIYA PRODUCTS</p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-700">Customer Invoice</p>
            </div>
            <div className="text-right">
              <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">Printed Date</span>
              <span className="text-xs sm:text-sm font-bold text-slate-800">{dateLabel(getTodayStr())}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-slate-200 pb-3.5">
            <div className="min-w-0 flex-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Customer Name</span>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 truncate leading-tight">{order.customer}</h3>
              {order.notes && parseDhuniyaData(order.notes).cleanNotes && (
                <p className="mt-1 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-0.5 inline-block">
                  Note: {parseDhuniyaData(order.notes).cleanNotes}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-5 shrink-0">
              <div className="rounded-lg sm:rounded-none border sm:border-0 border-slate-200 bg-slate-50 sm:bg-transparent px-2.5 py-1.5 sm:p-0 sm:text-right">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Ordered Date</span>
                <p className="text-xs sm:text-sm font-extrabold text-slate-800">{dateLabel(order.date) || "—"}</p>
              </div>
              <div className="rounded-lg sm:rounded-none border sm:border-0 border-amber-200 bg-amber-50/70 sm:bg-transparent px-2.5 py-1.5 sm:p-0 sm:text-right">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-700 sm:text-slate-400">
                  Handover Date
                </span>
                <p className="text-xs sm:text-sm font-extrabold text-amber-800 sm:text-amber-700">
                  {dateLabel(order.deliveryDate) || "—"}
                </p>
              </div>
            </div>
          </div>

          <div className="sm:hidden space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Ordered Sweets ({lineItems.length})</p>
            {lineItems.map((item, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-bold text-slate-900">
                    {item.name}
                    {item.standardPrice > 0 && item.rate !== item.standardPrice && (
                      <span className="ml-1.5 text-xs font-medium text-slate-500">({money(item.standardPrice)})</span>
                    )}
                  </p>
                  <p className="text-sm font-extrabold text-slate-900">{money(item.amount)}</p>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600 font-medium">
                  <span>
                    Quantity: <strong className="text-slate-900">{item.qty} {item.unit}</strong>
                  </span>
                  <span>
                    Rate: <strong className="text-slate-900">{money(item.rate)}</strong> / {item.unit}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden sm:block">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Ordered Sweets ({lineItems.length})
            </p>
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3.5 py-2.5">Sweet Product</th>
                    <th className="px-3.5 py-2.5 text-right">Quantity</th>
                    <th className="px-3.5 py-2.5 text-right">Rate</th>
                    <th className="px-3.5 py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lineItems.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="px-3.5 py-2.5 font-bold text-slate-900">
                        {item.name}
                        {item.standardPrice > 0 && item.rate !== item.standardPrice && (
                          <span className="ml-1.5 text-xs font-medium text-slate-500">({money(item.standardPrice)})</span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-medium text-slate-700">
                        {item.qty} {item.unit}
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-slate-600">{money(item.rate)}</td>
                      <td className="px-3.5 py-2.5 text-right font-black text-slate-900">{money(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <div className="w-full sm:max-w-[300px] rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2">
              {discountAmount > 0 && (
                <div className="space-y-1 pb-2 border-b border-slate-200/80 text-xs">
                  <div className="flex items-center justify-between text-slate-500">
                    <span>Actual Total:</span>
                    <span className="font-semibold line-through">{money(actualTotal)}</span>
                  </div>
                  <div className="flex items-center justify-between font-bold text-emerald-700">
                    <span>Discount:</span>
                    <span>- {money(discountAmount)}</span>
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between text-sm sm:text-base font-bold text-slate-900">
                <span>Grand Total:</span>
                <span className="text-xl sm:text-2xl font-black text-amber-600">{money(total)}</span>
              </div>
              {(() => {
                const amtPaid = order.amountPaid ?? 0;
                const balance = Math.max(0, total - amtPaid);
                const isFullyPaid = amtPaid >= total && total > 0;
                return isFullyPaid ? (
                  <div className="rounded-lg bg-emerald-100/70 border border-emerald-300 px-3 py-1.5 text-center">
                    <p className="text-xs font-black text-emerald-800 tracking-wider">✓ PAID IN FULL</p>
                  </div>
                ) : amtPaid > 0 ? (
                  <>
                    <div className="flex items-center justify-between text-xs text-slate-600 pt-1 border-t border-slate-200/80">
                      <span>Advance Paid:</span>
                      <span className="font-bold text-emerald-700">{money(amtPaid)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-bold border-t border-slate-200/80 pt-1">
                      <span className="text-rose-700">Balance Due:</span>
                      <span className="text-rose-700 text-sm font-black">{money(balance)}</span>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-slate-500 text-right pt-1 border-t border-slate-200/80">
                    Payment Due on Receipt
                  </p>
                );
              })()}
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
