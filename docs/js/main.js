'use strict';

const API_BASE_URL = 'http://localhost:3000/api';

// ---------------- API CONNECTION ----------------

async function apiFetch(endpoint, options = {}) {
    const token = localStorage.getItem('groveChargeToken');

    const headers = {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || 'Something went wrong.');
    }

    return result;
}


// ---------------- PAGE CONFIGURATION ----------------

const pages = {
    dashboard: {
        title: 'Dashboard',
        eyebrow: 'NETWORK OVERVIEW',
        heading: 'Welcome back',
        subtitle: 'A simple overview of your charging network.',
        tableTitle: 'Recent reservations',
        tableEyebrow: 'UPCOMING VISITS',
        headers: [
            'RESERVATION ID',
            'CUSTOMER ID',
            'VEHICLE ID',
            'STATION ID',
            'BOOKING DATE',
            'STATUS'
        ],
        stats: [
            ['Stations', 'station'],
            ['Customers', 'customer'],
            ['Reservations', 'reservation'],
            ['Charging sessions', 'session']
        ]
    },

    stations: {
        title: 'Charging Stations',
        eyebrow: 'YOUR NETWORK',
        heading: 'Charging Stations',
        subtitle: 'Find and manage charging locations.'
    },

    customers: {
        title: 'Customers',
        eyebrow: 'PEOPLE',
        heading: 'Customers',
        subtitle: 'Manage customer contact details.',
        tableTitle: 'Customer list',
        tableEyebrow: 'CUSTOMERS',
        headers: ['CUSTOMER ID', 'NAME', 'EMAIL', 'PHONE', 'ADDRESS'],
        fields: [
            ['customer_id', 'Customer ID'],
            ['name', 'Name'],
            ['email', 'Email'],
            ['phone', 'Phone'],
            ['address', 'Address']
        ]
    },

    vehicles: {
        title: 'Vehicles',
        eyebrow: 'REGISTERED VEHICLES',
        heading: 'Vehicles',
        subtitle: 'Manage registered vehicles.',
        tableTitle: 'Vehicle list',
        tableEyebrow: 'VEHICLES',
        headers: [
            'VEHICLE ID',
            'CUSTOMER ID',
            'VEHICLE NUMBER',
            'VEHICLE MODEL',
            'BATTERY CAPACITY'
        ],
        fields: [
            ['vehicle_id', 'Vehicle ID'],
            ['customer_id', 'Customer ID'],
            ['vehicle_number', 'Vehicle Number'],
            ['vehicle_model', 'Vehicle Model'],
            ['battery_capacity', 'Battery Capacity']
        ]
    },

    reservations: {
        title: 'Reservations',
        eyebrow: 'BOOKINGS',
        heading: 'Reservations',
        subtitle: 'Review and manage station bookings.',
        tableTitle: 'Reservation list',
        tableEyebrow: 'RESERVATIONS',
        headers: [
            'RESERVATION ID',
            'CUSTOMER ID',
            'VEHICLE ID',
            'STATION ID',
            'BOOKING DATE',
            'STATUS'
        ],
        fields: [
            ['reservation_id', 'Reservation ID'],
            ['customer_id', 'Customer ID'],
            ['vehicle_id', 'Vehicle ID'],
            ['station_id', 'Station ID'],
            ['reservation_date', 'Reservation Date'],
            ['reservation_status', 'Reservation Status']
        ]
    },

    sessions: {
        title: 'Charging Sessions',
        eyebrow: 'CHARGING ACTIVITY',
        heading: 'Charging Sessions',
        subtitle: 'Review recorded charging sessions.',
        tableTitle: 'Session list',
        tableEyebrow: 'SESSIONS',
        headers: [
            'SESSION ID',
            'RESERVATION ID',
            'START TIME',
            'END TIME',
            'ENERGY CONSUMED',
            'STATUS'
        ],
        fields: [
            ['session_id', 'Session ID'],
            ['reservation_id', 'Reservation ID'],
            ['start_time', 'Start Time'],
            ['end_time', 'End Time'],
            ['energy_consumed', 'Energy Consumed'],
            ['session_status', 'Session Status']
        ]
    },

    payments: {
        title: 'Payments',
        eyebrow: 'PAYMENT RECORDS',
        heading: 'Payments',
        subtitle: 'Review payment records.',
        tableTitle: 'Payment list',
        tableEyebrow: 'PAYMENTS',
        headers: [
            'PAYMENT ID',
            'SESSION ID',
            'AMOUNT',
            'PAYMENT DATE',
            'PAYMENT METHOD',
            'PAYMENT STATUS'
        ],
        fields: [
            ['payment_id', 'Payment ID'],
            ['session_id', 'Session ID'],
            ['amount', 'Amount'],
            ['payment_date', 'Payment Date'],
            ['payment_method', 'Payment Method'],
            ['payment_status', 'Payment Status']
            html += `
`;
        ]
    }
};


// ---------------- GLOBAL VARIABLES ----------------

const statGrid = document.querySelector('#stats-grid');
const pageLinks = [...document.querySelectorAll('[data-page]')];

let stations = [];
let currentSession = null;
let currentPage = 'dashboard';
let currentRecords = {};
let editingRecordId = null;
let toastTimer;


// ---------------- PERMISSIONS ----------------

const allowedPages = {
    admin: Object.keys(pages),

    member: [
        'dashboard',
        'stations',
        'vehicles',
        'reservations',
        'sessions',
        'payments'
    ]
};


