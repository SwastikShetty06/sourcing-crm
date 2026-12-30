import { formatDate } from './format';

function escapeCsvCell(value) {
  if (value === null || value === undefined) return '""';
  const str = String(value);
  // Replace quotes with double quotes
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export const EXPORT_COLUMNS = [
  {
    key: 'clientName',
    label: 'Client Name',
    getValue: c => c.clientName || ''
  },
  {
    key: 'clientPhone',
    label: 'Phone Number',
    getValue: c => c.clientPhone || ''
  },
  {
    key: 'projectName',
    label: 'Project / Site Visited',
    getValue: c => c.projectName || ''
  },
  {
    key: 'leadSource',
    label: 'Lead Source',
    getValue: c => {
      if (c.leadSource === 'channel_partner') return 'Channel Partner';
      if (c.leadSource === 'calling') return 'Calling';
      if (c.leadSource === 'reference') return 'Reference';
      return c.leadSource || '';
    }
  },
  {
    key: 'cpFirm',
    label: 'CP Firm',
    getValue: c => c.cpFirm?.name || ''
  },
  {
    key: 'cp',
    label: 'Channel Partner',
    getValue: c => c.cp?.name || ''
  },
  {
    key: 'caller',
    label: 'Caller',
    getValue: c => c.caller?.name || ''
  },
  {
    key: 'firstVisitDate',
    label: 'Visited Date',
    getValue: c => (c.firstVisitDate ? formatDate(c.firstVisitDate) : '')
  },
  {
    key: 'status',
    label: 'Current Status',
    getValue: c =>
      c.status === 'booked'
        ? 'Booked'
        : c.status === 'lost'
        ? 'Lost'
        : 'In progress'
  },
  {
    key: 'unitDetails',
    label: 'Unit / Flat Details',
    getValue: c => c.unitDetails || ''
  },
  {
    key: 'bookingDate',
    label: 'Booking Date',
    getValue: c => (c.bookingDate ? formatDate(c.bookingDate) : '')
  },
  {
    key: 'sqft',
    label: 'Area (sq.ft)',
    getValue: c => (c.sqft !== undefined && c.sqft !== null ? c.sqft : '')
  },
  {
    key: 'ratePerSqft',
    label: 'Price per sq.ft (₹)',
    getValue: c => (c.ratePerSqft !== undefined && c.ratePerSqft !== null ? c.ratePerSqft : '')
  },
  {
    key: 'agreementValue',
    label: 'Agreement Value (₹)',
    getValue: c => (c.agreementValue !== undefined && c.agreementValue !== null ? c.agreementValue : '')
  },
  {
    key: 'lostReason',
    label: 'Lost Reason',
    getValue: c => (c.lostReason ? c.lostReason.replace(/_/g, ' ') : '')
  },
  {
    key: 'lostNote',
    label: 'Lost Remarks',
    getValue: c => c.lostNote || ''
  },
  {
    key: 'lastSalesManager',
    label: 'Last Sales Manager',
    getValue: c => c.lastSalesManager?.name || ''
  },
  {
    key: 'interactionsCount',
    label: 'Total Interactions',
    getValue: c => c.interactions?.length || 0
  },
  {
    key: 'lastInteractionAt',
    label: 'Last Interaction Date',
    getValue: c => (c.lastInteractionAt ? formatDate(c.lastInteractionAt) : '')
  },
  {
    key: 'createdBy',
    label: 'Created By Manager',
    getValue: c => c.createdBy?.displayName || ''
  }
];

export const DEFAULT_EXPORT_COLUMN_KEYS = EXPORT_COLUMNS.map(col => col.key);

export function exportClientsToExcel(
  clients,
  filename = 'Sourcing_CRM_Clients.csv',
  selectedColumnKeys = DEFAULT_EXPORT_COLUMN_KEYS
) {
  if (!clients || clients.length === 0) {
    alert('No client records to export.');
    return;
  }

  const selectedSet = new Set(selectedColumnKeys);
  const columnsToExport = EXPORT_COLUMNS.filter(col => selectedSet.has(col.key));

  if (columnsToExport.length === 0) {
    alert('Please select at least one column to export.');
    return;
  }

  const headers = columnsToExport.map(col => escapeCsvCell(col.label)).join(',');

  const rows = clients.map(c =>
    columnsToExport.map(col => escapeCsvCell(col.getValue(c))).join(',')
  );

  // UTF-8 BOM so Microsoft Excel correctly reads special characters and encoding
  const csvContent = '\uFEFF' + [headers, ...rows].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
