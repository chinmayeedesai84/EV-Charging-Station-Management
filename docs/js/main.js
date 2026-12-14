'use strict';

const pages = {
  dashboard:{title:'Dashboard',eyebrow:'NETWORK OVERVIEW',heading:'Welcome back, Alex',subtitle:'A simple overview of your charging network.',tableTitle:'Recent reservations',tableEyebrow:'UPCOMING VISITS',headers:['RESERVATION ID','CUSTOMER','VEHICLE','STATION','BOOKING DATE','STATUS'],dataKey:null,stats:[['Stations','3','station'],['Customers','4','customer'],['Reservations','3','reservation'],['Charging sessions','2','session']]},
  stations:{title:'Charging Stations',eyebrow:'YOUR NETWORK',heading:'Charging Stations',subtitle:'Find and manage charging locations.',tableTitle:'',headers:[],dataKey:'stations'},
  customers:{title:'Customers',eyebrow:'PEOPLE',heading:'Customers',subtitle:'Manage customer contact details.',tableTitle:'Customer list',tableEyebrow:'CUSTOMERS',headers:['CUSTOMER ID','NAME','EMAIL','PHONE'],dataKey:'customers',fields:[['customer_id','Customer ID'],['name','Name'],['email','Email'],['phone','Phone']]},
  vehicles:{title:'Vehicles',eyebrow:'REGISTERED VEHICLES',heading:'Vehicles',subtitle:'Manage vehicles registered with your network.',tableTitle:'Vehicle list',tableEyebrow:'VEHICLES',headers:['VEHICLE ID','CUSTOMER ID','VEHICLE NUMBER','VEHICLE MODEL','BATTERY CAPACITY'],dataKey:'vehicles',fields:[['vehicle_id','Vehicle ID'],['customer_id','Customer ID'],['vehicle_number','Vehicle number'],['vehicle_model','Vehicle model'],['battery_capacity','Battery capacity']]},
  reservations:{title:'Reservations',eyebrow:'BOOKINGS',heading:'Reservations',subtitle:'Review and add station bookings.',tableTitle:'Reservation list',tableEyebrow:'RESERVATIONS',headers:['RESERVATION ID','CUSTOMER','VEHICLE','STATION','BOOKING DATE','BOOKING STATUS'],dataKey:'reservations',fields:[['reservation_id','Reservation ID'],['customer','Customer'],['vehicle','Vehicle'],['station','Station'],['booking_date','Booking date'],['booking_status','Booking status']]},
  sessions:{title:'Charging Sessions',eyebrow:'CHARGING ACTIVITY',heading:'Charging Sessions',subtitle:'Review recorded charging sessions.',tableTitle:'Session list',tableEyebrow:'SESSIONS',headers:['SESSION ID','CUSTOMER ID','VEHICLE ID','STATION ID','SESSION DURATION','ENERGY CONSUMED'],dataKey:'sessions'},
  payments:{title:'Payments',eyebrow:'PAYMENT RECORDS',heading:'Payments',subtitle:'Review payment records.',tableTitle:'Payment list',tableEyebrow:'PAYMENTS',headers:['PAYMENT ID','SESSION ID','AMOUNT','PAYMENT DATE','PAYMENT METHOD','PAYMENT STATUS'],dataKey:'payments'}
};

