'use strict';

const pages = {
  dashboard: {
    title: 'Overview', eyebrow: 'YOUR NETWORK AT A GLANCE', heading: 'Good morning, Alex', subtitle: 'Here’s what’s happening across your charging network today.', tableTitle: 'Recent charging sessions', tableEyebrow: 'A QUICK LOOK', view: 'View all',
    stats: [['Active stations','38','+4.2%','vs. last month','⌖'],['Charging now','9','+2 today','across your network','ϟ'],['Energy delivered','24,860','+12.8%','kWh this month','↗'],['Revenue this month','$8,420','+8.4%','vs. last month','◇']],
    headers:['CUSTOMER','STATION','VEHICLE','ENERGY','STATUS'], rows:[['Olivia Chen','Riverside · Port 04','Tesla Model 3','32.4 kWh','Completed'],['Noah Williams','Oak & Main · Port 02','Hyundai IONIQ 5','18.7 kWh','In progress'],['Mia Patel','Northside · Port 01','Kia EV6','41.2 kWh','Completed'],['Ethan Brooks','West End · Port 03','Volvo EX30','26.8 kWh','Completed']]
  },
  stations:{title:'Charging stations',eyebrow:'YOUR CHARGING NETWORK',heading:'Charging stations',subtitle:'Monitor availability and keep every location running smoothly.',tableTitle:'All stations',tableEyebrow:'STATION DIRECTORY',stats:[['Total stations','50','+4.2%','vs. last month','⌖'],['Available ports','38','76%','of all ports','◉'],['Currently in use','9','Live','across locations','ϟ'],['Needs attention','3','Review','offline stations','!']],headers:['STATION','LOCATION','PORTS','AVAILABILITY','STATUS'],rows:[['Riverside Hub','Riverside District','8 ports','6 available','Operational'],['Oak & Main','Central Market','6 ports','4 available','Operational'],['Northside Point','Northside Avenue','4 ports','3 available','Operational'],['West End Garage','West End','6 ports','2 available','Attention']]},
  customers:{title:'Customers',eyebrow:'PEOPLE POWERING THE NETWORK',heading:'Customers',subtitle:'A little closer to the people making the switch.',tableTitle:'Recently active customers',tableEyebrow:'CUSTOMER DIRECTORY',stats:[['Total customers','1,284','+8.2%','this month','♙'],['New this month','86','+12.1%','vs. last month','＋'],['Returning customers','72%','+3.4%','vs. last month','↗'],['Avg. sessions','6.8','per customer','this month','◷']],headers:['CUSTOMER','EMAIL','VEHICLES','SESSIONS','STATUS'],rows:[['Olivia Chen','olivia.chen@example.com','2 vehicles','18 sessions','Active'],['Noah Williams','noah.w@example.com','1 vehicle','12 sessions','Active'],['Mia Patel','mia.patel@example.com','1 vehicle','9 sessions','Active'],['Ethan Brooks','ethan.b@example.com','2 vehicles','7 sessions','Active']]},
  vehicles:{title:'Vehicles',eyebrow:'THE JOURNEYS WE POWER',heading:'Vehicles',subtitle:'Keep track of the vehicles connected to your network.',tableTitle:'Recently added vehicles',tableEyebrow:'VEHICLE DIRECTORY',stats:[['Registered vehicles','1,506','+6.3%','this month','▱'],['Vehicle makes','24','Across','your network','◇'],['Active this week','842','+5.7%','vs. last week','↗'],['Avg. battery size','78 kWh','Network-wide','estimated','ϟ']],headers:['VEHICLE','MAKE & MODEL','CUSTOMER','BATTERY','ADDED'],rows:[['EV-2048','Tesla Model 3','Olivia Chen','82 kWh','Today'],['EV-2047','Hyundai IONIQ 5','Noah Williams','77 kWh','Yesterday'],['EV-2046','Kia EV6','Mia Patel','77 kWh','Dec 10, 2026'],['EV-2045','Volvo EX30','Ethan Brooks','69 kWh','Dec 09, 2026']]},
  reservations:{title:'Reservations',eyebrow:'PLAN A SMOOTHER STOP',heading:'Reservations',subtitle:'See what’s coming up and help every visit start on time.',tableTitle:'Upcoming reservations',tableEyebrow:'NEXT ON THE SCHEDULE',stats:[['Upcoming today','24','+6','from yesterday','▦'],['Reserved ports','18','Across','all locations','⌖'],['Arriving soon','7','Next 2 hrs','across 4 stations','◷'],['Completed today','12','On schedule','so far today','✓']],headers:['CUSTOMER','STATION','PORT','TIME','STATUS'],rows:[['Ava Thompson','Riverside Hub','Port 02','10:30 AM','Confirmed'],['Lucas Martin','Oak & Main','Port 05','11:00 AM','Confirmed'],['Sofia Garcia','Northside Point','Port 01','11:15 AM','Arriving'],['James Lee','West End Garage','Port 04','12:00 PM','Confirmed']]},
  sessions:{title:'Charging sessions',eyebrow:'EVERY CHARGE, CLEARLY TRACKED',heading:'Charging sessions',subtitle:'Follow charging activity across every station and customer.',tableTitle:'Latest sessions',tableEyebrow:'LIVE ACTIVITY',stats:[['Sessions today','142','+9.4%','vs. last week','◷'],['In progress','9','Live now','across locations','ϟ'],['Energy today','3,482 kWh','+11.2%','vs. last week','↗'],['Avg. duration','42 min','-3 min','vs. last week','◴']],headers:['CUSTOMER','STATION','VEHICLE','ENERGY','STATUS'],rows:[['Olivia Chen','Riverside · Port 04','Tesla Model 3','32.4 kWh','Completed'],['Noah Williams','Oak & Main · Port 02','Hyundai IONIQ 5','18.7 kWh','In progress'],['Mia Patel','Northside · Port 01','Kia EV6','41.2 kWh','Completed'],['Ethan Brooks','West End · Port 03','Volvo EX30','26.8 kWh','Completed']]},
  payments:{title:'Payments',eyebrow:'A CLEAR VIEW OF REVENUE',heading:'Payments',subtitle:'Keep payment activity and monthly revenue in one calm view.',tableTitle:'Recent transactions',tableEyebrow:'PAYMENT ACTIVITY',stats:[['Revenue this month','$8,420','+8.4%','vs. last month','◇'],['Payments today','$684','+5.2%','vs. yesterday','↗'],['Successful payments','98.6%','+0.8%','vs. last month','✓'],['Pending','3','$42.50','awaiting settlement','◷']],headers:['CUSTOMER','REFERENCE','DATE','AMOUNT','STATUS'],rows:[['Olivia Chen','PAY-2048','Dec 13, 2026','$12.48','Paid'],['Noah Williams','PAY-2047','Dec 13, 2026','$8.76','Pending'],['Mia Patel','PAY-2046','Dec 12, 2026','$16.20','Paid'],['Ethan Brooks','PAY-2045','Dec 12, 2026','$10.72','Paid']]}
};

