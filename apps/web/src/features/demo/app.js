import { homePage } from './screens/HomeScreen.js';
import { createPracticeScreen } from './screens/PracticeScreen.js';
import { vocabHubPage } from './screens/VocabularyScreen.js';
import { createLegacyScreens } from './legacy-screens.js';
import { createScrollEffects } from './scroll-effects.js';
import { createShell, icon, petSvg, studyTop } from './view-chrome.js';

export function createDemo(options, navigate, app, modalRoot, toastRoot, mock, navigatePath) {
  const state = {
    practiceMode: 'toeic',
    practiceOption: 'full',
    practicePart: '5',
    practiceSkill: 'reading',
    practiceTrack: 'academic',
    practiceSection: '1',
    practiceQuestions: '25',
    practiceMiniPart: 'all',
    practiceQuestionType: '',
    practiceCollection: 'all',
    practiceStatus: 'all',
    practiceSort: 'newest',
    practiceSearch: '',
    practiceSavedOnly: false,
    setupMode: 'simulation',
    flashFlipped: false,
    audioPlaying: false,
    answered: false,
    quizAnswered: false,
    resultMode: 'toeic',
  };
  if (options.screen === 'practice') {
    state.practiceMode = options.exam || 'toeic';
    if (options.part) {
      state.practiceOption = 'part';
      state.practicePart = options.part;
    }
    if (options.readingTrack) state.practiceTrack = options.readingTrack;
    if (options.ieltsSkill) state.practiceSkill = options.ieltsSkill;
    if (options.ieltsSection) {
      state.practiceOption = 'section';
      state.practiceSection = options.ieltsSection;
    }
    if (options.practiceApi && options.practiceScope) {
      state.practiceOption = options.practiceScope === 'type' ? 'mini' : options.practiceScope;
      state.practiceSkill = options.practiceSkill || state.practiceSkill;
      state.practiceMiniPart = options.miniPart || 'all';
      state.practiceQuestions = options.practiceQuestionCount || (state.practiceMode === 'toeic' ? '25' : state.practiceSkill === 'reading' ? '13' : '10');
      state.practiceQuestionType = options.practiceScope === 'type' ? options.practiceQuestionType || '' : '';
    }
    if (options.practiceApi) {
      state.practiceSearch = options.catalogSearch ?? '';
      if (['dailyenglish', 'wikibooks', 'etl-fixture', 'study4', 'dol'].includes(options.catalogCollection))
        state.practiceCollection = options.catalogCollection;
      if (['new', 'in_progress', 'completed'].includes(options.catalogStatus))
        state.practiceStatus = options.catalogStatus;
      if (['title', 'newest', 'saved'].includes(options.catalogSort)) state.practiceSort = options.catalogSort;
      state.practiceSavedOnly = Boolean(options.catalogSavedOnly);
    }
  }
  state.resultMode = options.exam || 'toeic';

  const shell = createShell(options);
  const tools = { shell, icon, petSvg, studyTop };
  const practice = createPracticeScreen({ shell, icon, state, app, modalRoot, mock, render, go, navigatePath, practiceApi: options.practiceApi });
  const legacy = createLegacyScreens({ ...tools, state, app, render, go, showToast });
  const scroll = createScrollEffects(app);

  function route() { return options.screen; }

  function go(to) { navigate(to, state); }

  function markup() {
    const screen = route();
    const mockMarkup = mock?.view(screen, tools);
    if (mockMarkup) return mockMarkup;
    if (screen === 'practice') return practice.practicePage();
    if (screen === 'toeic' || screen === 'ielts') return practice.libraryPage(screen);
    if (screen === 'vocab') return vocabHubPage(tools);
    return legacy.markup(screen) ?? homePage(tools, options);
  }

  function render(preserveScroll = false) {
    modalRoot.innerHTML = '';
    app.innerHTML = markup();
    practice.syncPracticeSearch();
    mock?.decorate();
    scroll.start(preserveScroll);
  }

  function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<span class="toast-mark">${icon('check',15)}</span><span>${message}</span>`;
    toastRoot.appendChild(toast);
    setTimeout(() => toast.remove(), 2600);
  }

  function mount() {
    const listeners = new AbortController();
    const bind = (name, handler) => {
      for (const root of [app, modalRoot]) root.addEventListener(name, handler, { signal: listeners.signal });
    };
    function setUserMenu(open, restoreFocus = false) {
      const avatar = app.querySelector('[data-action="user-menu"]');
      const menu = app.querySelector('#demo-user-popover');
      if (!avatar || !menu) return;
      avatar.setAttribute('aria-expanded', String(open));
      menu.hidden = !open;
      avatar.parentElement.classList.toggle('open', open);
      if (restoreFocus) avatar.focus();
    }

    document.addEventListener('pointerdown', event => {
      if (event.target instanceof Element && !event.target.closest('.user-menu-wrap')) setUserMenu(false);
    }, { signal: listeners.signal });

    bind('click', (event) => {
      if (!(event.target instanceof Element)) return;
      const mockControl = event.target.closest('[data-mock], [data-route], [data-action]');
      if (mockControl && mock?.click(mockControl, event)) {
        event.preventDefault();
        return;
      }
      const routeEl = event.target.closest('[data-route]');
      if (routeEl) {
        event.preventDefault();
        setUserMenu(false);
        const destination = routeEl.dataset.route;
        if (destination === 'toeic' || destination === 'ielts') {
          state.practiceMode = destination;
          state.practiceOption = 'full';
          state.practiceCollection = 'all';
          state.practiceStatus = 'all';
          state.practiceSearch = '';
          go(destination);
        } else go(destination);
        return;
      }
      const el = event.target.closest('[data-action]');
      if (!el) return;
      const action = el.dataset.action;
      if (action === 'modal-body') {
        return;
      } else if (action === 'user-menu') {
        setUserMenu(el.getAttribute('aria-expanded') !== 'true');
      } else if (action === 'tab') {
        const parent = el.parentElement; parent.querySelectorAll('.tab').forEach(t => t.classList.remove('active')); el.classList.add('active');
      } else if (action === 'bookmark') {
        el.classList.toggle('saved'); showToast(el.classList.contains('saved') ? 'Đã lưu vào danh sách của bạn' : 'Đã bỏ khỏi danh sách lưu');
      } else if (practice.click(el)) {
        return;
      } else if (action === 'close-modal') {
        modalRoot.innerHTML = '';
      } else {
        legacy.click(el, event);
      }
    });

    bind('change', (event) => {
      if (legacy.change(event)) return;
      practice.change(event);
    });

    bind('input', practice.search);

    document.addEventListener('keydown', (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault(); app.querySelector('.searchbox input')?.focus();
      }
      if (event.key === 'Escape') {
        modalRoot.innerHTML = '';
        if (app.querySelector('[data-action="user-menu"][aria-expanded="true"]')) setUserMenu(false, true);
      }
      if (!mock && route() === 'flashcards' && event.code === 'Space' && !event.target.closest('button,input')) {
        event.preventDefault();
        state.flashFlipped = !state.flashFlipped;
        app.querySelector('.flashcard')?.classList.toggle('flipped', state.flashFlipped);
      }
    }, { signal: listeners.signal });

    if (mock && route() !== 'home') app.innerHTML = markup();
    practice.syncPracticeSearch();
    const disposeMock = mock?.mount({ redraw: () => render(true), showToast, icon });
    scroll.start();
    return () => {
      listeners.abort();
      practice.dispose();
      disposeMock?.();
      scroll.dispose();
    };
  }

  return { markup, mount };
}