const statGrid = document.querySelector('#stats-grid');
const pageLinks = [...document.querySelectorAll('[data-page]')];
const initials = name => name.split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase();
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const iconSvg = name => {
  const shapes = {
    station:'<path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="9" r="2.2"/>',
    customer:'<circle cx="9" cy="8" r="3.5"/><path d="M3 20v-1.4A5.6 5.6 0 0 1 8.6 13h.8a5.6 5.6 0 0 1 5.6 5.6V20"/>',
    reservation:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    session:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    search:'<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>',
    add:'<path d="M12 5v14M5 12h14"/>'
  };
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${shapes[name] || shapes.station}</svg>`;
};

let stations = [
  {station_id:'EV001',station_name:'Kolhapur EV Hub',location:'Rankala Road',city:'Kolhapur'},
  {station_id:'EV002',station_name:'Green Charge Point',location:'FC Road',city:'Pune'},
  {station_id:'EV003',station_name:'City EV Station',location:'Andheri',city:'Mumbai'}
];
const records = {
  customers:[{customer_id:'CU001',name:'Olivia Chen',email:'olivia.chen@example.com',phone:'555-0101'},{customer_id:'CU002',name:'Noah Williams',email:'noah.w@example.com',phone:'555-0102'},{customer_id:'CU003',name:'Mia Patel',email:'mia.patel@example.com',phone:'555-0103'},{customer_id:'CU004',name:'Ethan Brooks',email:'ethan.b@example.com',phone:'555-0104'}],
  vehicles:[{vehicle_id:'VH001',customer_id:'CU001',vehicle_number:'MH09AB1234',vehicle_model:'Tata Nexon EV',battery_capacity:'40 kWh'},{vehicle_id:'VH002',customer_id:'CU002',vehicle_number:'MH12CD5678',vehicle_model:'MG ZS EV',battery_capacity:'50 kWh'}],
  reservations:[{reservation_id:'RS001',customer:'Olivia Chen',vehicle:'MH09AB1234',station:'EV001',booking_date:'2026-12-14 10:30',booking_status:'Confirmed'},{reservation_id:'RS002',customer:'Noah Williams',vehicle:'MH12CD5678',station:'EV002',booking_date:'2026-12-14 11:00',booking_status:'Confirmed'},{reservation_id:'RS003',customer:'Mia Patel',vehicle:'EV-2046',station:'EV003',booking_date:'2026-12-15 09:00',booking_status:'Pending'}],
  sessions:[{session_id:'SS001',customer_id:'CU001',vehicle_id:'VH001',station_id:'EV001',session_duration:'42 min',energy_consumed:'32.4 kWh'},{session_id:'SS002',customer_id:'CU002',vehicle_id:'VH002',station_id:'EV002',session_duration:'31 min',energy_consumed:'18.7 kWh'}],
  payments:[{payment_id:'PY001',session_id:'SS001',amount:'12.48',payment_date:'2026-12-13',payment_method:'Card',payment_status:'Paid'},{payment_id:'PY002',session_id:'SS002',amount:'8.76',payment_date:'2026-12-13',payment_method:'UPI',payment_status:'Pending'}]
};
let editingRecordIndex = -1;
let currentSession = null;
const allowedPages = {admin:Object.keys(pages),member:['dashboard','stations','vehicles','reservations','sessions','payments']};
const stationView = document.querySelector('#stations-view');
const stationDialog = document.querySelector('#station-dialog');
const stationSearch = document.querySelector('#station-search');
const cityFilter = document.querySelector('#city-filter');
let toastTimer;

function renderStations() {
  const query = stationSearch.value.trim().toLocaleLowerCase();
  const city = cityFilter.value;
  const visible = stations.filter(station => [station.station_id,station.station_name,station.location,station.city].some(value => value.toLocaleLowerCase().includes(query)) && (!city || station.city === city));
  document.querySelector('#station-total').textContent = stations.length;
  document.querySelector('#station-result-count').textContent = `${visible.length} ${visible.length === 1 ? 'station' : 'stations'}`;
  document.querySelector('#stations-body').innerHTML = visible.map(station => `<tr><td><span class="station-id-cell">${escapeHtml(station.station_id)}</span></td><td class="station-name">${escapeHtml(station.station_name)}</td><td>${escapeHtml(station.location)}</td><td>${escapeHtml(station.city)}</td><td>${currentSession.role === 'admin' ? `<div class="row-actions"><button type="button" class="row-action" data-edit="${escapeHtml(station.station_id)}" aria-label="Edit ${escapeHtml(station.station_name)}">Edit</button><button type="button" class="row-action delete-action" data-delete="${escapeHtml(station.station_id)}" aria-label="Delete ${escapeHtml(station.station_name)}">Delete</button></div>` : ''}</td></tr>`).join('');
  document.querySelector('#add-station').hidden = currentSession.role !== 'admin';
  document.querySelector('#empty-stations').hidden = visible.length > 0;
  const selectedCity = cityFilter.value;
  cityFilter.innerHTML = '<option value="">All cities</option>' + [...new Set(stations.map(station => station.city))].sort((a,b) => a.localeCompare(b)).map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
  cityFilter.value = selectedCity;
}
function showStationToast(message) {
  const toast = document.querySelector('#station-toast');
  toast.textContent = message; toast.classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('visible'), 3000);
}
function openStationForm(station) {
  const form = document.querySelector('#station-form'); form.reset();
  document.querySelector('#station-form-error').hidden = true;
  document.querySelector('#editing-station-id').value = station ? station.station_id : '';
  document.querySelector('#station-dialog-title').textContent = station ? 'Edit station' : 'Add station';
  document.querySelector('#save-station').textContent = station ? 'Save changes' : 'Add station';
  for (const field of ['station_id','station_name','location','city']) document.querySelector(`#${field.replace('_','-')}`).value = station ? station[field] : '';
  stationDialog.showModal();
}