const statGrid = document.querySelector('#stats-grid');
const pageLinks = [...document.querySelectorAll('[data-page]')];
const initials = name => name.split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase();
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

function renderPage(pageKey) {
  const page = pages[pageKey] || pages.dashboard;
  document.title = `${page.title} · Grove Charge`;
  document.querySelector('#topbar-title').textContent = page.title;
  document.querySelector('#page-eyebrow').textContent = page.eyebrow;
  document.querySelector('#page-title').innerHTML = `${escapeHtml(page.heading)}${pageKey === 'dashboard' ? ' <span class="wave">✳</span>' : ''}`;
  document.querySelector('#page-subtitle').textContent = page.subtitle;
  document.querySelector('#table-title').textContent = page.tableTitle;
  document.querySelector('#table-eyebrow').textContent = page.tableEyebrow;
  document.querySelector('#view-all').href = `#${pageKey}`;
  document.querySelector('#view-all').innerHTML = `${escapeHtml(page.view || 'View all')} <span>→</span>`;
  statGrid.innerHTML = page.stats.map(([label,value,change,meta,icon]) => `<article class="stat-card"><div class="stat-top"><span>${escapeHtml(label)}</span><span class="stat-icon" aria-hidden="true">${escapeHtml(icon)}</span></div><div class="stat-value">${escapeHtml(value)}</div><div class="stat-meta"><span class="stat-change">${escapeHtml(change)}</span><span>${escapeHtml(meta)}</span></div></article>`).join('');
  document.querySelector('#table-head').innerHTML = page.headers.map(label => `<th scope="col">${escapeHtml(label)}</th>`).join('');
  document.querySelector('#table-body').innerHTML = page.rows.map((row,index) => `<tr>${row.map((cell,cellIndex) => {
    if (cellIndex === 0) return `<td><span class="customer-cell"><span class="mini-avatar">${escapeHtml(initials(cell))}</span>${escapeHtml(cell)}</span></td>`;
    if (cell.toLowerCase().includes('progress') || cell.toLowerCase().includes('arriving') || cell.toLowerCase().includes('pending')) return `<td><span class="status-badge ${cell.toLowerCase().includes('pending') || cell.toLowerCase().includes('arriving') ? 'pending' : ''}">${escapeHtml(cell)}</span></td>`;
    if (cell.toLowerCase().includes('attention') || cell.toLowerCase().includes('offline')) return `<td><span class="status-badge offline">${escapeHtml(cell)}</span></td>`;
    if (cell.toLowerCase().includes('paid') || cell.toLowerCase().includes('completed') || cell.toLowerCase().includes('active') || cell.toLowerCase().includes('operational') || cell.toLowerCase().includes('confirmed')) return `<td><span class="status-badge">${escapeHtml(cell)}</span></td>`;
    return `<td class="${cellIndex === 1 ? 'station-name' : ''}">${escapeHtml(cell)}</td>`;
  }).join('')}</tr>`).join('');
  document.querySelector('#table-count').textContent = `Showing ${page.rows.length} of ${page.stats[0][1]} ${pageKey === 'dashboard' ? 'recent sessions' : page.title.toLowerCase()}`;
  pageLinks.forEach(link => link.classList.toggle('active', link.dataset.page === pageKey));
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
window.addEventListener('hashchange', () => renderPage(location.hash.slice(1)));
const today = new Intl.DateTimeFormat('en', {weekday:'long', month:'long', day:'numeric'}).format(new Date());
document.querySelector('#today-label').textContent = today;
renderPage(location.hash.slice(1) || 'dashboard');
