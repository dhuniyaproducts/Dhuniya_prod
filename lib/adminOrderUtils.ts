export type Product = {
  id: number;
  name: string;
  nameTamil?: string;
  nameSinhala?: string;
  unit: string;
  price: number;
  active: boolean;
  imageUrl?: string;
  images?: string[];
  description?: string;
  contents?: string;
  parentId?: number;
};

export type Customer = {
  id?: number | string;
  name: string;
  phone?: string;
  address?: string;
  notes?: string;
  createdAt?: string;
};

export type OrderItem = {
  productId: number;
  qty: number;
  rate?: number;
};

export type PaymentEntry = {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
};

export type Order = {
  id: string;
  date: string;
  deliveryDate: string;
  customer: string;
  items: OrderItem[];
  productId?: number;
  qty?: number;
  rate?: number;
  status: string;
  notes?: string;
  phone?: string;
  address?: string;
  amountPaid?: number;
  paymentStatus?: "Unpaid" | "Partial" | "Paid";
  paymentHistory?: PaymentEntry[];
};

export type ProductLookup = Product[] | Map<number, Product>;

export const lookupProduct = (products: ProductLookup | undefined, id: number): Product | undefined => {
  if (!products) return undefined;
  return products instanceof Map ? products.get(id) : products.find((p) => p.id === id);
};

export const consolidateOrderItems = (raw: OrderItem[]): OrderItem[] => {
  if (!Array.isArray(raw) || raw.length <= 1) return raw || [];
  const map = new Map<number, OrderItem>();
  for (const it of raw) {
    const pid = Number(it.productId);
    if (!pid) continue;
    const existing = map.get(pid);
    if (existing) {
      existing.qty = (Number(existing.qty) || 0) + (Number(it.qty) || 0);
      if (it.rate != null && existing.rate == null) {
        existing.rate = it.rate;
      }
    } else {
      map.set(pid, { ...it, productId: pid, qty: Number(it.qty) || 0 });
    }
  }
  return Array.from(map.values());
};

export const getOrderItems = (o: Order): OrderItem[] => {
  let raw: OrderItem[] = [];
  if (Array.isArray(o.items) && o.items.length > 0) raw = o.items;
  else if (o.productId) raw = [{ productId: o.productId, qty: o.qty ?? 0, rate: o.rate }];
  return consolidateOrderItems(raw);
};

export const isPcsUnit = (unit?: string): boolean => {
  if (!unit) return false;
  const u = unit.trim().toLowerCase();
  return ["pcs", "piece", "pieces"].includes(u);
};

export const isBoxUnit = (unit?: string): boolean => {
  if (!unit) return false;
  const u = unit.trim().toLowerCase();
  return ["box", "boxes"].includes(u);
};

export const isGramUnit = (unit?: string): boolean => {
  if (!unit) return false;
  const u = unit.trim().toLowerCase();
  return ["g", "gram", "grams"].includes(u);
};

export const isKgUnit = (unit?: string): boolean => {
  if (!unit) return true;
  const u = unit.trim().toLowerCase();
  return ["kg", "kilogram", "kilograms"].includes(u);
};

export const isWholeNumberUnit = (unit?: string): boolean => {
  return isPcsUnit(unit) || isBoxUnit(unit);
};

export const getOrderTotal = (o: Order, products: ProductLookup): number => {
  const items = getOrderItems(o);
  return items.reduce((sum, item) => {
    const prod = lookupProduct(products, item.productId);
    const r = item.rate ?? prod?.price ?? 0;
    return sum + item.qty * r;
  }, 0);
};

export const getOrderTotalKg = (o: Order, products?: ProductLookup): number => {
  const items = getOrderItems(o);
  return items.reduce((sum, item) => {
    if (products) {
      const prod = lookupProduct(products, item.productId);
      if (prod) {
        if (isGramUnit(prod.unit)) {
          return sum + (Number(item.qty) || 0) / 1000;
        }
        if (!isKgUnit(prod.unit)) {
          return sum;
        }
      }
    }
    return sum + (Number(item.qty) || 0);
  }, 0);
};

