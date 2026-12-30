'use strict';

const P = window.PrintDesk;
const $ = id => document.getElementById(id);
const key = 'printdesk-jobs-v1';

let records = [];

// Show messages
function message(text, error = false) {
  $('message').textContent = text;
  $('message').classList.toggle('error', error);
}

// Load saved jobs, including older V1 records
try {
  const saved = JSON.parse(localStorage.getItem(key) || '[]');

  if (!Array.isArray(saved)) {
    throw Error('Invalid storage');
  }

  records = saved;
} catch {
  message('Saved jobs could not be loaded.', true);
}

// Save jobs
function save(next) {
  try {
    localStorage.setItem(key, JSON.stringify(next));
    records = next;
    return true;
  } catch {
    message('Could not save jobs in this browser.', true);
    return false;
  }
}

// Populate document categories
P.categories.forEach(category => {
  const option = document.createElement('option');
  option.value = category;
  option.textContent = category;
  $('category').append(option);
});

// Create table cells
function cell(row, text) {
  const td = document.createElement('td');
  td.textContent = String(text ?? '');
  row.append(td);
  return td;
}

// Calculate live printing charge
function updatePrice() {
  const pages = $('pages-input').value;
  const mode = $('print-mode').value;
  const preview = $('price-preview');

  if (!pages || !mode) {
    preview.textContent = 'Estimated Charge: INR 0';
    return;
  }

  try {
    const charge = P.calculateCharge(pages, mode);
    preview.textContent = `Estimated Charge: INR ${charge}`;
  } catch {
    preview.textContent = 'Enter valid pages and printing mode.';
  }
}

// Display dashboard and records
function render() {
  const summary = P.totals(records);

  for (const k of Object.keys(summary)) {
    $(k).textContent = summary[k];
  }

  const visible = P.filter(records, $('filter').value)
    .slice()
    .reverse();

  $('records').replaceChildren();
  $('empty').hidden = visible.length !== 0;

  for (const r of visible) {
    const row = document.createElement('tr');
    const pricing = P.getPricing(r);

    cell(row, r.job);
    cell(row, r.category);
    cell(row, r.pages);

    // V2 printing details
    cell(row, pricing.printMode);
    cell(row, pricing.display);

    // Status
    const status = cell(row, '');
    const badge = document.createElement('span');

    badge.className = 'status ' + r.status;
    badge.textContent =
      r.status === 'pending' ? 'Pending' : 'Completed';

    status.append(badge);

    // Complete print job
    const action = cell(row, '');

    if (r.status === 'pending') {
      const button = document.createElement('button');

      button.type = 'button';
      button.className = 'resolve';
      button.textContent = 'Mark completed';

      button.setAttribute(
        'aria-label',
        'Mark ' + r.job + ' completed'
      );

      button.addEventListener('click', () => {
        try {
          const next = P.complete(records, r.id);

          if (save(next)) {
            message('Print job marked completed.');
            render();
          }
        } catch (e) {
          message(e.message, true);
        }
      });

      action.append(button);
    } else {
      action.textContent = '—';
    }

    $('records').append(row);
  }
}

// Generate unique ID
function uniqueId() {
  return globalThis.crypto?.randomUUID?.()
    || Date.now().toString(36)
    + '-'
    + Math.random().toString(36).slice(2);
}

// Register new print job
$('job-form').addEventListener('submit', event => {
  event.preventDefault();

  try {
    const input = {
      job: $('job').value,
      category: $('category').value,
      pages: $('pages-input').value,
      printMode: $('print-mode').value
    };

    const next = P.register(
      records,
      input,
      uniqueId()
    );

    if (save(next)) {
      event.target.reset();
      updatePrice();

      message('Print job registered successfully.');
      render();
    }
  } catch (e) {
    message(e.message, true);
  }
});

// Live pricing events
$('pages-input').addEventListener('input', updatePrice);
$('pages-input').addEventListener('change', updatePrice);

$('print-mode').addEventListener('change', updatePrice);
$('print-mode').addEventListener('input', updatePrice);

// Filtering
$('filter').addEventListener('change', render);

// Application version
fetch('version.json', { cache: 'no-store' })
  .then(response => {
    if (!response.ok) {
      throw Error('Version unavailable');
    }

    return response.json();
  })
  .then(v => {
    $('version').textContent =
      String(v.version || 'Unknown') +
      ' / ' +
      String(v.commit || '').slice(0, 12);
  })
  .catch(() => {
    $('version').textContent = 'Version unavailable';
  });

// Initialize
updatePrice();
render();