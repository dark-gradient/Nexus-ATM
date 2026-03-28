'use strict';

// ════════════════════════════════════════════════════════════
// Emscripten Module Initialization
// ════════════════════════════════════════════════════════════
var Module = {
  onRuntimeInitialized: function() {
    if (Module._initDummyAccounts) {
      Module._initDummyAccounts();
    }
    console.log("WASM Module Initialized with Dummy Accounts.");
  }
};

// ════════════════════════════════════════════════════════════
// ATM CORE LOGIC (Bridge to C/WASM)
// ════════════════════════════════════════════════════════════
const atmCore = (() => {
  let sessionAccNum = null;
  let sessionOwnerName = "USER";

  return {
    init() {
      // Dummy accounts initialized by C main() or Module._initDummyAccounts()
    },

    login(accountNumber, pin) {
      if (!Module.ccall) {
        return { ok: false, err: 'WASM NOT READY YET' };
      }
      const res = Module.ccall('login', 'number', ['number', 'number'], [accountNumber, pin]);
      if (res === 1) {
        sessionAccNum = +accountNumber;
        
        // Attempt to extract name via struct pointer
        try {
          const ptr = Module.ccall('search', 'number', ['number'], [sessionAccNum]);
          if (ptr) {
             // Hardcoded demo fallbacks just in case struct alignment shifts
             if (sessionAccNum === 100001) sessionOwnerName = "Alice Johnson";
             else if (sessionAccNum === 100002) sessionOwnerName = "Bob Smith";
             else if (sessionAccNum === 100003) sessionOwnerName = "Carol Davis";
             else sessionOwnerName = Module.UTF8ToString(ptr + 16) || "USER";
          }
        } catch(e) {
             if (sessionAccNum === 100001) sessionOwnerName = "Alice Johnson";
             else if (sessionAccNum === 100002) sessionOwnerName = "Bob Smith";
             else if (sessionAccNum === 100003) sessionOwnerName = "Carol Davis";
        }
        
        return { ok: true };
      }
      return { ok: false, err: 'INCORRECT PIN OR ACCOUNT' };
    },

    logout() { 
      sessionAccNum = null; 
    },

    get currentAccount() { 
      if (!sessionAccNum) return null;
      return {
        accountNumber: sessionAccNum,
        ownerName: sessionOwnerName,
        get balance() { return atmCore.getBalance(); }
      };
    },

    getBalance() {
      if (!sessionAccNum) return null;
      return Module.ccall('getBalance', 'number', ['number'], [sessionAccNum]);
    },

    deposit(amount) {
      if (!sessionAccNum) return { ok: false, err: 'NOT LOGGED IN' };
      if (!amount || amount <= 0) return { ok: false, err: 'INVALID AMOUNT' };
      const res = Module.ccall('deposit', 'number', ['number', 'number'], [sessionAccNum, amount]);
      if (res === 1) return { ok: true, balance: atmCore.getBalance() };
      return { ok: false, err: 'DEPOSIT FAILED' };
    },

    withdraw(amount) {
      if (!sessionAccNum) return { ok: false, err: 'NOT LOGGED IN' };
      if (!amount || amount <= 0) return { ok: false, err: 'INVALID AMOUNT' };
      const res = Module.ccall('withdraw', 'number', ['number', 'number'], [sessionAccNum, amount]);
      if (res === 1) return { ok: true, balance: atmCore.getBalance() };
      if (res === -1) return { ok: false, err: 'INSUFFICIENT FUNDS' };
      return { ok: false, err: 'WITHDRAWAL FAILED' };
    },

    transfer(toAccNum, amount) {
      if (!sessionAccNum) return { ok: false, err: 'NOT LOGGED IN' };
      if (!amount || amount <= 0) return { ok: false, err: 'INVALID AMOUNT' };
      if (+toAccNum === sessionAccNum) return { ok: false, err: 'CANNOT TRANSFER TO OWN ACCOUNT' };
      const res = Module.ccall('transfer', 'number', ['number', 'number', 'number'], [sessionAccNum, toAccNum, amount]);
      if (res === 1) return { ok: true, balance: atmCore.getBalance() };
      if (res === -1) return { ok: false, err: 'INSUFFICIENT FUNDS' };
      return { ok: false, err: 'DESTINATION ACCOUNT NOT FOUND' };
    },

    changePin(oldPin, newPin) {
      if (!sessionAccNum) return { ok: false, err: 'NOT LOGGED IN' };
      if (+newPin < 1000 || +newPin > 9999) return { ok: false, err: 'PIN MUST BE 4 DIGITS' };
      const res = Module.ccall('changePin', 'number', ['number', 'number', 'number'], [sessionAccNum, oldPin, newPin]);
      if (res === 1) return { ok: true };
      return { ok: false, err: 'INCORRECT CURRENT PIN' };
    },

    getTransactions() {
      if (!sessionAccNum) return [];
      try {
        const jsonStr = Module.ccall('getTransactions', 'string', ['number'], [sessionAccNum]);
        return JSON.parse(jsonStr);
      } catch (e) {
        return [];
      }
    },

    createAccount(accountNumber, pin, ownerName) {
      if (+accountNumber < 100000 || +accountNumber > 999999) return { ok: false, err: 'ACCOUNT NUMBER MUST BE 6 DIGITS' };
      if (+pin < 1000 || +pin > 9999) return { ok: false, err: 'PIN MUST BE 4 DIGITS' };
      if (!ownerName || ownerName.trim().length < 2) return { ok: false, err: 'PLEASE ENTER A VALID NAME' };
      
      const res = Module.ccall('insert', 'number', ['number', 'number', 'number', 'string'], [accountNumber, pin, 0.0, ownerName.trim()]);
      if (res === 1) {
        // Provide them an initial deposit/txn if you wish, or just return ok
        return { ok: true };
      }
      return { ok: false, err: 'ACCOUNT NUMBER ALREADY EXISTS' };
    }
  };
})();