// ---------------- HTML HELPERS ----------------

const initials = name =>
    String(name || 'Member')
        .split(' ')
        .map(part => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();


const escapeHtml = value =>
    String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[char]));


const iconSvg = name => {
    const shapes = {
        station: '<path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="9" r="2.2"/>',

        customer: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20v-1.4A5.6 5.6 0 0 1 8.6 13h.8a5.6 5.6 0 0 1 5.6 5.6V20"/>',

        reservation: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',

        session: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',

        search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>',

        add: '<path d="M12 5v14M5 12h14"/>'
    };

    return `<svg viewBox="0 0 24 24" aria-hidden="true">${shapes[name] || shapes.station}</svg>`;
};


// ---------------- RESPONSE HELPERS ----------------

function getRows(result, possibleKeys) {
    if (Array.isArray(result)) return result;

    for (const key of possibleKeys) {
        if (Array.isArray(result?.[key])) {
            return result[key];
        }
    }

    return [];
}


function normalizeRow(row) {
    const normalized = {};

    Object.entries(row).forEach(([key, value]) => {
        normalized[key.toLowerCase()] = value;
    });

    return normalized;
}


function getRecordId(pageKey, record) {
    const idFields = {
        customers: 'customer_id',
        vehicles: 'vehicle_id',
        reservations: 'reservation_id',
        sessions: 'session_id',
        payments: 'payment_id'
    };

    return record[idFields[pageKey]];
}


// ---------------- TOAST MESSAGE ----------------

function showStationToast(message) {
    const toast = document.querySelector('#station-toast');

    toast.textContent = message;
    toast.classList.add('visible');

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove('visible');
    }, 3000);
}
// ---------------- STATION ELEMENTS ----------------

const stationView = document.querySelector('#stations-view');
const stationDialog = document.querySelector('#station-dialog');
const stationSearch = document.querySelector('#station-search');
const cityFilter = document.querySelector('#city-filter');


// ---------------- LOAD STATIONS ----------------

async function loadStations() {
    try {
        const result = await apiFetch('/stations');

        const rows = getRows(result, [
            'stations',
            'data',
            'rows'
        ]);

        stations = rows.map(normalizeRow).map(row => ({
            station_id: row.station_id,
            station_name: row.station_name,
            location: row.location || '',
            city: row.city || ''
        }));

        renderStations();

    } catch (error) {
        console.error('Station loading error:', error);
        showStationToast(error.message || 'Unable to load stations.');
    }
}


// ---------------- DISPLAY STATIONS ----------------

function renderStations() {
    if (!currentSession) return;

    const query = stationSearch.value.trim().toLowerCase();
    const selectedCity = cityFilter.value;

    const visible = stations.filter(station => {
        const matchesSearch = [
            station.station_id,
            station.station_name,
            station.location,
            station.city
        ].some(value =>
            String(value ?? '').toLowerCase().includes(query)
        );

        const matchesCity =
            !selectedCity || station.city === selectedCity;

        return matchesSearch && matchesCity;
    });

    document.querySelector('.station-id-heading').hidden = currentSession.role !== 'admin';
    document.querySelector('#station-total').textContent = stations.length;

    document.querySelector('#station-result-count').textContent =
        `${visible.length} ${visible.length === 1 ? 'station' : 'stations'}`;

    document.querySelector('#stations-body').innerHTML =
        visible.map(station => `
            <tr>
                ${currentSession.role === 'admin' ? `<td><span class="station-id-cell">${escapeHtml(station.station_id)}</span></td>` : ''}

                <td class="station-name">
                    ${escapeHtml(station.station_name)}
                </td>

                <td>${escapeHtml(station.location)}</td>

                <td>${escapeHtml(station.city)}</td>
                <td>${escapeHtml(station.tariff_per_kwh)} / kWh</td>

                <td>
                    ${currentSession.role === 'admin' ? `
                        <div class="row-actions">
                            <button
                                type="button"
                                class="row-action"
                                data-edit="${escapeHtml(station.station_id)}">
                                Edit
                            </button>

                            <button
                                type="button"
                                class="row-action delete-action"
                                data-delete="${escapeHtml(station.station_id)}">
                                Delete
                            </button>
                        </div>
                    ` : ''}
                </td>
            </tr>
        `).join('');

    document.querySelector('#add-station').hidden =
        currentSession.role !== 'admin';

    document.querySelector('#empty-stations').hidden =
        visible.length > 0;

    const cities = [
        ...new Set(stations.map(station => station.city).filter(Boolean))
    ].sort();

    cityFilter.innerHTML =
        '<option value="">All cities</option>' +
        cities.map(city => `
            <option value="${escapeHtml(city)}">
                ${escapeHtml(city)}
            </option>
        `).join('');

    cityFilter.value = selectedCity;
}


// ---------------- STATION FORM ----------------

function openStationForm(station = null) {
    const form = document.querySelector('#station-form');
    form.reset();
    document.querySelector('#station-form-error').hidden = true;
    document.querySelector('#editing-station-id').value = station ? station.station_id : '';
    document.querySelector('#station-dialog-title').textContent = station ? 'Edit station' : 'Add station';
    document.querySelector('#save-station').textContent = station ? 'Save changes' : 'Add station';
    document.querySelector('#station-name').value = station?.station_name || '';
    document.querySelector('#station-location').value = station?.location || '';
    document.querySelector('#station-city').value = station?.city || '';
    document.querySelector('#station-tariff').value = station?.tariff_per_kwh ?? '';
    stationDialog.showModal();
}

