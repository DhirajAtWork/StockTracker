import { useEffect, useMemo, useRef, useState } from "react";
import DatePicker from "./components/DatePicker.jsx";

const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

const CATEGORIES = [
  { id: "general", label: "General" },
  { id: "petronas", label: "Petronas" },
  { id: "xlpower", label: "EXLPower" },
];

function getRawTotalPcs(product) {
  const q = product.quantities || {};
  const cap = Number(product.boxCapacity) || 0;
  if (q.box > 0 && cap > 0) {
    return q.box * cap + (q.pcs || 0);
  }
  if (q.pcs > 0) return q.pcs;
  if (q.box > 0) return q.box;
  return product.unit === "pcs" ? product.quantity || 0 : 0;
}

function formatBreakdown(drum, totalPcs, boxCapacity) {
  const parts = [];
  if (drum > 0) parts.push(`${drum} drum`);
  if (boxCapacity > 0 && totalPcs > 0) {
    const boxes = Math.floor(totalPcs / boxCapacity);
    const remPcs = totalPcs % boxCapacity;
    if (boxes > 0) parts.push(`${boxes} box`);
    if (remPcs > 0) parts.push(`${remPcs} pcs`);
  } else if (totalPcs > 0) {
    parts.push(`${totalPcs} pcs`);
  }
  return parts.length > 0 ? parts.join(" • ") : "0";
}

function formatQuantities(product) {
  const q = product.quantities || {};
  const drum = q.drum > 0 ? q.drum : product.unit === "drum" && !q.pcs ? product.quantity || 0 : 0;
  const cap = Number(product.boxCapacity) || 0;
  const totalPcs = getRawTotalPcs(product);
  if (drum === 0 && totalPcs === 0 && q.box > 0 && cap === 0) {
    return `${q.box} box`;
  }
  return formatBreakdown(drum, totalPcs, cap);
}

function getTotalQuantity(product) {
  const q = product.quantities;
  if (q && (q.drum > 0 || q.box > 0 || q.pcs > 0)) {
    return (q.drum || 0) + (q.box || 0) + (q.pcs || 0);
  }
  return product.quantity || 0;
}

function getTodayInputDate() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function toInputDate(value) {
  if (!value) return getTodayInputDate();
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return getTodayInputDate();
  return d.toISOString().slice(0, 10);
}

function formatDisplayDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function PencilIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="12" x2="12" y1="5" y2="19" />
      <line x1="5" x2="19" y1="12" y2="12" />
    </svg>
  );
}

function MinusIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="5" x2="19" y1="12" y2="12" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
      <line x1="10" x2="10" y1="11" y2="17" />
      <line x1="14" x2="14" y1="11" y2="17" />
    </svg>
  );
}

const EMPTY_FORM = {
  name: "",
  category: "general",
  grade: "",
  packSize: "",
  boxCapacity: "",
  drum: "0",
  pcs: "0",
  stockDate: getTodayInputDate(),
};

