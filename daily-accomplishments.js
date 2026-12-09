const escapeHtml = (value = '') => String(value).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
const reportCategories = ['CCTV Maintenance', 'Internet Issue', 'Accounts Issue', 'Asset Acquisition', 'WebDev', 'Computer Maintenance', 'Inventory', 'CCTV Review'];

function todayInputValue() {
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

function displayReportDate(value) {
  if (!value) return 'Date not set';
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString([], { dateStyle: 'long' });
}

function dateKey(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

function dailyReportTotals(reports, days) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const totals = new Map();
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - offset);
    totals.set(dateKey(date), 0);
  }
  reports.forEach((report) => {
    if (totals.has(report.reportDate)) totals.set(report.reportDate, totals.get(report.reportDate) + 1);
  });
  return [...totals].map(([date, count]) => ({
    date,
    count,
    label: new Date(`${date}T00:00:00`).toLocaleDateString([], { month: 'short', day: 'numeric' })
  }));
}

function renderDailyReportChart(reports, days) {
  const totals = dailyReportTotals(reports, days);
  const maxCount = Math.max(1, ...totals.map((item) => item.count));
  const total = totals.reduce((sum, item) => sum + item.count, 0);
  const accessibleSummary = totals.map(({ date, count }) => `${displayReportDate(date)}: ${count}`).join('; ');
  const bars = totals.map(({ date, label, count }) => {
    const height = count ? Math.max(5, (count / maxCount) * 100) : 0;
    return `<div class="daily-chart-column" title="${escapeHtml(displayReportDate(date))}: ${count} ${count === 1 ? 'report' : 'reports'}"><span class="daily-chart-value">${count || ''}</span><div class="daily-chart-track"><div class="daily-chart-bar${count ? '' : ' is-empty'}" style="height:${height}%"></div></div><span class="daily-chart-label">${escapeHtml(label)}</span></div>`;
  }).join('');
  return `<div class="daily-chart-heading"><div><h4>Accomplishments per day</h4><span>${total} ${total === 1 ? 'report' : 'reports'} over the last ${days} days</span></div><div class="daily-chart-controls"><label for="daily-chart-range">Show</label><select id="daily-chart-range" class="daily-chart-range"><option value="7" ${days === 7 ? 'selected' : ''}>7 days</option><option value="14" ${days === 14 ? 'selected' : ''}>14 days</option><option value="30" ${days === 30 ? 'selected' : ''}>30 days</option></select><button class="button secondary small export-daily-chart" type="button">Export chart data</button></div></div><div class="daily-chart-plot" data-days="${days}" style="--chart-days:${days}" role="img" aria-label="Daily accomplishment counts: ${escapeHtml(accessibleSummary)}">${bars}</div>`;
}

function reportForm(report = {}) {
  const customCategory = report.category && !reportCategories.includes(report.category) ? report.category : '';
  const category = customCategory ? '' : report.category || '';
  const options = reportCategories.map((value) => `<option value="${escapeHtml(value)}" ${category === value ? 'selected' : ''}>${escapeHtml(value)}</option>`).join('');
  return `<div class="modal-backdrop daily-report-modal"><div class="modal"><div class="modal-header"><div><p class="eyebrow accent">${report.id ? 'EDIT REPORT' : 'NEW REPORT'}</p><h2>${report.id ? 'Update' : 'Add'} daily accomplishment</h2></div><button class="icon-button close-daily-modal" type="button" aria-label="Close">×</button></div><form class="daily-report-form"><div class="form-grid"><label>Date<input name="reportDate" type="date" value="${escapeHtml(report.reportDate || todayInputValue())}" required></label><label>Category<select name="category" required><option value="" disabled ${!category && !customCategory ? 'selected' : ''}>Select a category</option>${options}<option value="__custom__" ${customCategory ? 'selected' : ''}>Others (Specify)</option></select></label><label class="wide custom-category-field" ${customCategory ? '' : 'hidden'}>Specify category<input name="customCategory" maxlength="120" value="${escapeHtml(customCategory)}" placeholder="Enter a category" ${customCategory ? 'required' : ''}></label><label class="wide">Accomplishment title<input name="title" maxlength="160" value="${escapeHtml(report.title || '')}" placeholder="What did you accomplish?" required></label><label class="wide">Details<textarea name="details" maxlength="5000" placeholder="Add a brief summary of the work completed..." required>${escapeHtml(report.details || '')}</textarea></label></div><div class="modal-actions"><button type="button" class="button ghost close-daily-modal">Cancel</button><button type="submit" class="button primary">${report.id ? 'Save changes' : 'Save report'}</button></div></form></div></div>`;
}