// ---------------- STATION SEARCH ----------------

stationSearch.addEventListener('input', renderStations);
cityFilter.addEventListener('change', renderStations);


// ---------------- ADD STATION ----------------

document.querySelector('#add-station').addEventListener('click', () => {
    if (currentSession?.role === 'admin') openStationForm();
});


// ---------------- CLOSE STATION DIALOG ----------------

document.querySelector('#close-station-dialog').addEventListener('click', () => {
    stationDialog.close();
});

document.querySelector('#cancel-station').addEventListener('click', () => {
    stationDialog.close();
});


// ---------------- EDIT AND DELETE STATION ----------------

document.querySelector('#stations-body').addEventListener('click', async event => {
  console.log('Station button clicked:', event.target);
    const editButton = event.target.closest('[data-edit]');
    const deleteButton = event.target.closest('[data-delete]');

    if (editButton) {
        const station = stations.find(item =>
            String(item.station_id) === editButton.dataset.edit
        );

        if (station) openStationForm(station);
        return;
    }

    if (deleteButton) {
        const id = deleteButton.dataset.delete;

        const station = stations.find(item =>
            String(item.station_id) === id
        );

        if (!station) return;

        if (!confirm(`Delete ${station.station_name}?`)) return;

        try {
            await apiFetch(`/stations/${id}`, {
                method: 'DELETE'
            });

            showStationToast('Station deleted successfully.');

            await loadStations();

        } catch (error) {
            console.error(error);
            showStationToast(error.message);
        }
    }
});


// ---------------- SAVE STATION ----------------

document.querySelector('#station-form').addEventListener('submit', async event => {
    event.preventDefault();
    const errorElement = document.querySelector('#station-form-error');
    errorElement.hidden = true;
    const editingId = document.querySelector('#editing-station-id').value;
    const station = {
        station_name: document.querySelector('#station-name').value.trim(),
        location: document.querySelector('#station-location').value.trim(),
        city: document.querySelector('#station-city').value.trim(),
        tariff_per_kwh: Number(document.querySelector('#station-tariff').value)
    };
    if (!station.station_name || !station.location || !station.city || !Number.isFinite(station.tariff_per_kwh) || station.tariff_per_kwh <= 0) {
        errorElement.textContent = 'Complete all station fields and enter a positive tariff.';
        errorElement.hidden = false;
        return;
    }
    try {
        await apiFetch(editingId ? `/stations/${editingId}` : '/stations', {
            method: editingId ? 'PUT' : 'POST',
            body: JSON.stringify(station)
        });
        stationDialog.close();
        showStationToast(editingId ? 'Station updated successfully.' : 'Station added successfully.');
        await loadStations();
    } catch (error) {
        errorElement.textContent = error.message;
        errorElement.hidden = false;
    }
});


// ---------------- LOAD ORACLE RECORDS ----------------

async function loadRecords(pageKey) {
    const endpoints = {
        customers: '/customers',
        vehicles: '/vehicles',
        reservations: '/reservations',
        sessions: '/sessions',
        payments: '/payments'
    };

    const responseKeys = {
        customers: ['customers', 'data', 'rows'],
        vehicles: ['vehicles', 'data', 'rows'],
        reservations: ['reservations', 'data', 'rows'],
        sessions: ['sessions', 'data', 'rows'],
        payments: ['payments', 'data', 'rows']
    };

    if (!endpoints[pageKey]) return;

    try {
        const result = await apiFetch(endpoints[pageKey]);

        const rows = getRows(result, responseKeys[pageKey]);

        currentRecords[pageKey] = rows.map(normalizeRow);

        renderRecords(pageKey);

    } catch (error) {
        console.error(`${pageKey} loading error:`, error);

        currentRecords[pageKey] = [];

        renderRecords(pageKey);

        showStationToast(error.message || `Unable to load ${pageKey}.`);
    }
}
// ---------------- ROLE-AWARE RECORD VIEWS AND FORMS ----------------
function canEditRecords(pageKey) {
    if (currentSession.role === 'admin') return true;
    return ['vehicles', 'reservations'].includes(pageKey);
}

