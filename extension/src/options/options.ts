import '../styles.css';

const toggle = document.getElementById('sync-toggle') as HTMLButtonElement;
const status = document.getElementById('status') as HTMLParagraphElement;
const account = document.getElementById('account') as HTMLParagraphElement;
const signOut = document.getElementById('sign-out') as HTMLButtonElement;

function send<T = any>(message: unknown): Promise<T> {
  return new Promise((resolve, reject) =>
    chrome.runtime.sendMessage(message, response => (response?.error ? reject(new Error(response.error)) : resolve(response)))
  );
}

let statusTimer: number | undefined;
function say(text: string) {
  status.textContent = text;
  clearTimeout(statusTimer);
  statusTimer = window.setTimeout(() => (status.textContent = ''), 2500);
}

async function setSync(on: boolean) {
  toggle.setAttribute('aria-checked', String(on));
  await chrome.storage.sync.set({ syncEnabled: on });
  // periodInMinutes must be >= 1 in Manifest V3; the alarm survives restarts.
  if (on) await chrome.alarms.create('auto-sync', { periodInMinutes: 15 });
  else await chrome.alarms.clear('auto-sync');
  say(on ? 'On. New bookmarks will be added to your vault.' : 'Off.');
}

async function showAccount() {
  const res = await send<{ email: string | null; unlocked: boolean }>({ type: 'GET_SESSION' }).catch(() => null);
  if (res?.email) {
    account.textContent = `Signed in as ${res.email}. The vault is ${res.unlocked ? 'unlocked' : 'locked'}.`;
    signOut.hidden = false;
  } else {
    account.textContent = 'Not signed in. Open the ZenMark button in the toolbar to sign in.';
    signOut.hidden = true;
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const { syncEnabled } = await chrome.storage.sync.get({ syncEnabled: false });
  toggle.setAttribute('aria-checked', String(Boolean(syncEnabled)));
  await showAccount();
});

toggle.addEventListener('click', () => setSync(toggle.getAttribute('aria-checked') !== 'true'));
signOut.addEventListener('click', async () => {
  signOut.disabled = true;
  await send({ type: 'LOGOUT' }).catch(() => undefined);
  signOut.disabled = false;
  await showAccount();
  say('Signed out.');
});
