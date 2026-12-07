const toast = document.getElementById('toast');
let toastTimer;
function notify(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
}

document.getElementById('menuToggle').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});
document.querySelectorAll('.nav-link').forEach(link => link.addEventListener('click', () => {
  document.querySelectorAll('.nav-link').forEach(item => item.classList.remove('active'));
  link.classList.add('active');
  document.getElementById('sidebar').classList.remove('open');
}));
document.getElementById('newShipment').addEventListener('click', () => notify('فرم ثبت محموله به‌زودی در دسترس خواهد بود.'));
document.getElementById('exportButton').addEventListener('click', () => {
  const rows = [['شناسه محموله','مبدأ','مقصد','حامل','وضعیت'],['DZ-4852','شانگهای','تهران','FedEx','در حال حمل'],['DZ-4849','هامبورگ','دبی','DHL','ترخیص گمرکی'],['DZ-4841','استانبول','تهران','UPS','تحویل‌شده']];
  const csv = '\ufeff' + rows.map(row => row.join(',')).join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  link.download = 'delzendeh-shipments.csv';
  link.click();
  URL.revokeObjectURL(link.href);
  notify('گزارش محموله‌ها دانلود شد.');
});
document.getElementById('mapFilter').addEventListener('click', () => notify('در حال حاضر همه مسیرها نمایش داده می‌شوند.'));
document.querySelectorAll('.arrow-button,.row-more,.notification,.profile-menu,.assistant-more,.map-zoom button').forEach(button => button.addEventListener('click', () => notify('این قابلیت در نسخه نمایشی فعال نیست.')));
document.getElementById('assistantForm').addEventListener('submit', event => {
  event.preventDefault();
  const input = document.getElementById('assistantMessage');
  const message = input.value.trim();
  if (!message) return;
  notify('پیام شما ثبت شد؛ اتصال دستیار هوشمند نیازمند پیکربندی سرویس است.');
  input.value = '';
});
document.querySelectorAll('.suggestions button').forEach(button => button.addEventListener('click', () => {
  document.getElementById('assistantMessage').value = button.textContent;
  document.getElementById('assistantMessage').focus();
}));

// The sector portal is an honest prototype; it does not imply live integrations.
const sectorsNav = document.querySelector('.main-nav');
if (sectorsNav && !document.querySelector('a[href="sectors.html"]')) {
  const sectorLink = document.createElement('a');
  sectorLink.className = 'nav-link';
  sectorLink.href = 'sectors.html';
  sectorLink.innerHTML = '<span class="nav-icon">▦</span> اتوماسیون صنایع';
  sectorsNav.appendChild(sectorLink);
}