function recordColumns(pageKey) {
    const admin = currentSession.role === 'admin';
    const columns = {
        customers: [['customer_id','Customer ID'],['name','Name'],['email','Email'],['phone','Phone'],['address','Address']],
        vehicles: admin
            ? [['vehicle_id','Vehicle ID'],['customer_id','Customer ID'],['vehicle_number','Vehicle Number'],['vehicle_model','Model'],['battery_capacity','Battery (kWh)']]
            : [['vehicle_number','Vehicle Number'],['vehicle_model','Model'],['battery_capacity','Battery (kWh)']],
        reservations: admin
            ? [['reservation_id','Reservation ID'],['customer_id','Customer ID'],['customer_name','Customer'],['vehicle_id','Vehicle ID'],['vehicle_number','Vehicle'],['station_id','Station ID'],['station_name','Station'],['reservation_date','Date & Time'],['reservation_status','Status']]
            : [['vehicle_number','Vehicle'],['station_name','Station'],['station_location','Location'],['reservation_date','Date & Time'],['reservation_status','Status']],
        sessions: admin
            ? [['session_id','Session ID'],['reservation_id','Reservation ID'],['customer_id','Customer ID'],['customer_name','Customer'],['vehicle_number','Vehicle'],['station_name','Station'],['start_time','Start'],['end_time','End'],['duration_minutes','Duration (min)'],['energy_consumed','Energy (kWh)'],['session_status','Status']]
            : [['vehicle_number','Vehicle'],['station_name','Station'],['start_time','Start'],['end_time','End'],['duration_minutes','Duration (min)'],['energy_consumed','Energy (kWh)'],['session_status','Status']],
        payments: admin
            ? [['payment_id','Payment ID'],['session_id','Session ID'],['customer_id','Customer ID'],['customer_name','Customer'],['energy_consumed','Energy (kWh)'],['tariff_per_kwh','Tariff / kWh'],['amount','Amount'],['payment_date','Payment Date'],['payment_method','Method'],['payment_status','Status']]
            : [['amount','Amount'],['payment_date','Payment Date'],['payment_method','Method'],['payment_status','Status']]
    };
    return columns[pageKey] || [];
}

function displayValue(value) {
    if (value === null || value === undefined || value === '') return '—';
    if (value instanceof Date) return value.toLocaleString();
    return String(value);
}

function renderRecords(pageKey) {
    const page = pages[pageKey];
    const container = document.querySelector('#records-view');
    if (!page || !container) return;
    const searchInput = document.querySelector('#records-search');
    const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
    const data = currentRecords[pageKey] || [];
    const columns = recordColumns(pageKey);
    const canEdit = canEditRecords(pageKey);
    const matches = data.filter(record => Object.values(record).some(value => displayValue(value).toLowerCase().includes(query)));
    container.innerHTML = `
      <div class="records-toolbar">
        <label class="records-search"><span aria-hidden="true">${iconSvg('search')}</span>
          <input id="records-search" type="search" placeholder="Search ${escapeHtml(page.title.toLowerCase())}..." aria-label="Search ${escapeHtml(page.title)}" value="${escapeHtml(query)}">
        </label>
        ${canEdit ? `<button class="add-station-button" id="add-record" type="button">${iconSvg('add')} Add ${escapeHtml(page.title.replace(/s$/, '').toLowerCase())}</button>` : ''}
      </div>
      <section class="panel simple-list-panel">
        <div class="panel-header table-heading"><div><p class="eyebrow">${escapeHtml(page.tableEyebrow)}</p><h2>${escapeHtml(page.tableTitle)}</h2></div><span class="result-count">${matches.length} records</span></div>
        <div class="table-scroll"><table class="simple-table"><thead><tr>${columns.map(([key,label]) => `<th scope="col">${escapeHtml(label)}</th>`).join('')}${canEdit ? '<th scope="col">ACTIONS</th>' : ''}</tr></thead>
        <tbody>${matches.map(record => `<tr>${columns.map(([key]) => `<td>${escapeHtml(displayValue(record[key]))}</td>`).join('')}${canEdit ? `<td><div class="row-actions"><button type="button" class="row-action" data-record-edit="${escapeHtml(getRecordId(pageKey,record))}">Edit</button><button type="button" class="row-action delete-action" data-record-delete="${escapeHtml(getRecordId(pageKey,record))}">${pageKey === 'reservations' ? 'Cancel' : 'Delete'}</button></div></td>` : ''}</tr>`).join('')}</tbody></table></div>
        ${matches.length ? '' : '<p class="empty-stations">No records found yet.</p>'}
      </section>`;
    document.querySelector('#records-search').addEventListener('input', () => renderRecords(pageKey));
    const addButton = document.querySelector('#add-record');
    if (addButton) addButton.addEventListener('click', () => openRecordForm(pageKey));
    container.querySelectorAll('[data-record-edit]').forEach(button => button.addEventListener('click', () => {
        const record = data.find(item => String(getRecordId(pageKey,item)) === button.dataset.recordEdit);
        if (record) openRecordForm(pageKey, record);
    }));
    container.querySelectorAll('[data-record-delete]').forEach(button => button.addEventListener('click', async () => {
        const id = button.dataset.recordDelete;
        const action = pageKey === 'reservations' ? 'cancel this reservation' : 'delete this record';
        if (!confirm(`Are you sure you want to ${action}?`)) return;
        try { await apiFetch(`/${pageKey}/${id}`, { method: 'DELETE' }); showStationToast(pageKey === 'reservations' ? 'Reservation cancelled.' : 'Record deleted.'); await loadRecords(pageKey); }
        catch (error) { showStationToast(error.message); }
    }));
}

function inputValue(record, key) {
    const value = record?.[key];
    if (!value) return '';
    if (value instanceof Date) {
        const d = new Date(value.getTime() - value.getTimezoneOffset() * 60000);
        return d.toISOString().slice(0,16);
    }
    return String(value).replace(' ', 'T').slice(0,16);
}

function selectField(name, label, options, selected, required = true) {
    return `<label>${escapeHtml(label)}<select name="${escapeHtml(name)}" ${required ? 'required' : ''}><option value="">Select ${escapeHtml(label.toLowerCase())}</option>${options.map(o => `<option value="${escapeHtml(o.value)}" ${String(o.value) === String(selected ?? '') ? 'selected' : ''}>${escapeHtml(o.label)}</option>`).join('')}</select></label>`;
}