export const getOrderTotalBoxes = (o: Order, products?: ProductLookup): number => {
  const items = getOrderItems(o);
  return items.reduce((sum, item) => {
    if (products) {
      const prod = lookupProduct(products, item.productId);
      if (prod && isBoxUnit(prod.unit)) {
        return sum + Math.round(Number(item.qty) || 0);
      }
    }
    return sum;
  }, 0);
};

export const getOrderTotalPcs = (o: Order, products?: ProductLookup): number => {
  const items = getOrderItems(o);
  return items.reduce((sum, item) => {
    if (products) {
      const prod = lookupProduct(products, item.productId);
      if (prod && isPcsUnit(prod.unit)) {
        return sum + Math.round(Number(item.qty) || 0);
      }
    }
    return sum;
  }, 0);
};

const DHUNIYA_TAG_REGEX = /<!--DHUNIYA_DATA:([\s\S]*?)-->/;

export const encodeDhuniyaData = (meta: {
  items?: OrderItem[];
  amountPaid?: number;
  paymentStatus?: string;
  paymentHistory?: PaymentEntry[];
}): string => {
  return `<!--DHUNIYA_DATA:${JSON.stringify(meta)}-->`;
};

export const parseDhuniyaData = (
  notes?: string | null
): {
  cleanNotes?: string;
  hasTag: boolean;
  items?: OrderItem[];
  amountPaid?: number;
  paymentStatus?: "Unpaid" | "Partial" | "Paid";
  paymentHistory?: PaymentEntry[];
} => {
  if (!notes) return { hasTag: false };
  const match = notes.match(DHUNIYA_TAG_REGEX);
  if (!match) return { cleanNotes: notes.trim() || undefined, hasTag: false };
  const cleanNotes = notes.replace(DHUNIYA_TAG_REGEX, "").trim() || undefined;
  try {
    const parsed = JSON.parse(match[1]);
    const rawHistory = Array.isArray(parsed.paymentHistory)
      ? parsed.paymentHistory
          .map((p: any, idx: number) => ({
            id: String(p?.id || `pay-${idx + 1}`),
            amount: Number(p?.amount) || 0,
            date: typeof p?.date === "string" && p.date.trim() ? p.date.trim() : "",
            note: typeof p?.note === "string" && p.note.trim() ? p.note.trim() : undefined,
          }))
          .filter((p: PaymentEntry) => p.amount > 0)
      : undefined;
    return {
      cleanNotes,
      hasTag: true,
      items: parsed.items,
      amountPaid: parsed.amountPaid != null ? Number(parsed.amountPaid) : undefined,
      paymentStatus: parsed.paymentStatus,
      paymentHistory: rawHistory,
    };
  } catch {
    return { cleanNotes, hasTag: true };
  }
};

export const formatWhatsAppPhone = (raw?: string | null): string | null => {
  if (!raw) return null;
  let digits = raw.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0") && digits.length === 10) {
    digits = "94" + digits.slice(1);
  } else if (digits.length === 9 && digits.startsWith("7")) {
    digits = "94" + digits;
  }
  return digits.length >= 9 ? digits : null;
};

export const formatVolumeSummary = (kg: number, boxes: number, pcs: number): string => {
  const parts: string[] = [];
  if (kg > 0) parts.push(`${kg.toFixed(2)} kg`);
  if (boxes > 0) parts.push(`${boxes} ${boxes === 1 ? "box" : "boxes"}`);
  if (pcs > 0) parts.push(`${pcs} pcs`);
  return parts.length > 0 ? parts.join(" + ") : "0 kg";
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const money = (v: number) => `Rs. ${v.toLocaleString("en-LK")}`;

export const dateLabel = (v: string) => {
  if (!v) return "";
  const parts = v.split("-");
  if (parts.length === 3) {
    const day = parseInt(parts[2], 10);
    const m = parseInt(parts[1], 10);
    const month = MONTHS[m - 1] ?? parts[1];
    return `${day} ${month} ${parts[0]}`;
  }
  return v;
};

export const getTodayStr = () => {
  if (typeof window !== "undefined") {
    try {
      const d = new Date();
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    } catch {}
  }
  return "2026-11-14";
};
