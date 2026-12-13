let goalUsd = Number(localStorage.getItem('goalUsd')) || 25000;
let usdRate = 41.5;

let savedUsd = Number(localStorage.getItem('savedUsd')) || 0;
let history = JSON.parse(localStorage.getItem('savedHistory')) || [];

let pendingUah = 0;
let pendingType = 'add';

const goalDisplay = document.getElementById('goalDisplay');
const editGoalBtn = document.getElementById('editGoalBtn');
const rateEl = document.getElementById('rate');
const totalEl = document.getElementById('total');
const totalUahEl = document.getElementById('totalUah');
const percentEl = document.getElementById('percent');
const progressBar = document.getElementById('progressBar');
const forecastBox = document.getElementById('forecastBox');
const analyticsBox = document.getElementById('analyticsBox');
const sourcesStats = document.getElementById('sourcesStats');
const inputEl = document.getElementById('amount');
const addBtn = document.getElementById('addBtn');
const subBtn = document.getElementById('subBtn');
const exportBtn = document.getElementById('exportBtn');
const clearBtn = document.getElementById('clearBtn');
const historyList = document.getElementById('historyList');
const entriesCount = document.getElementById('entriesCount');
const emptyHistoryMsg = document.getElementById('emptyHistoryMsg');
const presetBtns = document.querySelectorAll('.preset-btn');

const sourceModal = document.getElementById('sourceModal');
const modalTitle = document.getElementById('modalTitle');
const customSourceInput = document.getElementById('customSourceInput');
const confirmSourceBtn = document.getElementById('confirmSourceBtn');
const cancelSourceBtn = document.getElementById('cancelSourceBtn');
const tagBtns = document.querySelectorAll('.tag-btn');

// Подтягиваем актуальный курс доллара НБУ
fetch('https://bank.gov.ua')
    .then(response => response.json())
    .then(data => {
        if (data && data[0] && data[0].rate) {
            usdRate = data[0].rate;
            rateEl.textContent = usdRate.toFixed(2);
            updateUI();
        }
    })
    .catch(() => {
        rateEl.textContent = usdRate + ' (офлайн)';
    });

function calculateForecast() {
    if (savedUsd >= goalUsd) {
        forecastBox.innerHTML = '🎉 <b>Цель достигнута!</b> Пора выбирать квартиру!';
        return;
    }
    if (history.length === 0 || savedUsd <= 0) {
        forecastBox.textContent = 'Добавь первое пополнение, чтобы увидеть прогноз даты покупки';
        return;
    }

    const avgPerEntry = savedUsd / history.length;
    const remainingUsd = goalUsd - savedUsd;
    const entriesLeft = Math.ceil(remainingUsd / avgPerEntry);

    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + entriesLeft);
    const dateString = targetDate.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });

    forecastBox.innerHTML = `
        Средний шаг: <b>+${avgPerEntry.toFixed(1)} $</b> за запись.<br>
        Осталось примерно <b>${entriesLeft}</b> таких пополнений (ориентир: <b>${dateString}</b>).
    `;
}

function renderAnalytics() {
    const incomeTotals = {};
    let totalIncomeUah = 0;

    history.forEach(function(item) {
        if (item.uah > 0) {
            const src = item.source || 'Другое';
            incomeTotals[src] = (incomeTotals[src] || 0) + item.uah;
            totalIncomeUah += item.uah;
        }
    });

    if (totalIncomeUah === 0) {
        analyticsBox.classList.add('hidden');
        return;
    }

    analyticsBox.classList.remove('hidden');
    sourcesStats.innerHTML = '';

    const sortedSources = Object.entries(incomeTotals).sort((a, b) => b[1] - a[1]);

    sortedSources.forEach(function([source, uahSum]) {
        const pct = ((uahSum / totalIncomeUah) * 100).toFixed(0);
        const row = document.createElement('div');
        row.className = 'stat-row';
        row.innerHTML = `
            <div class="stat-header">
                <span>${source}</span>
                <span><b>${uahSum} ₴</b> (${pct}%)</span>
            </div>
            <div class="stat-bar-bg">
                <div class="stat-bar-fill" style="width: ${pct}%"></div>
            </div>
        `;
        sourcesStats.appendChild(row);
    });
}