async function openRecordForm(pageKey, record = null) {
    const page = pages[pageKey];
    editingRecordId = record ? getRecordId(pageKey, record) : null;
    const formFields = document.querySelector('#record-fields');
    document.querySelector('#record-dialog-title').textContent = `${record ? 'Edit' : 'Add'} ${page.title.replace(/s$/, '').toLowerCase()}`;
    document.querySelector('#save-record').textContent = record ? 'Save changes' : 'Add record';
    document.querySelector('#record-form-error').hidden = true;
    let html = '';
    const admin = currentSession.role === 'admin';

    if (pageKey === 'vehicles') {
        if (admin) {
            if (!currentRecords.customers) { const cr = await apiFetch('/customers'); currentRecords.customers = getRows(cr,['customers']).map(normalizeRow); }
            html += selectField('customer_id','Customer', (currentRecords.customers || []).map(c => ({value:c.customer_id,label:`${c.name} (ID ${c.customer_id})`})), record?.customer_id);
        }
        html += `<label>Vehicle Number<input name="vehicle_number" required maxlength="20" value="${escapeHtml(record?.vehicle_number || '')}" placeholder="e.g. MH12AB1234"></label>
          <label>Vehicle Model<input name="vehicle_model" maxlength="100" value="${escapeHtml(record?.vehicle_model || '')}" placeholder="Vehicle model"></label>
          <label>Battery Capacity (kWh)<input name="battery_capacity" type="number" min="0.1" step="0.1" value="${escapeHtml(record?.battery_capacity ?? '')}"></label>`;
    } else if (pageKey === 'reservations') {
        let vehicles = currentRecords.vehicles;
        if (!vehicles) {
            const vr = await apiFetch('/vehicles'); vehicles = getRows(vr,['vehicles']).map(normalizeRow); currentRecords.vehicles = vehicles;
        }
        if (!stations.length) await loadStations();
        const earliestSlotDate = new Date();
        earliestSlotDate.setMinutes(0, 0, 0);
        earliestSlotDate.setHours(earliestSlotDate.getHours() + 1);
        const earliestSlot = new Date(earliestSlotDate.getTime() - earliestSlotDate.getTimezoneOffset() * 60000).toISOString().slice(0,16);
        if (admin) {
            if (!currentRecords.customers) { const cr = await apiFetch('/customers'); currentRecords.customers = getRows(cr,['customers']).map(normalizeRow); }
            html += selectField('customer_id','Customer', (currentRecords.customers || []).map(c=>({value:c.customer_id,label:`${c.name} (ID ${c.customer_id})`})), record?.customer_id);
        }
        html += selectField('vehicle_id','Vehicle', vehicles.map(v=>({value:v.vehicle_id,label:`${v.vehicle_number} — ${v.vehicle_model || 'Vehicle'}${admin ? ` (Customer ${v.customer_id})` : ''}`})), record?.vehicle_id);
        html += selectField('station_id','Charging station', stations.map(st=>({value:st.station_id,label:`${st.station_name} — ${st.location}, ${st.city}`})), record?.station_id);
        html += `
    <label>Reservation Date
        <input
            name="reservation_date"
            type="date"
            required
            value="${escapeHtml(inputValue(record, 'reservation_date'))}"
            min="${record ? '' : new Date().toISOString().slice(0, 10)}"
        >
    </label>

    <label>Start Time
        <select name="start_time" required>
            <option value="">Select start time</option>
            ${Array.from({ length: 24 }, (_, hour) => {
                const time = `${String(hour).padStart(2, '0')}:00`;
                return `<option value="${time}">${time}</option>`;
            }).join('')}
        </select>
    </label>

    <label>End Time
        <input name="end_time" type="time" readonly required>
    </label>
`;
        if (admin) html += selectField('reservation_status','Status',['PENDING','CONFIRMED','COMPLETED','CANCELLED'].map(x=>({value:x,label:x})),record?.reservation_status || 'PENDING');
        else if (record) html += `<p class="form-hint">Reservation status: ${escapeHtml(record.reservation_status)} (managed by admin)</p>`;
    } else if (pageKey === 'customers') {
        html += `<label>Name<input name="name" required maxlength="100" value="${escapeHtml(record?.name || '')}"></label><label>Email<input name="email" type="email" maxlength="100" value="${escapeHtml(record?.email || '')}"></label><label>Phone<input name="phone" maxlength="15" value="${escapeHtml(record?.phone || '')}"></label><label>Address<textarea name="address" maxlength="200">${escapeHtml(record?.address || '')}</textarea></label>`;
    } else if (pageKey === 'sessions') {
        const rr = await apiFetch('/reservations');
        const reservations = getRows(rr,['reservations']).map(normalizeRow);
        html += selectField('reservation_id','Reservation',reservations.map(r=>({value:r.reservation_id,label:`#${r.reservation_id} — ${r.customer_name || 'Customer'} / ${r.vehicle_number || ''} / ${r.station_name || ''}`})),record?.reservation_id);
        html += `<label>Start time<input name="start_time" type="datetime-local" required value="${escapeHtml(inputValue(record,'start_time'))}"></label><label>End time<input name="end_time" type="datetime-local" value="${escapeHtml(inputValue(record,'end_time'))}"></label><label>Energy consumed (kWh)<input name="energy_consumed" type="number" min="0" step="0.01" value="${escapeHtml(record?.energy_consumed ?? 0)}"></label>`;
        html += selectField('session_status','Session status',['IN_PROGRESS','COMPLETED','CANCELLED'].map(x=>({value:x,label:x})),record?.session_status || 'IN_PROGRESS');
    } else if (pageKey === 'payments') {
        const sr = await apiFetch('/sessions');
        const sessions = getRows(sr,['sessions']).map(normalizeRow);
        html += selectField('session_id','Charging session',sessions.map(x=>({value:x.session_id,label:`Session #${x.session_id} — ${x.customer_name || ''} / ${x.vehicle_number || ''}`})),record?.session_id);
        html += selectField('payment_method','Payment method',['UPI','CARD','NET_BANKING','CASH'].map(x=>({value:x,label:x.replace('_',' ')})),record?.payment_method || 'UPI');
        html += selectField('payment_status','Payment status',['PENDING','SUCCESS','FAILED'].map(x=>({value:x,label:x})),record?.payment_status || 'PENDING');
        html += '<p class="form-hint">Payment amount is calculated automatically from energy consumed × station tariff.</p>';
    }
    formFields.innerHTML = html;
    if (pageKey === 'reservations' && admin) {
        const customerSelect = formFields.querySelector('[name="customer_id"]');
        const vehicleSelect = formFields.querySelector('[name="vehicle_id"]');
        const allVehicles = currentRecords.vehicles || [];
        const updateVehicleOptions = (customerId, selectedVehicle = '') => {
            const list = allVehicles.filter(v => String(v.customer_id) === String(customerId));
            vehicleSelect.innerHTML = '<option value="">Select vehicle</option>' + list.map(v => `<option value="${escapeHtml(v.vehicle_id)}" ${String(v.vehicle_id) === String(selectedVehicle) ? 'selected' : ''}>${escapeHtml(v.vehicle_number)} — ${escapeHtml(v.vehicle_model || 'Vehicle')}</option>`).join('');
        };
        updateVehicleOptions(record?.customer_id || '', record?.vehicle_id || '');
        customerSelect.addEventListener('change', () => updateVehicleOptions(customerSelect.value));
    }
    if (pageKey === 'reservations') {
    const startTime = formFields.querySelector('[name="start_time"]');
    const endTime = formFields.querySelector('[name="end_time"]');

    if (startTime && endTime) {
        const updateEndTime = () => {
            if (!startTime.value) {
                endTime.value = '';
                return;
            }

            const [hours, minutes] = startTime.value.split(':').map(Number);
            const end = new Date(2000, 0, 1, hours + 1, minutes);

            endTime.value =
                `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`;
        };

        startTime.addEventListener('change', updateEndTime);

        if (!endTime.value && startTime.value) {
            updateEndTime();
        }
    }
}
    document.querySelector('#record-dialog').showModal();
}

