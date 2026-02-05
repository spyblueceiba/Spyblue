// Auth & User Configuration
// Auth & User Configuration - Now managed in AppState, but keeping defaults for migration
const DEFAULT_USERS = {
    'sede3': { pass: '123', name: 'Sede 3', role: 'manager', sede: 1 },
    'sede1': { pass: '123', name: 'Sede 1', role: 'manager', sede: 2 },
    'sede2': { pass: '123', name: 'Sede 2', role: 'manager', sede: 3 },
    'admin': { pass: '123', name: 'Administrador', role: 'admin', sede: 'all' }
};

// State Management
const appState = {
    currentUser: null,
    currentSection: 'inicio',
    quincenas: [
        { id: 'q1', name: '1ra Septiembre', start: '2023-09-01', end: '2023-09-15', total: 10500 },
        { id: 'q2', name: '2da Septiembre', start: '2023-09-16', end: '2023-09-30', total: 12400 }
    ],
    selectedQuincenaId: 'q2', // Default to latest
    models: [
        { id: 1, name: 'Valentina Rose', turno: 'Mañana', platforms: ['Stripchat', 'Chaturbate'], sede: 3 },
        { id: 2, name: 'Isabella Moon', turno: 'Noche', platforms: ['Bonga', 'Cam4'], sede: 3 },
        { id: 3, name: 'Sofia Star', turno: 'Tarde', platforms: ['Livejasmin', 'Streamate'], sede: 3 }, // Moved to Sede 3
        { id: 4, name: 'Andrea Sun', turno: 'Madrugada', platforms: ['Camsoda', 'Joystick'], sede: 3 } // Moved to Sede 3
    ],
    // Earnings keyed by "modelId_quincenaId"
    earnings: {
        '1_q1': { total: 2500, platforms: { 'Stripchat': 1500, 'Chaturbate': 1000 } },
        '1_q2': { total: 3200, platforms: { 'Stripchat': 2000, 'Chaturbate': 1200 } },
        '2_q1': { total: 1800, platforms: { 'Bonga': 1000, 'Cam4': 800 } },
        '2_q2': { total: 2100, platforms: { 'Bonga': 1100, 'Cam4': 1000 } },
        '3_q1': { total: 3000, platforms: { 'Livejasmin': 3000, 'Streamate': 0 } },
        '3_q2': { total: 2800, platforms: { 'Livejasmin': 2000, 'Streamate': 800 } }
    },
    editingModelId: null,
    editingUserId: null, // New flag for User Edit
    users: { ...DEFAULT_USERS } // Start with defaults
};

document.addEventListener('DOMContentLoaded', () => {
    // --- LOGIN LOGIC ---
    const loginOverlay = document.getElementById('login-overlay');
    const loginForm = document.getElementById('login-form');
    const loginError = document.getElementById('login-error');

    // Check if already logged in
    const storedUser = sessionStorage.getItem('currentUser');
    if (storedUser) {
        appState.currentUser = JSON.parse(storedUser);
        updateUserProfileUI();
        loginOverlay.style.display = 'none';
    }

    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const user = document.getElementById('login-user').value.trim();
        const pass = document.getElementById('login-pass').value.trim();

        // Check against appState.users (Dynamic)
        if (appState.users[user] && appState.users[user].pass === pass) {
            // Success
            appState.currentUser = { ...appState.users[user], id: user };
            sessionStorage.setItem('currentUser', JSON.stringify(appState.currentUser));

            updateUserProfileUI();

            // Animation Out
            loginOverlay.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
            loginOverlay.style.opacity = '0';
            loginOverlay.style.transform = 'scale(1.1)';

            setTimeout(() => {
                loginOverlay.style.display = 'none';
                renderAll();
            }, 600);
        } else {
            // Error
            loginError.style.display = 'block';
            const content = document.querySelector('.login-content');
            content.classList.remove('shake');
            void content.offsetHeight; /* trigger reflow */
            content.classList.add('shake');
            setTimeout(() => content.classList.remove('shake'), 400);
        }
    });

    loadState(); // Load from LocalStorage
    initNavigation();
    updateQuincenasSelector(); // Syncs both selectors
    renderAll();

    // Event Listeners for Forms
    document.getElementById('add-model-form').addEventListener('submit', handleAddModel);
    document.getElementById('create-quincena-form').addEventListener('submit', handleAddQuincena);

    // Platform Checkbox Logic to Toggle Username Inputs
    document.querySelectorAll('.platform-checkbox').forEach(cb => {
        cb.addEventListener('change', (e) => {
            const input = document.getElementById(`u-${e.target.value.toLowerCase()}`);
            if (input) {
                input.style.display = e.target.checked ? 'block' : 'none';
                if (!e.target.checked) input.value = ''; // Clear if unchecked
            }
        });
    });

    // Asistencia Buttons
    document.getElementById('btn-generate-traffic').addEventListener('click', generateTrafficList);
    document.getElementById('btn-clear-asistencia').addEventListener('click', () => {
        if (confirm("¿Limpiar toda la asistencia del turno seleccionado?")) clearAsistencia();
    });

    // Filters
    document.getElementById('earnings-shift-filter').addEventListener('change', () => renderGananciasList());

    // Sync Selectors
    const qSelectorEarnings = document.getElementById('earnings-quincena-selector');
    const qSelectorHome = document.getElementById('home-quincena-selector');

    const handleQChange = (e) => {
        appState.selectedQuincenaId = e.target.value;
        // Update other selector to match
        if (qSelectorEarnings && qSelectorEarnings !== e.target) qSelectorEarnings.value = e.target.value;
        if (qSelectorHome && qSelectorHome !== e.target) qSelectorHome.value = e.target.value;

        saveState(); // Persist selection

        renderGananciasList();
        renderInicio();
    };

    if (qSelectorEarnings) qSelectorEarnings.addEventListener('change', handleQChange);
    if (qSelectorHome) qSelectorHome.addEventListener('change', handleQChange);

    document.getElementById('btn-back-earnings').addEventListener('click', () => {
        document.getElementById('earnings-detail-view').style.display = 'none';
        document.getElementById('earnings-master-view').style.display = 'block';
        renderGananciasList(); // Validar que se actualice la tabla master al volver
    });

    // Backup Listeners
    document.getElementById('btn-export').addEventListener('click', handleExport);
    document.getElementById('btn-import-trigger').addEventListener('click', () => {
        document.getElementById('file-import').click();
    });
    document.getElementById('file-import').addEventListener('change', handleImport);

    // Logout
    document.getElementById('btn-logout').addEventListener('click', () => {
        sessionStorage.removeItem('currentUser');
        window.location.reload();
    });
});