function getVisibleRecords(pageKey) {
  const data = records[pageKey] || [];
  if (currentSession.role === 'admin') return data.map((record,index) => ({record,index}));
  const ownSessions = new Set(records.sessions.filter(item => item.customer_id === currentSession.userId).map(item => item.session_id));
  return data.map((record,index) => ({record,index})).filter(({record}) => {
    if (pageKey === 'vehicles') return record.customer_id === currentSession.userId;
    if (pageKey === 'reservations') return record.customer === currentSession.name;
    if (pageKey === 'sessions') return record.customer_id === currentSession.userId;
    if (pageKey === 'payments') return ownSessions.has(record.session_id);
    return false;
  });
}
function renderRecords(pageKey) {
  const page = pages[pageKey], query = document.querySelector('#records-search').value.trim().toLocaleLowerCase();
  const canEdit = Boolean(page.fields);
  const matches = getVisibleRecords(pageKey).filter(({record}) => Object.values(record).some(value => String(value).toLocaleLowerCase().includes(query)));
  document.querySelector('#records-view').innerHTML = `<div class="records-toolbar"><label class="records-search"><span aria-hidden="true">${iconSvg('search')}</span><input id="records-search" type="search" placeholder="Search ${escapeHtml(page.title.toLowerCase())}..." aria-label="Search ${escapeHtml(page.title)}" value="${escapeHtml(query)}"></label>${canEdit ? `<button class="add-station-button" id="add-record" type="button">${iconSvg('add')} Add</button>` : ''}</div><section class="panel simple-list-panel"><div class="panel-header table-heading"><div><p class="eyebrow">${escapeHtml(page.tableEyebrow)}</p><h2>${escapeHtml(page.tableTitle)}</h2></div><span class="result-count">${matches.length} records</span></div><div class="table-scroll"><table class="simple-table"><thead><tr>${page.headers.map(label => `<th scope="col">${escapeHtml(label)}</th>`).join('')}${canEdit ? '<th scope="col"><span class="sr-only">Actions</span></th>' : ''}</tr></thead><tbody>${matches.map(({record,index}) => `<tr>${Object.values(record).map(value => `<td>${escapeHtml(value)}</td>`).join('')}${canEdit ? `<td><div class="row-actions"><button type="button" class="row-action" data-record-edit="${index}">Edit</button><button type="button" class="row-action delete-action" data-record-delete="${index}">Delete</button></div></td>` : ''}</tr>`).join('')}</tbody></table></div>${matches.length ? '' : '<p class="empty-stations">No matching records found.</p>'}</section>`;
  document.querySelector('#records-search').addEventListener('input', () => renderRecords(pageKey));
  const addButton = document.querySelector('#add-record');
  if (addButton) addButton.addEventListener('click', () => openRecordForm(pageKey));
  document.querySelector('#records-view').querySelectorAll('[data-record-edit]').forEach(button => button.addEventListener('click', () => openRecordForm(pageKey, Number(button.dataset.recordEdit))));
  document.querySelector('#records-view').querySelectorAll('[data-record-delete]').forEach(button => button.addEventListener('click', () => {
    const index = Number(button.dataset.recordDelete);
    if (confirm(`Delete this ${page.title.toLowerCase()} record?`)) { records[pageKey].splice(index,1); renderRecords(pageKey); showStationToast('Record deleted.'); }
  }));
}
function openRecordForm(pageKey, index = -1) {
  const page = pages[pageKey], current = index < 0 ? {} : records[pageKey][index]; editingRecordIndex = index;
  document.querySelector('#record-dialog-title').textContent = index < 0 ? `Add ${page.title.replace(/s$/,'').toLowerCase()}` : `Edit ${page.title.replace(/s$/,'').toLowerCase()}`;
  document.querySelector('#save-record').textContent = index < 0 ? 'Add record' : 'Save changes';
  document.querySelector('#record-form-error').hidden = true;
  document.querySelector('#record-fields').innerHTML = page.fields.map(([key,label]) => `<label>${escapeHtml(label)}<input name="${escapeHtml(key)}" required maxlength="120" value="${escapeHtml(current[key] || '')}" autocomplete="off"></label>`).join('');
  if (pageKey === 'reservations' && currentSession.role === 'member') {
    const customerField = document.querySelector('#record-fields [name="customer"]');
    customerField.value = currentSession.name; customerField.readOnly = true;
  }
  document.querySelector('#record-dialog').showModal();
}