document.querySelector('#record-form').addEventListener('submit', async event => {
    event.preventDefault();
    const pageKey = currentPage;
    const errorElement = document.querySelector('#record-form-error');
    errorElement.hidden = true;
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    console.log('RESERVATION FORM VALUES:', values);
    Object.keys(values).forEach(key => { if (typeof values[key] === 'string') values[key] = values[key].trim(); });
    if (pageKey === 'vehicles' && values.battery_capacity !== '') values.battery_capacity = Number(values.battery_capacity);
    if (pageKey === 'reservations' && currentSession.role === 'member') delete values.customer_id;
    if (pageKey === 'reservations' && currentSession.role === 'member' && editingRecordId !== null) delete values.reservation_status;
    if (pageKey === 'sessions') values.energy_consumed = Number(values.energy_consumed || 0);
    const endpoint = editingRecordId !== null ? `/${pageKey}/${editingRecordId}` : `/${pageKey}`;
    try {
        await apiFetch(endpoint, { method: editingRecordId !== null ? 'PUT' : 'POST', body: JSON.stringify(values) });
        document.querySelector('#record-dialog').close();
        showStationToast(editingRecordId !== null ? 'Record updated successfully.' : 'Record added successfully.');
        editingRecordId = null;
        await loadRecords(pageKey);
    } catch (error) { errorElement.textContent = error.message; errorElement.hidden = false; }
});

// ---------------- RECORD DIALOG EVENTS ----------------
document.querySelector('#close-record-dialog').addEventListener('click', () => document.querySelector('#record-dialog').close());
document.querySelector('#cancel-record').addEventListener('click', () => document.querySelector('#record-dialog').close());


// ---------------- DASHBOARD ----------------