/* --- Helper: Multi-Tenancy --- */
function getVisibleModels() {
    if (!appState.currentUser) return [];
    if (appState.currentUser.role === 'admin') return appState.models;
    return appState.models.filter(m => m.sede === appState.currentUser.sede);
}

function updateUserProfileUI() {
    if (!appState.currentUser) return;
    const profileName = document.querySelector('.user-profile p:first-child');
    const profileRole = document.querySelector('.user-profile p:nth-child(2)');

    if (profileName) profileName.textContent = appState.currentUser.name;
    if (profileRole) {
        if (appState.currentUser.role === 'admin') profileRole.textContent = 'Administrador General';
        else profileRole.textContent = `Sede ${appState.currentUser.sede}`;
    }
}


let earningsChartInstance = null;
let currentAsistenciaTurno = null;

/* --- Persistence --- */
function saveState() {
    localStorage.setItem('spyblueState', JSON.stringify(appState));
}

function loadState() {
    const saved = localStorage.getItem('spyblueState');
    if (saved) {
        const parsed = JSON.parse(saved);
        // Merge allows keeping new fields if schema changes, but direct assign is fine for now
        appState.quincenas = parsed.quincenas || appState.quincenas;
        appState.models = parsed.models || appState.models;
        appState.earnings = parsed.earnings || appState.earnings;
        appState.selectedQuincenaId = parsed.selectedQuincenaId || appState.selectedQuincenaId;
        appState.users = parsed.users || null;

        appState.models.forEach(m => {
            // Force migration: All models to Sede 3
            if (!m.sede) m.sede = 3;
            // Shift Migration: Remove Madrugada
            if (m.turno === 'Madrugada') m.turno = 'Noche';

            // Migration: Ensure attendance object exists
            if (!m.attendance) m.attendance = {};
            // Migration: Ensure platformUsernames object exists
            if (!m.platformUsernames) m.platformUsernames = {};
        });

        // Migration: Users
        if (!appState.users) {
            appState.users = DEFAULT_USERS;
        } else {
            // Ensure defaults always exist (in case we add new hardcoded ones)
            appState.users = { ...DEFAULT_USERS, ...appState.users };
        }
    } else {
        // Init Defaults if no save found
        appState.users = DEFAULT_USERS;
    }
}