function renderPage(pageKey) {
  if (!currentSession) return;
  if (!pages[pageKey]) pageKey = 'dashboard';
  if (!allowedPages[currentSession.role].includes(pageKey)) {
    pageKey = 'dashboard';
    showStationToast('Admin access is required for that page.');
  }
  const page = pages[pageKey], isDashboard = pageKey === 'dashboard', isStations = pageKey === 'stations';
  stationView.hidden = !isStations;
  document.querySelector('#records-view').hidden = isDashboard || isStations;
  document.querySelector('#quick-actions').hidden = !isDashboard;
  document.querySelector('#stats-grid').hidden = !isDashboard;
  document.querySelector('.table-panel').hidden = isStations || !isDashboard;
  document.title = `${page.title} - Grove Charge`;
  document.querySelector('#topbar-title').textContent = page.title;
  document.querySelector('#page-eyebrow').textContent = page.eyebrow;
  document.querySelector('#page-title').textContent = page.heading;
  document.querySelector('#page-subtitle').textContent = page.subtitle;
  if (isStations) renderStations();
  if (isDashboard) {
    const dashboardReservations = currentSession.role === 'admin' ? records.reservations : getVisibleRecords('reservations').map(item => item.record);
    const dashboardCounts = currentSession.role === 'admin' ? [stations.length,records.customers.length,records.reservations.length,records.sessions.length] : [stations.length,records.vehicles.filter(item => item.customer_id === currentSession.userId).length,dashboardReservations.length,records.sessions.filter(item => item.customer_id === currentSession.userId).length];
    statGrid.innerHTML = page.stats.map(([label,value,icon],index) => `<article class="stat-card"><div class="stat-top"><span>${escapeHtml(label)}</span><span class="stat-icon">${iconSvg(icon)}</span></div><div class="stat-value">${dashboardCounts[index]}</div></article>`).join('');
    if (currentSession.role === 'member') {
      statGrid.children[1].querySelector('.stat-top span').textContent = 'My vehicles';
      statGrid.children[2].querySelector('.stat-top span').textContent = 'My reservations';
      statGrid.children[3].querySelector('.stat-top span').textContent = 'My sessions';
      document.querySelector('#page-subtitle').textContent = 'Your stations, vehicles and charging activity in one place.';
    }
    document.querySelector('#table-title').textContent = page.tableTitle;
    document.querySelector('#table-eyebrow').textContent = page.tableEyebrow;
    document.querySelector('#view-all').href = '#reservations';
    document.querySelector('#view-all').textContent = 'View reservations';
    document.querySelector('#table-head').innerHTML = page.headers.map(label => `<th scope="col">${escapeHtml(label)}</th>`).join('');
    document.querySelector('#table-body').innerHTML = dashboardReservations.slice(0,3).map(row => `<tr>${[row.reservation_id,row.customer,row.vehicle,row.station,row.booking_date,row.booking_status].map(value => `<td>${escapeHtml(value)}</td>`).join('')}</tr>`).join('');
    document.querySelector('#table-count').textContent = `Showing ${Math.min(3,dashboardReservations.length)} upcoming reservations`;
  } else if (!isStations) renderRecords(pageKey);
  pageLinks.forEach(link => link.classList.toggle('active', link.dataset.page === pageKey));
  document.querySelectorAll('.primary-nav [data-page="customers"]').forEach(link => link.hidden = currentSession.role !== 'admin');
  document.querySelector('#quick-actions [data-page="customers"]').hidden = currentSession.role !== 'admin';
  document.querySelector('#profile-name').textContent = currentSession.name;
  document.querySelector('#profile-role').textContent = currentSession.role === 'admin' ? 'Admin' : 'Member';
  document.querySelector('#profile-avatar').textContent = currentSession.role === 'admin' ? 'AD' : initials(currentSession.name);
  if (location.hash !== `#${pageKey}`) history.replaceState(null, '', `#${pageKey}`);
}