async function loadDashboard() {
    const isMember = currentSession.role === 'member';
    const requests = [loadStations(), loadRecords('reservations'), loadRecords('sessions')];
    if (!isMember) requests.push(loadRecords('customers'));
    else requests.push(loadRecords('vehicles'));
    await Promise.all(requests);

    const stats = isMember
        ? [['Stations', stations.length], ['My vehicles', (currentRecords.vehicles || []).length], ['My reservations', (currentRecords.reservations || []).length], ['My sessions', (currentRecords.sessions || []).length]]
        : [['Stations', stations.length], ['Customers', (currentRecords.customers || []).length], ['Reservations', (currentRecords.reservations || []).length], ['Charging sessions', (currentRecords.sessions || []).length]];
    statGrid.innerHTML = stats.map(([label, count], index) => `
        <article class="stat-card"><div class="stat-top"><span>${escapeHtml(label)}</span><span class="stat-icon">${iconSvg(['station','customer','reservation','session'][index])}</span></div><div class="stat-value">${count}</div></article>
    `).join('');

    const reservations = currentRecords.reservations || [];
    document.querySelector('#table-title').textContent = isMember ? 'My recent reservations' : 'Recent reservations';
    document.querySelector('#table-eyebrow').textContent = 'UPCOMING VISITS';
    document.querySelector('#view-all').href = '#reservations';
    document.querySelector('#view-all').textContent = 'View reservations';
    const cols = isMember
    ? [
        ['vehicle_number', 'VEHICLE'],
        ['station_name', 'STATION'],
        ['station_location', 'LOCATION'],
        ['reservation_date', 'DATE'],
        ['start_time', 'START TIME'],
        ['end_time', 'END TIME'],
        ['reservation_status', 'STATUS']
    ]
    : [
        ['reservation_id', 'RESERVATION ID'],
        ['customer_id', 'CUSTOMER ID'],
        ['vehicle_id', 'VEHICLE ID'],
        ['station_id', 'STATION ID'],
        ['reservation_date', 'BOOKING DATE'],
        ['start_time', 'START TIME'],
        ['end_time', 'END TIME'],
        ['reservation_status', 'STATUS']
    ];

document.querySelector('#table-head').innerHTML =
    cols.map(([, label]) => `<th scope="col">${label}</th>`).join('');
    document.querySelector('#table-body').innerHTML = reservations.slice(0,3).map(record => `<tr>${cols.map(([key]) => `<td>${escapeHtml(displayValue(record[key]))}</td>`).join('')}</tr>`).join('');
    document.querySelector('#table-count').textContent = `Showing ${Math.min(3,reservations.length)} reservations`;
}
// ---------------- PAGE DISPLAY ----------------

function renderPage(pageKey) {
    if (!currentSession) return;

    if (!pages[pageKey]) {
        pageKey = 'dashboard';
    }

    if (!allowedPages[currentSession.role].includes(pageKey)) {
        pageKey = 'dashboard';
        showStationToast('You are not authorized to access that page.');
    }

    currentPage = pageKey;

    const page = pages[pageKey];

    const isDashboard = pageKey === 'dashboard';
    const isStations = pageKey === 'stations';

    stationView.hidden = !isStations;

    document.querySelector('#records-view').hidden =
        isDashboard || isStations;

    document.querySelector('#quick-actions').hidden = !isDashboard;

    document.querySelector('#stats-grid').hidden = !isDashboard;

    document.querySelector('.table-panel').hidden =
        isStations || !isDashboard;

    document.title = `${page.title} - Grove Charge`;

    document.querySelector('#topbar-title').textContent = page.title;
    document.querySelector('#page-eyebrow').textContent = page.eyebrow;
    document.querySelector('#page-title').textContent = page.heading;
    document.querySelector('#page-subtitle').textContent = page.subtitle;

    // Load live data from the backend.
    if (isStations) {
        loadStations();
    }

    if (isDashboard) {
        loadDashboard();
    }

    if (!isStations && !isDashboard) {
        loadRecords(pageKey);
    }

    // Navigation active state.
    pageLinks.forEach(link => {
        link.classList.toggle(
            'active',
            link.dataset.page === pageKey
        );
    });

    // Hide customer navigation from members.
    document.querySelectorAll(
        '.primary-nav [data-page="customers"]'
    ).forEach(link => {
        link.hidden = currentSession.role !== 'admin';
    });

    const customerQuickAction =
        document.querySelector('#quick-actions [data-page="customers"]');

    if (customerQuickAction) {
        customerQuickAction.hidden =
            currentSession.role !== 'admin';
    }

    // Profile details.
    document.querySelector('#profile-name').textContent =
        currentSession.name;

    document.querySelector('#profile-role').textContent =
        currentSession.role === 'admin' ? 'Admin' : 'Member';

    document.querySelector('#profile-avatar').textContent =
        currentSession.role === 'admin'
            ? 'AD'
            : initials(currentSession.name);

    if (location.hash !== `#${pageKey}`) {
        history.replaceState(null, '', `#${pageKey}`);
    }
}


// ---------------- NAVIGATION EVENTS ----------------

pageLinks.forEach(link => {
    link.addEventListener('click', event => {
        event.preventDefault();

        renderPage(link.dataset.page);

        document.body.classList.remove('menu-open');

        document.querySelector('#menu-toggle')
            .setAttribute('aria-expanded', 'false');
    });
});


document.querySelector('#menu-toggle').addEventListener('click', event => {
    const open = document.body.classList.toggle('menu-open');

    event.currentTarget.setAttribute(
        'aria-expanded',
        String(open)
    );
});


// ---------------- DATE ----------------

window.addEventListener('hashchange', () => {
    if (currentSession) {
        renderPage(location.hash.slice(1));
    }
});

const today = new Intl.DateTimeFormat('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
}).format(new Date());

document.querySelector('#today-label').textContent = today;


// ---------------- AUTHENTICATION ----------------

let selectedLoginRole = 'admin';


function showAuthError(element, message) {
    element.textContent = message;
    element.hidden = false;
}


