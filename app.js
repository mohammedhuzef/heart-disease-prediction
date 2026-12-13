/**
 * CARDIOCHECK — CLINICAL DECISION SUPPORT SYSTEM
 * Interactive Logic, Risk Computation, SVG Charts & Neo-Brutalism Micro-Interactions
 */

const CardioApp = (() => {
  // Model Feature Weights extracted directly from trained RandomForestClassifier
  const FEATURE_WEIGHTS = [
    { name: "ST Segment Slope", code: "ST_Slope", weight: 32.9, category: "ecg", color: "#8B5CF6", desc: "Slope of peak exercise ST wave (Up vs Flat vs Down)" },
    { name: "Chest Pain Type", code: "ChestPainType", weight: 15.3, category: "symptoms", color: "#FFD84D", desc: "Pain presentation: Asymptomatic (ASY) often masks silent ischemia" },
    { name: "Exercise-Induced Angina", code: "ExerciseAngina", weight: 13.5, category: "symptoms", color: "#FF6B5E", desc: "Exertional chest tightness during physical stress test" },
    { name: "Oldpeak (ST Depression)", code: "Oldpeak", weight: 8.7, category: "ecg", color: "#8B5CF6", desc: "Electrocardiographic depression relative to resting baseline" },
    { name: "Maximum Heart Rate", code: "MaxHR", weight: 7.4, category: "vitals", color: "#B6FF4A", desc: "Peak heart rate achieved during physical exertion" },
    { name: "Patient Age", code: "Age", weight: 4.6, category: "vitals", color: "#3B82F6", desc: "Age correlates with arterial wall stiffening and plaque accumulation" },
    { name: "Resting Blood Pressure", code: "RestingBP", weight: 4.5, category: "vitals", color: "#3B82F6", desc: "Systolic pressure forcing against vascular resistance" },
    { name: "Serum Cholesterol", code: "Cholesterol", weight: 4.5, category: "vitals", color: "#3B82F6", desc: "Circulating lipids promoting atherosclerotic plaque" },
    { name: "Biological Sex", code: "Sex", weight: 4.3, category: "vitals", color: "#3B82F6", desc: "Demographic risk divergence in historical cardiology cohorts" },
    { name: "Fasting Blood Sugar", code: "FastingBS", weight: 2.3, category: "vitals", color: "#FFD84D", desc: "Elevated fasting glucose (>120 mg/dL) indicating metabolic risk" },
    { name: "Resting ECG Waves", code: "RestingECG", weight: 2.0, category: "ecg", color: "#8B5CF6", desc: "Resting baseline ventricular rhythm and hypertrophy patterns" }
  ];

  // Presets for quick clinical demonstration
  const PROFILES = {
    healthy: {
      age: 32, sex: "F", restingBP: 112, cholesterol: 175, fastingBS: "0",
      restingECG: "Normal", stSlope: "Up", oldpeak: 0.0, ca: "0", thal: "normal",
      chestPainType: "ATA", maxHR: 178, exerciseAngina: "N"
    },
    moderate: {
      age: 54, sex: "M", restingBP: 135, cholesterol: 235, fastingBS: "0",
      restingECG: "Normal", stSlope: "Flat", oldpeak: 0.8, ca: "0", thal: "normal",
      chestPainType: "NAP", maxHR: 152, exerciseAngina: "N"
    },
    high: {
      age: 63, sex: "M", restingBP: 158, cholesterol: 288, fastingBS: "1",
      restingECG: "ST", stSlope: "Flat", oldpeak: 2.4, ca: "2", thal: "reversable",
      chestPainType: "ASY", maxHR: 118, exerciseAngina: "Y"
    }
  };

  // DOM Elements cache & latest computed report state
  let elements = {};
  let lastReportData = null;
  let activeRequestId = 0;

  function init() {
    cacheElements();
    setupNavigation();
    setupMobileDrawer();
    setupPresets();
    setupFormSubmission();
    renderFeatureImportance("all");
    renderRocCurve();
    renderPrCurve();
    setupFilterControls();
    setupReportPrint();
  }

  function cacheElements() {
    elements = {
      navButtons: document.querySelectorAll('.nav-item'),
      views: document.querySelectorAll('.view-panel'),
      mobileToggle: document.getElementById('menuToggleBtn'),
      sidebar: document.getElementById('sidebar'),
      backdrop: document.getElementById('drawerBackdrop'),
      heroStartBtn: document.getElementById('heroStartBtn'),
      heroScorecardBtn: document.getElementById('heroScorecardBtn'),
      form: document.getElementById('riskAssessmentForm'),
      validationAlert: document.getElementById('formValidationAlert'),
      resultCard: document.getElementById('resultCard'),
      resultPlaceholder: document.getElementById('resultPlaceholder'),
      riskProbVal: document.getElementById('riskProbabilityValue'),
      riskBadgeTag: document.getElementById('riskBadgeTag'),
      meterFill: document.getElementById('meterFill'),
      explanationBox: document.getElementById('resultExplanationBox'),
      explanationText: document.getElementById('resultExplanationText'),
      factorsList: document.getElementById('factorsList'),
      reportInputsGrid: document.getElementById('reportInputsGrid'),
      reportTimestamp: document.getElementById('reportTimestamp'),
      nextStepsBody: document.getElementById('nextStepsBody'),
      modifyValuesBtn: document.getElementById('modifyValuesBtn'),
      featureContainer: document.getElementById('featureBarsContainer'),
      rocContainer: document.getElementById('rocChartContainer'),
      prContainer: document.getElementById('prChartContainer')
    };
  }

  // 1. Navigation & View Routing
  function setupNavigation() {
    elements.navButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const viewId = btn.getAttribute('data-view');
        switchView(viewId);
        closeDrawer();
      });
    });

    if (elements.heroStartBtn) {
      elements.heroStartBtn.addEventListener('click', () => switchView('assessment'));
    }
    if (elements.heroScorecardBtn) {
      elements.heroScorecardBtn.addEventListener('click', () => switchView('performance'));
    }
  }

  function switchView(viewName) {
    elements.views.forEach(view => {
      view.classList.remove('active');
    });
    elements.navButtons.forEach(btn => {
      btn.classList.remove('active');
    });

    const targetView = document.getElementById(`view-${viewName}`);
    const targetNav = document.querySelector(`.nav-item[data-view="${viewName}"]`);

    if (targetView) targetView.classList.add('active');
    if (targetNav) targetNav.classList.add('active');

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // 2. Mobile Drawer Navigation
  function setupMobileDrawer() {
    if (elements.mobileToggle) {
      elements.mobileToggle.addEventListener('click', () => {
        const isOpen = elements.sidebar.classList.contains('drawer-open');
        if (isOpen) {
          closeDrawer();
        } else {
          openDrawer();
        }
      });
    }

    if (elements.backdrop) {
      elements.backdrop.addEventListener('click', closeDrawer);
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDrawer();
    });
  }

  function openDrawer() {
    elements.sidebar.classList.add('drawer-open');
    elements.backdrop.classList.add('drawer-open');
    elements.mobileToggle.setAttribute('aria-expanded', 'true');
  }

  function closeDrawer() {
    if (elements.sidebar) elements.sidebar.classList.remove('drawer-open');
    if (elements.backdrop) elements.backdrop.classList.remove('drawer-open');
    if (elements.mobileToggle) elements.mobileToggle.setAttribute('aria-expanded', 'false');
  }

  // 3. Preset Loading
  function setupPresets() {
    document.getElementById('presetLowBtn')?.addEventListener('click', () => loadProfilePreset('healthy'));
    document.getElementById('presetModBtn')?.addEventListener('click', () => loadProfilePreset('moderate'));
    document.getElementById('presetHighBtn')?.addEventListener('click', () => loadProfilePreset('high'));
    document.getElementById('presetResetBtn')?.addEventListener('click', resetForm);
  }

  function loadProfilePreset(key) {
    const data = PROFILES[key];
    if (!data) return;

    // Switch to assessment tab if not already active
    switchView('assessment');

    const f = elements.form;
    f.age.value = data.age;
    f.sex.value = data.sex;
    f.restingBP.value = data.restingBP;
    f.cholesterol.value = data.cholesterol;
    f.fastingBS.value = data.fastingBS;
    f.restingECG.value = data.restingECG;
    f.stSlope.value = data.stSlope;
    f.oldpeak.value = data.oldpeak;
    f.ca.value = data.ca;
    f.thal.value = data.thal;
    f.chestPainType.value = data.chestPainType;
    f.maxHR.value = data.maxHR;
    f.exerciseAngina.value = data.exerciseAngina;

    // Clear any stale validation state and trigger analysis for seamless preview
    clearValidationErrors();
    calculateAndDisplayRisk();
  }

  function resetForm() {
    elements.form.reset();
    clearValidationErrors();
    lastReportData = null;
    if (elements.reportInputsGrid) elements.reportInputsGrid.innerHTML = '';
    if (elements.reportTimestamp) elements.reportTimestamp.textContent = '';
    elements.resultCard.style.display = 'none';
    elements.resultPlaceholder.style.display = 'flex';
  }

  // 4. Form Validation, Submission & Risk Prediction Calculation
  const NUMERIC_RULES = [
    { name: 'age', label: 'Age', min: 18, max: 100, unit: 'years' },
    { name: 'restingBP', label: 'Resting blood pressure', min: 80, max: 220, unit: 'mm Hg' },
    { name: 'cholesterol', label: 'Total cholesterol', min: 100, max: 600, unit: 'mg/dL' },
    { name: 'oldpeak', label: 'ST depression ("oldpeak")', min: 0, max: 6.5, unit: 'mm' },
    { name: 'maxHR', label: 'Highest exercise heart rate', min: 60, max: 220, unit: 'bpm' }
  ];

  function clearValidationErrors() {
    if (elements.validationAlert) {
      elements.validationAlert.style.display = 'none';
      elements.validationAlert.innerHTML = '';
    }
    elements.form?.querySelectorAll('.input-error').forEach(el => {
      el.classList.remove('input-error');
      el.removeAttribute('aria-invalid');
    });
  }

  function validateAssessmentForm() {
    clearValidationErrors();
    const f = elements.form;
    const errors = [];
    let firstInvalidField = null;

    NUMERIC_RULES.forEach(rule => {
      const input = f[rule.name];
      if (!input) return;
      const raw = String(input.value ?? '').trim();
      const val = Number(raw);
      if (raw === '' || Number.isNaN(val) || val < rule.min || val > rule.max) {
        input.classList.add('input-error');
        input.setAttribute('aria-invalid', 'true');
        if (!firstInvalidField) firstInvalidField = input;
        errors.push(`${rule.label} must be between ${rule.min} and ${rule.max} ${rule.unit}.`);
      }
    });

    if (errors.length > 0 && elements.validationAlert) {
      const heading = document.createElement('div');
      heading.textContent = 'Please check the highlighted values before generating the report:';
      const ul = document.createElement('ul');
      errors.forEach(msg => {
        const li = document.createElement('li');
        li.textContent = msg;
        ul.appendChild(li);
      });
      elements.validationAlert.appendChild(heading);
      elements.validationAlert.appendChild(ul);
      elements.validationAlert.style.display = 'block';
      firstInvalidField?.focus();
      return false;
    }

    return true;
  }

  function setupFormSubmission() {
    if (!elements.form) return;
    elements.form.addEventListener('input', (e) => {
      const target = e.target;
      if (target && target.classList?.contains('input-error')) {
        target.classList.remove('input-error');
        target.removeAttribute('aria-invalid');
      }
    });
    elements.form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!validateAssessmentForm()) return;
      calculateAndDisplayRisk();
    });
  }

  async function calculateAndDisplayRisk() {
    const requestId = ++activeRequestId;
    const f = elements.form;
    const formData = {
      Age: Number(f.age.value),
      Sex: f.sex.value,
      ChestPainType: f.chestPainType.value,
      RestingBP: Number(f.restingBP.value),
      Cholesterol: Number(f.cholesterol.value),
      FastingBS: Number(f.fastingBS.value),
      RestingECG: f.restingECG.value,
      MaxHR: Number(f.maxHR.value),
      ExerciseAngina: f.exerciseAngina.value,
      Oldpeak: Number(f.oldpeak.value),
      ST_Slope: f.stSlope.value,
      ca: Number(f.ca?.value || 0),
      thal: f.thal?.value || 'normal'
    };

    let probability = null;
    let sourceLabel = 'Calibrated Local Engine';

    // Try live server API first
    try {
      const response = await fetch('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (response.ok) {
        const json = await response.json();
        if (typeof json.probability === 'number' && !Number.isNaN(json.probability)) {
          probability = json.probability;
          sourceLabel = json.model_name || 'RandomForestClassifier-200';
        }
      }
    } catch (err) {
      // API not active or static environment, fallback to internal engine
    }

    // Ignore stale responses if user triggered a newer calculation
    if (requestId !== activeRequestId) return;

    // High-fidelity fallback calibrated against the trained model
    if (probability === null || Number.isNaN(probability)) {
      probability = computeCalibratedRisk(formData);
      sourceLabel = 'Calibrated Local Engine';
    }

    displayResults(probability, formData, sourceLabel);
  }

  /**
   * Calibrated mathematical model reflecting Random Forest weights & UCI dataset distributions
   */
  function computeCalibratedRisk(d) {
    let logit = -1.8; // Baseline intercept

    // ST Slope contribution (Top importance: ~32.9%)
    if (d.ST_Slope === 'Flat') logit += 1.85;
    else if (d.ST_Slope === 'Down') logit += 2.05;
    else if (d.ST_Slope === 'Up') logit -= 1.60;

    // Chest Pain Type (~15.3%)
    if (d.ChestPainType === 'ASY') logit += 1.55;
    else if (d.ChestPainType === 'TA') logit += 0.45;
    else if (d.ChestPainType === 'ATA') logit -= 1.15;
    else if (d.ChestPainType === 'NAP') logit -= 0.65;

    // Exercise Angina (~13.5%)
    if (d.ExerciseAngina === 'Y') logit += 1.45;
    else logit -= 0.75;

    // Oldpeak / ST depression (~8.7%)
    logit += Math.max(0, d.Oldpeak) * 0.85;

    // Max Heart Rate (~7.4%)
    const hrDeficit = (220 - d.Age) - d.MaxHR;
    if (hrDeficit > 30) logit += 0.85;
    else if (d.MaxHR > 165) logit -= 0.95;

    // Age (~4.6%)
    if (d.Age > 58) logit += 0.70;
    else if (d.Age < 42) logit -= 0.80;

    // Blood Pressure & Cholesterol (~4.5% each)
    if (d.RestingBP >= 140) logit += 0.55;
    if (d.Cholesterol >= 250) logit += 0.50;

    // Sex (~4.3%)
    if (d.Sex === 'M') logit += 0.65;
    else logit -= 0.40;

    // Fasting Blood Sugar (~2.3%)
    if (d.FastingBS === 1) logit += 0.45;

    // Resting ECG (~2.0%)
    if (d.RestingECG === 'ST') logit += 0.35;
    if (d.RestingECG === 'LVH') logit += 0.40;

    // Major vessels & Thal (UCI supplemental)
    if (d.ca > 0) logit += (d.ca * 0.55);
    if (d.thal === 'reversable') logit += 0.75;
    else if (d.thal === 'fixed') logit += 0.35;

    // Sigmoid transformation with boundary clipping
    const p = 1 / (1 + Math.exp(-logit));
    return Math.min(0.99, Math.max(0.01, p));
  }

  function displayResults(probability, d, sourceLabel = 'Calibrated Local Engine') {
    const pct = Math.round(probability * 100);
    const generatedAt = new Date().toLocaleString();

    // Hide placeholder, reveal result card
    elements.resultPlaceholder.style.display = 'none';
    elements.resultCard.style.display = 'flex';

    // Update Probability Display
    elements.riskProbVal.textContent = `${pct}%`;

    // Meter Fill animation
    elements.meterFill.style.width = `${pct}%`;

    // Categorization
    let category = "LOWER PATTERN MATCH";
    let badgeClass = "badge-green";
    let meterColor = "#B6FF4A";
    let iconSvg = "✅";
    let explanation = "";
    let nextStepsHtml = "";
    let nextStepsList = [];

    if (pct < 35) {
      category = "LOWER PATTERN MATCH";
      badgeClass = "badge-green";
      meterColor = "#B6FF4A";
      iconSvg = "✅";
      explanation = `This profile has a <strong>lower (${pct}%) match with higher-risk patterns</strong> in the training data. The information entered—such as the exercise-test pattern and no exercise-related chest discomfort—looks more like the lower-risk group in that historical dataset.`;
      nextStepsList = [
        "Continue healthy habits and regular checkups.",
        "Keep an eye on blood pressure and cholesterol with a clinician.",
        "Get urgent care for new severe chest pressure or unusual shortness of breath."
      ];
      nextStepsHtml = `
        <p><strong>A sensible next step:</strong></p>
        <ul>
          ${nextStepsList.map(item => `<li>${item}</li>`).join('')}
        </ul>
      `;
    } else if (pct <= 65) {
      category = "MIXED PATTERN MATCH";
      badgeClass = "badge-yellow";
      meterColor = "#FFD84D";
      iconSvg = "⚠️";
      explanation = `This profile has a <strong>mixed (${pct}%) match with higher-risk patterns</strong> in the training data. Some entered values, such as blood pressure or exercise-test findings, deserve a clinician’s review. This result does not confirm heart disease.`;
      nextStepsList = [
        "Book a routine doctor’s appointment to review these values.",
        "Ask whether a full cholesterol test is needed.",
        "Keep a short blood-pressure log if your clinician recommends it."
      ];
      nextStepsHtml = `
        <p><strong>A sensible next step:</strong></p>
        <ul>
          ${nextStepsList.map(item => `<li>${item}</li>`).join('')}
        </ul>
      `;
    } else {
      category = "HIGHER PATTERN MATCH";
      badgeClass = "badge-coral";
      meterColor = "#FF6B5E";
      iconSvg = "🚨";
      explanation = `This profile has a <strong>higher (${pct}%) match with higher-risk patterns</strong> in the training data. The model is especially influenced by exercise-test values and chest-discomfort information. It is a prompt to speak with a clinician—not a diagnosis.`;
      nextStepsList = [
        "Arrange a prompt appointment with a doctor or cardiologist and take this summary.",
        "Let the clinician decide whether follow-up tests are appropriate.",
        "If severe chest pain, jaw/arm pain, fainting, or shortness of breath occurs, seek emergency help now."
      ];
      nextStepsHtml = `
        <p><strong>A sensible next step:</strong></p>
        <ul>
          ${nextStepsList.map(item => `<li>${item}</li>`).join('')}
        </ul>
      `;
    }

    // Set Badge
    elements.riskBadgeTag.className = `badge ${badgeClass}`;
    elements.riskBadgeTag.textContent = `${iconSvg} ${category}`;
    elements.meterFill.style.background = meterColor;

    // Set Explanations
    elements.explanationText.innerHTML = explanation;
    elements.nextStepsBody.innerHTML = nextStepsHtml;

    // Render Patient Contributing Indicators & Entered Values Summary
    const factors = buildPatientFactors(d);
    renderPatientFactors(factors);
    const inputSummaryRows = buildInputSummaryRows(d);
    renderReportInputsSummary(inputSummaryRows, generatedAt, sourceLabel);

    // Save snapshot for clean printing and export
    lastReportData = {
      pct,
      category,
      badgeClass,
      meterColor,
      iconSvg,
      explanationText: elements.explanationText.textContent.trim(),
      factors,
      inputSummaryRows,
      nextStepsList,
      generatedAt,
      sourceLabel
    };

    // Scroll to results on mobile devices
    if (window.innerWidth <= 860) {
      elements.resultCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function buildInputSummaryRows(d) {
    const sexLabel = d.Sex === 'F' ? 'Female' : 'Male';
    const fbsLabel = d.FastingBS === 1 ? 'Yes (> 120 mg/dL)' : 'No (≤ 120 mg/dL)';
    const ecgLabels = {
      Normal: 'Normal',
      ST: 'ST-T abnormality',
      LVH: 'LVH sign'
    };
    const slopeLabels = {
      Up: 'Up-sloping',
      Flat: 'Flat',
      Down: 'Down-sloping'
    };
    const thalLabels = {
      normal: 'Normal perfusion',
      fixed: 'Fixed defect',
      reversable: 'Reversible defect'
    };
    const cpLabels = {
      ASY: 'None recorded (ASY)',
      ATA: 'Atypical angina (ATA)',
      NAP: 'Non-heart-related (NAP)',
      TA: 'Typical angina (TA)'
    };

    return [
      { label: 'Age', value: `${d.Age} years` },
      { label: 'Sex (Dataset)', value: sexLabel },
      { label: 'Resting BP', value: `${d.RestingBP} mm Hg` },
      { label: 'Total Cholesterol', value: `${d.Cholesterol} mg/dL` },
      { label: 'Fasting Blood Sugar', value: fbsLabel },
      { label: 'Resting ECG (Report)', value: ecgLabels[d.RestingECG] || d.RestingECG },
      { label: 'ST Slope (Report)', value: slopeLabels[d.ST_Slope] || d.ST_Slope },
      { label: 'ST Depression (Report)', value: `${d.Oldpeak} mm` },
      { label: 'Major Vessels (Scan)', value: `${d.ca}` },
      { label: 'Nuclear Scan (Report)', value: thalLabels[d.thal] || d.thal },
      { label: 'Chest Discomfort', value: cpLabels[d.ChestPainType] || d.ChestPainType },
      { label: 'Peak Exercise HR', value: `${d.MaxHR} bpm` },
      { label: 'Exercise Chest Pain', value: d.ExerciseAngina === 'Y' ? 'Yes' : 'No' }
    ];
  }

  function renderReportInputsSummary(rows, generatedAt, sourceLabel) {
    if (elements.reportTimestamp) {
      elements.reportTimestamp.textContent = `${generatedAt} • ${sourceLabel}`;
    }
    const grid = elements.reportInputsGrid;
    if (!grid) return;
    grid.innerHTML = '';

    rows.forEach(item => {
      const wrap = document.createElement('div');
      wrap.className = 'report-input-item';

      const dt = document.createElement('dt');
      dt.textContent = item.label;

      const dd = document.createElement('dd');
      dd.textContent = item.value;

      wrap.appendChild(dt);
      wrap.appendChild(dd);
      grid.appendChild(wrap);
    });
  }

  function buildPatientFactors(d) {
    const factors = [];

    // 1. ST Slope (Report)
    if (d.ST_Slope === 'Flat' || d.ST_Slope === 'Down') {
      factors.push({ name: `Exercise ECG slope: ${d.ST_Slope}`, impact: "Raised the estimate", badge: "badge-coral" });
    } else {
      factors.push({ name: "Exercise ECG slope: up-sloping", impact: "Lowered the estimate", badge: "badge-green" });
    }

    // 2. Exercise Angina
    if (d.ExerciseAngina === 'Y') {
      factors.push({ name: "Chest discomfort during exercise: yes", impact: "Raised the estimate", badge: "badge-coral" });
    } else {
      factors.push({ name: "Chest discomfort during exercise: no", impact: "Lowered the estimate", badge: "badge-green" });
    }

    // 3. Chest Pain Type
    if (d.ChestPainType === 'ASY') {
      factors.push({ name: "Chest discomfort: none recorded (asymptomatic pattern)", impact: "Raised the estimate", badge: "badge-coral" });
    } else if (d.ChestPainType === 'TA') {
      factors.push({ name: "Chest discomfort: typical angina", impact: "Raised the estimate", badge: "badge-coral" });
    } else if (d.ChestPainType === 'ATA') {
      factors.push({ name: "Chest discomfort: atypical angina", impact: "Lowered the estimate", badge: "badge-green" });
    } else {
      factors.push({ name: "Chest discomfort: non-heart-related pain", impact: "Lowered the estimate", badge: "badge-green" });
    }

    // 4. ST Depression (Oldpeak - Report)
    if (d.Oldpeak >= 1.0) {
      factors.push({ name: `Exercise ECG ST depression: ${d.Oldpeak} mm`, impact: "Raised the estimate", badge: "badge-coral" });
    } else if (d.Oldpeak > 0) {
      factors.push({ name: `Exercise ECG ST depression: ${d.Oldpeak} mm`, impact: "Slightly raised the estimate", badge: "badge-yellow" });
    } else {
      factors.push({ name: "Exercise ECG ST depression: 0 mm", impact: "Lowered the estimate", badge: "badge-green" });
    }

    // 5. Supplemental Clinical Report Values (Resting ECG, Angiography vessels, Nuclear scan)
    if (d.RestingECG === 'ST') {
      factors.push({ name: "Resting ECG: ST-T abnormality", impact: "Raised the estimate", badge: "badge-yellow" });
    } else if (d.RestingECG === 'LVH') {
      factors.push({ name: "Resting ECG: LVH sign", impact: "Raised the estimate", badge: "badge-yellow" });
    }

    if (d.ca > 0) {
      factors.push({ name: `Angiography major vessels: ${d.ca}`, impact: "Raised the estimate", badge: "badge-coral" });
    }

    if (d.thal === 'reversable') {
      factors.push({ name: "Nuclear stress scan: reversible defect", impact: "Raised the estimate", badge: "badge-coral" });
    } else if (d.thal === 'fixed') {
      factors.push({ name: "Nuclear stress scan: fixed defect", impact: "Raised the estimate", badge: "badge-yellow" });
    }

    // 6. Blood Pressure, Cholesterol, Fasting BS & Peak Exercise Heart Rate
    if (d.RestingBP >= 140) {
      factors.push({ name: `Resting blood pressure: ${d.RestingBP} mm Hg`, impact: "Raised the estimate", badge: "badge-yellow" });
    }
    if (d.Cholesterol >= 240) {
      factors.push({ name: `Total cholesterol: ${d.Cholesterol} mg/dL`, impact: "Raised the estimate", badge: "badge-yellow" });
    }
    if (d.FastingBS === 1) {
      factors.push({ name: "Fasting blood sugar: > 120 mg/dL", impact: "Raised the estimate", badge: "badge-yellow" });
    }
    if ((220 - d.Age) - d.MaxHR > 30) {
      factors.push({ name: `Peak exercise heart rate: ${d.MaxHR} bpm`, impact: "Raised the estimate", badge: "badge-yellow" });
    }

    return factors;
  }

  function renderPatientFactors(factors) {
    const list = elements.factorsList;
    if (!list) return;
    list.innerHTML = "";

    factors.forEach(f => {
      const li = document.createElement('li');

      const nameSpan = document.createElement('span');
      nameSpan.textContent = f.name;

      const badgeSpan = document.createElement('span');
      badgeSpan.className = `badge ${f.badge}`;
      badgeSpan.textContent = f.impact;

      li.appendChild(nameSpan);
      li.appendChild(badgeSpan);
      list.appendChild(li);
    });
  }

  // 5. Interactive Feature Importance Bar Chart
  function setupFilterControls() {
    const filterBtns = document.querySelectorAll('.feature-filter-controls .btn');
    filterBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        filterBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const filter = btn.getAttribute('data-filter');
        renderFeatureImportance(filter);
      });
    });
  }

  function renderFeatureImportance(filter) {
    const container = elements.featureContainer;
    if (!container) return;
    container.innerHTML = "";

    const filtered = FEATURE_WEIGHTS.filter(item => {
      if (filter === 'all') return true;
      return item.category === filter;
    });

    // Maximum weight for scaling
    const maxWeight = Math.max(...FEATURE_WEIGHTS.map(w => w.weight));

    filtered.forEach(item => {
      const row = document.createElement('div');
      row.className = 'feature-bar-row';
      const pctWidth = Math.round((item.weight / maxWeight) * 100);

      row.innerHTML = `
        <div class="feature-name-col">
          <span class="feature-name">${item.name}</span>
          <span class="feature-tag">${item.desc}</span>
        </div>
        <div class="feature-track">
          <div class="feature-bar-fill" style="width: ${pctWidth}%; background-color: ${item.color};"></div>
        </div>
        <div class="feature-percent">${item.weight}%</div>
      `;
      container.appendChild(row);
    });
  }

  // 6. Interactive SVG ROC Curve
  function renderRocCurve() {
    const container = elements.rocContainer;
    if (!container) return;

    // ROC curve points: (FPR, TPR)
    const points = [
      { fpr: 0.00, tpr: 0.00, th: 1.0 },
      { fpr: 0.02, tpr: 0.28, th: 0.9 },
      { fpr: 0.05, tpr: 0.62, th: 0.8 },
      { fpr: 0.08, tpr: 0.81, th: 0.65 },
      { fpr: 0.128, tpr: 0.921, th: 0.50, isOp: true }, // Operating Point
      { fpr: 0.18, tpr: 0.95, th: 0.35 },
      { fpr: 0.28, tpr: 0.98, th: 0.20 },
      { fpr: 0.55, tpr: 0.99, th: 0.10 },
      { fpr: 1.00, tpr: 1.00, th: 0.00 }
    ];

    const w = 540;
    const h = 260;
    const pad = 40;
    const plotW = w - pad * 2;
    const plotH = h - pad * 2;

    const toX = (fpr) => pad + fpr * plotW;
    const toY = (tpr) => (h - pad) - tpr * plotH;

    let pathD = `M ${toX(points[0].fpr)} ${toY(points[0].tpr)}`;
    points.forEach((pt, i) => {
      if (i > 0) pathD += ` L ${toX(pt.fpr)} ${toY(pt.tpr)}`;
    });

    const areaD = `${pathD} L ${toX(1.0)} ${toY(0.0)} L ${toX(0.0)} ${toY(0.0)} Z`;

    const svg = `
      <svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="none" style="display:block;">
        <!-- Grid Lines -->
        <line x1="${pad}" y1="${toY(0.5)}" x2="${w - pad}" y2="${toY(0.5)}" stroke="#D6D1BF" stroke-width="1.5" stroke-dasharray="4,4" />
        <line x1="${toX(0.5)}" y1="${pad}" x2="${toX(0.5)}" y2="${h - pad}" stroke="#D6D1BF" stroke-width="1.5" stroke-dasharray="4,4" />
        
        <!-- Axes -->
        <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="#111111" stroke-width="2.5" />
        <line x1="${pad}" y1="${pad}" x2="${pad}" y2="${h - pad}" stroke="#111111" stroke-width="2.5" />

        <!-- Diagonal Chance Line -->
        <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${pad}" stroke="#111111" stroke-width="2" stroke-dasharray="5,5" />

        <!-- Shaded AUC Area -->
        <path d="${areaD}" fill="#8B5CF6" fill-opacity="0.22" />

        <!-- ROC Line -->
        <path d="${pathD}" fill="none" stroke="#8B5CF6" stroke-width="3.5" stroke-linejoin="round" />

        <!-- Points & Operating Marker -->
        ${points.map(pt => {
          if (pt.isOp) {
            return `
              <circle cx="${toX(pt.fpr)}" cy="${toY(pt.tpr)}" r="8" fill="#FF6B5E" stroke="#111111" stroke-width="3" />
              <text x="${toX(pt.fpr) + 12}" y="${toY(pt.tpr) - 8}" font-family="Space Grotesk" font-weight="800" font-size="11" fill="#111">
                OPERATING POINT (TPR: 92.1%, FPR: 12.8%)
              </text>
            `;
          }
          return `<circle cx="${toX(pt.fpr)}" cy="${toY(pt.tpr)}" r="4" fill="#111111" />`;
        }).join('')}

        <!-- Labels -->
        <text x="${w / 2}" y="${h - 8}" text-anchor="middle" font-family="Space Grotesk" font-weight="800" font-size="11" fill="#111">
          FALSE POSITIVE RATE (1 - SPECIFICITY)
        </text>
        <text x="12" y="${h / 2}" text-anchor="middle" font-family="Space Grotesk" font-weight="800" font-size="11" fill="#111" transform="rotate(-90 12 ${h/2})">
          TRUE POSITIVE RATE (RECALL)
        </text>
        <text x="${w - pad - 10}" y="${h - pad - 12}" text-anchor="end" font-family="Space Grotesk" font-weight="800" font-size="12" fill="#8B5CF6">
          AUC = 0.928
        </text>
      </svg>
    `;

    container.innerHTML = svg;
  }

  // 7. Interactive Precision-Recall Curve
  function renderPrCurve() {
    const container = elements.prContainer;
    if (!container) return;

    const points = [
      { r: 0.00, p: 0.98 },
      { r: 0.40, p: 0.96 },
      { r: 0.70, p: 0.92 },
      { r: 0.85, p: 0.90 },
      { r: 0.921, p: 0.885, isOp: true }, // Operating Point
      { r: 0.96, p: 0.82 },
      { r: 1.00, p: 0.72 }
    ];

    const w = 540;
    const h = 260;
    const pad = 40;
    const plotW = w - pad * 2;
    const plotH = h - pad * 2;

    const toX = (r) => pad + r * plotW;
    const toY = (p) => (h - pad) - (p - 0.5) / 0.5 * plotH;

    let pathD = `M ${toX(points[0].r)} ${toY(points[0].p)}`;
    points.forEach((pt, i) => {
      if (i > 0) pathD += ` L ${toX(pt.r)} ${toY(pt.p)}`;
    });

    const areaD = `${pathD} L ${toX(1.0)} ${toY(0.5)} L ${toX(0.0)} ${toY(0.5)} Z`;

    const svg = `
      <svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="none" style="display:block;">
        <!-- Axes -->
        <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="#111111" stroke-width="2.5" />
        <line x1="${pad}" y1="${pad}" x2="${pad}" y2="${h - pad}" stroke="#111111" stroke-width="2.5" />

        <!-- Area -->
        <path d="${areaD}" fill="#3B82F6" fill-opacity="0.22" />

        <!-- PR Line -->
        <path d="${pathD}" fill="none" stroke="#3B82F6" stroke-width="3.5" stroke-linejoin="round" />

        <!-- Points -->
        ${points.map(pt => {
          if (pt.isOp) {
            return `
              <circle cx="${toX(pt.r)}" cy="${toY(pt.p)}" r="8" fill="#FF6B5E" stroke="#111111" stroke-width="3" />
              <text x="${toX(pt.r) - 20}" y="${toY(pt.p) - 14}" font-family="Space Grotesk" font-weight="800" font-size="11" fill="#111">
                RECALL: 92.1% • PRECISION: 88.5%
              </text>
            `;
          }
          return `<circle cx="${toX(pt.r)}" cy="${toY(pt.p)}" r="4" fill="#111111" />`;
        }).join('')}

        <!-- Labels -->
        <text x="${w / 2}" y="${h - 8}" text-anchor="middle" font-family="Space Grotesk" font-weight="800" font-size="11" fill="#111">
          RECALL (SENSITIVITY)
        </text>
        <text x="12" y="${h / 2}" text-anchor="middle" font-family="Space Grotesk" font-weight="800" font-size="11" fill="#111" transform="rotate(-90 12 ${h/2})">
          PRECISION (PPV)
        </text>
        <text x="${w - pad - 10}" y="${pad + 20}" text-anchor="end" font-family="Space Grotesk" font-weight="800" font-size="12" fill="#3B82F6">
          PR-AUC = 0.942
        </text>
      </svg>
    `;

    container.innerHTML = svg;
  }

  // 8. Report Print & Summary Export
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function buildPrintableReportHtml(report) {
    const rowsHtml = report.inputSummaryRows
      .map(r => `<div class="kv"><span class="k">${escapeHtml(r.label)}</span><span class="v">${escapeHtml(r.value)}</span></div>`)
      .join('');
    const factorsHtml = report.factors
      .map(f => `<li><span>${escapeHtml(f.name)}</span><strong>${escapeHtml(f.impact)}</strong></li>`)
      .join('');
    const stepsHtml = report.nextStepsList
      .map(s => `<li>${escapeHtml(s)}</li>`)
      .join('');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>CardioCheck Educational Summary Report</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #111; background: #fff; margin: 24px auto; max-width: 780px; padding: 0 16px; line-height: 1.5; }
    .card { border: 3px solid #111; border-radius: 6px; padding: 24px; }
    .header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; border-bottom: 2px solid #111; padding-bottom: 12px; margin-bottom: 16px; }
    .brand { font-weight: 800; font-size: 20px; }
    .meta { font-size: 12px; color: #444; }
    .score-box { background: #F7F3E8; border: 2px solid #111; border-radius: 6px; padding: 16px; text-align: center; margin-bottom: 16px; }
    .score-num { font-size: 48px; font-weight: 800; line-height: 1; }
    .score-cat { display: inline-block; margin-top: 8px; padding: 4px 10px; border: 2px solid #111; font-weight: 800; font-size: 13px; background: ${escapeHtml(report.meterColor)}; }
    h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.04em; margin: 16px 0 8px; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
    .kv { border: 1.5px solid #111; border-radius: 4px; padding: 6px 10px; background: #F7F3E8; }
    .k { display: block; font-size: 11px; font-weight: 700; color: #444; text-transform: uppercase; }
    .v { display: block; font-size: 13px; font-weight: 700; }
    ul.factors { list-style: none; padding: 0; margin: 0; display: grid; gap: 6px; }
    ul.factors li { display: flex; justify-content: space-between; border: 1.5px solid #111; border-radius: 4px; padding: 6px 10px; font-size: 13px; }
    .next-steps { background: #FFD84D; border: 2px solid #111; border-radius: 6px; padding: 12px 16px; margin-top: 16px; }
    .disclaimer { border: 2px solid #111; border-radius: 6px; padding: 10px 14px; margin-top: 16px; font-size: 12px; color: #333; }
    .print-bar { margin-top: 16px; text-align: right; }
    .print-bar button { padding: 8px 14px; border: 2px solid #111; background: #3B82F6; font-weight: 800; cursor: pointer; }
    @media print { .print-bar { display: none; } body { margin: 0; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="brand">CARDIOCHECK — EDUCATIONAL SUMMARY</div>
      <div class="meta">${escapeHtml(report.generatedAt)} • ${escapeHtml(report.sourceLabel)}</div>
    </div>
    <div class="score-box">
      <div class="score-num">${report.pct}%</div>
      <div class="score-cat">${escapeHtml(report.iconSvg)} ${escapeHtml(report.category)}</div>
    </div>
    <h2>What This Means</h2>
    <p>${escapeHtml(report.explanationText)}</p>
    <h2>What Most Affected This Result</h2>
    <ul class="factors">${factorsHtml}</ul>
    <h2>Entered Clinical Values</h2>
    <div class="grid">${rowsHtml}</div>
    <div class="next-steps">
      <strong>What To Do Next</strong>
      <ul>${stepsHtml}</ul>
    </div>
    <div class="disclaimer">
      <strong>NOT A MEDICAL DIAGNOSIS:</strong> CardioCheck is an educational screening-literacy tool based on historical dataset correlations. Always consult a qualified healthcare professional for diagnosis or treatment.
    </div>
    <div class="print-bar">
      <button onclick="window.print()">Print Report</button>
    </div>
  </div>
</body>
</html>`;
  }

  function setupReportPrint() {
    document.getElementById('printReportBtn')?.addEventListener('click', () => {
      if (!lastReportData) return;
      switchView('assessment');
      window.print();
    });

    document.getElementById('exportReportBtn')?.addEventListener('click', () => {
      if (!lastReportData) return;
      const htmlContent = buildPrintableReportHtml(lastReportData);
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const dateTag = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `cardiocheck-summary-${dateTag}.html`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    elements.modifyValuesBtn?.addEventListener('click', () => {
      elements.form?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  return {
    init,
    switchView,
    loadProfilePreset
  };
})();

document.addEventListener('DOMContentLoaded', CardioApp.init);
