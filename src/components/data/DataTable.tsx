"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, ChevronsUpDown, Filter, Layers, RotateCcw, Search, X } from "lucide-react";
import { Popover } from "../overlay/Popover";
import { useContextMenu, type MenuEntry } from "../overlay/ContextMenu";
import {
  applyFilters,
  applySearch,
  applySort,
  distinctValues,
  groupRows,
  labelOf,
  nextSort,
  type ColumnModel,
  type FilterState,
  type SortState,
} from "./table-model";

export interface Column<T> extends ColumnModel<T> {
  render?: (row: T) => ReactNode;
  width?: string;
  align?: "left" | "right" | "center";
}

interface DataTableProps<T> {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  loading?: boolean;
  onRowClick?: (row: T) => void;
  rowMenu?: (row: T) => MenuEntry[];
  rowMenuTitle?: (row: T) => string;
  initialSort?: SortState | null;
  initialGroup?: string | null;
  searchPlaceholder?: string;
  empty?: ReactNode;
  toolbarEnd?: ReactNode;
}

/** 열별 정렬, 검색, 열 필터, 그룹 묶기, 우클릭 메뉴를 지원하는 표 */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  loading,
  onRowClick,
  rowMenu,
  rowMenuTitle,
  initialSort = null,
  initialGroup = null,
  searchPlaceholder = "검색",
  empty,
  toolbarEnd,
}: DataTableProps<T>) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortState | null>(initialSort);
  const [filters, setFilters] = useState<FilterState>({});
  const [groupKey, setGroupKey] = useState<string | null>(initialGroup);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const openMenu = useContextMenu();

  const visible = useMemo(() => {
    const searched = applySearch(rows, columns, search);
    const filtered = applyFilters(searched, columns, filters);
    return applySort(filtered, columns, sort);
  }, [rows, columns, search, filters, sort]);

  const groups = useMemo(() => groupRows(visible, columns, groupKey), [visible, columns, groupKey]);

  const filterable = columns.filter((c) => c.filter);
  const groupable = columns.filter((c) => c.groupable);
  const activeFilters = Object.entries(filters).filter(([, f]) => (Array.isArray(f) ? f.length : f.trim()));
  const sortChanged = (sort?.key ?? null) !== (initialSort?.key ?? null) || (sort?.dir ?? null) !== (initialSort?.dir ?? null);
  const hasState = search || activeFilters.length > 0 || groupKey !== initialGroup || sortChanged;

  const setFilter = (key: string, value: string | string[]) => setFilters((f) => ({ ...f, [key]: value }));
  const clearFilter = (key: string) =>
    setFilters((f) => {
      const { [key]: _removed, ...rest } = f;
      return rest;
    });
  const reset = () => {
    setSearch("");
    setFilters({});
    setGroupKey(initialGroup);
    setSort(initialSort);
    setCollapsed(new Set());
  };
  const toggleGroup = (key: string) =>
    setCollapsed((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const renderRow = (row: T) => (
    <tr
      key={rowKey(row)}
      className={onRowClick ? "is-clickable" : undefined}
      onClick={onRowClick ? () => onRowClick(row) : undefined}
      onContextMenu={rowMenu ? (e) => openMenu(e, rowMenu(row), rowMenuTitle?.(row)) : undefined}
      tabIndex={onRowClick ? 0 : undefined}
      onKeyDown={onRowClick ? (e) => e.key === "Enter" && onRowClick(row) : undefined}
    >
      {columns.map((c) => (
        <td key={c.key} style={{ textAlign: c.align ?? "left" }}>
          {c.render ? c.render(row) : labelOf(c, c.value(row))}
        </td>
      ))}
    </tr>
  );

  return (
    <div className="table-card">
      <div className="table-toolbar">
        <div className="table-search">
          <Search size={16} aria-hidden />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={searchPlaceholder} aria-label="표 검색" />
          {search && (
            <button onClick={() => setSearch("")} aria-label="검색어 지우기">
              <X size={14} />
            </button>
          )}
        </div>

        {filterable.length > 0 && (
          <Popover
            width={300}
            trigger={({ open, toggle }) => (
              <button className={`chip-btn${open || activeFilters.length ? " is-active" : ""}`} onClick={toggle}>
                <Filter size={15} />
                필터
                {activeFilters.length > 0 && <span className="chip-btn__count">{activeFilters.length}</span>}
              </button>
            )}
          >
            {() => (
              <div className="filter-panel">
                {filterable.map((c) => (
                  <div key={c.key} className="filter-panel__group">
                    <div className="filter-panel__head">
                      <span>{c.header}</span>
                      {filters[c.key] && (Array.isArray(filters[c.key]) ? filters[c.key].length > 0 : filters[c.key] !== "") && (
                        <button onClick={() => clearFilter(c.key)}>초기화</button>
                      )}
                    </div>
                    {c.filter === "select" ? (
                      <div className="filter-panel__options">
                        {distinctValues(rows, c).map((opt) => {
                          const selected = (filters[c.key] as string[] | undefined) ?? [];
                          const checked = selected.includes(opt.value);
                          return (
                            <label key={opt.value} className="check">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setFilter(c.key, checked ? selected.filter((v) => v !== opt.value) : [...selected, opt.value])
                                }
                              />
                              <span className="check__box" aria-hidden />
                              <span className="check__label">{opt.label}</span>
                              <span className="check__count">{opt.count}</span>
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="input input--sm">
                        <input
                          value={(filters[c.key] as string | undefined) ?? ""}
                          onChange={(e) => setFilter(c.key, e.target.value)}
                          placeholder={`${c.header} 포함`}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Popover>
        )}

        {groupable.length > 0 && (
          <Popover
            width={220}
            trigger={({ open, toggle }) => (
              <button className={`chip-btn${open || groupKey ? " is-active" : ""}`} onClick={toggle}>
                <Layers size={15} />
                {groupKey ? `그룹: ${columns.find((c) => c.key === groupKey)?.header}` : "그룹"}
              </button>
            )}
          >
            {(close) => (
              <div className="menu menu--inline" role="menu">
                <button
                  role="menuitemradio"
                  aria-checked={!groupKey}
                  className={`menu__item${!groupKey ? " is-selected" : ""}`}
                  onClick={() => {
                    setGroupKey(null);
                    close();
                  }}
                >
                  <span className="menu__label">그룹 없음</span>
                </button>
                {groupable.map((c) => (
                  <button
                    key={c.key}
                    role="menuitemradio"
                    aria-checked={groupKey === c.key}
                    className={`menu__item${groupKey === c.key ? " is-selected" : ""}`}
                    onClick={() => {
                      setGroupKey(c.key);
                      setCollapsed(new Set());
                      close();
                    }}
                  >
                    <span className="menu__label">{c.header}</span>
                  </button>
                ))}
              </div>
            )}
          </Popover>
        )}

        {hasState && (
          <button className="chip-btn chip-btn--ghost" onClick={reset}>
            <RotateCcw size={14} />
            초기화
          </button>
        )}

        <div className="table-toolbar__end">
          <span className="table-count">
            {visible.length === rows.length ? `${rows.length.toLocaleString()}건` : `${visible.length.toLocaleString()} / ${rows.length.toLocaleString()}건`}
          </span>
          {toolbarEnd}
        </div>
      </div>

      {activeFilters.length > 0 && (
        <div className="filter-chips">
          {activeFilters.map(([key, f]) => {
            const col = columns.find((c) => c.key === key)!;
            const text = Array.isArray(f) ? f.map((v) => labelOf(col, v || null)).join(", ") : `“${f}”`;
            return (
              <span key={key} className="filter-chip">
                <b>{col.header}</b> {text}
                <button onClick={() => clearFilter(key)} aria-label={`${col.header} 필터 해제`}>
                  <X size={12} />
                </button>
              </span>
            );
          })}
        </div>
      )}

      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              {columns.map((c) => {
                const sortable = c.sortable !== false;
                const dir = sort?.key === c.key ? sort.dir : null;
                return (
                  <th
                    key={c.key}
                    style={{ width: c.width, textAlign: c.align ?? "left" }}
                    aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : undefined}
                  >
                    {sortable ? (
                      <button className={`th-sort${dir ? " is-active" : ""}`} onClick={() => setSort(nextSort(sort, c.key))}>
                        {c.header}
                        {dir === "asc" ? <ArrowUp size={13} /> : dir === "desc" ? <ArrowDown size={13} /> : <ChevronsUpDown size={13} className="th-sort__idle" />}
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={`sk-${i}`} className="is-skeleton">
                  {columns.map((c) => (
                    <td key={c.key}>
                      <span className="skeleton" />
                    </td>
                  ))}
                </tr>
              ))
            ) : visible.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="table-empty">
                  {rows.length === 0 ? empty ?? "아직 데이터가 없습니다." : "조건에 맞는 항목이 없습니다."}
                </td>
              </tr>
            ) : groups ? (
              groups.map((g) => {
                const isCollapsed = collapsed.has(g.key);
                return [
                  <tr key={`g-${g.key}`} className="group-row" onClick={() => toggleGroup(g.key)}>
                    <td colSpan={columns.length}>
                      <span className="group-row__inner">
                        {isCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
                        <b>{g.label}</b>
                        <span className="group-row__count">{g.rows.length}</span>
                      </span>
                    </td>
                  </tr>,
                  ...(isCollapsed ? [] : g.rows.map(renderRow)),
                ];
              })
            ) : (
              visible.map(renderRow)
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