function showLoginPanel(role = selectedLoginRole) {
    selectedLoginRole = role;

    document.querySelector('#login-panel').hidden = false;
    document.querySelector('#registration-panel').hidden = true;
    document.querySelector('#forgot-panel').hidden = true;

    document.querySelector('#admin-login-panel').hidden =
        role !== 'admin';

    document.querySelector('#member-login-panel').hidden =
        role !== 'member';

    document.querySelector('#admin-tab').classList.toggle(
        'active',
        role === 'admin'
    );

    document.querySelector('#member-tab').classList.toggle(
        'active',
        role === 'member'
    );

    document.querySelector('#admin-tab').setAttribute(
        'aria-selected',
        String(role === 'admin')
    );

    document.querySelector('#member-tab').setAttribute(
        'aria-selected',
        String(role === 'member')
    );
}


// ---------------- PASSWORD VISIBILITY ----------------

document.querySelectorAll('[data-toggle-password]').forEach(button => {
    button.addEventListener('click', () => {
        const input = button.closest('.password-wrap')
            .querySelector('input');

        input.type =
            input.type === 'password' ? 'text' : 'password';

        button.textContent =
            input.type === 'password' ? 'Show' : 'Hide';
    });
});


// ---------------- LOGIN TABS ----------------

document.querySelector('#admin-tab').addEventListener('click', () => {
    showLoginPanel('admin');
});

document.querySelector('#member-tab').addEventListener('click', () => {
    showLoginPanel('member');
});


// ---------------- REGISTRATION PANEL ----------------

document.querySelector('#show-registration').addEventListener('click', () => {
    document.querySelector('#login-panel').hidden = true;
    document.querySelector('#registration-panel').hidden = false;
});

document.querySelector('#show-login').addEventListener('click', () => {
    showLoginPanel('member');
});

document.querySelector('#back-to-login').addEventListener('click', () => {
    showLoginPanel();
});


// ---------------- FORGOT PASSWORD PANEL ----------------

document.querySelectorAll('.forgot-link').forEach(link => {
    link.addEventListener('click', event => {
        event.preventDefault();

        document.querySelector('#login-panel').hidden = true;
        document.querySelector('#forgot-panel').hidden = false;
    });
});


// ---------------- LOGIN ----------------

document.querySelectorAll('.login-form').forEach(form => {
    form.addEventListener('submit', async event => {
        event.preventDefault();

        const errorElement = form.querySelector('.login-error');
        errorElement.hidden = true;

        if (!form.reportValidity()) return;

        const email = form.elements.email.value.trim();
        const password = form.elements.password.value;

        try {
            const response = await fetch(`${API_BASE_URL}/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    email,
                    password,
                    role: selectedLoginRole
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || 'Login failed.');
            }

            if (!result.token || !result.user) {
                throw new Error('Invalid login response from server.');
            }

            const returnedRole =
                String(result.user.role || '').toLowerCase();

            if (returnedRole !== selectedLoginRole) {
                throw new Error(
                    'This account does not belong to the selected login portal.'
                );
            }

            localStorage.setItem(
                'groveChargeToken',
                result.token
            );

            currentSession = {
                userId: result.user.userId,
                customerId: result.user.customerId,
                name: result.user.name || result.user.email,
                role: returnedRole
            };

            document.querySelector('#auth-screen').hidden = true;
            document.querySelector('#app-shell').hidden = false;

            form.reset();

            renderPage('dashboard');

        } catch (error) {
            showAuthError(
                errorElement,
                error.message || 'Unable to connect to the server.'
            );
        }
    });
});


// ---------------- MEMBER REGISTRATION ----------------

document.querySelector('#registration-form').addEventListener(
    'submit',
    async event => {
        event.preventDefault();

        const form = event.currentTarget;

        const errorElement =
            document.querySelector('.registration-error');

        errorElement.hidden = true;

        if (!form.reportValidity()) return;

        const values = Object.fromEntries(
            new FormData(form).entries()
        );

        if (values.password !== values.confirm_password) {
            showAuthError(
                errorElement,
                'Passwords do not match.'
            );
            return;
        }

        try {
            const response = await fetch(
                `${API_BASE_URL}/auth/register`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(values)
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || 'Registration failed.'
                );
            }

            form.reset();

            showLoginPanel('member');

            alert(
                'Registration successful. You can now sign in.'
            );

        } catch (error) {
            showAuthError(
                errorElement,
                error.message || 'Unable to connect to the server.'
            );
        }
    }
);


// ---------------- FORGOT PASSWORD ----------------

document.querySelector('#forgot-form').addEventListener(
    'submit',
    event => {
        event.preventDefault();

        const errorElement =
            document.querySelector('.forgot-error');

        errorElement.textContent =
            'Password recovery is not connected to the backend yet.';

        errorElement.hidden = false;
    }
);


// ---------------- SIGN OUT ----------------

document.querySelector('#sign-out').addEventListener('click', () => {
    currentSession = null;

    localStorage.removeItem('groveChargeToken');

    currentRecords = {};
    stations = [];

    document.querySelector('#app-shell').hidden = true;
    document.querySelector('#auth-screen').hidden = false;

    document.querySelectorAll(
        '.login-form input[type="password"]'
    ).forEach(input => {
        input.value = '';
    });

    document.querySelector('#registration-form').reset();
    document.querySelector('#forgot-form').reset();

    history.replaceState(
        null,
        '',
        `${location.pathname}${location.search}`
    );

    showLoginPanel('admin');
});


// ---------------- INITIAL STATE ----------------

showLoginPanel('admin');