import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, RotateCcw, X, CheckSquare, Square, FileSpreadsheet } from 'lucide-react';
import { getClients, getProjectNames } from '../api/clients';
import { getLookups } from '../api/lookups';
import {
  EXPORT_COLUMNS,
  DEFAULT_EXPORT_COLUMN_KEYS,
  exportClientsToExcel
} from '../lib/exportExcel';
import { LoadingState } from './LoadingState';

const STATUS_OPTIONS = [
  { value: 'booked', label: 'Booked' },
  { value: 'in_progress', label: 'In process' },
  { value: 'lost', label: 'Lost' }
];

const SOURCE_OPTIONS = [
  { value: 'calling', label: 'Calling' },
  { value: 'reference', label: 'Reference' }
];

const PREVIEW_PAGE_SIZE = 50;

export function ExportExcelModal({
  isOpen,
  onClose,
  initialFilters = {}
}) {
  const [statuses, setStatuses] = useState(() =>
    initialFilters.status ? [initialFilters.status] : []
  );
  const [leadSources, setLeadSources] = useState(() =>
    initialFilters.leadSource ? [initialFilters.leadSource] : []
  );
  const [cpFirm, setCpFirm] = useState(initialFilters.cpFirm || '');
  const [cp, setCp] = useState(initialFilters.cp || '');
  const [salesManager, setSalesManager] = useState(initialFilters.salesManager || '');
  const [projectName, setProjectName] = useState(initialFilters.projectName || '');
  const [selectedColumns, setSelectedColumns] = useState(DEFAULT_EXPORT_COLUMN_KEYS);
  const [previewPage, setPreviewPage] = useState(1);

  // Sync initial filters whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    setStatuses(initialFilters.status ? [initialFilters.status] : []);
    setLeadSources(initialFilters.leadSource ? [initialFilters.leadSource] : []);
    setCpFirm(initialFilters.cpFirm || '');
    setCp(initialFilters.cp || '');
    setSalesManager(initialFilters.salesManager || '');
    setProjectName(initialFilters.projectName || '');
    setPreviewPage(1);
  }, [
    isOpen,
    initialFilters.status,
    initialFilters.leadSource,
    initialFilters.cpFirm,
    initialFilters.cp,
    initialFilters.salesManager,
    initialFilters.projectName
  ]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const { data: firms = [] } = useQuery({
    queryKey: ['lookups', 'cp_firm', null],
    queryFn: () => getLookups({ type: 'cp_firm' }),
    enabled: isOpen
  });

  const { data: cps = [] } = useQuery({
    queryKey: ['lookups', 'cp', cpFirm || 'all'],
    queryFn: () => getLookups({ type: 'cp', parentId: cpFirm || undefined }),
    enabled: isOpen
  });

  const { data: salesManagers = [] } = useQuery({
    queryKey: ['lookups', 'sales_manager', null],
    queryFn: () => getLookups({ type: 'sales_manager' }),
    enabled: isOpen
  });

  const { data: dbProjects = [] } = useQuery({
    queryKey: ['client-projects'],
    queryFn: getProjectNames,
    enabled: isOpen
  });

  // Fetch matching clients for preview & export
  const queryParams = {
    status: statuses.join(','),
    leadSource: leadSources.join(','),
    cpFirm,
    cp,
    salesManager,
    projectName: projectName.trim(),
    q: initialFilters.q || '',
    caller: initialFilters.caller || '',
    from: initialFilters.from || '',
    to: initialFilters.to || '',
    createdBy: initialFilters.createdBy || '',
    sortBy: initialFilters.sortBy || 'lastInteractionAt',
    sortOrder: initialFilters.sortOrder || 'desc',
    page: 1,
    limit: 5000
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['clients-export-preview', queryParams],
    queryFn: () => getClients(queryParams),
    enabled: isOpen
  });

  const clients = data?.clients || [];
  const total = data?.total ?? clients.length;

  // Distinct project names from DB + current results
  const projectSuggestions = useMemo(() => {
    const set = new Set(dbProjects);
    clients.forEach(c => {
      if (c.projectName && c.projectName.trim()) {
        set.add(c.projectName.trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [dbProjects, clients]);

  const activeColumns = useMemo(() => {
    const selectedSet = new Set(selectedColumns);
    return EXPORT_COLUMNS.filter(col => selectedSet.has(col.key));
  }, [selectedColumns]);

  const totalPreviewPages = Math.max(1, Math.ceil(clients.length / PREVIEW_PAGE_SIZE));
  const safePreviewPage = Math.min(previewPage, totalPreviewPages);
  const previewRows = useMemo(() => {
    const start = (safePreviewPage - 1) * PREVIEW_PAGE_SIZE;
    return clients.slice(start, start + PREVIEW_PAGE_SIZE);
  }, [clients, safePreviewPage]);

  if (!isOpen) return null;

  function toggleStatus(val) {
    setStatuses(prev =>
      prev.includes(val) ? prev.filter(s => s !== val) : [...prev, val]
    );
    setPreviewPage(1);
  }

  function toggleLeadSource(val) {
    setLeadSources(prev =>
      prev.includes(val) ? prev.filter(s => s !== val) : [...prev, val]
    );
    setPreviewPage(1);
  }

  function toggleColumn(key) {
    setSelectedColumns(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  }

  function resetModalFilters() {
    setStatuses([]);
    setLeadSources([]);
    setCpFirm('');
    setCp('');
    setSalesManager('');
    setProjectName('');
    setPreviewPage(1);
  }

  function handleDownload() {
    if (clients.length === 0 || activeColumns.length === 0) return;
    exportClientsToExcel(clients, 'Sourcing_CRM_Clients.csv', selectedColumns);
  }

  const hasModalFilters = Boolean(
    statuses.length ||
    leadSources.length ||
    cpFirm ||
    cp ||
    salesManager ||
    projectName.trim()
  );

  return (
    <div
      className="export-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="export-modal">
        {/* Header */}
        <div className="export-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-10)' }}>
            <FileSpreadsheet size={20} strokeWidth={1.6} style={{ color: 'var(--accent)', flexShrink: 0 }} />
            <div>
              <h2 id="export-modal-title" className="export-modal-title">
                Export to Excel — Preview
              </h2>
              <div className="text-meta tabular-nums">
                {isLoading
                  ? 'Loading matching records...'
                  : `${total} matching record${total === 1 ? '' : 's'} · ${activeColumns.length} of ${EXPORT_COLUMNS.length} columns selected`}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-icon"
            onClick={onClose}
            aria-label="Close preview"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        {/* Body */}
        <div className="export-modal-body">
          {/* Filters */}
          <div className="export-section">
            <div className="export-section-header">
              <span className="export-section-title">Filter records</span>
              {hasModalFilters && (
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={resetModalFilters}
                >
                  <RotateCcw size={12} strokeWidth={1.5} />
                  <span>Reset filters</span>
                </button>
              )}
            </div>

            <div className="export-filters-grid">
              {/* Status multi-select */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <span className="form-label">Status</span>
                <div className="export-pill-group" role="group" aria-label="Filter by status">
                  <button
                    type="button"
                    className={`export-pill ${statuses.length === 0 ? 'active' : ''}`}
                    onClick={() => {
                      setStatuses([]);
                      setPreviewPage(1);
                    }}
                  >
                    All
                  </button>
                  {STATUS_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`export-pill ${statuses.includes(opt.value) ? 'active' : ''}`}
                      onClick={() => toggleStatus(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Lead Source multi-select */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <span className="form-label">Lead source</span>
                <div className="export-pill-group" role="group" aria-label="Filter by lead source">
                  <button
                    type="button"
                    className={`export-pill ${leadSources.length === 0 ? 'active' : ''}`}
                    onClick={() => {
                      setLeadSources([]);
                      setPreviewPage(1);
                    }}
                  >
                    All
                  </button>
                  {SOURCE_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`export-pill ${leadSources.includes(opt.value) ? 'active' : ''}`}
                      onClick={() => toggleLeadSource(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* CP Firm */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="export-filter-firm">CP Firm</label>
                <select
                  id="export-filter-firm"
                  className="form-select"
                  value={cpFirm}
                  onChange={e => {
                    setCpFirm(e.target.value);
                    setCp('');
                    setPreviewPage(1);
                  }}
                >
                  <option value="">All CP firms</option>
                  {firms.map(f => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>

              {/* Name of the CP */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="export-filter-cp">Name of the CP</label>
                <select
                  id="export-filter-cp"
                  className="form-select"
                  value={cp}
                  onChange={e => {
                    setCp(e.target.value);
                    setPreviewPage(1);
                  }}
                >
                  <option value="">{cpFirm ? 'All CPs in firm' : 'All CPs'}</option>
                  {cps.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              {/* Sales Manager */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="export-filter-sm">Sales manager</label>
                <select
                  id="export-filter-sm"
                  className="form-select"
                  value={salesManager}
                  onChange={e => {
                    setSalesManager(e.target.value);
                    setPreviewPage(1);
                  }}
                >
                  <option value="">All sales managers</option>
                  {salesManagers.map(sm => (
                    <option key={sm.id} value={sm.id}>{sm.name}</option>
                  ))}
                </select>
              </div>

              {/* Project Name */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="export-filter-project">Project name</label>
                <select
                  id="export-filter-project"
                  className="form-select"
                  value={projectName}
                  onChange={e => {
                    setProjectName(e.target.value);
                    setPreviewPage(1);
                  }}
                >
                  <option value="">All projects</option>
                  {projectSuggestions.map(name => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Column Selection */}
          <div className="export-section">
            <div className="export-section-header">
              <span className="export-section-title">
                Columns to include ({activeColumns.length}/{EXPORT_COLUMNS.length})
              </span>
              <div style={{ display: 'flex', gap: 'var(--space-8)' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => setSelectedColumns(DEFAULT_EXPORT_COLUMN_KEYS)}
                >
                  <CheckSquare size={12} strokeWidth={1.5} />
                  <span>Select all</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => setSelectedColumns([])}
                >
                  <Square size={12} strokeWidth={1.5} />
                  <span>Clear all</span>
                </button>
              </div>
            </div>

            <div className="export-columns-grid">
              {EXPORT_COLUMNS.map(col => {
                const checked = selectedColumns.includes(col.key);
                return (
                  <label
                    key={col.key}
                    className={`export-column-chip ${checked ? 'checked' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleColumn(col.key)}
                    />
                    <span>{col.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Live Spreadsheet Preview */}
          <div className="export-section" style={{ marginBottom: 0 }}>
            <div className="export-section-header">
              <span className="export-section-title">Excel preview</span>
              {clients.length > PREVIEW_PAGE_SIZE && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-8)' }}>
                  <span className="text-meta tabular-nums">
                    Rows {(safePreviewPage - 1) * PREVIEW_PAGE_SIZE + 1}–{Math.min(safePreviewPage * PREVIEW_PAGE_SIZE, clients.length)} of {clients.length}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    disabled={safePreviewPage <= 1}
                    onClick={() => setPreviewPage(p => Math.max(1, p - 1))}
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    disabled={safePreviewPage >= totalPreviewPages}
                    onClick={() => setPreviewPage(p => Math.min(totalPreviewPages, p + 1))}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>

            {isLoading && <LoadingState text="Preparing Excel preview" inline />}

            {isError && (
              <div className="state-error">
                {error?.message || 'Failed to load client records for preview.'}
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  style={{ marginLeft: 'var(--space-8)' }}
                  onClick={() => refetch()}
                >
                  Retry
                </button>
              </div>
            )}

            {!isLoading && !isError && activeColumns.length === 0 && (
              <div className="export-preview-empty">
                Select at least one column above to preview and download.
              </div>
            )}

            {!isLoading && !isError && activeColumns.length > 0 && clients.length === 0 && (
              <div className="export-preview-empty">
                No client records match the selected filters.
              </div>
            )}

            {!isLoading && !isError && activeColumns.length > 0 && clients.length > 0 && (
              <div className="export-preview-table-wrap">
                <table className="export-preview-table">
                  <thead>
                    <tr>
                      <th className="export-row-num">#</th>
                      {activeColumns.map(col => (
                        <th key={col.key}>{col.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((client, idx) => {
                      const rowNumber = (safePreviewPage - 1) * PREVIEW_PAGE_SIZE + idx + 1;
                      return (
                        <tr key={client._id || client.id || rowNumber}>
                          <td className="export-row-num tabular-nums">{rowNumber}</td>
                          {activeColumns.map(col => (
                            <td key={col.key}>{col.getValue(client)}</td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="export-modal-footer">
          <div className="text-meta">
            {clients.length > 0 && activeColumns.length > 0
              ? `Ready to download ${clients.length} row${clients.length === 1 ? '' : 's'} with ${activeColumns.length} column${activeColumns.length === 1 ? '' : 's'}.`
              : 'Adjust filters or columns to enable download.'}
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-8)' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={isLoading || clients.length === 0 || activeColumns.length === 0}
              onClick={handleDownload}
            >
              <Download size={14} strokeWidth={1.5} />
              <span>Download Excel (.csv)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
