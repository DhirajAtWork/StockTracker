import { useEffect, useMemo, useRef, useState } from "react";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function toYMD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseYMD(value) {
  if (!value) return null;
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function formatTriggerLabel(value, placeholder) {
  const parsed = parseYMD(value);
  if (!parsed) return placeholder;
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function CalendarIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
      <line x1="16" x2="16" y1="2" y2="6" />
      <line x1="8" x2="8" y1="2" y2="6" />
      <line x1="3" x2="21" y1="10" y2="10" />
    </svg>
  );
}

export default function DatePicker({
  id,
  value,
  onChange,
  placeholder = "All Dates",
  allowClear = true,
  align = "left",
  fullWidth = false,
  openUp = false,
  minDate = "",
}) {
  const [open, setOpen] = useState(false);
  const initialDate = parseYMD(value) || new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const wrapRef = useRef(null);

  useEffect(() => {
    if (open) {
      const target = parseYMD(value) || new Date();
      setViewYear(target.getFullYear());
      setViewMonth(target.getMonth());
    }
  }, [open, value]);

  useEffect(() => {
    function handleOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, []);

  const todayYMD = toYMD(new Date());

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startOffset = firstDay.getDay();
    const startDate = new Date(viewYear, viewMonth, 1 - startOffset);

    const days = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(
        startDate.getFullYear(),
        startDate.getMonth(),
        startDate.getDate() + i
      );
      days.push({
        ymd: toYMD(d),
        day: d.getDate(),
        inCurrentMonth: d.getMonth() === viewMonth,
      });
    }
    return days;
  }, [viewYear, viewMonth]);

  const monthTitle = new Date(viewYear, viewMonth, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  function prevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  return (
    <div
      className={`dp-wrap ${fullWidth ? "full" : ""}`}
      ref={wrapRef}
    >
      <div className="dp-trigger-group">
        <button
          id={id}
          type="button"
          className={`dp-trigger ${value ? "has-value" : ""} ${fullWidth ? "full" : ""}`}
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
        >
          <span className="dp-trigger-icon">
            <CalendarIcon />
          </span>
          <span className="dp-trigger-text">
            {formatTriggerLabel(value, placeholder)}
          </span>
        </button>
        {allowClear && value && (
          <button
            type="button"
            className="date-clear-btn"
            onClick={() => {
              onChange("");
              setOpen(false);
            }}
            aria-label="Clear date"
          >
            ×
          </button>
        )}
      </div>

      {open && (
        <div
          className={`dp-popover ${align === "right" ? "align-right" : "align-left"} ${openUp ? "open-up" : ""}`}
          role="dialog"
          aria-label="Choose date"
        >
          <div className="dp-header">
            <span className="dp-month-title">{monthTitle}</span>
            <div className="dp-nav">
              <button
                type="button"
                className="dp-nav-btn"
                onClick={prevMonth}
                aria-label="Previous month"
              >
                ‹
              </button>
              <button
                type="button"
                className="dp-nav-btn"
                onClick={nextMonth}
                aria-label="Next month"
              >
                ›
              </button>
            </div>
          </div>

          <div className="dp-weekdays">
            {WEEKDAYS.map((wd) => (
              <span key={wd} className="dp-weekday">
                {wd}
              </span>
            ))}
          </div>

          <div className="dp-grid">
            {calendarDays.map((cell) => {
              const isSelected = value === cell.ymd;
              const isToday = todayYMD === cell.ymd;
              const isDisabled = Boolean(minDate && cell.ymd < minDate);
              return (
                <button
                  key={cell.ymd}
                  type="button"
                  disabled={isDisabled}
                  className={[
                    "dp-day",
                    !cell.inCurrentMonth ? "muted" : "",
                    isToday ? "today" : "",
                    isSelected ? "selected" : "",
                    isDisabled ? "disabled" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => {
                    if (isDisabled) return;
                    onChange(cell.ymd);
                    setOpen(false);
                  }}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className="dp-footer">
            {allowClear ? (
              <button
                type="button"
                className="dp-footer-btn"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
              >
                Clear
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              className="dp-footer-btn primary"
              onClick={() => {
                onChange(todayYMD);
                setOpen(false);
              }}
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