/* --- Backup / Restore --- */
function handleExport() {
    const dataStr = JSON.stringify(appState, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `spyblue_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function handleImport(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
        try {
            const parsed = JSON.parse(event.target.result);

            // Basic Validation
            if (!parsed.quincenas || !parsed.models || !parsed.earnings) {
                throw new Error("Formato de archivo inválido");
            }

            if (!confirm('Esto reemplazará todos los datos actuales con los del archivo. ¿Continuar?')) {
                e.target.value = ''; // Reset input
                return;
            }

            // Restore
            appState.quincenas = parsed.quincenas;
            appState.models = parsed.models;
            appState.earnings = parsed.earnings;
            appState.selectedQuincenaId = parsed.selectedQuincenaId || parsed.quincenas[0]?.id;

            saveState();
            renderAll();
            updateQuincenasSelector(); // Re-populate selectors

            alert("Datos restaurados correctamente.");
        } catch (err) {
            alert("Error al cargar el archivo: " + err.message);
        }
        e.target.value = ''; // Reset input
    };
    reader.readAsText(file);
}

/* --- Navigation Logic --- */
function initNavigation() {
    const navs = ['inicio', 'modelos', 'ganancias', 'quincenas', 'config', 'usuarios', 'asistencia'];

    navs.forEach(nav => {
        const el = document.getElementById(`nav-${nav}`);
        if (!el) return; // Guard against missing elements (e.g. admin navs hidden)

        el.addEventListener('click', () => {
            // Update Menu Active State
            navs.forEach(n => {
                const x = document.getElementById(`nav-${n}`);
                if (x) x.classList.remove('active');
            });
            el.classList.add('active');

            // Hide all sections
            document.querySelectorAll('.section').forEach(el => el.classList.remove('active'));
            // Show target
            document.getElementById(`section-${nav}`).classList.add('active');

            // Trigger specific render updates if needed
            if (nav === 'inicio') renderInicio();
            if (nav === 'modelos') renderModelosList();
            if (nav === 'ganancias') renderGananciasList();
            if (nav === 'quincenas') renderQuincenasList();
            if (nav === 'usuarios') renderUsuariosList();

            // Asistencia reset view
            if (nav === 'asistencia') {
                document.getElementById('asistencia-list').innerHTML = '<div style="opacity: 0.6; text-align: center; padding: 20px;">Selecciona un turno para comenzar</div>';
                document.getElementById('asistencia-turno-title').textContent = 'Turno: -';
                document.getElementById('asistencia-count').textContent = '(0)';
                currentAsistenciaTurno = null;
            }
        });
    });
}

function renderAll() {
    // Show/Hide Admin Navs
    if (appState.currentUser && appState.currentUser.role === 'admin') {
        document.getElementById('nav-usuarios').parentElement.style.display = 'block';
        document.getElementById('create-quincena-form').parentElement.style.display = 'block'; // Show create form
        // Also show the parent card of the form? The form is inside a card.
        // Let's assume the create card is the first child of the grid in that section.
        // Actually better to ID the card. For now, let's just hide the form container.
        const createCard = document.querySelector('#create-quincena-form').closest('.card');
        if (createCard) createCard.style.display = 'block';
    } else {
        document.getElementById('nav-usuarios').parentElement.style.display = 'none';

        // Hide Create Quincena Card for non-admin
        const createCard = document.querySelector('#create-quincena-form').closest('.card');
        if (createCard) createCard.style.display = 'none';
    }

    renderInicio();
    renderModelosList();
    renderQuincenasList();
    renderGananciasList();
    if (appState.currentUser && appState.currentUser.role === 'admin') renderUsuariosList();
}

/* --- Section: Inicio --- */
function renderInicio() {
    const qId = appState.selectedQuincenaId;
    const currentQ = appState.quincenas.find(q => q.id === qId);

    // Label updated via selector sync now

    // Calculate Total Studio Earnings for Selected Quincena
    let totalStudio = 0;
    const modelPerformance = [];
    const visibleModels = getVisibleModels();

    visibleModels.forEach(m => {
        const record = appState.earnings[`${m.id}_${qId}`];
        const val = record ? record.total : 0;
        totalStudio += val;
        modelPerformance.push({ ...m, earned: val });
    });

    document.getElementById('home-total-earnings').textContent = `$${totalStudio.toLocaleString()}`;
    document.getElementById('home-active-models').textContent = visibleModels.length;



    // Top 3
    modelPerformance.sort((a, b) => b.earned - a.earned);
    const top3 = modelPerformance.slice(0, 3);

    // Top Platform (Global or Sede based on view)
    // For manager: calculated from visibleModels
    const platformTotals = {};
    visibleModels.forEach(m => {
        const record = appState.earnings[`${m.id}_${qId}`];
        if (record && record.platforms) {
            Object.entries(record.platforms).forEach(([p, v]) => {
                platformTotals[p] = (platformTotals[p] || 0) + v;
            });
        }
    });
    const topPlat = Object.keys(platformTotals).length > 0 ?
        Object.keys(platformTotals).reduce((a, b) => platformTotals[a] > platformTotals[b] ? a : b) : '-';
    const topPlatVal = platformTotals[topPlat] || 0;

    document.getElementById('home-top-platform').textContent = topPlat;
    document.getElementById('home-top-platform-val').textContent = `$${topPlatVal.toLocaleString()}`;

    // --- Admin Sede Breakdown Logic ---
    const adminSedeContainer = document.getElementById('admin-sede-breakdown');
    const homeGrid = document.getElementById('home-stats-grid');

    if (appState.currentUser && appState.currentUser.role === 'admin') {
        homeGrid.style.display = 'none'; // Hide default grid
        adminSedeContainer.style.display = 'grid'; // Show admin grid
        adminSedeContainer.innerHTML = '';

        // Identify all unique Sedes
        const allSedes = new Set(appState.models.map(m => m.sede));

        // Add "Total Global" first
        adminSedeContainer.innerHTML += `
             <div class="card glass" style="border-left: 4px solid var(--accent);">
                <h3>Total Global</h3>
                <div class="big-value">$${totalStudio.toLocaleString()}</div>
                <div style="opacity:0.7">${visibleModels.length} Modelos</div>
            </div>
        `;

        allSedes.forEach(sedeId => {
            // Filter per sede
            const sedeModels = appState.models.filter(m => m.sede == sedeId);
            let sedeTotal = 0;
            sedeModels.forEach(m => {
                const r = appState.earnings[`${m.id}_${qId}`];
                if (r) sedeTotal += r.total;
            });

            adminSedeContainer.innerHTML += `
                <div class="card glass">
                    <h3>Sede ${sedeId}</h3>
                    <div class="big-value" style="font-size:1.8rem">$${sedeTotal.toLocaleString()}</div>
                    <div style="opacity:0.7">${sedeModels.length} Modelos</div>
                </div>
            `;
        });

    } else {
        homeGrid.style.display = 'grid';
        adminSedeContainer.style.display = 'none';
    }

    // Render Top Table
    const tbody = document.querySelector('#top-models-table tbody');
    tbody.innerHTML = '';
    top3.forEach((m, idx) => {
        tbody.innerHTML += `
            <tr>
                <td>#${idx + 1}</td>
                <td>${m.name}</td>
                <td><span class="platform-badge">${m.turno}</span></td>
                <td><strong>$${m.earned.toLocaleString()}</strong></td>
            </tr>
        `;
    });

    // Render Chart
    renderChart(qId);

    // Admin Charts
    if (appState.currentUser && appState.currentUser.role === 'admin') {
        document.getElementById('admin-analytics-dashboard').style.display = 'block';
        renderAdminCharts(qId);
    } else {
        document.getElementById('admin-analytics-dashboard').style.display = 'none';
    }
}

function renderChart(qId) {
    const ctx = document.getElementById('earnings-chart').getContext('2d');

    // Aggregation
    const platformTotals = {};
    getVisibleModels().forEach(m => {
        const record = appState.earnings[`${m.id}_${qId}`];
        if (record && record.platforms) {
            Object.entries(record.platforms).forEach(([plat, val]) => {
                platformTotals[plat] = (platformTotals[plat] || 0) + val;
            });
        }
    });

    const labels = Object.keys(platformTotals);
    const data = Object.values(platformTotals);

    if (earningsChartInstance) {
        earningsChartInstance.destroy();
    }

    earningsChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Ganancias por Plataforma',
                data: data,
                backgroundColor: 'rgba(255, 0, 204, 0.6)',
                borderColor: 'rgba(255, 0, 204, 1)',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: 'rgba(255, 255, 255, 0.1)' },
                    ticks: { color: 'rgba(255, 255, 255, 0.7)' }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: 'rgba(255, 255, 255, 0.7)' }
                }
            },
            plugins: {
                legend: { labels: { color: 'white' } }
            },
            animation: false // PERFORMANCE OPTIMIZATION
        }
    });
}

let sedeChartInstance = null;
let trendChartInstance = null;

function renderAdminCharts(qId) {
    // 1. Sede Comparison (Pie)
    const sedeCtx = document.getElementById('sede-chart').getContext('2d');
    const sedeTotals = {};

    appState.models.forEach(m => {
        const record = appState.earnings[`${m.id}_${qId}`];
        const val = record ? record.total : 0;
        const s = `Sede ${m.sede}`;
        sedeTotals[s] = (sedeTotals[s] || 0) + val;
    });

    if (sedeChartInstance) sedeChartInstance.destroy();
    sedeChartInstance = new Chart(sedeCtx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(sedeTotals),
            datasets: [{
                data: Object.values(sedeTotals),
                backgroundColor: ['#ff00cc', '#333399', '#00ff88', '#ff3333'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'right', labels: { color: 'white' } } },
            animation: false // PERFORMANCE OPTIMIZATION
        }
    });

    // 2. Historical Trend (Line)
    const trendCtx = document.getElementById('trend-chart').getContext('2d');
    const labels = [];
    const points = [];

    // Sort quincenas by start date
    const sortedQ = [...appState.quincenas].sort((a, b) => new Date(a.start) - new Date(b.start));

    sortedQ.forEach(q => {
        labels.push(q.name);
        // Calculate global total for this Q
        let sum = 0;
        appState.models.forEach(m => {
            const r = appState.earnings[`${m.id}_${q.id}`];
            if (r) sum += r.total;
        });
        points.push(sum);
    });

    if (trendChartInstance) trendChartInstance.destroy();
    trendChartInstance = new Chart(trendCtx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Ganancias Globales',
                data: points,
                borderColor: '#00ff88',
                backgroundColor: 'rgba(0, 255, 136, 0.1)',
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { grid: { color: 'rgba(255,255,255,0.1)' }, ticks: { color: '#ccc' } },
                x: { display: false } // Hide X labels if too many
            },
            plugins: { legend: { display: false } },
            animation: false // PERFORMANCE OPTIMIZATION
        }
    });
}

/* --- Section: Modelos --- */
function handleAddModel(e) {
    e.preventDefault();
    const nameInput = document.getElementById('model-name');
    const shiftInput = document.getElementById('model-shift');

    const name = nameInput.value;
    const turn = shiftInput.value;

    const checkboxes = document.querySelectorAll('.platform-checkbox:checked');
    const platforms = [];
    const platformUsernames = {};

    checkboxes.forEach(cb => {
        const platformName = cb.value;
        platforms.push(platformName);

        // Get username input
        const userInput = document.getElementById(`u-${platformName.toLowerCase()}`);
        if (userInput && userInput.value.trim() !== '') {
            platformUsernames[platformName] = userInput.value.trim();
        }
    });

    if (platforms.length === 0) {
        alert("Selecciona al menos una plataforma");
        return;
    }

    if (appState.editingModelId) {
        // Edit Mode
        const modelIndex = appState.models.findIndex(m => m.id === appState.editingModelId);
        if (modelIndex !== -1) {
            appState.models[modelIndex].name = name;
            appState.models[modelIndex].turno = turn;
            appState.models[modelIndex].platforms = platforms;
            appState.models[modelIndex].platformUsernames = platformUsernames;
            alert('Modelo actualizada exitosamente');
        }

        // Reset Edit Mode
        appState.editingModelId = null;
        document.querySelector('#add-model-form button[type="submit"]').textContent = 'Registrar Modelo';
    } else {
        // Create Mode
        const newId = appState.models.length > 0 ? Math.max(...appState.models.map(m => m.id)) + 1 : 1;
        // Assign Sede: If admin, maybe default to 1 or let select? For now default 1 if admin, else current user sede
        const assignedSede = (appState.currentUser && appState.currentUser.sede !== 'all') ? appState.currentUser.sede : 1;

        appState.models.push({
            id: newId,
            name: name,
            turno: turn,
            platforms: platforms,
            platformUsernames: platformUsernames,
            sede: assignedSede,
            attendance: {} // Init attendance
        });
        alert('Modelo agregada exitosamente');
    }

    saveState();

    // Reset Form
    e.target.reset();
    document.querySelectorAll('.platform-checkbox').forEach(cb => {
        cb.checked = false;
        // Hide and clear username inputs
        const input = document.getElementById(`u-${cb.value.toLowerCase()}`);
        if (input) {
            input.style.display = 'none';
            input.value = '';
        }
    });
    renderModelosList();
}

function startEditModel(id) {
    const model = appState.models.find(m => m.id === id);
    if (!model) return;

    // Populate Form
    document.getElementById('model-name').value = model.name;
    document.getElementById('model-shift').value = model.turno;

    // Clear checkboxes first and hide inputs
    document.querySelectorAll('.platform-checkbox').forEach(cb => {
        cb.checked = false;
        const input = document.getElementById(`u-${cb.value.toLowerCase()}`);
        if (input) {
            input.style.display = 'none';
            input.value = '';
        }
    });

    // Check correct boxes and fill usernames
    model.platforms.forEach(p => {
        const cb = document.querySelector(`.platform-checkbox[value="${p}"]`);
        if (cb) {
            cb.checked = true;
            const input = document.getElementById(`u-${p.toLowerCase()}`);
            if (input) {
                input.style.display = 'block';
                input.value = (model.platformUsernames && model.platformUsernames[p]) ? model.platformUsernames[p] : '';
            }
        }
    });

    // Set Edit State
    appState.editingModelId = id;
    document.querySelector('#add-model-form button[type="submit"]').textContent = 'Actualizar Modelo';

    // Scroll to form (optional, good UX)
    document.getElementById('add-model-form').scrollIntoView({ behavior: 'smooth' });
}

function deleteModel(id) {
    if (!confirm('¿Estás seguro de eliminar esta modelo?')) return;
    appState.models = appState.models.filter(m => m.id !== id);
    saveState(); // Save changes
    renderModelosList();
    renderInicio(); // Update counts
}

function renderModelosList() {
    const tbody = document.querySelector('#models-list-table tbody');
    tbody.innerHTML = '';

    getVisibleModels().forEach(m => {
        const platformsBadges = m.platforms.map(p => `<span class="platform-badge">${p}</span>`).join('');

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${m.name}</td>
            <td>${m.turno}</td>
            <td>${platformsBadges}</td>
            <td>
                <button class="glass" style="margin-right:5px; padding:5px 10px; cursor:pointer; color: var(--success);" onclick="startEditModel(${m.id})"><i class="fas fa-edit"></i></button>
                <button class="glass" style="padding:5px 10px; cursor:pointer; color: var(--danger);" onclick="deleteModel(${m.id})"><i class="fas fa-trash"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

/* --- Section: Ganancias --- */
function updateQuincenasSelector() {
    const selEarnings = document.getElementById('earnings-quincena-selector');
    const selHome = document.getElementById('home-quincena-selector');

    const fillSelector = (sel) => {
        if (!sel) return;
        sel.innerHTML = '';
        appState.quincenas.forEach(q => {
            const opt = document.createElement('option');
            opt.value = q.id;
            opt.textContent = q.name;
            if (q.id === appState.selectedQuincenaId) opt.selected = true;
            sel.appendChild(opt);
        });
    };

    fillSelector(selEarnings);
    fillSelector(selHome);
}

function renderGananciasList() {
    const shiftFilter = document.getElementById('earnings-shift-filter').value;
    const qId = appState.selectedQuincenaId;

    const tbody = document.querySelector('#earnings-table tbody');
    tbody.innerHTML = '';

    const visibleModels = getVisibleModels().filter(m => shiftFilter === 'all' || m.turno === shiftFilter);

    // Calculate Total for displayed models
    let totalQuincena = 0;

    visibleModels.forEach(m => {
        const record = appState.earnings[`${m.id}_${qId}`];
        const total = record ? record.total : 0; // Default 0 if no earnings for this Q
        totalQuincena += total;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${m.name}</td>
            <td>${m.turno}</td>
            <td>$${total.toLocaleString()}</td>
            <td><button class="glass" style="cursor:pointer; padding:5px 10px;">Administrar</button></td>
        `;

        tr.querySelector('button').addEventListener('click', () => showEarningsDetail(m));
        tbody.appendChild(tr);
    });

    // Update Total Display
    const totalDisplay = document.getElementById('earnings-total-display');
    if (totalDisplay) totalDisplay.textContent = `$${totalQuincena.toLocaleString()}`;
}