pageLinks.forEach(link => link.addEventListener('click', event => {
  event.preventDefault();
  renderPage(link.dataset.page);
  document.body.classList.remove('menu-open');
  document.querySelector('#menu-toggle').setAttribute('aria-expanded', 'false');
}));
document.querySelector('#menu-toggle').addEventListener('click', event => {
  const open = document.body.classList.toggle('menu-open');
  event.currentTarget.setAttribute('aria-expanded', String(open));
});
document.querySelector('#add-station').addEventListener('click', () => openStationForm(null));
document.querySelector('#close-station-dialog').addEventListener('click', () => stationDialog.close());
document.querySelector('#cancel-station').addEventListener('click', () => stationDialog.close());
stationSearch.addEventListener('input', renderStations);
cityFilter.addEventListener('change', renderStations);
document.querySelector('#stations-body').addEventListener('click', event => {
  const editId = event.target.dataset.edit;
  const deleteId = event.target.dataset.delete;
  if (editId) openStationForm(stations.find(station => station.station_id === editId));
  if (deleteId) {
    const station = stations.find(item => item.station_id === deleteId);
    if (station && confirm(`Delete ${station.station_name} (${station.station_id})?`)) {
      stations = stations.filter(item => item.station_id !== deleteId); renderStations(); showStationToast('Station deleted.');
    }
  }
});
document.querySelector('#station-form').addEventListener('submit', event => {
  event.preventDefault();
  const id = document.querySelector('#station-id').value.trim();
  const station = {station_id:id,station_name:document.querySelector('#station-name').value.trim(),location:document.querySelector('#station-location').value.trim(),city:document.querySelector('#station-city').value.trim()};
  const editingId = document.querySelector('#editing-station-id').value;
  if (Object.values(station).some(value => !value)) {
    const error = document.querySelector('#station-form-error'); error.textContent = 'Please complete all four station fields.'; error.hidden = false; return;
  }
  if (stations.some(item => item.station_id.toLocaleLowerCase() === id.toLocaleLowerCase() && item.station_id !== editingId)) {
    const error = document.querySelector('#station-form-error'); error.textContent = 'That Station ID is already in use.'; error.hidden = false; document.querySelector('#station-id').focus(); return;
  }
  if (editingId) stations = stations.map(item => item.station_id === editingId ? station : item);
  else stations.push(station);
  stationDialog.close(); renderStations(); showStationToast(editingId ? 'Station updated.' : 'Station added successfully.');
});
document.querySelector('#close-record-dialog').addEventListener('click', () => document.querySelector('#record-dialog').close());
document.querySelector('#cancel-record').addEventListener('click', () => document.querySelector('#record-dialog').close());
document.querySelector('#record-form').addEventListener('submit', event => {
  event.preventDefault();
  const pageKey = pageLinks.find(link => link.classList.contains('active'))?.dataset.page;
  const page = pages[pageKey];
  const values = Object.fromEntries(new FormData(event.currentTarget).entries());
  if (Object.values(values).some(value => !String(value).trim())) {
    const error = document.querySelector('#record-form-error'); error.textContent = 'Please complete every field.'; error.hidden = false; return;
  }
  if (currentSession.role === 'member' && pageKey === 'vehicles') values.customer_id = currentSession.userId;
  if (currentSession.role === 'member' && pageKey === 'reservations') values.customer = currentSession.name;
  const primaryKey = page.fields[0][0];
  if (records[pageKey].some((record,index) => index !== editingRecordIndex && record[primaryKey].toLocaleLowerCase() === values[primaryKey].trim().toLocaleLowerCase())) {
    const error = document.querySelector('#record-form-error'); error.textContent = `${page.fields[0][1]} must be unique.`; error.hidden = false; return;
  }
  Object.keys(values).forEach(key => values[key] = values[key].trim());
  if (editingRecordIndex < 0) records[pageKey].push(values); else records[pageKey][editingRecordIndex] = values;
  document.querySelector('#record-dialog').close(); renderRecords(pageKey); showStationToast(editingRecordIndex < 0 ? 'Record added.' : 'Record updated.'); editingRecordIndex = -1;
});
window.addEventListener('hashchange', () => renderPage(location.hash.slice(1)));
const today = new Intl.DateTimeFormat('en', {weekday:'long', month:'long', day:'numeric'}).format(new Date());
document.querySelector('#today-label').textContent = today;

