import { Router } from "express";
import { Product } from "../models/Product.js";

const router = Router();
const VALID_CATEGORIES = ["general", "petronas", "xlpower"];

function normalizeYMD(value) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim();
  }
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function parseStockDate(ymd) {
  return new Date(`${ymd}T00:00:00.000Z`);
}

function normalizeQuantities(raw, fallbackQty = 0, fallbackUnit = "pcs") {
  if (raw && typeof raw === "object") {
    const drum = Math.max(0, Number(raw.drum) || 0);
    const box = Math.max(0, Number(raw.box) || 0);
    const pcs = Math.max(0, Number(raw.pcs) || 0);
    return { drum, box, pcs };
  }
  const qty = Math.max(0, Number(fallbackQty) || 0);
  const unit = ["drum", "box", "pcs"].includes(fallbackUnit) ? fallbackUnit : "pcs";
  return {
    drum: unit === "drum" ? qty : 0,
    box: unit === "box" ? qty : 0,
    pcs: unit === "pcs" ? qty : 0,
  };
}

function sumQuantities(q) {
  return (q.drum || 0) + (q.box || 0) + (q.pcs || 0);
}

function getQuantitiesForDate(product, targetYMD) {
  const entries = product.dailyStocks || [];
  if (entries.length === 0) {
    const fallbackYMD = normalizeYMD(
      product.lastStockDate
        ? new Date(product.lastStockDate).toISOString().slice(0, 10)
        : undefined
    );
    if (targetYMD < fallbackYMD) {
      return { drum: 0, box: 0, pcs: 0 };
    }
    const base = product.quantities;
    const hasBase = base && sumQuantities(base) > 0;
    return hasBase
      ? { drum: base.drum || 0, box: base.box || 0, pcs: base.pcs || 0 }
      : normalizeQuantities(null, product.quantity, product.unit);
  }

  let bestEntry = null;
  for (const entry of entries) {
    if (entry.date <= targetYMD) {
      if (!bestEntry || entry.date > bestEntry.date) {
        bestEntry = entry;
      }
    }
  }
  if (!bestEntry) {
    return { drum: 0, box: 0, pcs: 0 };
  }
  const eq = bestEntry.quantities;
  const hasEQ = eq && sumQuantities(eq) > 0;
  return hasEQ
    ? { drum: eq.drum || 0, box: eq.box || 0, pcs: eq.pcs || 0 }
    : normalizeQuantities(null, bestEntry.quantity, product.unit);
}

function formatProductForDate(product, targetYMD) {
  const obj = product.toObject();
  if (targetYMD) {
    const q = getQuantitiesForDate(product, targetYMD);
    obj.quantities = q;
    obj.quantity = sumQuantities(q);
    obj.selectedDate = targetYMD;
  } else {
    const q =
      obj.quantities && sumQuantities(obj.quantities) > 0
        ? obj.quantities
        : normalizeQuantities(null, obj.quantity, obj.unit);
    obj.quantities = q;
    obj.quantity = sumQuantities(q);
  }
  return obj;
}