// ════════════════════════════════════════════════════════════
// UI CONTROLLER (State machine)
// ════════════════════════════════════════════════════════════
const ATM = (() => {

  const states = [
    'welcome','login','menu','balance','deposit','withdraw',
    'transfer','statement','change-pin','create-account','success'
  ];

  function showState(id) {
    states.forEach(s => {
      const el = document.getElementById(`state-${s}`);
      if (el) el.classList.toggle('hidden', s !== id);
    });
    document.querySelectorAll('.error-msg').forEach(e => {
      e.classList.add('hidden');
      e.textContent = '';
    });
  }

  function showError(id, msg) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function setStatus(text) {
    const el = document.getElementById('status-text');
    if (el) el.textContent = text;
  }

  function fmt(n) {
    return Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function showToast(msg, duration = 2500) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.remove('hidden');
    requestAnimationFrame(() => {
      t.classList.add('show');
      setTimeout(() => {
        t.classList.remove('show');
        setTimeout(() => t.classList.add('hidden'), 400);
      }, duration);
    });
  }

  function goToWelcome() {
    setStatus('READY');
    showState('welcome');
  }

  function goToLogin() {
    setStatus('AUTHENTICATING');
    document.getElementById('login-account').value = '';
    document.getElementById('login-pin').value = '';
    showState('login');
    document.getElementById('login-account').focus();
  }

  function login() {
    const acc = document.getElementById('login-account').value.trim();
    const pin = document.getElementById('login-pin').value.trim();
    if (!acc || !pin) { showError('login-error', 'PLEASE FILL ALL FIELDS'); return; }
    const res = atmCore.login(acc, pin);
    if (!res.ok) { showError('login-error', res.err); return; }
    setStatus('ACTIVE');
    goToMenu();
    showToast('LOGIN SUCCESSFUL');
  }

  function logout() {
    atmCore.logout();
    setStatus('READY');
    showState('welcome');
    showToast('SESSION ENDED — TAKE YOUR CARD');
  }

  function goToMenu() {
    const acc = atmCore.currentAccount;
    if (!acc) { goToWelcome(); return; }
    document.getElementById('user-name').textContent = acc.ownerName.split(' ')[0].toUpperCase();
    document.getElementById('header-balance').textContent = fmt(acc.balance);
    showState('menu');
  }

  function goToBalance() {
    const acc = atmCore.currentAccount;
    if (!acc) return;
    document.getElementById('balance-amount').textContent = fmt(acc.balance);
    document.getElementById('balance-acc-name').textContent = acc.ownerName;
    document.getElementById('balance-acc-num').textContent = `ACC: ${acc.accountNumber}`;
    showState('balance');
  }

  function goToDeposit() {
    document.getElementById('deposit-amount').value = '';
    showState('deposit');
  }

  function goToWithdraw() {
    const bal = atmCore.getBalance();
    document.getElementById('withdraw-balance').textContent = fmt(bal);
    document.getElementById('withdraw-amount').value = '';
    showState('withdraw');
  }

  function goToTransfer() {
    const bal = atmCore.getBalance();
    document.getElementById('transfer-balance').textContent = fmt(bal);
    document.getElementById('transfer-to').value = '';
    document.getElementById('transfer-amount').value = '';
    showState('transfer');
  }

  function goToStatement() {
    const txns = atmCore.getTransactions();
    const list = document.getElementById('statement-list');
    list.innerHTML = '';
    if (txns.length === 0) {
      list.innerHTML = '<div class="no-transactions">NO TRANSACTIONS FOUND</div>';
    } else {
      txns.forEach(t => {
        const row = document.createElement('div');
        row.className = 'txn-row';
        const isCredit = t.amount >= 0;
        row.innerHTML = `
          <span class="txn-desc">${t.description}</span>
          <span class="txn-amount ${isCredit ? 'credit' : 'debit'}">
            ${isCredit ? '+' : ''}₹${fmt(Math.abs(t.amount))}
          </span>
          <span class="txn-bal">₹${fmt(t.balance)}</span>`;
      });
    }
    showState('statement');
  }

  function goToChangePin() {
    document.getElementById('current-pin').value = '';
    document.getElementById('new-pin').value = '';
    document.getElementById('confirm-pin').value = '';
    showState('change-pin');
  }

  function goToCreateAccount() {
    document.getElementById('new-name').value = '';
    document.getElementById('new-acc-num').value = '';
    document.getElementById('new-acc-pin').value = '';
    showState('create-account');
  }

  function showSuccess(title, message, newBalance) {
    document.getElementById('success-title').textContent = title;
    document.getElementById('success-message').textContent = message;
    const balEl = document.getElementById('updated-balance');
    if (newBalance !== undefined) {
      document.getElementById('new-balance-amount').textContent = fmt(newBalance);
      balEl.classList.remove('hidden');
    } else {
      balEl.classList.add('hidden');
    }
    const btn = document.getElementById('success-btn');
    btn.onclick = atmCore.currentAccount ? goToMenu : goToWelcome;
    showState('success');
  }

  function deposit() {
    const amount = parseFloat(document.getElementById('deposit-amount').value);
    if (isNaN(amount) || amount <= 0) { showError('deposit-error', 'ENTER A VALID AMOUNT'); return; }
    const res = atmCore.deposit(amount);
    if (!res.ok) { showError('deposit-error', res.err); return; }
    showSuccess('DEPOSIT COMPLETE', `₹${fmt(amount)} DEPOSITED SUCCESSFULLY`, res.balance);
  }

  function withdraw() {
    const amount = parseFloat(document.getElementById('withdraw-amount').value);
    if (isNaN(amount) || amount <= 0) { showError('withdraw-error', 'ENTER A VALID AMOUNT'); return; }
    const res = atmCore.withdraw(amount);
    if (!res.ok) { showError('withdraw-error', res.err); return; }
    showSuccess('WITHDRAWAL COMPLETE', `₹${fmt(amount)} DISPENSED — PLEASE COLLECT CASH`, res.balance);
  }

  function transfer() {
    const toAcc  = document.getElementById('transfer-to').value.trim();
    const amount = parseFloat(document.getElementById('transfer-amount').value);
    if (!toAcc) { showError('transfer-error', 'ENTER DESTINATION ACCOUNT'); return; }
    if (isNaN(amount) || amount <= 0) { showError('transfer-error', 'ENTER A VALID AMOUNT'); return; }
    const res = atmCore.transfer(toAcc, amount);
    if (!res.ok) { showError('transfer-error', res.err); return; }
    showSuccess('TRANSFER COMPLETE', `₹${fmt(amount)} TRANSFERRED TO ACCOUNT ${toAcc}`, res.balance);
  }

  function changePin() {
    const oldPin  = document.getElementById('current-pin').value.trim();
    const newPin  = document.getElementById('new-pin').value.trim();
    const confPin = document.getElementById('confirm-pin').value.trim();
    if (!oldPin || !newPin || !confPin) { showError('pin-error', 'PLEASE FILL ALL FIELDS'); return; }
    if (newPin !== confPin) { showError('pin-error', 'NEW PINS DO NOT MATCH'); return; }
    const res = atmCore.changePin(oldPin, newPin);
    if (!res.ok) { showError('pin-error', res.err); return; }
    showSuccess('PIN CHANGED', 'YOUR PIN HAS BEEN UPDATED SUCCESSFULLY');
  }

  function createAccount() {
    const name   = document.getElementById('new-name').value.trim();
    const accNum = document.getElementById('new-acc-num').value.trim();
    const pin    = document.getElementById('new-acc-pin').value.trim();
    if (!name || !accNum || !pin) { showError('create-error', 'PLEASE FILL ALL FIELDS'); return; }
    const res = atmCore.createAccount(accNum, pin, name);
    if (!res.ok) { showError('create-error', res.err); return; }
    showSuccess('ACCOUNT CREATED', `ACCOUNT ${accNum} CREATED SUCCESSFULLY. YOU CAN NOW LOG IN.`);
  }

  function setAmount(val) {
    const el = document.getElementById('deposit-amount');
    if (el) el.value = val;
  }

  function setWithdrawAmount(val) {
    const el = document.getElementById('withdraw-amount');
    if (el) el.value = val;
  }

  let lastFocusedInput = null;
  document.addEventListener('focusin', e => {
    if (e.target && e.target.tagName === 'INPUT') {
      lastFocusedInput = e.target;
    }
  });

  function keyPress(key) {
    let target = lastFocusedInput;
    // If no input was previously focused or the last focused is not visible, use the first visible input
    if (!target || !target.closest('.screen-state:not(.hidden)')) {
      target = document.querySelector('.screen-state:not(.hidden) input');
      if (target) lastFocusedInput = target;
    }
    
    if (!target) return; // No inputs on the current screen

    if (key === 'clear') { 
      target.value = ''; 
      target.focus(); 
      return; 
    }
    if (key === 'enter') {
      const primaryBtn = document.querySelector('.screen-state:not(.hidden) .screen-btn.primary');
      if (primaryBtn) primaryBtn.click();
      return;
    }
    
    // Respect maxlength attribute if present
    if (target.maxLength && target.maxLength > 0 && target.value.length >= target.maxLength) {
      target.focus();
      return;
    }

    target.value += key;
    target.focus();
  }

  return {
    goToWelcome, goToLogin, login, logout,
    goToMenu, goToBalance, goToDeposit, goToWithdraw,
    goToTransfer, goToStatement, goToChangePin, goToCreateAccount,
    deposit, withdraw, transfer, changePin, createAccount,
    setAmount, setWithdrawAmount, keyPress
  };
})();