let selectedLoginRole = 'admin';
function showLoginPanel(role = selectedLoginRole) {
  selectedLoginRole = role;
  document.querySelector('#login-panel').hidden = false;
  document.querySelector('#registration-panel').hidden = true;
  document.querySelector('#forgot-panel').hidden = true;
  document.querySelector('#admin-login-panel').hidden = role !== 'admin';
  document.querySelector('#member-login-panel').hidden = role !== 'member';
  document.querySelector('#admin-tab').classList.toggle('active', role === 'admin');
  document.querySelector('#member-tab').classList.toggle('active', role === 'member');
  document.querySelector('#admin-tab').setAttribute('aria-selected', String(role === 'admin'));
  document.querySelector('#member-tab').setAttribute('aria-selected', String(role === 'member'));
}
document.querySelectorAll('[data-toggle-password]').forEach(button => button.addEventListener('click', () => {
  const input = button.closest('.password-wrap').querySelector('input');
  input.type = input.type === 'password' ? 'text' : 'password';
  button.textContent = input.type === 'password' ? 'Show' : 'Hide';
}));
document.querySelector('#admin-tab').addEventListener('click', () => showLoginPanel('admin'));
document.querySelector('#member-tab').addEventListener('click', () => showLoginPanel('member'));
document.querySelector('#show-registration').addEventListener('click', () => {
  document.querySelector('#login-panel').hidden = true;
  document.querySelector('#registration-panel').hidden = false;
});
document.querySelector('#show-login').addEventListener('click', () => showLoginPanel());
document.querySelector('#back-to-login').addEventListener('click', () => showLoginPanel());
document.querySelectorAll('.forgot-link').forEach(link => link.addEventListener('click', event => {
  event.preventDefault();
  document.querySelector('#login-panel').hidden = true;
  document.querySelector('#forgot-panel').hidden = false;
}));

