import '../styles.css';

const syncToggle = document.getElementById('sync-toggle') as HTMLInputElement;
const statusDiv = document.getElementById('status') as HTMLDivElement;

const restoreOptions = async () => {
  const { syncEnabled } = await chrome.storage.sync.get({ syncEnabled: false });
  syncToggle.checked = Boolean(syncEnabled);
};

const saveOptions = async () => {
  const syncEnabled = syncToggle.checked;
  await chrome.storage.sync.set({ syncEnabled });

  statusDiv.style.opacity = '1';
  setTimeout(() => {
    statusDiv.style.opacity = '0';
  }, 1500);

  if (syncEnabled) {
    // periodInMinutes must be >= 1 for Manifest V3
    chrome.alarms.create('auto-sync', { periodInMinutes: 15 });
  } else {
    chrome.alarms.clear('auto-sync');
  }
};

document.addEventListener('DOMContentLoaded', restoreOptions);
syncToggle.addEventListener('change', saveOptions);
