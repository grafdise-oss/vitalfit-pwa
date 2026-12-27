// VitalFit PWA Installer & Service Worker Manager (Android + iPhone/iPad + Desktop)

class PWAManager {
  constructor() {
    this.deferredPrompt = null;
    this.listeners = new Set();
    this.isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
    this.isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    this.isAndroid = /Android/i.test(navigator.userAgent);
  }

  init() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch((err) => {
          console.warn('ServiceWorker registration skipped:', err);
        });
      });
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredPrompt = e;
      this.notify();
    });

    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this.isStandalone = true;
      this.notify();
    });
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    this.listeners.forEach((fn) => fn(this));
  }

  canPromptNative() {
    return Boolean(this.deferredPrompt);
  }

  async promptInstall() {
    if (!this.deferredPrompt) return { outcome: 'manual' };
    this.deferredPrompt.prompt();
    const result = await this.deferredPrompt.userChoice;
    if (result.outcome === 'accepted') {
      this.deferredPrompt = null;
    }
    this.notify();
    return result;
  }
}

export const pwaManager = new PWAManager();