export default function App() {
  const [products, setProducts] = useState([]);
  const [activeCategory, setActiveCategory] = useState("general");
  const [search, setSearch] = useState("");
  const todayYMD = getTodayInputDate();
  const [dateFilter, setDateFilter] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const searchWrapRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [adjustModal, setAdjustModal] = useState(null); // { product, mode: "add" | "less" }
  const [adjustForm, setAdjustForm] = useState({ drum: "0", box: "0", pcs: "0", stockDate: getTodayInputDate() });
  const [adjustSaving, setAdjustSaving] = useState(false);

  async function fetchProducts(targetDate = dateFilter || todayYMD) {
    try {
      const query = targetDate ? `?date=${encodeURIComponent(targetDate)}` : "";
      const productsRes = await fetch(`${API_BASE}/api/products${query}`);
      if (!productsRes.ok) {
        throw new Error("Failed to load products");
      }
      setProducts(await productsRes.json());
      setError("");
    } catch {
      setError("Unable to connect to the backend API.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchProducts(dateFilter || todayYMD);
  }, [dateFilter, todayYMD]);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
    };
  }, []);

  const categoryProducts = useMemo(() => {
    return products.filter((item) => item.category === activeCategory);
  }, [products, activeCategory]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return categoryProducts.filter((item) => {
      if (!query) return true;
      return (
        item.name.toLowerCase().includes(query) ||
        (item.grade && item.grade.toLowerCase().includes(query)) ||
        (item.packSize && item.packSize.toLowerCase().includes(query))
      );
    });
  }, [categoryProducts, search]);

  const counts = useMemo(() => {
    const general = products.filter((p) => p.category === "general").length;
    const petronas = products.filter((p) => p.category === "petronas").length;
    const xlpower = products.filter((p) => p.category === "xlpower").length;
    return {
      general,
      petronas,
      xlpower,
    };
  }, [products]);

  const isPastDate = Boolean(dateFilter && dateFilter < todayYMD);

  function openAddModal() {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      category: activeCategory,
      stockDate: isPastDate ? todayYMD : dateFilter || todayYMD,
    });
    setModalOpen(true);
  }

  function openEditModal(product) {
    if (isPastDate) return;
    const q = product.quantities || {};
    const hasQ = q.drum > 0 || q.box > 0 || q.pcs > 0;
    const fallbackUnit = product.unit || "pcs";
    const totalPcs = getRawTotalPcs(product);
    setEditingId(product._id);
    setForm({
      name: product.name,
      category: product.category,
      grade: product.grade || "",
      packSize: product.packSize || "",
      boxCapacity: product.boxCapacity ? String(product.boxCapacity) : "",
      drum: String(hasQ ? q.drum || 0 : fallbackUnit === "drum" ? product.quantity || 0 : 0),
      pcs: String(totalPcs),
      stockDate: dateFilter || todayYMD,
    });
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  function openAdjustModal(product, mode) {
    if (isPastDate) return;
    setAdjustModal({ product, mode });
    setAdjustForm({
      drum: "0",
      box: "0",
      pcs: "0",
      stockDate: dateFilter || todayYMD,
    });
  }

  function closeAdjustModal() {
    setAdjustModal(null);
    setAdjustForm({ drum: "0", box: "0", pcs: "0", stockDate: todayYMD });
  }

  async function handleAdjustSubmit(e) {
    e.preventDefault();
    if (!adjustModal) return;
    const { product, mode } = adjustModal;
    const sign = mode === "add" ? 1 : -1;

    const currentDrum = product.quantities?.drum || 0;
    const currentPcs = getRawTotalPcs(product);
    const cap = Number(product.boxCapacity) || 0;
    const deltaDrum = Math.max(0, Number(adjustForm.drum) || 0);
    const deltaBox = Math.max(0, Number(adjustForm.box) || 0);
    const deltaPcs = Math.max(0, Number(adjustForm.pcs) || 0) + deltaBox * cap;

    const nextDrum = Math.max(0, currentDrum + sign * deltaDrum);
    const nextPcs = Math.max(0, currentPcs + sign * deltaPcs);

    setAdjustSaving(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/products/${product._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quantities: {
            drum: nextDrum,
            box: 0,
            pcs: nextPcs,
          },
          stockDate: adjustForm.stockDate || todayYMD,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update stock");
      }
      await fetchProducts(dateFilter || todayYMD);
      closeAdjustModal();
    } catch (err) {
      setError(err.message || "Failed to update stock.");
    } finally {
      setAdjustSaving(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    setError("");

    const payload = {
      name: form.name.trim(),
      category: form.category,
      grade: form.grade.trim(),
      packSize: form.packSize.trim(),
      boxCapacity: Math.max(0, Number(form.boxCapacity) || 0),
      quantities: {
        drum: Math.max(0, Number(form.drum) || 0),
        box: 0,
        pcs: Math.max(0, Number(form.pcs) || 0),
      },
      stockDate: form.stockDate || getTodayInputDate(),
    };

    try {
      const url = editingId
        ? `${API_BASE}/api/products/${editingId}`
        : `${API_BASE}/api/products`;
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save product");
      }

      await fetchProducts(dateFilter);
      closeModal();
    } catch (err) {
      setError(err.message || "Failed to save product.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/products/${id}`, { method: "DELETE" });
      if (!res.ok) {
        throw new Error("Failed to delete product");
      }
      setProducts((prev) => prev.filter((p) => p._id !== id));
    } catch (err) {
      setError(err.message || "Failed to delete product.");
    }
  }

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="top-row">
          <div className="brand">
            <h1>StockTracker</h1>
          </div>
          <DatePicker
            value={dateFilter}
            onChange={setDateFilter}
            placeholder="Filter by date"
            allowClear
            align="right"
            minDate={todayYMD}
          />
        </div>

        <div className="search-wrap" ref={searchWrapRef}>
          <input
            className="search-input"
            type="search"
            placeholder={
              activeCategory === "petronas"
                ? "Select or search Petronas products..."
                : activeCategory === "xlpower"
                  ? "Select or search EXLPower products..."
                  : "Select or search General products..."
            }
            value={search}
            onFocus={() => setDropdownOpen(true)}
            onChange={(e) => {
              setSearch(e.target.value);
              setDropdownOpen(true);
            }}
            aria-label="Search or select product"
            aria-expanded={dropdownOpen}
          />
          {search ? (
            <button
              className="clear-search"
              type="button"
              onClick={() => {
                setSearch("");
                setDropdownOpen(false);
              }}
              aria-label="Clear search"
            >
              ×
            </button>
          ) : (
            <button
              className="clear-search"
              type="button"
              onClick={() => setDropdownOpen((prev) => !prev)}
              aria-label="Toggle product list"
            >
              ▾
            </button>
          )}

          {dropdownOpen && (
            <div className="search-dropdown" role="listbox">
              {filteredProducts.length === 0 ? (
                <div className="dropdown-empty">
                  No {activeCategory} products found
                </div>
              ) : (
                filteredProducts.map((item) => {
                  const sub = [item.grade, item.packSize].filter(Boolean).join(" • ");
                  return (
                    <button
                      key={item._id}
                      type="button"
                      role="option"
                      className="dropdown-item"
                      onClick={() => {
                        setSearch(item.name);
                        setDropdownOpen(false);
                      }}
                    >
                      <div className="dropdown-item-main">
                        <span className="dropdown-item-name">{item.name}</span>
                        {sub && <span className="dropdown-item-sub">{sub}</span>}
                      </div>
                      <span className="dropdown-item-qty">
                        {formatQuantities(item)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        <div className="tabs" role="tablist" aria-label="Product categories">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={activeCategory === cat.id}
              className={`tab-btn ${activeCategory === cat.id ? "active" : ""}`}
              onClick={() => {
                setActiveCategory(cat.id);
                setSearch("");
                setDropdownOpen(false);
              }}
            >
              {cat.label} ({counts[cat.id]})
            </button>
          ))}
        </div>
      </header>

      <main className="content">
        <button type="button" className="add-product-btn" onClick={openAddModal}>
          + Add Product
        </button>

        <div className="stock-date-bar">
          <div className="stock-date-info">
            <span className="stock-date-label">Stock On</span>
            {isPastDate && <span className="frozen-badge">Frozen</span>}
          </div>
          <span className="today-date-pill">
            {formatDisplayDate(dateFilter || todayYMD)}
          </span>
        </div>

        {error && <div className="error-banner">{error}</div>}

        {loading ? (
          <div className="empty-state">Loading stock...</div>
        ) : filteredProducts.length === 0 ? (
          <div className="empty-state">
            {categoryProducts.length === 0
              ? `No ${activeCategory} products yet. Tap + Add Product to get started.`
              : "No products match your current search or date filter."}
          </div>
        ) : (
          <div className="product-list">
            {filteredProducts.map((product) => {
              const metaParts = [
                product.grade,
                product.packSize,
                product.boxCapacity > 0 ? `${product.boxCapacity} pcs/box` : "",
              ].filter(Boolean);
              const totalQty = getTotalQuantity(product);
              const isFrozen = totalQty === 0 || isPastDate;

              return (
                <article
                  key={product._id}
                  className={`product-card ${isFrozen ? "frozen" : ""}`}
                >
                  <div className="product-top">
                    <div className="product-info">
                      <h2 className="product-title">{product.name}</h2>
                      {metaParts.length > 0 && (
                        <p className="product-notes">{metaParts.join(" • ")}</p>
                      )}
                      <p className="product-date">
                        Date: {formatDisplayDate(dateFilter || product.lastStockDate || product.updatedAt)}
                      </p>
                    </div>

                    <div className="badges">
                      <div className="qty-row">
                        {isFrozen && <span className="frozen-badge">Frozen</span>}
                        <div className="qty-pill">
                          <span className={`qty-value ${isFrozen ? "zero" : ""}`}>
                            {formatQuantities(product)}
                          </span>
                        </div>
                      </div>

                      <div className="card-actions">
                        <button
                          type="button"
                          className="icon-btn add"
                          disabled={isPastDate}
                          onClick={() => openAdjustModal(product, "add")}
                          aria-label={`Add stock for ${product.name}`}
                          title={isPastDate ? "Past dates are frozen" : "Add stock"}
                        >
                          <PlusIcon />
                        </button>
                        <button
                          type="button"
                          className="icon-btn less"
                          disabled={isPastDate || totalQty === 0}
                          onClick={() => openAdjustModal(product, "less")}
                          aria-label={`Reduce stock for ${product.name}`}
                          title={
                            isPastDate
                              ? "Past dates are frozen"
                              : totalQty === 0
                                ? "Stock is zero"
                                : "Reduce stock"
                          }
                        >
                          <MinusIcon />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          disabled={isPastDate}
                          onClick={() => openEditModal(product)}
                          aria-label={`Edit ${product.name}`}
                          title={isPastDate ? "Past dates are frozen" : "Edit product"}
                        >
                          <PencilIcon />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          disabled={isPastDate}
                          onClick={() => handleDelete(product._id)}
                          aria-label={`Delete ${product.name}`}
                          title={isPastDate ? "Past dates are frozen" : "Delete product"}
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {modalOpen && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div
            className="modal-sheet"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
          >
            <div className="modal-header">
              <h2 id="modal-title">
                {editingId ? "Edit Product" : "Add Product"}
              </h2>
              <button
                type="button"
                className="close-btn"
                onClick={closeModal}
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            <form className="form-grid" onSubmit={handleSubmit}>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="prod-name">Product Name</label>
                  <input
                    id="prod-name"
                    type="text"
                    placeholder="e.g. Petronas Syntium 3000"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="prod-grade">Product Grade</label>
                  <input
                    id="prod-grade"
                    type="text"
                    placeholder="e.g. 5W-30"
                    value={form.grade}
                    onChange={(e) => setForm({ ...form, grade: e.target.value })}
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="prod-pack-size">Pack Size</label>
                  <input
                    id="prod-pack-size"
                    type="text"
                    placeholder="e.g. 4L, 208L"
                    value={form.packSize}
                    onChange={(e) =>
                      setForm({ ...form, packSize: e.target.value })
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="prod-box-cap">Box Capacity (pcs/box)</label>
                  <input
                    id="prod-box-cap"
                    type="number"
                    min="0"
                    inputMode="numeric"
                    placeholder="e.g. 4, 12"
                    value={form.boxCapacity}
                    onChange={(e) =>
                      setForm({ ...form, boxCapacity: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="prod-category">Category</label>
                  <select
                    id="prod-category"
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                  >
                    <option value="general">General</option>
                    <option value="petronas">Petronas</option>
                    <option value="xlpower">EXLPower</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="prod-date">Stock Date</label>
                  <DatePicker
                    id="prod-date"
                    value={form.stockDate}
                    onChange={(val) => setForm({ ...form, stockDate: val })}
                    placeholder="Select date"
                    allowClear={false}
                    align="right"
                    minDate={todayYMD}
                    fullWidth
                    openUp
                  />
                </div>
              </div>

              <div className="field">
                <label>Current Quantity</label>
                <div className="qty-grid-3">
                  <div className="qty-input-box">
                    <span className="qty-unit-tag">Drum</span>
                    <input
                      id="prod-drum"
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={form.drum}
                      onChange={(e) => setForm({ ...form, drum: e.target.value })}
                      aria-label="Drum quantity"
                    />
                  </div>
                  <div className="qty-input-box">
                    <span className="qty-unit-tag">Box (auto)</span>
                    <input
                      id="prod-box"
                      type="number"
                      readOnly
                      className="readonly-input"
                      value={
                        Number(form.boxCapacity) > 0
                          ? Math.floor(
                              Math.max(0, Number(form.pcs) || 0) /
                                Number(form.boxCapacity)
                            )
                          : 0
                      }
                      aria-label="Calculated boxes"
                    />
                  </div>
                  <div className="qty-input-box">
                    <span className="qty-unit-tag">Total Pcs</span>
                    <input
                      id="prod-pcs"
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={form.pcs}
                      onChange={(e) => setForm({ ...form, pcs: e.target.value })}
                      aria-label="Total pcs quantity"
                    />
                  </div>
                </div>
                {Number(form.boxCapacity) > 0 && Number(form.pcs) > 0 && (
                  <p className="qty-preview">
                    Calculated:{" "}
                    {formatBreakdown(
                      Math.max(0, Number(form.drum) || 0),
                      Math.max(0, Number(form.pcs) || 0),
                      Math.max(0, Number(form.boxCapacity) || 0)
                    )}
                  </p>
                )}
              </div>

              <button type="submit" className="submit-btn" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save Changes"
                    : "Add Product"}
              </button>
            </form>
          </div>
        </div>
      )}

      {adjustModal && (
        <div className="modal-backdrop" onClick={closeAdjustModal}>
          <div
            className="modal-sheet"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="adjust-modal-title"
          >
            <div className="modal-header">
              <h2 id="adjust-modal-title">
                {adjustModal.mode === "add" ? "Add Stock" : "Reduce Stock"} —{" "}
                {adjustModal.product.name}
              </h2>
              <button
                type="button"
                className="close-btn"
                onClick={closeAdjustModal}
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            <form className="form-grid" onSubmit={handleAdjustSubmit}>
              <div className="adjust-current-bar">
                <span>Current Stock:</span>
                <strong>{formatQuantities(adjustModal.product)}</strong>
              </div>

              <div className="qty-grid-3">
                <div className="field">
                  <label htmlFor="adj-drum">
                    {adjustModal.mode === "add" ? "Add Drum" : "Reduce Drum"}
                  </label>
                  <input
                    id="adj-drum"
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={adjustForm.drum}
                    onChange={(e) =>
                      setAdjustForm({ ...adjustForm, drum: e.target.value })
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="adj-box">
                    {adjustModal.mode === "add" ? "Add Box" : "Reduce Box"}
                  </label>
                  <input
                    id="adj-box"
                    type="number"
                    min="0"
                    inputMode="numeric"
                    disabled={!(Number(adjustModal.product.boxCapacity) > 0)}
                    title={
                      Number(adjustModal.product.boxCapacity) > 0
                        ? `${adjustModal.product.boxCapacity} pcs per box`
                        : "Set box capacity to adjust by box"
                    }
                    value={adjustForm.box}
                    onChange={(e) =>
                      setAdjustForm({ ...adjustForm, box: e.target.value })
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="adj-pcs">
                    {adjustModal.mode === "add" ? "Add Pcs" : "Reduce Pcs"}
                  </label>
                  <input
                    id="adj-pcs"
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={adjustForm.pcs}
                    onChange={(e) =>
                      setAdjustForm({ ...adjustForm, pcs: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="adj-date">Stock Date</label>
                <DatePicker
                  id="adj-date"
                  value={adjustForm.stockDate}
                  onChange={(val) =>
                    setAdjustForm({ ...adjustForm, stockDate: val })
                  }
                  placeholder="Select date"
                  allowClear={false}
                  align="left"
                  minDate={todayYMD}
                  fullWidth
                  openUp
                />
              </div>

              {(() => {
                const sign = adjustModal.mode === "add" ? 1 : -1;
                const cap = Number(adjustModal.product.boxCapacity) || 0;
                const nextDrum = Math.max(
                  0,
                  (adjustModal.product.quantities?.drum || 0) +
                    sign * (Number(adjustForm.drum) || 0)
                );
                const deltaTotalPcs =
                  (Number(adjustForm.pcs) || 0) +
                  (Number(adjustForm.box) || 0) * cap;
                const nextPcs = Math.max(
                  0,
                  getRawTotalPcs(adjustModal.product) + sign * deltaTotalPcs
                );
                return (
                  <p className="qty-preview">
                    New Stock:{" "}
                    {formatBreakdown(nextDrum, nextPcs, cap)}
                  </p>
                );
              })()}

              <button
                type="submit"
                className="submit-btn"
                disabled={adjustSaving}
              >
                {adjustSaving
                  ? "Updating..."
                  : adjustModal.mode === "add"
                    ? "Confirm Add"
                    : "Confirm Reduce"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