const API_BASE_URL = 'http://localhost:3000/api';

// Display errors inside the relevant form
function showAuthError(element, message) {
  element.textContent = message;
  element.hidden = false;
}

// LOGIN: Admin and Member
document.querySelectorAll('.login-form').forEach(form => {
  form.addEventListener('submit', async event => {
    event.preventDefault();

    const error = form.querySelector('.login-error');
    error.hidden = true;

    if (!form.reportValidity()) return;

    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;

    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Login failed.');
      }

      // Never allow a Member to enter the Admin portal
      if (result.user.role !== selectedLoginRole) {
        throw new Error('This account does not belong to the selected login portal.');
      }

      currentSession = {
        userId: result.user.userId,
        name: result.user.name,
        role: result.user.role
      };

      document.querySelector('#auth-screen').hidden = true;
      document.querySelector('#app-shell').hidden = false;

      renderPage('dashboard');
      form.reset();

    } catch (error) {
      showAuthError(
        error,
        error.message || 'Unable to connect to the server.'
      );
    }
  });
});

// MEMBER REGISTRATION
document.querySelector('#registration-form')
  .addEventListener('submit', async event => {
    event.preventDefault();

    const form = event.currentTarget;
    const error = document.querySelector('.registration-error');
    error.hidden = true;

    if (!form.reportValidity()) return;

    const values = Object.fromEntries(
      new FormData(form).entries()
    );

    if (values.password !== values.confirm_password) {
      showAuthError(error, 'Passwords do not match.');
      return;
    }

    delete values.confirm_password;

    try {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(values)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Registration failed.');
      }

      form.reset();
      showLoginPanel('member');
      alert('Registration successful. You can now sign in.');

    }      } catch (err) {
      showAuthError(error, err.message || 'Unable to connect to the server.');
    
    }
  });

// FORGOT PASSWORD
document.querySelector('#forgot-form')
  .addEventListener('submit', async event => {
    event.preventDefault();

    const form = event.currentTarget;
    const error = document.querySelector('.forgot-error');
    error.hidden = true;

    if (!form.reportValidity()) return;

    try {
      const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.elements.email.value.trim()
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Request failed.');
      }

      form.reset();
      showAuthError(
        error,
        result.message || 'If the account exists, password reset instructions will be sent.'
      );

    } catch (error) {
      showAuthError(error, error.message);
    }
  });
(form => form.addEventListener('submit', event => {
  event.preventDefault();
  const error = form.querySelector('.login-error'); error.hidden = true;
  if (!form.reportValidity()) return;
  error.textContent = 'Authentication is not connected yet. Your credentials were not sent or saved.';
  error.hidden = false;
}));
document.querySelector('#registration-form').addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget, error = document.querySelector('.registration-error'); error.hidden = true;
  if (!form.reportValidity()) return;
  const values = Object.fromEntries(new FormData(form).entries());
  if (values.password !== values.confirm_password) { error.textContent = 'The passwords do not match.'; error.hidden = false; return; }
  error.textContent = 'Registration is not connected yet. Your details and password were not sent or saved.';
  error.hidden = false;
});
document.querySelector('#forgot-form').addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget, error = document.querySelector('.forgot-error'); error.hidden = true;
  if (!form.reportValidity()) return;
  error.textContent = 'Password recovery is not connected yet. No request was sent.';
  error.hidden = false;
});
document.querySelector('#sign-out').addEventListener('click', () => {
  currentSession = null;
  document.querySelector('#app-shell').hidden = true;
  document.querySelector('#auth-screen').hidden = false;
  document.querySelectorAll('.login-form input[type="password"]').forEach(input => input.value = '');
  document.querySelector('#registration-form').reset();
  document.querySelector('#forgot-form').reset();
  history.replaceState(null, '', `${location.pathname}${location.search}`);
  showLoginPanel('admin');
});