function updateUI() {
    goalDisplay.textContent = goalUsd;
    totalEl.textContent = savedUsd.toFixed(2);
    totalUahEl.textContent = Math.round(savedUsd * usdRate);
    
    const percent = (savedUsd / goalUsd) * 100;
    percentEl.textContent = percent.toFixed(2);
    progressBar.style.width = Math.min(percent, 100) + '%';
    
    localStorage.setItem('goalUsd', goalUsd);
    localStorage.setItem('savedUsd', savedUsd);
    localStorage.setItem('savedHistory', JSON.stringify(history));

    calculateForecast();
    renderAnalytics();

    entriesCount.textContent = `Записей: ${history.length}`;
    emptyHistoryMsg.classList.toggle('hidden', history.length > 0);

    historyList.innerHTML = '';
    history.forEach(function(item, index) {
        const row = document.createElement('tr');
        const sign = item.uah > 0 ? '+' : '';
        const colorClass = item.uah > 0 ? 'plus-text' : 'minus-text';
        const sourceText = item.source || 'Без тега';
        
        row.innerHTML = `
            <td><b>День ${index + 1}</b><br><small style="color:#888">${item.date}</small></td>
            <td><span class="source-badge">${sourceText}</span></td>
            <td class="${colorClass}">${sign}${item.uah} ₴</td>
            <td class="${colorClass}">${sign}${item.usd.toFixed(2)} $</td>
            <td><button class="del-row-btn" data-index="${index}" title="Удалить запись">✖</button></td>
        `;
        historyList.appendChild(row);
    });

    document.querySelectorAll('.del-row-btn').forEach(function(btn) {
        btn.addEventListener('click', function() {
            const idx = Number(btn.getAttribute('data-index'));
            const removedItem = history[idx];
            savedUsd = Math.max(0, savedUsd - removedItem.usd);
            history.splice(idx, 1);
            updateUI();
        });
    });
}

function openSourceMenu(uah, type) {
    if (uah <= 0) return;
    if (type === 'sub' && savedUsd - (uah / usdRate) < 0) {
        alert('Нельзя убрать больше, чем накоплено!');
        return;
    }

    pendingUah = uah;
    pendingType = type;
    modalTitle.textContent = type === 'add' ? `Откуда пришли ${uah} ₴?` : `На что ушли ${uah} ₴?`;
    customSourceInput.value = '';
    sourceModal.classList.remove('hidden');
    customSourceInput.focus();
}

function finishOperation(sourceName) {
    const finalSource = sourceName.trim() || 'Другое';
    const usd = pendingUah / usdRate;
    const today = new Date().toLocaleDateString('ru-RU');

    if (pendingType === 'add') {
        savedUsd += usd;
        history.push({ date: today, uah: pendingUah, usd: usd, source: finalSource });
    } else {
        savedUsd -= usd;
        history.push({ date: today, uah: -pendingUah, usd: -usd, source: finalSource });
    }

    inputEl.value = '';
    sourceModal.classList.add('hidden');
    updateUI();
}

addBtn.addEventListener('click', function() {
    openSourceMenu(Number(inputEl.value), 'add');
});

inputEl.addEventListener('keydown', function(event) {
    if (event.key === 'Enter') {
        openSourceMenu(Number(inputEl.value), 'add');
    }
});

presetBtns.forEach(function(btn) {
    btn.addEventListener('click', function() {
        const uah = Number(btn.getAttribute('data-uah'));
        openSourceMenu(uah, 'add');
    });
});

subBtn.addEventListener('click', function() {
    openSourceMenu(Number(inputEl.value), 'sub');
});

tagBtns.forEach(function(btn) {
    btn.addEventListener('click', function() {
        finishOperation(btn.getAttribute('data-source'));
    });
});

confirmSourceBtn.addEventListener('click', function() {
    finishOperation(customSourceInput.value);
});

customSourceInput.addEventListener('keydown', function(event) {
    if (event.key === 'Enter') {
        finishOperation(customSourceInput.value);
    }
});

cancelSourceBtn.addEventListener('click', function() {
    sourceModal.classList.add('hidden');
});

document.addEventListener('keydown', function(event) {
    if (event.key === 'Escape' && !sourceModal.classList.contains('hidden')) {
        sourceModal.classList.add('hidden');
    }
});

editGoalBtn.addEventListener('click', function() {
    const newGoal = prompt('Введи новую цель в долларах ($):', goalUsd);
    if (newGoal && Number(newGoal) > 0) {
        goalUsd = Number(newGoal);
        updateUI();
    }
});

exportBtn.addEventListener('click', function() {
    const backupData = {
        goalUsd: goalUsd,
        savedUsd: savedUsd,
        history: history,
        exportedAt: new Date().toLocaleString('ru-RU')
    };
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kopilka-backup.json';
    a.click();
    URL.revokeObjectURL(url);
});

clearBtn.addEventListener('click', function() {
    if (confirm('Точно удалить все записи и обнулить копилку?')) {
        savedUsd = 0;
        history = [];
        updateUI();
    }
});

updateUI();