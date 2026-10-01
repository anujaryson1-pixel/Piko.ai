const path = location.pathname;
const isAuth = path === '/auth' || path === '/login' || path === '/signup';
const landingEl = document.querySelector('#landing');
const authEl = document.querySelector('#auth');
if (landingEl) landingEl.hidden = isAuth;
if (authEl) authEl.hidden = !isAuth;

let googleReady = true;
const notice = document.querySelector('#googleNotice');
const error = new URLSearchParams(location.search).get('error');
const errors = {
  unavailable: 'Google sign-in is currently unavailable. Please try again later.',
  expired: 'Your sign-in session expired. Please try again.',
  cancelled: 'Sign-in was cancelled. You can try again when you are ready.',
  failed: 'Google sign-in could not finish. Please try again.',
  busy: 'Sign-in is busy right now. Please try again shortly.'
};

function mode(login, updateUrl = true) {
  const signupTab = document.querySelector('#signupTab');
  const loginTab = document.querySelector('#loginTab');
  const authTitle = document.querySelector('#authTitle');
  const authSubtitle = document.querySelector('#authSubtitle');
  const googleLabel = document.querySelector('#googleLabel');
  if (signupTab) signupTab.setAttribute('aria-selected', String(!login));
  if (loginTab) loginTab.setAttribute('aria-selected', String(login));
  if (authTitle) authTitle.textContent = login ? 'Welcome back.' : 'Make yourself at home.';
  if (authSubtitle) authSubtitle.textContent = login ? 'Log in with Google to continue to your workspace.' : 'Create your new PIKO AI workspace with Google.';
  if (googleLabel) googleLabel.textContent = login ? 'Log in with Google' : 'Sign up with Google';
  if (updateUrl && (location.pathname === '/auth' || location.pathname === '/login' || location.pathname === '/signup')) {
    history.replaceState(null, '', login ? '/login' : '/signup');
  }
}

function startGoogle(isLogin) {
  location.assign('/auth/google' + (isLogin ? '?mode=login' : '?mode=signup'));
}

const signupTab = document.querySelector('#signupTab');
if (signupTab) signupTab.onclick = () => mode(false);
const loginTab = document.querySelector('#loginTab');
if (loginTab) loginTab.onclick = () => mode(true);

const googleBtn = document.querySelector('#google');
if (googleBtn) {
  googleBtn.onclick = () => {
    const isLogin = document.querySelector('#loginTab')?.getAttribute('aria-selected') === 'true';
    startGoogle(isLogin);
  };
}

const heroGoogleSignup = document.querySelector('#heroGoogleSignup');
if (heroGoogleSignup) heroGoogleSignup.onclick = () => startGoogle(false);

const heroGoogleLogin = document.querySelector('#heroGoogleLogin');
if (heroGoogleLogin) heroGoogleLogin.onclick = () => startGoogle(true);

const navGoogleSignup = document.querySelector('#navGoogleSignup');
if (navGoogleSignup) navGoogleSignup.onclick = () => startGoogle(false);

const isInitialLogin = path === '/login' || new URLSearchParams(location.search).get('mode') === 'login';
mode(isInitialLogin, false);

if (isAuth && error && errors[error] && notice) {
  notice.textContent = errors[error];
  notice.setAttribute('role', 'status');
}

fetch('/api/session')
  .then(r => { if (!r.ok) throw Error(); return r.json(); })
  .then(s => {
    googleReady = s.config.google || location.hostname === '127.0.0.1' || location.hostname === 'localhost';
    if (!error && notice) notice.textContent = 'Continue securely with your Google account.';
    if (s.user) {
      const existing = document.querySelector('#existingSession');
      if (existing) {
        existing.hidden = false;
        existing.textContent = `Signed in as ${s.user.name || s.user.email} — Open workspace →`;
      }
      const heroExisting = document.querySelector('#heroExistingSession');
      if (heroExisting) {
        heroExisting.hidden = false;
        heroExisting.textContent = `Signed in as ${s.user.name || s.user.email} — Open workspace →`;
      }
    }
  })
  .catch(() => {});

// Landing Page Guided Tour
const landingTourSteps = [
  {
    target: '.hero-copy',
    icon: '✨',
    title: 'Welcome to PIKO AI',
    desc: 'PIKO is a private space to explore ideas, keep what matters, and turn scattered thoughts into actionable momentum.'
  },
  {
    target: '.workspace-preview',
    icon: '💻',
    title: 'Connected Thinking Space',
    desc: 'Seamlessly transition between chat conversations, reusable prompt skills, notes, and uploaded knowledge documents.'
  },
  {
    target: '#possibilities',
    icon: '🚀',
    title: 'Curiosity Without Limits',
    desc: 'Branch discussions when new thoughts strike, store instructions as skills, and cite references with factual grounding.'
  },
  {
    target: '#heroGoogleSignup',
    icon: '🔒',
    title: 'Get Started in One Click',
    desc: 'Sign in or create your private workspace instantly using your Google account. No password setup required.'
  }
];

let currentLandingTourStep = 0;
let landingTourActive = false;

