/* ================================================
   CaloriQ — Application Logic
   Vanilla JavaScript with LocalStorage Persistence
   ================================================ */

(function () {
  'use strict';

  // ---------- Constants ----------
  const STORAGE_KEYS = {
    ENTRIES: 'caloriq_entries',
    GOALS: 'caloriq_goals',
  };

  const MEAL_EMOJIS = {
    breakfast: '🌅',
    lunch: '☀️',
    dinner: '🌙',
    snacks: '🍿',
  };

  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const CIRCUMFERENCE = 2 * Math.PI * 85; // ~534.07

  // ---------- State ----------
  let currentDate = new Date();
  let currentFilter = 'all';
  let deleteTargetId = null;

  // ---------- DOM References ----------
  const $ = (id) => document.getElementById(id);

  const dom = {
    // Header
    dateDisplay: $('date-display'),
    btnPrevDay: $('btn-prev-day'),
    btnNextDay: $('btn-next-day'),

    // Calorie Ring
    ringProgress: $('ring-progress'),
    ringCalories: $('ring-calories'),
    ringGoal: $('ring-goal'),
    remainingCal: $('remaining-cal'),
    totalEntries: $('total-entries'),

    // Macros
    totalProtein: $('total-protein'),
    totalCarbs: $('total-carbs'),
    totalFat: $('total-fat'),
    proteinBar: $('protein-bar'),
    carbsBar: $('carbs-bar'),
    fatBar: $('fat-bar'),

    // Meal Tabs
    mealTabs: $('meal-tabs'),

    // Entries
    entriesList: $('entries-list'),
    emptyState: $('empty-state'),

    // Add Entry
    btnAddEntry: $('btn-add-entry'),
    modalOverlay: $('modal-overlay'),
    modalTitle: $('modal-title'),
    btnModalClose: $('btn-modal-close'),
    foodForm: $('food-form'),
    editId: $('edit-id'),
    foodName: $('food-name'),
    foodMeal: $('food-meal'),
    foodCalories: $('food-calories'),
    foodProtein: $('food-protein'),
    foodCarbs: $('food-carbs'),
    foodFat: $('food-fat'),
    btnCancel: $('btn-cancel'),
    btnSubmit: $('btn-submit'),

    // Goals
    goalCalories: $('goal-calories'),
    goalProtein: $('goal-protein'),
    goalCarbs: $('goal-carbs'),
    goalFat: $('goal-fat'),
    btnSaveGoals: $('btn-save-goals'),

    // Weekly
    weeklyChart: $('weekly-chart'),

    // Toast
    toast: $('toast'),
    toastIcon: $('toast-icon'),
    toastMessage: $('toast-message'),

    // Confirm Delete
    confirmOverlay: $('confirm-overlay'),
    btnConfirmCancel: $('btn-confirm-cancel'),
    btnConfirmDelete: $('btn-confirm-delete'),
  };

  // ---------- LocalStorage Helpers ----------
  function loadEntries() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.ENTRIES);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveEntries(entries) {
    localStorage.setItem(STORAGE_KEYS.ENTRIES, JSON.stringify(entries));
  }

  function loadGoals() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.GOALS);
      return raw ? JSON.parse(raw) : { calories: 2000, protein: 150, carbs: 250, fat: 65 };
    } catch {
      return { calories: 2000, protein: 150, carbs: 250, fat: 65 };
    }
  }

  function saveGoals(goals) {
    localStorage.setItem(STORAGE_KEYS.GOALS, JSON.stringify(goals));
  }

  // ---------- Date Helpers ----------
  function dateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatDate(date) {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (dateKey(date) === dateKey(today)) return 'Today';
    if (dateKey(date) === dateKey(yesterday)) return 'Yesterday';
    if (dateKey(date) === dateKey(tomorrow)) return 'Tomorrow';

    return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
  }

  function isSameDay(d1, d2) {
    return dateKey(d1) === dateKey(d2);
  }

  // ---------- Generate Unique ID ----------
  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  // ---------- Get Entries for Date ----------
  function getEntriesForDate(date) {
    const allEntries = loadEntries();
    const key = dateKey(date);
    return allEntries[key] || [];
  }

  // ---------- Update Display ----------
  function updateDateDisplay() {
    dom.dateDisplay.textContent = formatDate(currentDate);

    // Disable next day button if it's today or future
    const today = new Date();
    today.setHours(23, 59, 59, 999);
  }

  function updateStats() {
    const entries = getEntriesForDate(currentDate);
    const goals = loadGoals();

    const totals = entries.reduce(
      (acc, e) => {
        acc.calories += e.calories || 0;
        acc.protein += e.protein || 0;
        acc.carbs += e.carbs || 0;
        acc.fat += e.fat || 0;
        return acc;
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );

    // Calorie ring
    const progress = Math.min(totals.calories / goals.calories, 1);
    const offset = CIRCUMFERENCE - progress * CIRCUMFERENCE;
    dom.ringProgress.style.strokeDashoffset = offset;

    // Animate calorie number
    animateNumber(dom.ringCalories, totals.calories);
    dom.ringGoal.textContent = goals.calories;

    const remaining = Math.max(goals.calories - totals.calories, 0);
    dom.remainingCal.textContent = remaining;
    dom.totalEntries.textContent = entries.length;

    // Macros
    dom.totalProtein.textContent = `${Math.round(totals.protein)}g`;
    dom.totalCarbs.textContent = `${Math.round(totals.carbs)}g`;
    dom.totalFat.textContent = `${Math.round(totals.fat)}g`;

    const proteinPct = Math.min((totals.protein / goals.protein) * 100, 100);
    const carbsPct = Math.min((totals.carbs / goals.carbs) * 100, 100);
    const fatPct = Math.min((totals.fat / goals.fat) * 100, 100);

    dom.proteinBar.style.width = `${proteinPct}%`;
    dom.carbsBar.style.width = `${carbsPct}%`;
    dom.fatBar.style.width = `${fatPct}%`;

    // Ring color change when over goal
    if (totals.calories > goals.calories) {
      dom.ringProgress.style.stroke = 'var(--danger)';
      dom.ringProgress.style.filter = 'drop-shadow(0 0 8px var(--danger-glow))';
    } else {
      dom.ringProgress.style.stroke = '';
      dom.ringProgress.style.filter = '';
    }
  }

  function animateNumber(el, target) {
    const current = parseInt(el.textContent) || 0;
    if (current === target) return;

    const duration = 600;
    const startTime = performance.now();

    function step(timestamp) {
      const elapsed = timestamp - startTime;
      const pct = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - pct, 3); // ease-out cubic
      const value = Math.round(current + (target - current) * eased);
      el.textContent = value;
      if (pct < 1) requestAnimationFrame(step);
    }

    requestAnimationFrame(step);
  }

  function renderEntries() {
    const entries = getEntriesForDate(currentDate);
    const filtered = currentFilter === 'all' ? entries : entries.filter((e) => e.meal === currentFilter);

    dom.entriesList.innerHTML = '';

    if (filtered.length === 0) {
      dom.emptyState.classList.add('visible');
    } else {
      dom.emptyState.classList.remove('visible');

      filtered.forEach((entry, idx) => {
        const card = document.createElement('div');
        card.className = 'entry-card';
        card.style.animationDelay = `${idx * 0.05}s`;
        card.dataset.id = entry.id;

        const proteinTag = entry.protein ? `<span class="entry-macro-tag protein-tag">P ${Math.round(entry.protein)}g</span>` : '';
        const carbsTag = entry.carbs ? `<span class="entry-macro-tag carbs-tag">C ${Math.round(entry.carbs)}g</span>` : '';
        const fatTag = entry.fat ? `<span class="entry-macro-tag fat-tag">F ${Math.round(entry.fat)}g</span>` : '';

        card.innerHTML = `
          <div class="entry-meal-badge">${MEAL_EMOJIS[entry.meal] || '🍽️'}</div>
          <div class="entry-info">
            <div class="entry-name" title="${escapeHtml(entry.name)}">${escapeHtml(entry.name)}</div>
            <div class="entry-macros">${proteinTag}${carbsTag}${fatTag}</div>
          </div>
          <div class="entry-calories">${entry.calories}<span class="entry-calories-unit"> kcal</span></div>
          <div class="entry-actions">
            <button class="entry-btn edit-btn" aria-label="Edit entry" data-id="${entry.id}">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            </button>
            <button class="entry-btn delete-btn" aria-label="Delete entry" data-id="${entry.id}">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        `;

        dom.entriesList.appendChild(card);
      });
    }
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // ---------- Weekly Chart ----------
  function renderWeeklyChart() {
    const today = new Date();
    const goals = loadGoals();
    dom.weeklyChart.innerHTML = '';

    // Get last 7 days
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      days.push(d);
    }

    // Find max calories for scaling
    let maxCal = goals.calories;
    days.forEach((d) => {
      const entries = getEntriesForDate(d);
      const total = entries.reduce((sum, e) => sum + (e.calories || 0), 0);
      if (total > maxCal) maxCal = total;
    });

    days.forEach((d) => {
      const entries = getEntriesForDate(d);
      const total = entries.reduce((sum, e) => sum + (e.calories || 0), 0);
      const heightPct = maxCal > 0 ? (total / maxCal) * 100 : 0;
      const isToday = isSameDay(d, today);
      const isOver = total > goals.calories;

      const dayEl = document.createElement('div');
      dayEl.className = 'chart-day';

      dayEl.innerHTML = `
        <div class="chart-bar-wrapper">
          <div class="chart-bar ${isToday ? 'today' : ''} ${isOver ? 'over-goal' : ''}"
               style="height: ${Math.max(heightPct, 3)}%"
               data-cal="${total} kcal"></div>
        </div>
        <span class="chart-label ${isToday ? 'today-label' : ''}">${DAY_NAMES[d.getDay()]}</span>
      `;

      dom.weeklyChart.appendChild(dayEl);
    });
  }

  // ---------- Goals ----------
  function loadGoalsToUI() {
    const goals = loadGoals();
    dom.goalCalories.value = goals.calories;
    dom.goalProtein.value = goals.protein;
    dom.goalCarbs.value = goals.carbs;
    dom.goalFat.value = goals.fat;
  }

  // ---------- Modal ----------
  function openModal(editEntry = null) {
    dom.modalOverlay.classList.add('active');
    document.body.style.overflow = 'hidden';

    if (editEntry) {
      dom.modalTitle.textContent = 'Edit Food';
      dom.editId.value = editEntry.id;
      dom.foodName.value = editEntry.name;
      dom.foodMeal.value = editEntry.meal;
      dom.foodCalories.value = editEntry.calories;
      dom.foodProtein.value = editEntry.protein || '';
      dom.foodCarbs.value = editEntry.carbs || '';
      dom.foodFat.value = editEntry.fat || '';
    } else {
      dom.modalTitle.textContent = 'Add Food';
      dom.editId.value = '';
      dom.foodForm.reset();
    }

    setTimeout(() => dom.foodName.focus(), 300);
  }

  function closeModal() {
    dom.modalOverlay.classList.remove('active');
    document.body.style.overflow = '';
    dom.foodForm.reset();
    dom.editId.value = '';
  }

  // ---------- Toast ----------
  let toastTimeout;
  function showToast(message, icon = '✓') {
    dom.toastIcon.textContent = icon;
    dom.toastMessage.textContent = message;
    dom.toast.classList.add('visible');

    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      dom.toast.classList.remove('visible');
    }, 2500);
  }

  // ---------- Confirm Delete ----------
  function openConfirmDelete(id) {
    deleteTargetId = id;
    dom.confirmOverlay.classList.add('active');
  }

  function closeConfirmDelete() {
    deleteTargetId = null;
    dom.confirmOverlay.classList.remove('active');
  }

  // ---------- CRUD Operations ----------
  function addEntry(entry) {
    const allEntries = loadEntries();
    const key = dateKey(currentDate);
    if (!allEntries[key]) allEntries[key] = [];
    allEntries[key].push(entry);
    saveEntries(allEntries);
  }

  function updateEntry(id, updatedData) {
    const allEntries = loadEntries();
    const key = dateKey(currentDate);
    if (!allEntries[key]) return;

    allEntries[key] = allEntries[key].map((e) => (e.id === id ? { ...e, ...updatedData } : e));
    saveEntries(allEntries);
  }

  function deleteEntry(id) {
    const allEntries = loadEntries();
    const key = dateKey(currentDate);
    if (!allEntries[key]) return;

    allEntries[key] = allEntries[key].filter((e) => e.id !== id);
    if (allEntries[key].length === 0) delete allEntries[key];
    saveEntries(allEntries);
  }

  // ---------- Full Refresh ----------
  function refresh() {
    updateDateDisplay();
    updateStats();
    renderEntries();
    renderWeeklyChart();
  }

  // ---------- Event Listeners ----------
  function initEvents() {
    // Date navigation
    dom.btnPrevDay.addEventListener('click', () => {
      currentDate.setDate(currentDate.getDate() - 1);
      refresh();
    });

    dom.btnNextDay.addEventListener('click', () => {
      currentDate.setDate(currentDate.getDate() + 1);
      refresh();
    });

    // Date display click -> go to today
    dom.dateDisplay.addEventListener('click', () => {
      currentDate = new Date();
      refresh();
    });

    // Meal Tabs
    dom.mealTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.meal-tab');
      if (!tab) return;

      dom.mealTabs.querySelectorAll('.meal-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      currentFilter = tab.dataset.meal;
      renderEntries();
    });

    // Add Entry
    dom.btnAddEntry.addEventListener('click', () => openModal());
    dom.btnModalClose.addEventListener('click', closeModal);
    dom.btnCancel.addEventListener('click', closeModal);

    // Modal overlay click to close
    dom.modalOverlay.addEventListener('click', (e) => {
      if (e.target === dom.modalOverlay) closeModal();
    });

    // Form Submit
    dom.foodForm.addEventListener('submit', (e) => {
      e.preventDefault();

      const data = {
        name: dom.foodName.value.trim(),
        meal: dom.foodMeal.value,
        calories: parseInt(dom.foodCalories.value) || 0,
        protein: parseFloat(dom.foodProtein.value) || 0,
        carbs: parseFloat(dom.foodCarbs.value) || 0,
        fat: parseFloat(dom.foodFat.value) || 0,
      };

      if (!data.name || data.calories <= 0) return;

      const editId = dom.editId.value;

      if (editId) {
        updateEntry(editId, data);
        showToast('Entry updated!', '✓');
      } else {
        data.id = generateId();
        data.timestamp = Date.now();
        addEntry(data);
        showToast('Food added!', '🎉');
      }

      closeModal();
      refresh();
    });

    // Edit / Delete buttons (delegated)
    dom.entriesList.addEventListener('click', (e) => {
      const editBtn = e.target.closest('.edit-btn');
      const deleteBtn = e.target.closest('.delete-btn');

      if (editBtn) {
        const id = editBtn.dataset.id;
        const entries = getEntriesForDate(currentDate);
        const entry = entries.find((en) => en.id === id);
        if (entry) openModal(entry);
      }

      if (deleteBtn) {
        const id = deleteBtn.dataset.id;
        openConfirmDelete(id);
      }
    });

    // Confirm Delete
    dom.btnConfirmCancel.addEventListener('click', closeConfirmDelete);
    dom.confirmOverlay.addEventListener('click', (e) => {
      if (e.target === dom.confirmOverlay) closeConfirmDelete();
    });

    dom.btnConfirmDelete.addEventListener('click', () => {
      if (!deleteTargetId) return;

      // Animate removal
      const card = dom.entriesList.querySelector(`[data-id="${deleteTargetId}"]`);
      if (card) {
        card.classList.add('removing');
        setTimeout(() => {
          deleteEntry(deleteTargetId);
          closeConfirmDelete();
          refresh();
          showToast('Entry deleted', '🗑️');
        }, 300);
      } else {
        deleteEntry(deleteTargetId);
        closeConfirmDelete();
        refresh();
        showToast('Entry deleted', '🗑️');
      }
    });

    // Save Goals
    dom.btnSaveGoals.addEventListener('click', () => {
      const goals = {
        calories: parseInt(dom.goalCalories.value) || 2000,
        protein: parseInt(dom.goalProtein.value) || 150,
        carbs: parseInt(dom.goalCarbs.value) || 250,
        fat: parseInt(dom.goalFat.value) || 65,
      };
      saveGoals(goals);
      showToast('Goals saved!', '🎯');
      refresh();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (dom.confirmOverlay.classList.contains('active')) {
          closeConfirmDelete();
        } else if (dom.modalOverlay.classList.contains('active')) {
          closeModal();
        }
      }

      // Ctrl/Cmd + N to add new entry
      if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
        e.preventDefault();
        openModal();
      }
    });
  }

  // ---------- Initialize ----------
  function init() {
    loadGoalsToUI();
    initEvents();
    refresh();
  }

  // Start app
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