function showEarningsDetail(model) {
    const qId = appState.selectedQuincenaId;

    // Find previous Quincena index
    const qIndex = appState.quincenas.findIndex(q => q.id === qId);
    const prevQId = qIndex > 0 ? appState.quincenas[qIndex - 1].id : null;

    const currRecord = appState.earnings[`${model.id}_${qId}`] || { total: 0, platforms: {} };
    const prevRecord = prevQId ? (appState.earnings[`${model.id}_${prevQId}`] || { total: 0 }) : { total: 0 };

    // Fill UI
    document.getElementById('detail-model-name').textContent = model.name;
    document.getElementById('detail-total-amount').textContent = `$${currRecord.total.toLocaleString()}`;

    document.getElementById('detail-curr-total').textContent = `$${currRecord.total.toLocaleString()}`;
    document.getElementById('detail-prev-total').textContent = `$${prevRecord.total.toLocaleString()}`;

    // Compare
    const diff = currRecord.total - prevRecord.total;
    const compBox = document.getElementById('detail-comparison-result');
    if (diff >= 0) {
        compBox.innerHTML = `<span class="trend-up"><i class="fas fa-arrow-up"></i> +$${diff.toLocaleString()}</span> vs anterior`;
    } else {
        compBox.innerHTML = `<span class="trend-down"><i class="fas fa-arrow-down"></i> -$${Math.abs(diff).toLocaleString()}</span> vs anterior`;
    }

    // Platform Breakdown Table (EDITABLE)
    const tbody = document.querySelector('#detail-platforms-table tbody');
    tbody.innerHTML = '';

    // Iterate over model's registered platforms to ensure we show even 0s
    model.platforms.forEach(p => {
        const val = currRecord.platforms[p] || 0;
        const prevVal = (prevRecord.platforms && prevRecord.platforms[p]) ? prevRecord.platforms[p] : 0;
        const diff = val - prevVal;

        let diffHtml = '<span style="opacity:0.5">-</span>';
        if (prevQId) { // Only show diff if there is a previous quincena
            if (diff > 0) diffHtml = `<span class="trend-up" style="font-size:0.85rem"><i class="fas fa-arrow-up"></i> +$${diff.toLocaleString()}</span>`;
            else if (diff < 0) diffHtml = `<span class="trend-down" style="font-size:0.85rem"><i class="fas fa-arrow-down"></i> -$${Math.abs(diff).toLocaleString()}</span>`;
            else diffHtml = `<span style="font-size:0.85rem; opacity:0.7;">= Igual</span>`;
        }

        tbody.innerHTML += `
            <tr>
                <td>${p}</td>
                <td>
                    <input type="number" 
                           class="glass glass-input platform-earning-input" 
                           data-platform="${p}" 
                           value="${val}" 
                           style="width: 100px; padding: 5px;"
                           min="0">
                </td>
                <td>${diffHtml}</td>
            </tr>
        `;
    });

    // Add Save Button if not exists
    let saveContainer = document.getElementById('save-earnings-container');
    if (!saveContainer) {
        saveContainer = document.createElement('div');
        saveContainer.id = 'save-earnings-container';
        saveContainer.style.marginTop = '20px';
        saveContainer.innerHTML = `<button id="btn-save-earnings" class="btn-primary" style="width: 100%;">Guardar Cambios</button>`;
        document.querySelector('#detail-platforms-table').parentElement.appendChild(saveContainer);
    }

    // Re-attach listener to avoid duplicates
    const saveBtn = document.getElementById('btn-save-earnings');
    const newSaveBtn = saveBtn.cloneNode(true);
    saveBtn.parentNode.replaceChild(newSaveBtn, saveBtn);

    newSaveBtn.addEventListener('click', () => {
        const inputs = document.querySelectorAll('.platform-earning-input');
        const newPlatforms = {};
        let newTotal = 0;

        inputs.forEach(input => {
            const val = parseFloat(input.value) || 0;
            const plat = input.getAttribute('data-platform');
            newPlatforms[plat] = val;
            newTotal += val;
        });

        // Save to State
        appState.earnings[`${model.id}_${qId}`] = {
            total: newTotal,
            platforms: newPlatforms
        };

        saveState(); // SAVE

        // Update UI immediately
        document.getElementById('detail-total-amount').textContent = `$${newTotal.toLocaleString()}`;
        document.getElementById('detail-curr-total').textContent = `$${newTotal.toLocaleString()}`;

        // Recalculate comparison
        const newDiff = newTotal - prevRecord.total;
        if (newDiff >= 0) {
            compBox.innerHTML = `<span class="trend-up"><i class="fas fa-arrow-up"></i> +$${newDiff.toLocaleString()}</span> vs anterior`;
        } else {
            compBox.innerHTML = `<span class="trend-down"><i class="fas fa-arrow-down"></i> -$${Math.abs(newDiff).toLocaleString()}</span> vs anterior`;
        }

        alert('Ganancias actualizadas correctamente');
    });

    // Switch View
    document.getElementById('earnings-master-view').style.display = 'none';
    document.getElementById('earnings-detail-view').style.display = 'block';
}

