(function (root) {
  'use strict';

  var STORAGE_KEY = 'linux_cloud_devops_progress_v1';

  function defaultState() {
    return {
      completedModules: [],
      completedLabs: [],
      quizScores: {}
    };
  }

  function storageAvailable() {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return false;
      var k = '__linuxlab_probe__';
      window.localStorage.setItem(k, '1');
      window.localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  }

  function loadProgress(storage) {
    var fallback = { state: defaultState(), persistent: false, error: null };
    try {
      var st = storage || (typeof window !== 'undefined' ? window.localStorage : null);
      if (!st) return fallback;
      var raw = st.getItem(STORAGE_KEY);
      if (!raw) return { state: defaultState(), persistent: true, error: null };
      var parsed = JSON.parse(raw);
      return {
        state: {
          completedModules: Array.isArray(parsed.completedModules) ? parsed.completedModules : [],
          completedLabs: Array.isArray(parsed.completedLabs) ? parsed.completedLabs : [],
          quizScores: parsed.quizScores && typeof parsed.quizScores === 'object' ? parsed.quizScores : {}
        },
        persistent: true,
        error: null
      };
    } catch (err) {
      return { state: defaultState(), persistent: false, error: String(err && err.message || err) };
    }
  }

  function saveProgress(state, storage) {
    try {
      var st = storage || (typeof window !== 'undefined' ? window.localStorage : null);
      if (!st) return { saved: false, error: 'Storage unavailable' };
      st.setItem(STORAGE_KEY, JSON.stringify(state));
      return { saved: true, error: null };
    } catch (err) {
      return { saved: false, error: String(err && err.message || err) };
    }
  }

  function resetProgress(storage) {
    var clean = defaultState();
    try {
      var st = storage || (typeof window !== 'undefined' ? window.localStorage : null);
      if (st) st.removeItem(STORAGE_KEY);
    } catch (err) {
      return { state: clean, resetStorage: false, error: String(err && err.message || err) };
    }
    return { state: clean, resetStorage: true, error: null };
  }

  function toggleItem(list, id) {
    var idx = list.indexOf(id);
    if (idx >= 0) {
      return list.filter(function (x) { return x !== id; });
    }
    return list.concat([id]);
  }

  function computeSummary(state, totalModules, totalLabs, totalQuizzes) {
    var modCount = state.completedModules.length;
    var labCount = state.completedLabs.length;
    var quizIds = Object.keys(state.quizScores || {});
    var quizAnswered = quizIds.length;
    var quizCorrect = quizIds.filter(function (k) { return state.quizScores[k] && state.quizScores[k].correct; }).length;
    var totalUnits = totalModules + totalLabs;
    var pct = totalUnits > 0 ? Math.round(((modCount + labCount) / totalUnits) * 100) : 0;
    return {
      modCount: modCount,
      totalModules: totalModules,
      labCount: labCount,
      totalLabs: totalLabs,
      quizAnswered: quizAnswered,
      quizCorrect: quizCorrect,
      totalQuizzes: totalQuizzes,
      overallPercent: pct
    };
  }

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    defaultState: defaultState,
    storageAvailable: storageAvailable,
    loadProgress: loadProgress,
    saveProgress: saveProgress,
    resetProgress: resetProgress,
    toggleItem: toggleItem,
    computeSummary: computeSummary
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.LinuxLab = root.LinuxLab || {};
    root.LinuxLab.Progress = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