function reportRow(report) {
  return `<tr class="record-row daily-report-row" tabindex="0" role="button" aria-label="View daily accomplishment: ${escapeHtml(report.title || 'Untitled accomplishment')}" data-id="${escapeHtml(report.id)}"><td><time class="daily-report-date" datetime="${escapeHtml(report.reportDate || '')}">${escapeHtml(displayReportDate(report.reportDate))}</time></td><td class="daily-report-description"><strong>${escapeHtml(report.title || 'Untitled accomplishment')}</strong><span>${escapeHtml(report.details || '')}</span></td><td><span class="daily-report-category">${escapeHtml(report.category || 'Uncategorized')}</span></td><td>${escapeHtml(report.performedBy || 'IT team')}</td></tr>`;
}

export async function renderDailyAccomplishments(root, services) {
  const { db, collection, getDocs, addDoc, doc, updateDoc, deleteDoc, serverTimestamp, currentUser, currentProfile, can, toast, addAuditLog } = services;
  const reportContainer = root.querySelector('.dashboard-grid, .daily-report-panel');
  if (!reportContainer) return;
  const canAdd = can('dashboard', 'add');
  reportContainer.outerHTML = `<section class="panel daily-report-panel"><div class="panel-title daily-report-title"><div><h3>Daily Accomplishment Report</h3><span>Work completed by day</span></div><div class="daily-report-heading-actions"><span class="daily-report-count">Loading reports</span>${canAdd ? '<button class="button primary small add-daily-report" type="button">Add report</button>' : ''}</div></div><div class="daily-report-chart">${renderDailyReportChart([], 14)}</div><div class="daily-report-toolbar"><input class="daily-report-search" type="search" placeholder="Search reports..." aria-label="Search daily reports"><select class="daily-report-category-filter" aria-label="Filter by category"><option value="">All categories</option></select><input class="daily-report-date-filter" type="date" aria-label="Filter by date"><button class="button ghost small clear-daily-filters" type="button">Clear filters</button></div><div class="table-wrap daily-report-table-wrap"><table class="data-table daily-report-table"><thead><tr><th>Date</th><th>Accomplishment</th><th>Category</th><th>Recorded by</th></tr></thead><tbody><tr><td colspan="4"><div class="empty-state">Loading daily reports...</div></td></tr></tbody></table></div></section>`;
  const panel = root.querySelector('.daily-report-panel');
  const list = panel.querySelector('.daily-report-table tbody');

  let reports;
  try {
    const snapshot = await getDocs(collection(db, 'dailyAccomplishments'));
    reports = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    reports.sort((first, second) => {
      const dateOrder = String(second.reportDate || '').localeCompare(String(first.reportDate || ''));
      if (dateOrder) return dateOrder;
      return (second.updatedAt?.toMillis?.() || 0) - (first.updatedAt?.toMillis?.() || 0);
    });
  } catch (error) {
    toast(error?.code === 'permission-denied' ? 'You do not have permission to view Work Log entries. Check the Work Log view permission and publish firestore.rules.' : error?.message || 'Unable to load daily accomplishment reports.', true);
    list.innerHTML = '<tr><td colspan="4"><div class="empty-state"><strong>Unable to load reports</strong><span>Check your connection and Work Log permissions, then try again.</span></div></td></tr>';
    return;
  }

  const search = panel.querySelector('.daily-report-search');
  const categoryFilter = panel.querySelector('.daily-report-category-filter');
  const dateFilter = panel.querySelector('.daily-report-date-filter');
  const reportCount = panel.querySelector('.daily-report-count');
  const chart = panel.querySelector('.daily-report-chart');
  const categories = [...new Set(reports.map((report) => report.category).filter(Boolean))].sort((first, second) => first.localeCompare(second));
  categoryFilter.insertAdjacentHTML('beforeend', categories.map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join(''));
  let chartDays = 14;
  const renderChart = () => {
    chart.innerHTML = renderDailyReportChart(reports, chartDays);
    chart.querySelector('.daily-chart-range').addEventListener('change', (event) => {
      chartDays = Number(event.currentTarget.value);
      renderChart();
    });
    chart.querySelector('.export-daily-chart').addEventListener('click', () => {
      const rows = dailyReportTotals(reports, chartDays);
      const csv = ['Date,Accomplishments', ...rows.map((row) => `${row.date},${row.count}`)].join('\r\n');
      const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `daily-accomplishments-${chartDays}-days-${todayInputValue()}.csv`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 0);
      toast('Bar graph data exported to CSV.');
    });
  };
  renderChart();

  const openReportDetails = (report) => {
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop daily-report-modal';
    const actions = [
      can('dashboard', 'edit') ? '<button class="button secondary" type="button" data-report-action="edit">Edit</button>' : '',
      can('dashboard', 'delete') ? '<button class="button danger" type="button" data-report-action="delete">Delete</button>' : ''
    ].join('');
    modal.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="daily-report-detail-title"><div class="modal-header"><div><p class="eyebrow accent">REPORT DETAILS</p><h2 id="daily-report-detail-title">${escapeHtml(report.title || 'Untitled accomplishment')}</h2></div><button class="icon-button close-daily-modal" type="button" aria-label="Close">×</button></div><div class="detail-grid"><div class="detail-item"><label>Date</label><p>${escapeHtml(displayReportDate(report.reportDate))}</p></div><div class="detail-item"><label>Category</label><p>${escapeHtml(report.category || 'Uncategorized')}</p></div><div class="detail-item"><label>Recorded by</label><p>${escapeHtml(report.performedBy || 'IT team')}</p></div><div class="detail-item"><label>Details</label><p>${escapeHtml(report.details || '—')}</p></div></div><div class="modal-actions">${actions}<button class="button ghost close-daily-modal" type="button">Close</button></div></div>`;
    panel.append(modal);
    modal.querySelectorAll('.close-daily-modal').forEach((button) => button.addEventListener('click', () => modal.remove()));
    modal.addEventListener('click', (event) => {
      if (event.target === modal) modal.remove();
    });
    modal.querySelector('[data-report-action="edit"]')?.addEventListener('click', () => {
      modal.remove();
      openModal(report);
    });
    modal.querySelector('[data-report-action="delete"]')?.addEventListener('click', async (event) => {
      const button = event.currentTarget;
      if (!confirm(`Delete the report "${report.title || 'Untitled accomplishment'}" permanently?`)) return;
      button.disabled = true;
      try {
        await deleteDoc(doc(db, 'dailyAccomplishments', report.id));
        await addAuditLog('delete', 'dailyAccomplishments', report.id, 'Daily accomplishment deleted');
        modal.remove();
        toast('Daily accomplishment deleted.');
        await renderDailyAccomplishments(root, services);
      } catch (error) {
        toast(error?.code === 'permission-denied' ? 'Report deletion blocked. Check the Work Log delete permission and publish firestore.rules.' : error?.message || 'Unable to delete the daily accomplishment.', true);
        button.disabled = false;
      }
    });
  };

  const bindReportActions = () => {
    panel.querySelectorAll('.daily-report-row').forEach((row) => {
      const open = () => {
        const report = reports.find((item) => item.id === row.dataset.id);
        if (report) openReportDetails(report);
      };
      row.addEventListener('click', open);
      row.addEventListener('keydown', (event) => {
        if (event.target === row && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          open();
        }
      });
    });
  };

  const renderRows = () => {
    const query = search.value.trim().toLocaleLowerCase();
    const selectedCategory = categoryFilter.value;
    const selectedDate = dateFilter.value;
    const filtered = reports.filter((report) => {
      const searchable = [report.title, report.details, report.category, report.performedBy].join(' ').toLocaleLowerCase();
      return (!query || searchable.includes(query))
        && (!selectedCategory || report.category === selectedCategory)
        && (!selectedDate || report.reportDate === selectedDate);
    });
    reportCount.textContent = `${filtered.length} of ${reports.length} ${reports.length === 1 ? 'report' : 'reports'}`;
    list.innerHTML = filtered.length
      ? filtered.map((report) => reportRow(report)).join('')
      : `<tr><td colspan="4"><div class="empty-state"><strong>${reports.length ? 'No matching reports' : 'No accomplishments recorded yet'}</strong><span>${reports.length ? 'Try changing or clearing your filters.' : "Add a report to keep a record of the day's work."}</span></div></td></tr>`;
    bindReportActions();
  };

  search.addEventListener('input', renderRows);
  categoryFilter.addEventListener('change', renderRows);
  dateFilter.addEventListener('change', renderRows);
  panel.querySelector('.clear-daily-filters').addEventListener('click', () => {
    search.value = '';
    categoryFilter.value = '';
    dateFilter.value = '';
    renderRows();
  });
  renderRows();

  const openModal = (report = {}) => {
    panel.insertAdjacentHTML('beforeend', reportForm(report));
    const modal = panel.querySelector('.daily-report-modal');
    modal.querySelectorAll('.close-daily-modal').forEach((button) => button.addEventListener('click', () => modal.remove()));
    modal.addEventListener('click', (event) => {
      if (event.target === modal) modal.remove();
    });
    const categorySelect = modal.querySelector('[name="category"]');
    const customCategoryField = modal.querySelector('.custom-category-field');
    const customCategoryInput = modal.querySelector('[name="customCategory"]');
    categorySelect.addEventListener('change', () => {
      const needsCustomCategory = categorySelect.value === '__custom__';
      customCategoryField.hidden = !needsCustomCategory;
      customCategoryInput.required = needsCustomCategory;
      if (!needsCustomCategory) customCategoryInput.value = '';
    });
    modal.querySelector('.daily-report-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const submitButton = form.querySelector('button[type="submit"]');
      submitButton.disabled = true;
      const formData = new FormData(form);
      const selectedCategory = String(formData.get('category') || '');
      const data = {
        reportDate: String(formData.get('reportDate') || ''),
        category: selectedCategory === '__custom__' ? String(formData.get('customCategory') || '').trim() : selectedCategory,
        title: String(formData.get('title') || '').trim(),
        details: String(formData.get('details') || '').trim(),
        updatedAt: serverTimestamp(),
        updatedBy: currentUser.uid
      };
      try {
        if (report.id) {
          await updateDoc(doc(db, 'dailyAccomplishments', report.id), data);
          await addAuditLog('update', 'dailyAccomplishments', report.id, 'Daily accomplishment updated');
        } else {
          const created = await addDoc(collection(db, 'dailyAccomplishments'), {
            ...data,
            performedBy: currentProfile.displayName || currentUser.email || 'IT team',
            createdAt: serverTimestamp(),
            createdBy: currentUser.uid
          });
          await addAuditLog('create', 'dailyAccomplishments', created.id, 'Daily accomplishment recorded');
        }
        modal.remove();
        toast(report.id ? 'Daily accomplishment updated.' : 'Daily accomplishment saved.');
        await renderDailyAccomplishments(root, services);
      } catch (error) {
        toast(error?.code === 'permission-denied' ? 'Report save blocked. Check the Work Log add/edit permission and publish firestore.rules.' : error?.message || 'Unable to save the daily accomplishment.', true);
        submitButton.disabled = false;
      }
    });
  };

  panel.querySelector('.add-daily-report')?.addEventListener('click', () => openModal());
}
