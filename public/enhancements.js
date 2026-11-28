(() => {
  'use strict';

  const GAP_MINUTES = 10;
  const STATUS_LABELS_TO_REMOVE = ['明日やる', '今日やり切る', 'いまから', '今から'];

  const styles = `
    :root { --app-safe-top: env(safe-area-inset-top, 0px); --app-safe-bottom: env(safe-area-inset-bottom, 0px); }
    html, body { height: 100%; min-height: 100%; }
    body { height: 100dvh !important; min-height: 100dvh !important; box-sizing: border-box; padding-top: var(--app-safe-top); }
    #mainArea, #sidebar { min-height: 0; }
    #sidebar { padding-bottom: max(1rem, var(--app-safe-bottom)); }
    #mainArea > header { padding-top: max(.75rem, env(safe-area-inset-top, 0px)); }
    #todosList { gap: .375rem !important; }
    #todosList > * { padding: .5rem .625rem !important; border-radius: .75rem !important; }
    #todosList :is(.progress, [role="progressbar"], [class*="progress-bar"], [class*="progressBar"]) { min-height: 10px !important; border-radius: 9999px !important; }
    #todosList [style*="width:"] { min-height: 10px; }
    #todosList :is(.progress-track, [class*="progress-track"], [class*="progressTrack"]) { min-height: 12px !important; border-radius: 9999px !important; overflow: hidden; }
    .schedule-event-card[data-status], .schedule-event-card[class*="status-"] { outline: 2px solid rgba(15, 23, 42, .16); outline-offset: -2px; }
    .schedule-event-card[data-status="success"], .schedule-event-card[data-status="early"], .schedule-event-card[data-status="overtime"] { border-left-width: 6px !important; border-left-style: solid !important; }
    @media (max-width: 767px) {
      #mainArea > header { padding-top: .5rem; }
      #quickActionBar, .quick-action-bar { display: none !important; }
    }
  `;

  function addStyles() {
    if (document.getElementById('yoursEnhancementStyles')) return;
    const style = document.createElement('style');
    style.id = 'yoursEnhancementStyles';
    style.textContent = styles;
    document.head.appendChild(style);
  }

  function moveTagsToSettings() {
    const tagsList = document.getElementById('tagsList');
    const settingsBody = document.getElementById('settingsModalBody');
    if (!tagsList || !settingsBody || settingsBody.contains(tagsList)) return;
    const tagSection = tagsList.parentElement;
    if (!tagSection) return;
    tagSection.classList.add('pt-3', 'border-t', 'border-gray-100');
    const heading = tagSection.querySelector('h2');
    if (heading) heading.textContent = 'マイタグ（科目・教材）';
    const accountSection = settingsBody.firstElementChild;
    settingsBody.insertBefore(tagSection, accountSection ? accountSection.nextSibling : null);
  }

  function normalizeScheduleButton() {
    const desktopLabel = document.getElementById('smartScheduleBtnLabel');
    const mobileLabel = document.getElementById('smartScheduleBtnLabelMobile');
    if (desktopLabel) desktopLabel.textContent = 'スケジュール生成';
    if (mobileLabel) mobileLabel.textContent = 'スケジュール生成';
    const btn = document.getElementById('smartScheduleBtn');
    if (btn) btn.setAttribute('aria-label', 'スケジュール生成');
  }

  function removeDeprecatedActions() {
    const quickBar = document.querySelector('#quickActionBar, .quick-action-bar');
    if (quickBar) quickBar.remove();
    const candidates = document.querySelectorAll('button, a, [role="button"]');
    candidates.forEach((element) => {
      const label = (element.innerText || element.textContent || '').replace(/\s+/g, '').trim();
      if (!STATUS_LABELS_TO_REMOVE.some((text) => label === text || label.includes(text))) return;
      if (element.id === 'smartScheduleBtn') return;
      element.remove();
    });
    const quickButtonsSettings = document.getElementById('quickButtonsSettingsSection');
    if (quickButtonsSettings) quickButtonsSettings.remove();
  }

  function removeTotalAmountSuffixes() {
    const list = document.getElementById('todosList');
    if (!list) return;
    const walker = document.createTreeWalker(list, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      node.nodeValue = node.nodeValue.replace(/[（(]\s*\d+(?:\.\d+)?\s*(?:ページ|単語|問|章|講|セット)分\s*[）)]/g, '');
    });
  }

  function syncEnhancements() {
    moveTagsToSettings();
    normalizeScheduleButton();
    removeDeprecatedActions();
    removeTotalAmountSuffixes();
  }

  function applyFixedScheduleBuffer() {
    if (typeof window.getFixedBlockedIntervalsForDate !== 'function' || window.getFixedBlockedIntervalsForDate.__buffered) return;
    const original = window.getFixedBlockedIntervalsForDate;
    const buffered = function(dateStr) {
      const blocks = original.apply(this, arguments) || [];
      return blocks.map((block) => ({
        ...block,
        start: Math.max(0, Number(block.start) - GAP_MINUTES),
        end: Math.min(24 * 60, Number(block.end) + GAP_MINUTES)
      }));
    };
    buffered.__buffered = true;
    window.getFixedBlockedIntervalsForDate = buffered;
  }

  function avoidGenerationNotifications() {
    if (typeof window.generateSchedule !== 'function' || window.generateSchedule.__notificationGuard) return;
    const original = window.generateSchedule;
    const guarded = async function(...args) {
      const settings = window.appState && window.appState.notificationSettings;
      const hadNotifications = settings && settings.enabled;
      if (hadNotifications) settings.enabled = false;
      try {
        return await original.apply(this, args);
      } finally {
        if (hadNotifications) settings.enabled = true;
        if (typeof window.saveData === 'function') window.saveData();
        if (typeof window.updateUI === 'function') window.updateUI();
      }
    };
    guarded.__notificationGuard = true;
    window.generateSchedule = guarded;
  }

  function refreshTaskNotifications() {
    if (typeof window.initNotificationScheduler !== 'function' || window.initNotificationScheduler.__refreshWrapper) return;
    const original = window.initNotificationScheduler;
    const wrapped = function(...args) {
      return original.apply(this, args);
    };
    wrapped.__refreshWrapper = true;
    window.initNotificationScheduler = wrapped;
    if (typeof window.updateUI === 'function' && !window.updateUI.__notificationRefreshWrapper) {
      const originalUpdateUI = window.updateUI;
      const update = function(...args) {
        const result = originalUpdateUI.apply(this, args);
        clearTimeout(window.__yoursNotificationRefreshTimer);
        window.__yoursNotificationRefreshTimer = setTimeout(() => {
          try { window.initNotificationScheduler(); } catch (error) { console.warn('Notification schedule refresh failed', error); }
        }, 0);
        return result;
      };
      update.__notificationRefreshWrapper = true;
      window.updateUI = update;
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        try { window.initNotificationScheduler(); } catch (error) { console.warn('Notification schedule refresh failed', error); }
      }
    });
  }

  function install() {
    addStyles();
    applyFixedScheduleBuffer();
    avoidGenerationNotifications();
    refreshTaskNotifications();
    syncEnhancements();
    const observer = new MutationObserver(() => {
      syncEnhancements();
      applyFixedScheduleBuffer();
      avoidGenerationNotifications();
      refreshTaskNotifications();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', syncEnhancements, { passive: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install, { once: true });
  else install();
})();
