document.addEventListener('DOMContentLoaded', () => {
    // ============================================================
    // DOM Elements
    // ============================================================
    const btnStartClass = document.getElementById('btn-start-class');
    const btnEndClass = document.getElementById('btn-end-class');
    const setupModal = document.getElementById('setup-modal');
    const btnCancelSetup = document.getElementById('btn-cancel-setup');
    const setupForm = document.getElementById('setup-form');
    const dashboardGrid = document.getElementById('dashboard-grid');
    const studentsInputsContainer = document.getElementById('students-inputs-container');
    const btnAddStudentRow = document.getElementById('btn-add-student-row');
    const bleStatus = document.getElementById('ble-status');

    // Timer Elements
    const timerContainer = document.getElementById('workout-timer-container');
    const timerDisplay = document.getElementById('workout-timer');

    // Debrief Modal Elements
    const debriefModal = document.getElementById('debrief-modal');
    const debriefGrid = document.getElementById('debrief-grid');
    const debriefTotalTime = document.getElementById('debrief-total-time');
    const debriefTotalCalories = document.getElementById('debrief-total-calories');
    const debriefTotalAthletes = document.getElementById('debrief-total-athletes');
    const btnResumeWorkout = document.getElementById('btn-resume-workout');
    const btnNewWorkout = document.getElementById('btn-new-workout');

    // ============================================================
    // Config
    // ============================================================
    const DEFAULT_AGE = 30;
    // Após esse tempo sem pacote de BPM, o cardio é considerado "sem sinal".
    const LOST_SIGNAL_MS = 12000;
    // Intervalo entre tentativas de reconexão automática.
    const RECONNECT_INTERVAL_MS = 4000;
    // Teto prático de conexões BLE simultâneas por aparelho (aviso, não bloqueio).
    const BLE_PRACTICAL_LIMIT = 8;

    // ============================================================
    // State
    // ============================================================
    let students = [];
    let tickInterval = null;
    let timerInterval = null;
    let reconnectInterval = null;
    let workoutStartTime = null;
    let totalWorkoutSeconds = 0;
    let rowCounter = 0;
    let isRunning = false;

    // ============================================================
    // Zonas de FC por idade (Tanaka: FCmáx = 208 - 0,7 × idade)
    // ============================================================
    const ZONE_META = {
        0: { id: 0, label: 'Repouso', cls: 'zone-0', min: 0, max: 0.5 },
        1: { id: 1, label: 'Z1 · Aquecimento', cls: 'zone-1', min: 0.5, max: 0.6 },
        2: { id: 2, label: 'Z2 · Base', cls: 'zone-2', min: 0.6, max: 0.7 },
        3: { id: 3, label: 'Z3 · Moderado', cls: 'zone-3', min: 0.7, max: 0.8 },
        4: { id: 4, label: 'Z4 · Limiar', cls: 'zone-4', min: 0.8, max: 0.9 },
        5: { id: 5, label: 'Z5 · Máximo', cls: 'zone-5', min: 0.9, max: 1.2 }
    };

    const calcMaxBpm = (age) => {
        const a = Number(age);
        if (!a || a < 10 || a > 100) return Math.round(208 - 0.7 * DEFAULT_AGE);
        return Math.round(208 - 0.7 * a);
    };

    const getZoneId = (bpm, maxBpm) => {
        if (!bpm || bpm <= 0 || !maxBpm) return 0;
        const pct = bpm / maxBpm;
        if (pct < 0.5) return 0;
        if (pct < 0.6) return 1;
        if (pct < 0.7) return 2;
        if (pct < 0.8) return 3;
        if (pct < 0.9) return 4;
        return 5;
    };

    const getZone = (bpm, maxBpm) => {
        const id = getZoneId(bpm, maxBpm);
        return ZONE_META[id];
    };

    const getZoneRangeLabel = (zoneId, maxBpm) => {
        if (zoneId === 0) return `< ${Math.round(maxBpm * 0.5)} bpm`;
        const meta = ZONE_META[zoneId];
        const from = Math.round(maxBpm * meta.min);
        const to = zoneId === 5 ? maxBpm : Math.round(maxBpm * meta.max);
        return `${from}–${to} bpm`;
    };

    // Heart Icon SVG Template
    const heartSvg = `
        <svg class="heart-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
        </svg>
    `;

    const formatTime = (totalSeconds) => {
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        const pad = (n) => String(n).padStart(2, '0');
        if (hours > 0) return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
        return `${pad(minutes)}:${pad(seconds)}`;
    };

    // ============================================================
    // BLE helpers
    // ============================================================
    const parseHeartRate = (value) => {
        const flags = value.getUint8(0);
        const is16Bit = flags & 0x1;
        return is16Bit ? value.getUint16(1, true) : value.getUint8(1);
    };

    const handlePacket = (student, event) => {
        let bpm = 0;
        try {
            bpm = parseHeartRate(event.target.value);
        } catch (err) {
            console.error('Falha ao ler pacote de FC:', err);
            return;
        }
        if (!bpm || bpm <= 0) return; // sensor sem contato / leitura inválida

        student.bpm = bpm;
        student.lastPacketAt = Date.now();
        student.bleState = 'connected';
        student.signalLost = false;
        student.hasEverReceived = true;
    };

    // Vincula (ou re-vincula) a pulseira ao atleta. Idempotente e seguro para reconexão.
    const bindStudent = async (student) => {
        if (!student.device || student.reconnecting) return false;
        student.reconnecting = true;
        try {
            let characteristic = student.characteristic;

            if (!characteristic || !student.device.gatt.connected) {
                const server = await student.device.gatt.connect();
                const service = await server.getPrimaryService('heart_rate');
                characteristic = await service.getCharacteristic('heart_rate_measurement');
            }

            await characteristic.startNotifications();

            // Remove listener antigo (evita duplicar a cada reconexão)
            if (student.characteristic && student.dataHandler) {
                try {
                    student.characteristic.removeEventListener('characteristicvaluechanged', student.dataHandler);
                } catch (e) { /* noop */ }
            }

            student.characteristic = characteristic;
            student.dataHandler = (ev) => handlePacket(student, ev);
            characteristic.addEventListener('characteristicvaluechanged', student.dataHandler);

            if (!student.disconnectHooked) {
                student.device.addEventListener('gattserverdisconnected', () => {
                    student.bleState = 'lost';
                    student.lostSince = Date.now();
                });
                student.disconnectHooked = true;
            }

            student.bleState = 'connected';
            student.connectedAt = Date.now();
            if (!student.lastPacketAt) student.lastPacketAt = Date.now();
            return true;
        } catch (err) {
            console.error('BLE bind falhou:', err);
            student.bleState = 'error';
            return false;
        } finally {
            student.reconnecting = false;
        }
    };

    // ============================================================
    // Setup form
    // ============================================================
    const addStudentInputRow = (nameVal = '') => {
        rowCounter++;
        const currentIdx = rowCounter;

        const rowDiv = document.createElement('div');
        rowDiv.className = 'input-row input-row-student';
        rowDiv.id = `student-row-${currentIdx}`;

        rowDiv.innerHTML = `
            <input type="text" class="student-name-input" placeholder="Nome do Atleta" value="${nameVal}" required>
            <input type="number" class="student-age-input" placeholder="Idade" min="10" max="100" inputmode="numeric">
            <button type="button" class="btn btn-sm btn-outline btn-connect-band">🔗 Conectar BLE</button>
            <button type="button" class="btn-icon-danger btn-remove-row" title="Remover Aluno">&times;</button>
        `;

        const removeBtn = rowDiv.querySelector('.btn-remove-row');
        removeBtn.addEventListener('click', () => {
            const allRows = studentsInputsContainer.querySelectorAll('.input-row-student');
            if (allRows.length > 1) {
                rowDiv.remove();
            } else {
                rowDiv.querySelector('.student-name-input').value = '';
                rowDiv.querySelector('.student-age-input').value = '';
                rowDiv.bluetoothData = null;
            }
        });

        const btnConnect = rowDiv.querySelector('.btn-connect-band');
        btnConnect.addEventListener('click', async () => {
            if (!navigator.bluetooth) {
                alert('Bluetooth não disponível. Use o Google Chrome (desktop) acessando por HTTPS ou localhost — não abra o arquivo index.html direto (file://).');
                return;
            }
            if (window.isSecureContext === false) {
                alert('A página precisa estar em HTTPS ou localhost para o Web Bluetooth funcionar.');
                return;
            }

            btnConnect.disabled = true;
            btnConnect.textContent = 'Buscando...';

            try {
                // requestDevice exige um gesto do usuário. Um toque por pulseira.
                const device = await navigator.bluetooth.requestDevice({
                    filters: [{ services: ['heart_rate'] }]
                });

                btnConnect.textContent = 'Conectando...';

                const server = await device.gatt.connect();
                const service = await server.getPrimaryService('heart_rate');
                const characteristic = await service.getCharacteristic('heart_rate_measurement');
                await characteristic.startNotifications();

                rowDiv.bluetoothData = { device, characteristic };

                btnConnect.textContent = `✅ ${device.name || 'Pulseira'}`;
                btnConnect.classList.add('btn-success');
                btnConnect.classList.remove('btn-outline');

            } catch (error) {
                console.error('Bluetooth error:', error);
                rowDiv.bluetoothData = null;
                // Não deixa o pareamento falho "virar simulação" silenciosamente.
                if (error && error.name === 'NotFoundError') {
                    btnConnect.textContent = '🔗 Conectar BLE';
                } else {
                    btnConnect.textContent = '❌ Falhou. Tentar de novo';
                }
            } finally {
                btnConnect.disabled = false;
            }
        });

        studentsInputsContainer.appendChild(rowDiv);
    };

    const initSetupForm = () => {
        studentsInputsContainer.innerHTML = '';
        rowCounter = 0;
        addStudentInputRow();
    };

    btnAddStudentRow.addEventListener('click', () => {
        const currentBle = studentsInputsContainer.querySelectorAll('.btn-connect-band.btn-success').length;
        if (currentBle >= BLE_PRACTICAL_LIMIT) {
            alert(`Atenção: já existem ${currentBle} pulseiras conectadas. O limite prático de conexões BLE simultâneas por aparelho é ~${BLE_PRACTICAL_LIMIT}. Acima disso as conexões começam a cair. Para turmas maiores será necessário um segundo ponto/receptor (fase ANT+).`);
        }
        addStudentInputRow();
    });

    // ============================================================
    // Timer
    // ============================================================
    const startWorkoutTimer = () => {
        timerDisplay.textContent = formatTime(totalWorkoutSeconds);
        timerContainer.classList.remove('hidden');

        if (timerInterval) clearInterval(timerInterval);
        timerInterval = setInterval(() => {
            totalWorkoutSeconds++;
            timerDisplay.textContent = formatTime(totalWorkoutSeconds);
        }, 1000);
    };

    const stopWorkoutTimer = () => {
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
    };

    // ============================================================
    // Dashboard
    // ============================================================
    const signalLabel = (student) => {
        if (student.source === 'sim') return { text: '● sim', cls: 'sig-sim' };
        if (student.bleState === 'connected' && !student.signalLost) {
            return { text: '● ble', cls: 'sig-ok' };
        }
        if (student.bleState === 'error') return { text: '● erro', cls: 'sig-lost' };
        if (student.hasEverReceived) return { text: '● sem sinal', cls: 'sig-lost' };
        return { text: '● aguardando', cls: 'sig-wait' };
    };

    const renderDashboard = () => {
        if (students.length === 0) {
            dashboardGrid.dataset.count = '0';
            dashboardGrid.innerHTML = `
                <div class="empty-state">
                    <div class="empty-logo">GAMA <span>CF</span></div>
                    <h2>Prontos para o próximo desafio?</h2>
                    <p>Aguardando o início do treinamento...</p>
                </div>
            `;
            return;
        }

        dashboardGrid.dataset.count = String(students.length);
        dashboardGrid.innerHTML = '';

        students.forEach(student => {
            const zone = getZone(student.bpm, student.maxBpm);
            const sig = signalLabel(student);

            const card = document.createElement('div');
            card.className = `student-card ${zone.cls}${student.signalLost ? ' signal-lost' : ''}`;
            card.id = `student-${student.id}`;

            card.innerHTML = `
                ${heartSvg}
                <div class="card-head">
                    <div class="student-name">${student.name}</div>
                    <span class="signal-tag ${sig.cls}">${sig.text}</span>
                </div>
                <div class="hr-display">
                    <span class="bpm-value">${student.bpm > 0 ? student.bpm : '--'}</span>
                    <span class="bpm-label">bpm</span>
                </div>
                <div class="zone-label">${student.bpm > 0 ? zone.label : 'Aguardando sinal'}</div>
                <div class="card-meta">
                    <span class="zone-range">${getZoneRangeLabel(zone.id, student.maxBpm)}</span>
                    <span class="age-tag">${student.age ? student.age + ' anos' : 'idade n/d'} · ${student.age ? 'FCmáx' : 'FCmáx est.'} ${student.maxBpm}</span>
                </div>
            `;

            dashboardGrid.appendChild(card);
        });
    };

    const updateStudentCard = (student) => {
        const card = document.getElementById(`student-${student.id}`);
        if (!card) return;

        const zone = getZone(student.bpm, student.maxBpm);
        const sig = signalLabel(student);
        const lost = student.signalLost;

        card.className = `student-card ${lost ? 'zone-0 signal-lost' : zone.cls}`;

        const bpmEl = card.querySelector('.bpm-value');
        const zoneEl = card.querySelector('.zone-label');
        const tagEl = card.querySelector('.signal-tag');
        const rangeEl = card.querySelector('.zone-range');

        bpmEl.textContent = student.bpm > 0 ? student.bpm : '--';
        bpmEl.classList.toggle('stale', lost);

        if (student.bpm > 0) {
            zoneEl.textContent = lost ? 'Sem sinal' : zone.label;
            rangeEl.textContent = getZoneRangeLabel(zone.id, student.maxBpm);
        }

        tagEl.textContent = sig.text;
        tagEl.className = `signal-tag ${sig.cls}`;
    };

    const updateBleStatus = () => {
        const bleStudents = students.filter(s => s.source === 'ble');
        if (bleStudents.length === 0) {
            bleStatus.classList.add('hidden');
            return;
        }
        const online = bleStudents.filter(s => !s.signalLost).length;
        bleStatus.classList.remove('hidden');
        bleStatus.className = `ble-status ${online === bleStudents.length ? 'ok' : 'warn'}`;
        bleStatus.textContent = `${online}/${bleStudents.length} pulseiras com sinal`;
    };

    // ============================================================
    // Engine (1 tick por segundo)
    // ============================================================
    const simulateStudent = (student) => {
        if (Math.abs(student.bpm - student.targetBpm) < 3) {
            student.targetBpm = Math.floor(Math.random() * (195 - 90 + 1)) + 90;
        }
        if (student.bpm < student.targetBpm) {
            student.bpm += Math.floor(Math.random() * 3) + 1;
        } else if (student.bpm > student.targetBpm) {
            student.bpm -= Math.floor(Math.random() * 3) + 1;
        }
    };

    const accumulate = (student) => {
        const zoneId = getZoneId(student.bpm, student.maxBpm);
        student.zoneSeconds[zoneId] = (student.zoneSeconds[zoneId] || 0) + 1;
        student.maxObservedBpm = Math.max(student.maxObservedBpm, student.bpm);
        student.bpmSum += student.bpm;
        student.bpmCount++;
        // Estimativa calórica (~ FC × 0,075 por segundo em treino funcional)
        student.calories += (student.bpm * 0.075) / 60;
    };

    const tick = () => {
        const now = Date.now();

        students.forEach(student => {
            if (student.source === 'sim') {
                simulateStudent(student);
                student.signalLost = false;
            } else {
                const lastSeen = student.lastPacketAt || student.startedAt;
                const silenceMs = now - lastSeen;
                student.silentSeconds = Math.max(0, Math.floor(silenceMs / 1000));
                student.signalLost =
                    student.bleState !== 'connected' || silenceMs > LOST_SIGNAL_MS;

                // Reconexão automática: se caiu, tenta reatar sem parar o treino.
                if (student.signalLost && student.bleState !== 'connected') {
                    // o intervalo de reconexão cuida disso; aqui só marcamos o estado
                }
            }

            if (student.signalLost) {
                // Lacuna registrada: não inventamos BPM, mas o treino continua.
                student.gapSeconds++;
            } else if (student.bpm > 0) {
                accumulate(student);
            }

            updateStudentCard(student);
        });

        updateBleStatus();
    };

    const startEngine = () => {
        if (tickInterval) clearInterval(tickInterval);
        isRunning = true;
        tickInterval = setInterval(tick, 1000);
    };

    const stopEngine = () => {
        if (tickInterval) clearInterval(tickInterval);
        tickInterval = null;
        isRunning = false;
    };

    const startReconnectLoop = () => {
        if (reconnectInterval) clearInterval(reconnectInterval);
        reconnectInterval = setInterval(async () => {
            if (!isRunning) return;
            for (const student of students) {
                if (student.source !== 'ble' || !student.device) continue;
                if (student.bleState === 'connected' || student.reconnecting) continue;
                const ok = await bindStudent(student);
                if (ok) {
                    // Volta a contar de onde parou — sem zerar estatísticas.
                    updateStudentCard(student);
                }
            }
        }, RECONNECT_INTERVAL_MS);
    };

    const stopReconnectLoop = () => {
        if (reconnectInterval) clearInterval(reconnectInterval);
        reconnectInterval = null;
    };

    // ============================================================
    // Debrief
    // ============================================================
    const renderDebriefReport = () => {
        debriefGrid.innerHTML = '';

        let groupTotalCalories = 0;

        students.forEach(student => {
            const avgBpm = Math.round(student.bpmSum / (student.bpmCount || 1));
            const maxBpm = student.maxObservedBpm;
            const totalCals = Math.round(student.calories);
            groupTotalCalories += totalCals;

            const totalRecorded = student.zoneSeconds.reduce((a, b) => a + b, 0) || 1;

            // Zona predominante (ignora repouso se houve treino)
            let predominantZoneId = 3;
            let maxSeconds = -1;
            for (let z = 1; z <= 5; z++) {
                const s = student.zoneSeconds[z] || 0;
                if (s > maxSeconds) {
                    maxSeconds = s;
                    predominantZoneId = z;
                }
            }
            if (maxSeconds <= 0) predominantZoneId = 0;

            const predominantZone = ZONE_META[predominantZoneId];

            const zPct = [0, 1, 2, 3, 4, 5].map(z =>
                ((student.zoneSeconds[z] || 0) / totalRecorded * 100).toFixed(1)
            );

            let coachTip = '🎯 Treino consistente';
            if (predominantZoneId === 5) coachTip = '🔥 Esforço máximo extremo';
            else if (predominantZoneId === 4) coachTip = '⚡ Limiar alto — ótimo para competição';
            else if (predominantZoneId === 3) coachTip = '💪 Excelente base aeróbica';
            else if (predominantZoneId === 2) coachTip = '⚠️ Pode apertar mais no próximo';
            else if (predominantZoneId <= 1) coachTip = '⚠️ Intensidade baixa nesta sessão';

            const gapText = student.gapSeconds > 0 ? formatTime(student.gapSeconds) : '—';
            const sourceTag = student.source === 'ble' ? 'Pulseira BLE' : 'Simulado';

            const card = document.createElement('div');
            card.className = 'debrief-card';
            card.style.setProperty('--athlete-zone-color', `var(--${predominantZone.cls})`);

            card.innerHTML = `
                <div class="debrief-card-header">
                    <span class="debrief-athlete-name">${student.name}</span>
                    <span class="debrief-band-tag">${sourceTag}</span>
                </div>

                <div class="debrief-stats-row">
                    <div class="stat-item">
                        <span class="stat-num">${totalCals}</span>
                        <span class="stat-lbl">Kcal</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-num">${avgBpm || '--'}</span>
                        <span class="stat-lbl">BPM Médio</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-num">${maxBpm || '--'}</span>
                        <span class="stat-lbl">BPM Pico</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-num">${gapText}</span>
                        <span class="stat-lbl">Sem sinal</span>
                    </div>
                </div>

                <div class="debrief-zone-row">
                    <div class="predominant-badge">
                        <span>●</span>
                        <span>Predominante: ${predominantZone.label}</span>
                    </div>
                    <div class="coach-tip">${coachTip}</div>
                </div>

                <div class="zone-distribution-block">
                    <div class="zone-distribution-header">
                        <span>Distribuição de Zonas</span>
                        <span>% do tempo com sinal</span>
                    </div>
                    <div class="zone-progress-bar">
                        <div class="zone-segment z1" style="width: ${zPct[1]}%" title="Z1: ${zPct[1]}%"></div>
                        <div class="zone-segment z2" style="width: ${zPct[2]}%" title="Z2: ${zPct[2]}%"></div>
                        <div class="zone-segment z3" style="width: ${zPct[3]}%" title="Z3: ${zPct[3]}%"></div>
                        <div class="zone-segment z4" style="width: ${zPct[4]}%" title="Z4: ${zPct[4]}%"></div>
                        <div class="zone-segment z5" style="width: ${zPct[5]}%" title="Z5: ${zPct[5]}%"></div>
                    </div>
                    <div class="zone-legend">
                        <div class="legend-item"><span class="legend-color z1"></span> Z1: ${zPct[1]}%</div>
                        <div class="legend-item"><span class="legend-color z2"></span> Z2: ${zPct[2]}%</div>
                        <div class="legend-item"><span class="legend-color z3"></span> Z3: ${zPct[3]}%</div>
                        <div class="legend-item"><span class="legend-color z4"></span> Z4: ${zPct[4]}%</div>
                        <div class="legend-item"><span class="legend-color z5"></span> Z5: ${zPct[5]}%</div>
                    </div>
                </div>
            `;

            debriefGrid.appendChild(card);
        });

        debriefTotalTime.textContent = formatTime(totalWorkoutSeconds);
        debriefTotalCalories.textContent = `${groupTotalCalories} kcal`;
        debriefTotalAthletes.textContent = `${students.length} atletas`;

        debriefModal.classList.remove('hidden');
    };

    // ============================================================
    // Events
    // ============================================================
    btnStartClass.addEventListener('click', () => {
        if (studentsInputsContainer.children.length === 0) {
            initSetupForm();
        }
        setupModal.classList.remove('hidden');
    });

    btnCancelSetup.addEventListener('click', () => {
        setupModal.classList.add('hidden');
    });

    setupForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const inputRows = Array.from(studentsInputsContainer.querySelectorAll('.input-row-student'));
        const filledRows = inputRows.filter(row =>
            row.querySelector('.student-name-input').value.trim() !== ''
        );

        if (filledRows.length === 0) {
            alert('Por favor, informe o nome de pelo menos um atleta.');
            return;
        }

        // Aviso honesto de capacidade (não bloqueia o piloto).
        const bleRows = filledRows.filter(row => row.bluetoothData);
        if (bleRows.length > BLE_PRACTICAL_LIMIT) {
            const proceed = confirm(
                `Você está iniciando com ${bleRows.length} pulseiras BLE no mesmo computador.\n\n` +
                `O limite prático é ~${BLE_PRACTICAL_LIMIT} conexões simultâneas — acima disso algumas podem cair durante a aula.\n\n` +
                `Para o piloto, recomendamos 6 a 8. Deseja continuar mesmo assim?`
            );
            if (!proceed) return;
        }

        const submitBtn = setupForm.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Conectando...';

        students = [];
        const startedAt = Date.now();
        let validIdx = 1;

        for (const row of filledRows) {
            const name = row.querySelector('.student-name-input').value.trim();
            const ageRaw = row.querySelector('.student-age-input').value;
            const age = ageRaw ? Number(ageRaw) : null;
            const maxBpm = calcMaxBpm(age);
            const startBpm = row.bluetoothData ? 0 : Math.floor(Math.random() * 25) + 85;

            const student = {
                id: validIdx,
                name: name,
                age: age,
                maxBpm: maxBpm,
                bpm: startBpm,
                targetBpm: startBpm + 40,
                maxObservedBpm: 0,
                bpmSum: 0,
                bpmCount: 0,
                zoneSeconds: [0, 0, 0, 0, 0, 0],
                calories: 0,
                gapSeconds: 0,
                source: row.bluetoothData ? 'ble' : 'sim',
                device: row.bluetoothData ? row.bluetoothData.device : null,
                characteristic: row.bluetoothData ? row.bluetoothData.characteristic : null,
                bleState: row.bluetoothData ? 'connecting' : 'none',
                signalLost: false,
                hasEverReceived: false,
                lastPacketAt: 0,
                startedAt: startedAt,
                silentSeconds: 0,
                dataHandler: null,
                disconnectHooked: false,
                reconnecting: false
            };

            students.push(student);

            if (student.source === 'ble') {
                // Se o pareamento falhar aqui, o atleta NÃO vira simulação:
                // fica visível como "erro de conexão" e entra na fila de reconexão.
                await bindStudent(student);
            }

            validIdx++;
        }

        submitBtn.disabled = false;
        submitBtn.textContent = 'Começar Treino';

        totalWorkoutSeconds = 0;
        setupModal.classList.add('hidden');
        btnStartClass.classList.add('hidden');
        btnEndClass.classList.remove('hidden');

        renderDashboard();
        startWorkoutTimer();
        startEngine();
        startReconnectLoop();
        tick();
    });

    btnEndClass.addEventListener('click', () => {
        stopEngine();
        stopWorkoutTimer();
        stopReconnectLoop();
        renderDebriefReport();
    });

    btnResumeWorkout.addEventListener('click', () => {
        debriefModal.classList.add('hidden');
        startWorkoutTimer();
        startEngine();
        startReconnectLoop();
    });

    btnNewWorkout.addEventListener('click', () => {
        stopEngine();
        stopWorkoutTimer();
        stopReconnectLoop();

        // Desconecta as pulseiras para liberar as conexões do adaptador.
        students.forEach(student => {
            if (student.device && student.device.gatt && student.device.gatt.connected) {
                try { student.device.gatt.disconnect(); } catch (e) { /* noop */ }
            }
        });

        students = [];
        totalWorkoutSeconds = 0;
        timerDisplay.textContent = '00:00:00';
        timerContainer.classList.add('hidden');

        debriefModal.classList.add('hidden');
        btnEndClass.classList.add('hidden');
        btnStartClass.classList.remove('hidden');
        bleStatus.classList.add('hidden');

        renderDashboard();
        initSetupForm();
    });

    // Initialize with default state
    initSetupForm();
    renderDashboard();
});
