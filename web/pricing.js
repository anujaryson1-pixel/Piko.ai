let isAnnual = false;
let currentUser = null;

const monthlyBtn = document.querySelector('#monthlyBtn');
const annualBtn = document.querySelector('#annualBtn');
const priceNums = document.querySelectorAll('.price-num');
const billingNotes = document.querySelectorAll('.billing-note');

function updateBilling(annual) {
  isAnnual = annual;
  monthlyBtn.classList.toggle('active', !annual);
  annualBtn.classList.toggle('active', annual);
  monthlyBtn.setAttribute('aria-checked', String(!annual));
  annualBtn.setAttribute('aria-checked', String(annual));

  priceNums.forEach(el => {
    const m = el.getAttribute('data-monthly');
    const a = el.getAttribute('data-annual');
    if (m && a) {
      el.textContent = annual ? a : m;
    }
  });

  billingNotes.forEach(el => {
    const m = el.getAttribute('data-monthly');
    const a = el.getAttribute('data-annual');
    if (m && a) {
      el.textContent = annual ? a : m;
    }
  });
}

if (monthlyBtn) monthlyBtn.onclick = () => updateBilling(false);
if (annualBtn) annualBtn.onclick = () => updateBilling(true);

// Session check
fetch('/api/session')
  .then(r => r.ok ? r.json() : null)
  .then(data => {
    if (data && data.user) {
      currentUser = data.user;
      const navBtn = document.querySelector('#navWorkspaceBtn');
      if (navBtn) {
        navBtn.textContent = `← Workspace (${currentUser.name || currentUser.email})`;
      }
    }
  })
  .catch(() => {});

// Plan Details
const planInfo = {
  free: { name: 'PIKO Free', priceMonthly: '₹0 / month', priceAnnual: '₹0 / month' },
  go: { name: 'PIKO Go', priceMonthly: '₹179 / month', priceAnnual: '₹149 / month (₹1,788/yr)' },
  pro: { name: 'PIKO Pro', priceMonthly: '₹899 / month', priceAnnual: '₹719 / month (₹8,628/yr)' },
  max: { name: 'PIKO Max', priceMonthly: '₹2,599 / month', priceAnnual: '₹2,079 / month (₹24,948/yr)' }
};

const modal = document.querySelector('#upgradeModal');
const modalTitle = document.querySelector('#modalPlanTitle');
const modalName = document.querySelector('#modalPlanName');
const modalPrice = document.querySelector('#modalPlanPrice');
const modalEmail = document.querySelector('#modalUserEmail');
const confirmBtn = document.querySelector('#confirmUpgradeBtn');
const cancelBtn = document.querySelector('#cancelModalBtn');
const closeBtn = document.querySelector('#closeModalBtn');

function openUpgrade(planKey) {
  if (planKey === 'free') {
    location.assign('/workspace');
    return;
  }

  const p = planInfo[planKey] || planInfo.pro;
  if (modalTitle) modalTitle.textContent = `Activate ${p.name}`;
  if (modalName) modalName.textContent = p.name;
  if (modalPrice) modalPrice.textContent = isAnnual ? p.priceAnnual : p.priceMonthly;
  if (modalEmail) {
    modalEmail.textContent = currentUser ? (currentUser.email || currentUser.name) : 'Sign in required (Google Account)';
  }

  if (modal) {
    if (typeof modal.showModal === 'function') {
      modal.showModal();
    } else {
      modal.setAttribute('open', '');
    }
  }
}

document.querySelectorAll('.plan-cta').forEach(btn => {
  btn.onclick = () => {
    const plan = btn.getAttribute('data-plan') || 'pro';
    openUpgrade(plan);
  };
});

function closeModal() {
  if (modal) {
    if (typeof modal.close === 'function') {
      modal.close();
    } else {
      modal.removeAttribute('open');
    }
  }
}

if (closeBtn) closeBtn.onclick = closeModal;
if (cancelBtn) cancelBtn.onclick = closeModal;
if (modal) {
  modal.onclick = (e) => {
    if (e.target === modal) closeModal();
  };
}

if (confirmBtn) {
  confirmBtn.onclick = () => {
    if (!currentUser) {
      location.assign('/login');
      return;
    }
    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Activating…';
    setTimeout(() => {
      alert(`Thank you! Your workspace is registered for ${modalName.textContent}. You can now return to your workspace.`);
      closeModal();
      confirmBtn.disabled = false;
      confirmBtn.textContent = 'Proceed to Activation →';
      location.assign('/workspace');
    }, 800);
  };
}

function initThemeToggle() {
  const btn = document.querySelector('#themeToggleBtn');
  const lbl = document.querySelector('#themeModeText');
  function getTheme() {
    const s = localStorage.getItem('piko_theme');
    if (s === 'dark' || s === 'light') return s;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function setTheme(t, anim = true) {
    if (!anim) document.documentElement.classList.add('no-theme-transition');
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('piko_theme', t); } catch (e) {}
    if (btn) {
      const d = t === 'dark';
      btn.classList.toggle('dark', d);
      btn.setAttribute('aria-checked', String(d));
      btn.setAttribute('title', d ? 'Switch to Day mode' : 'Switch to Dark mode');
    }
    if (lbl) lbl.textContent = t === 'dark' ? 'Dark' : 'Day';
    if (!anim) requestAnimationFrame(() => document.documentElement.classList.remove('no-theme-transition'));
  }
  setTheme(document.documentElement.getAttribute('data-theme') || getTheme(), false);
  if (btn) {
    btn.onclick = (e) => {
      e.preventDefault();
      const cur = document.documentElement.getAttribute('data-theme') || 'light';
      setTheme(cur === 'dark' ? 'light' : 'dark', true);
    };
    btn.onkeydown = (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        const cur = document.documentElement.getAttribute('data-theme') || 'light';
        setTheme(cur === 'dark' ? 'light' : 'dark', true);
      }
    };
  }
  try {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
      if (!localStorage.getItem('piko_theme')) setTheme(e.matches ? 'dark' : 'light', true);
    });
  } catch (e) {}
}
initThemeToggle();