/* --- Section: Quincenas --- */
function handleAddQuincena(e) {
    e.preventDefault();
    if (!appState.currentUser || appState.currentUser.role !== 'admin') {
        alert("Acceso denegado: Solo el admin puede crear quincenas.");
        return;
    }
    const name = document.getElementById('q-name').value;
    const start = document.getElementById('q-start').value;
    const end = document.getElementById('q-end').value;

    const newId = `q${appState.quincenas.length + 1}`;
    appState.quincenas.push({
        id: newId,
        name,
        start,
        end,
        total: 0 // Will apply real calc logic later
    });

    saveState();

    updateQuincenasSelector();
    renderQuincenasList();
    e.target.reset();
    alert('Quincena creada');
}

function deleteQuincena(id) {
    if (!appState.currentUser || appState.currentUser.role !== 'admin') {
        alert("Acceso denegado.");
        return;
    }
    if (!confirm('¿Seguro que deseas eliminar el registro de esta quincena?')) return;

    appState.quincenas = appState.quincenas.filter(q => q.id !== id);

    // Reset selection if deleted
    if (appState.selectedQuincenaId === id) {
        appState.selectedQuincenaId = appState.quincenas.length > 0 ? appState.quincenas[appState.quincenas.length - 1].id : null;
    }

    saveState();

    updateQuincenasSelector();
    renderQuincenasList();
    renderInicio(); // Refresh stats
}