router.get("/", async (req, res) => {
  try {
    const { category, search, date } = req.query;
    const filter = {};

    if (category && VALID_CATEGORIES.includes(category)) {
      filter.category = category;
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), "i");
      filter.$or = [
        { name: regex },
        { grade: regex },
        { packSize: regex },
        { category: regex },
      ];
    }

    const targetYMD = date ? normalizeYMD(date) : null;
    const products = await Product.find(filter).sort({ lastStockDate: -1, updatedAt: -1 });
    res.json(products.map((p) => formatProductForDate(p, targetYMD)));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/", async (req, res) => {
  try {
    const {
      name,
      category,
      grade,
      packSize,
      boxCapacity,
      unit,
      quantity,
      quantities,
      stockDate,
    } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Product name is required" });
    }
    if (category && !VALID_CATEGORIES.includes(category)) {
      return res
        .status(400)
        .json({ error: "Category must be general, petronas, or xlpower" });
    }

    const q = normalizeQuantities(quantities, quantity, unit);
    const totalQty = sumQuantities(q);
    const ymd = normalizeYMD(stockDate);
    const todayYMD = normalizeYMD();
    if (ymd < todayYMD) {
      return res
        .status(400)
        .json({ error: "Cannot add stock for dates before today" });
    }
    const entryDate = parseStockDate(ymd);

    const product = await Product.create({
      name: name.trim(),
      category: category || "general",
      grade: grade?.trim() || "",
      packSize: packSize?.trim() || "",
      boxCapacity: Math.max(0, Number(boxCapacity) || 0),
      unit: unit || "pcs",
      quantity: totalQty,
      quantities: q,
      lastStockDate: entryDate,
      dailyStocks: [{ date: ymd, quantity: totalQty, quantities: q }],
      stockHistory: [
        {
          date: entryDate,
          previousQuantity: 0,
          newQuantity: totalQty,
          change: totalQty,
        },
      ],
    });

    res.status(201).json(formatProductForDate(product, ymd));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const {
      name,
      category,
      grade,
      packSize,
      boxCapacity,
      unit,
      quantity,
      quantities,
      stockDate,
    } = req.body;
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    if (typeof name === "string" && name.trim()) {
      product.name = name.trim();
    }
    if (category !== undefined) {
      if (!VALID_CATEGORIES.includes(category)) {
        return res
          .status(400)
          .json({ error: "Category must be general, petronas, or xlpower" });
      }
      product.category = category;
    }
    if (typeof grade === "string") {
      product.grade = grade.trim();
    }
    if (typeof packSize === "string") {
      product.packSize = packSize.trim();
    }
    if (boxCapacity !== undefined) {
      product.boxCapacity = Math.max(0, Number(boxCapacity) || 0);
    }
    if (unit !== undefined && ["drum", "box", "pcs"].includes(unit)) {
      product.unit = unit;
    }

    const ymd = normalizeYMD(stockDate);
    const todayYMD = normalizeYMD();
    if (ymd < todayYMD) {
      return res
        .status(400)
        .json({ error: "Past dates are frozen and cannot be modified" });
    }
    const entryDate = parseStockDate(ymd);

    if (quantities !== undefined || quantity !== undefined) {
      if (product.dailyStocks.length === 0) {
        const legacyYMD = normalizeYMD(
          product.lastStockDate
            ? new Date(product.lastStockDate).toISOString().slice(0, 10)
            : undefined
        );
        const legacyQ = normalizeQuantities(
          product.quantities && sumQuantities(product.quantities) > 0
            ? product.quantities
            : null,
          product.quantity,
          product.unit
        );
        product.dailyStocks.push({
          date: legacyYMD,
          quantity: sumQuantities(legacyQ),
          quantities: legacyQ,
        });
      }

      const prevQ = getQuantitiesForDate(product, ymd);
      const prevTotal = sumQuantities(prevQ);
      const nextQ = normalizeQuantities(quantities, quantity, product.unit);
      const nextTotal = sumQuantities(nextQ);

      const existingIdx = product.dailyStocks.findIndex((e) => e.date === ymd);
      if (existingIdx >= 0) {
        product.dailyStocks[existingIdx].quantity = nextTotal;
        product.dailyStocks[existingIdx].quantities = nextQ;
      } else {
        product.dailyStocks.push({
          date: ymd,
          quantity: nextTotal,
          quantities: nextQ,
        });
      }

      product.dailyStocks.sort((a, b) => a.date.localeCompare(b.date));
      const latestEntry = product.dailyStocks[product.dailyStocks.length - 1];
      product.quantities = latestEntry.quantities;
      product.quantity = latestEntry.quantity;
      product.lastStockDate = parseStockDate(latestEntry.date);

      if (nextTotal !== prevTotal) {
        product.stockHistory.unshift({
          date: entryDate,
          previousQuantity: prevTotal,
          newQuantity: nextTotal,
          change: nextTotal - prevTotal,
        });
      }
    }

    await product.save();
    res.json(formatProductForDate(product, ymd));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const deleted = await Product.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "Product not found" });
    }
    res.json({ message: "Product deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