function positionLandingTourCard(targetEl) {
  const card = document.querySelector('#landingTourCard');
  const spotlight = document.querySelector('#landingTourSpotlight');
  if (!card || !spotlight) return;

  if (!targetEl || !targetEl.getBoundingClientRect) {
    spotlight.style.display = 'none';
    card.style.top = '50%';
    card.style.left = '50%';
    card.style.transform = 'translate(-50%, -50%)';
    return;
  }

  const rect = targetEl.getBoundingClientRect();
  const pad = 12;
  spotlight.style.display = 'block';
  spotlight.style.top = Math.max(0, rect.top - pad) + 'px';
  spotlight.style.left = Math.max(0, rect.left - pad) + 'px';
  spotlight.style.width = (rect.width + pad * 2) + 'px';
  spotlight.style.height = (rect.height + pad * 2) + 'px';

  const cardRect = card.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  if (vw < 768) {
    card.style.top = 'auto';
    card.style.bottom = '20px';
    card.style.left = '50%';
    card.style.transform = 'translateX(-50%)';
    return;
  }

  card.style.transform = 'none';
  card.style.bottom = 'auto';

  let top, left;
  if (rect.top > vh / 2) {
    left = Math.min(Math.max(20, rect.left + rect.width / 2 - cardRect.width / 2), vw - cardRect.width - 20);
    top = Math.max(20, rect.top - cardRect.height - 20);
  } else {
    left = Math.min(Math.max(20, rect.left + rect.width / 2 - cardRect.width / 2), vw - cardRect.width - 20);
    top = Math.min(rect.bottom + 20, vh - cardRect.height - 20);
  }

  card.style.top = top + 'px';
  card.style.left = left + 'px';
}

function showLandingTourStep(index) {
  if (index < 0 || index >= landingTourSteps.length) return;
  currentLandingTourStep = index;
  const step = landingTourSteps[index];

  const targetEl = document.querySelector(step.target);
  if (targetEl && targetEl.scrollIntoView) {
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  const badge = document.querySelector('#landingTourStepBadge');
  if (badge) badge.textContent = `Step ${index + 1} of ${landingTourSteps.length}`;
  const icon = document.querySelector('#landingTourIcon');
  if (icon) icon.textContent = step.icon;
  const title = document.querySelector('#landingTourTitle');
  if (title) title.textContent = step.title;
  const desc = document.querySelector('#landingTourDesc');
  if (desc) desc.textContent = step.desc;

  const dots = document.querySelector('#landingTourDots');
  if (dots) {
    dots.innerHTML = landingTourSteps
      .map((_, i) => `<span class="tour-dot ${i === index ? 'active' : ''}"></span>`)
      .join('');
  }

  const prevBtn = document.querySelector('#landingTourPrevBtn');
  if (prevBtn) prevBtn.style.display = index === 0 ? 'none' : 'inline-block';
  const nextBtn = document.querySelector('#landingTourNextBtn');
  if (nextBtn) nextBtn.textContent = index === landingTourSteps.length - 1 ? 'Get Started ↗' : 'Next →';

  document.querySelector('#landingTourOverlay')?.classList.remove('hidden');
  landingTourActive = true;

  setTimeout(() => {
    positionLandingTourCard(targetEl);
  }, 250);
}

function startLandingTour() {
  currentLandingTourStep = 0;
  showLandingTourStep(0);
}

function closeLandingTour(startAction = false) {
  document.querySelector('#landingTourOverlay')?.classList.add('hidden');
  landingTourActive = false;
  if (startAction) {
    startGoogle(false);
  }
}

function skipLandingTour() {
  closeLandingTour(false);
}

const navTakeTourBtn = document.querySelector('#navTakeTourBtn');
if (navTakeTourBtn) navTakeTourBtn.onclick = startLandingTour;

document.querySelector('#landingTourCloseBtn')?.addEventListener('click', skipLandingTour);
document.querySelector('#landingTourSkipBtn')?.addEventListener('click', skipLandingTour);
document.querySelector('#landingTourBackdrop')?.addEventListener('click', skipLandingTour);
document.querySelector('#landingTourPrevBtn')?.addEventListener('click', () => showLandingTourStep(currentLandingTourStep - 1));
document.querySelector('#landingTourNextBtn')?.addEventListener('click', () => {
  if (currentLandingTourStep >= landingTourSteps.length - 1) {
    closeLandingTour(true);
  } else {
    showLandingTourStep(currentLandingTourStep + 1);
  }
});

window.addEventListener('resize', () => {
  if (landingTourActive) {
    positionLandingTourCard(document.querySelector(landingTourSteps[currentLandingTourStep]?.target));
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && landingTourActive) {
    e.preventDefault();
    skipLandingTour();
  }
  if (e.key === 'ArrowRight' && landingTourActive) {
    e.preventDefault();
    if (currentLandingTourStep < landingTourSteps.length - 1) {
      showLandingTourStep(currentLandingTourStep + 1);
    } else {
      closeLandingTour(false);
    }
  }
  if (e.key === 'ArrowLeft' && landingTourActive && currentLandingTourStep > 0) {
    e.preventDefault();
    showLandingTourStep(currentLandingTourStep - 1);
  }
});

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