function renderQuincenasList() {
    const tbody = document.querySelector('#quincenas-table tbody');
    tbody.innerHTML = '';

    appState.quincenas.forEach(q => {
        // Calculate Total Sede for this Q dynamically
        let sum = 0;
        getVisibleModels().forEach(m => {
            const r = appState.earnings[`${m.id}_${q.id}`];
            if (r) sum += r.total;
        });

        let actionBtn = '';
        if (appState.currentUser && appState.currentUser.role === 'admin') {
            actionBtn = `<button class="glass" style="padding:5px 10px; cursor:pointer; color: var(--danger);" onclick="deleteQuincena('${q.id}')"><i class="fas fa-trash"></i></button>`;
        }

        tbody.innerHTML += `
            <tr>
                <td>${q.name}</td>
                <td>${q.start} a ${q.end}</td>
                <td>$${sum.toLocaleString()}</td>
                <td>${actionBtn}</td>
            </tr>
        `;

    });
}

/* --- Section: Usuarios --- */
// Listener inside logic flow or attached here if element exists
const addUserForm = document.getElementById('add-user-form');
if (addUserForm) {
    addUserForm.addEventListener('submit', handleAddUser);
}

function handleAddUser(e) {
    e.preventDefault();
    const uid = document.getElementById('user-id').value.trim();
    const pass = document.getElementById('user-pass').value.trim();
    const name = document.getElementById('user-name').value.trim();
    const role = document.getElementById('user-role').value;
    let sede = document.getElementById('user-sede').value;

    if (role === 'admin') sede = 'all';
    else sede = parseInt(sede) || 1;

    // Check if renaming
    if (appState.editingUserId && appState.editingUserId !== uid) {
        if (appState.users[uid]) {
            alert('El nombre de usuario ya existe. Por favor elige otro.');
            return;
        }
        // Delete old user entry to prevent duplicates
        delete appState.users[appState.editingUserId];
    }

    // Add/Update
    if (!appState.users) appState.users = {};

    // Simple overwrite works for now
    appState.users[uid] = { pass, name, role, sede };

    saveState();
    renderUsuariosList();

    // Reset Form
    e.target.reset();
    document.querySelector('#add-user-form button[type="submit"]').textContent = 'Guardar Usuario';
    appState.editingUserId = null;

    alert('Usuario guardado.');
}

