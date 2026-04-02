const listEl = document.getElementById('list');
const searchEl = document.getElementById('search');

let aiResults = {};
let history = [];
let filtered = [];
let activeIndex = -1;

// ================= RENDER =================
function render() {
  listEl.innerHTML = '';

  filtered.forEach((text, index) => {
    // 👉 item chính
    const div = document.createElement('div');
    div.className = 'item' + (index === activeIndex ? ' active' : '');
    div.innerText = text;

    div.onclick = () => copy(text);

    // 👉 right click
    div.addEventListener('contextmenu', (e) => {
      e.preventDefault();

      window.api.showContextMenu(text);
    });

    listEl.appendChild(div);

    // 👉 sub-item AI
    if (aiResults[text]) {
      const sub = document.createElement('div');

      sub.className = 'sub-item';

      // loading style
      if (aiResults[text].includes('⏳')) {
        sub.classList.add('loading');
      }

      sub.innerText = aiResults[text];

      listEl.appendChild(sub);
    }
  });
}

// ================= FILTER =================
function filter() {
  const keyword = searchEl.value.toLowerCase();
  filtered = history.filter(x => x.toLowerCase().includes(keyword));
  activeIndex = -1;
  render();
}

// ================= COPY =================
function copy(text) {
  window.api.copy(text);
  showToast();
}

// ================= KEYBOARD =================
document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') {
    activeIndex = Math.min(activeIndex + 1, filtered.length - 1);
    render();
  }

  if (e.key === 'ArrowUp') {
    activeIndex = Math.max(activeIndex - 1, 0);
    render();
  }

  if (e.key === 'Enter' && filtered[activeIndex]) {
    copy(filtered[activeIndex]);
  }
});

// ================= SEARCH =================
searchEl.addEventListener('input', filter);

// ================= INIT =================
window.api.getHistory().then(data => {
  history = data;
  filtered = data;
  render();
});

// ================= UPDATE REALTIME =================
window.api.onUpdate((data) => {
  history = data;
  filter();
});

// ================= TOAST =================
function showToast() {
  const toast = document.createElement('div');
  toast.innerText = "Copied!";
  toast.style.position = "fixed";
  toast.style.bottom = "20px";
  toast.style.right = "20px";
  toast.style.background = "#22c55e";
  toast.style.padding = "8px 12px";
  toast.style.borderRadius = "8px";
  toast.style.color = "white";

  document.body.appendChild(toast);

  setTimeout(() => toast.remove(), 800);
}

// ================= AI RESULT =================
window.api.onTranslateResult(({ original, result }) => {
  aiResults[original] = result;
  render();
});

window.api.onTranslateLoading((text) => {
  aiResults[text] = '⏳ Đang dịch...';
  render();
});