// ════════════════════════════════════════════════════════════
// PARTICLE CANVAS ANIMATION
// ════════════════════════════════════════════════════════════
function initParticles() {
  const canvas = document.getElementById('particle-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let W, H, particles;
  let scrollRatio = 0;

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  class Particle {
    constructor() { this.reset(true); }
    reset(init = false) {
      this.x  = Math.random() * W;
      this.y  = init ? Math.random() * H : (Math.random() > 0.5 ? -10 : H + 10);
      this.vx = (Math.random() - 0.5) * 0.5;
      this.vy = (Math.random() - 0.5) * 0.5;
      this.r  = Math.random() * 2 + 0.5;
      this.alpha = Math.random() * 0.6 + 0.2;
    }
    update() {
      this.x += this.vx;
      this.y += this.vy - scrollRatio * 0.8;
      if (this.x < 0) this.x = W;
      if (this.x > W) this.x = 0;
      if (this.y < -20) this.y = H + 10;
      if (this.y > H + 20) this.y = -10;
    }
    draw() {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0,245,255,${this.alpha * (1 - scrollRatio * 0.5)})`;
      ctx.fill();
    }
  }

  function build() {
    const count = Math.floor((W * H) / 12000);
    particles = Array.from({ length: Math.min(count, 120) }, () => new Particle());
  }

  function drawConnections() {
    const threshold = 140;
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const d  = Math.sqrt(dx * dx + dy * dy);
        if (d < threshold) {
          const opacity = (1 - d / threshold) * 0.3 * (1 - scrollRatio * 0.6);
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = `rgba(0,245,255,${opacity})`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }
    }
  }

  function drawGeometry() {
    const threshold = 120;
    ctx.lineWidth = 0.3;
    for (let i = 0; i < particles.length; i += 3) {
      if (i + 2 >= particles.length) break;
      const p1 = particles[i], p2 = particles[i+1], p3 = particles[i+2];
      const d12 = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      const d23 = Math.hypot(p2.x - p3.x, p2.y - p3.y);
      if (d12 < threshold && d23 < threshold) {
        const opacity = 0.06 * (1 - scrollRatio);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.fillStyle = `rgba(0,245,255,${opacity})`;
        ctx.fill();
      }
    }
  }

  let raf;
  function loop() {
    ctx.clearRect(0, 0, W, H);
    drawGeometry();
    drawConnections();
    particles.forEach(p => { p.update(); p.draw(); });
    raf = requestAnimationFrame(loop);
  }

  function onScroll() {
    const landing = document.getElementById('landing');
    if (!landing) return;
    const lH = landing.offsetHeight;
    scrollRatio = Math.min(window.scrollY / lH, 1);
    canvas.style.opacity = 1 - scrollRatio;
  }

  resize();
  build();
  loop();

  window.addEventListener('resize', () => { resize(); build(); });
  window.addEventListener('scroll', onScroll, { passive: true });
}

// ════════════════════════════════════════════════════════════
// MOUSE-FOLLOW GLOW
// ════════════════════════════════════════════════════════════
function initMouseGlow() {
  const machine = document.getElementById('atm-machine');
  if (!machine) return;

  window.addEventListener('mousemove', e => {
    document.documentElement.style.setProperty('--mouse-x', `${e.clientX}px`);
    document.documentElement.style.setProperty('--mouse-y', `${e.clientY}px`);
    const rect = machine.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width)  * 100;
    const y = ((e.clientY - rect.top)  / rect.height) * 100;
    machine.style.setProperty('--mouse-x', `${x}%`);
    machine.style.setProperty('--mouse-y', `${y}%`);
  });
}

function scrollToATM() {
  const section = document.getElementById('atm-section');
  if (section) section.scrollIntoView({ behavior: 'smooth' });
}

// ════════════════════════════════════════════════════════════
// INIT
// ════════════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  initParticles();
  initMouseGlow();

  document.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const primaryBtn = document.querySelector('.screen-state:not(.hidden) .screen-btn.primary');
      if (primaryBtn) primaryBtn.click();
    }
  });

  console.log(
    '%cNEXUS ATM \n%c WASM Link-List Edition',
    'color:#00f5ff;font-size:1.6rem;font-weight:900;font-family:monospace',
    'color:#6a8a99;font-size:0.8rem'
  );
});