function startEditUser(uid) {
    const user = appState.users[uid];
    if (!user) return;

    // Populate Form
    document.getElementById('user-id').value = uid;
    // document.getElementById('user-id').disabled = true; // Allow editing ID now
    document.getElementById('user-pass').value = user.pass;
    document.getElementById('user-name').value = user.name;
    document.getElementById('user-role').value = user.role;
    document.getElementById('user-sede').value = user.sede === 'all' ? '' : user.sede;

    // Update UI State
    appState.editingUserId = uid;
    document.querySelector('#add-user-form button[type="submit"]').textContent = 'Actualizar Usuario';

    // Scroll to top
    document.getElementById('add-user-form').scrollIntoView({ behavior: 'smooth' });
}

function deleteUser(uid) {
    if (uid === appState.currentUser.id) {
        alert("No puedes borrar tu propio usuario actual.");
        return;
    }
    if (!confirm(`¿Eliminar usuario ${uid}?`)) return;

    delete appState.users[uid];
    saveState();
    renderUsuariosList();
}

function renderUsuariosList() {
    const tbody = document.querySelector('#users-table tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (!appState.users) return;

    Object.entries(appState.users).forEach(([uid, data]) => {
        tbody.innerHTML += `
            <tr>
                <td>${uid}</td>
                <td><span class="platform-badge" style="background:${data.role === 'admin' ? 'var(--accent)' : 'rgba(255,255,255,0.1)'}">${data.role}</span></td>
                <td>${data.sede}</td>
                <td>
                    <button class="glass" style="padding:5px 10px; margin-right:5px; cursor:pointer; color: var(--success);" onclick="startEditUser('${uid}')"><i class="fas fa-edit"></i></button>
                    <button class="glass" style="padding:5px 10px; cursor:pointer; color: var(--danger);" onclick="deleteUser('${uid}')"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
            `;
    });
}

/* --- Section: Asistencia & Trafico --- */
function renderAsistencia(turno) {
    currentAsistenciaTurno = turno;
    document.getElementById('asistencia-turno-title').textContent = `Turno: ${turno}`;
    const container = document.getElementById('asistencia-list');
    container.innerHTML = '';

    const visibleModels = getVisibleModels().filter(m => m.turno === turno);
    document.getElementById('asistencia-count').textContent = `(${visibleModels.length})`;

    if (visibleModels.length === 0) {
        container.innerHTML = '<div style="opacity: 0.6; text-align: center; padding: 20px;">No hay modelos registradas en este turno.</div>';
        return;
    }

    visibleModels.forEach(m => {
        // Ensure attendance object exists
        if (!m.attendance) m.attendance = {};

        const isChecked = m.attendance[turno] ? 'checked' : '';

        const item = document.createElement('div');
        item.className = 'glass';
        item.style.padding = '10px';
        item.style.marginBottom = '8px';
        item.style.display = 'flex';
        item.style.alignItems = 'center';
        item.style.gap = '10px';
        item.style.borderRadius = '10px';

        item.innerHTML = `
            <input type="checkbox" id="chk-asistencia-${m.id}" onchange="toggleAsistencia(${m.id}, '${turno}')" ${isChecked} style="width: 20px; height: 20px; accent-color: var(--accent);">
            <div style="flex:1">
                <strong>${m.name}</strong>
                <small style="display:block; opacity:0.6;">${m.platforms.join(', ')}</small>
            </div>
        `;
        container.appendChild(item);
    });
}

function toggleAsistencia(id, turno) {
    const model = appState.models.find(m => m.id === id);
    if (model) {
        if (!model.attendance) model.attendance = {};
        model.attendance[turno] = !model.attendance[turno];
        saveState();
    }
}

function clearAsistencia() {
    if (!currentAsistenciaTurno) return;
    const turno = currentAsistenciaTurno;

    appState.models.forEach(m => {
        if (m.turno === turno && m.attendance) {
            m.attendance[turno] = false;
        }
    });
    saveState();
    renderAsistencia(turno);
    document.getElementById('traffic-report-output').value = '';
    alert("Asistencia limpiada.");
}

function generateTrafficList() {
    if (!currentAsistenciaTurno) {
        alert("Selecciona primero un turno.");
        return;
    }
    const turno = currentAsistenciaTurno;
    const asistentes = getVisibleModels().filter(m => m.turno === turno && m.attendance && m.attendance[turno]);
    const inasistentes = getVisibleModels().filter(m => m.turno === turno && (!m.attendance || !m.attendance[turno]));

    let report = '';

    // Group usernames by Platform
    // We iterate over all possible platforms to maintain order, or collect dynamically
    const allPlatforms = new Set();
    asistentes.forEach(m => m.platforms.forEach(p => allPlatforms.add(p)));

    // Convert Set to Array and sort if needed, or predefined order
    const priorityPlatforms = ['Chaturbate', 'Stripchat', 'Cam4', 'Camsoda', 'Joystick', 'Bonga', 'Xlovecam', 'Streamate', 'Livejasmin'];
    const otherPlatforms = Array.from(allPlatforms).filter(p => !priorityPlatforms.includes(p));
    const sortedPlatforms = [...priorityPlatforms, ...otherPlatforms];

    sortedPlatforms.forEach(plat => {
        const usersForPlat = [];
        asistentes.forEach(m => {
            // Check if model has this platform
            if (m.platforms.includes(plat)) {
                // Get username
                let uname = (m.platformUsernames && m.platformUsernames[plat]) ? m.platformUsernames[plat] : '';
                if (uname) usersForPlat.push(` -${uname}`);
            }
        });

        if (usersForPlat.length > 0) {
            report += `${plat}:\n\n${usersForPlat.join('\n')}\n\n`;
        }
    });

    report += `Reporte de asistencia:\n\n`;
    asistentes.forEach(m => {
        report += `-Room: ${m.name}\n`;
    });

    report += `\nInasistencias:\n\n`;
    inasistentes.forEach(m => {
        report += `-${m.name}\n`;
    });

    document.getElementById('traffic-report-output').value = report;
}

function copyTrafficReport() {
    const text = document.getElementById('traffic-report-output').value;
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => alert("Reporte copiado al portapapeles."));
}

/* Helper if not exists */
function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m]));
}
