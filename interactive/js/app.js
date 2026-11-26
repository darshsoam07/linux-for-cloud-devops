(function (root) {
  'use strict';

  function bootApp() {
    var L = root.LinuxLab;
    if (!L || !L.Progress || !L.Nav) return;

    var loadRes = L.Progress.loadProgress();
    var state = loadRes.state;
    var persistent = loadRes.persistent && L.Progress.storageAvailable();

    var storageStatus = document.getElementById('storageStatus');
    if (storageStatus) {
      if (persistent) {
        storageStatus.textContent = 'Progress saves locally in this browser (localStorage only — zero tracking or external requests).';
      } else {
        storageStatus.textContent = 'Browser storage is restricted/unavailable; progress persists only for this session in memory.';
      }
    }

    var meterFill = document.getElementById('progressMeterFill');
    var progressText = document.getElementById('progressText');
    var modGrid = document.getElementById('roadmapModules');
    var labGrid = document.getElementById('roadmapLabs');

    function persist() {
      if (persistent) {
        var res = L.Progress.saveProgress(state);
        if (!res.saved && storageStatus) {
          storageStatus.textContent = 'Could not persist to browser storage (' + res.error + '); keeping in-memory progress.';
        }
      }
      updateSummary();
    }

    function updateSummary() {
      var totalQ = L.Quizzes ? L.Quizzes.QUESTIONS.length : 16;
      var s = L.Progress.computeSummary(state, L.Nav.MODULES.length, L.Nav.LABS.length, totalQ);
      if (meterFill) meterFill.style.width = s.overallPercent + '%';
      if (progressText) {
        progressText.textContent =
          'Modules: ' + s.modCount + '/' + s.totalModules +
          ' | Labs: ' + s.labCount + '/' + s.totalLabs +
          ' | Quiz Correct: ' + s.quizCorrect + '/' + s.totalQuizzes +
          ' (' + s.overallPercent + '% complete)';
      }
    }

    var tabApi = L.Nav.setupTabs(function () {});

    function renderRoadmap() {
      if (modGrid) {
        modGrid.innerHTML = '';
        L.Nav.MODULES.forEach(function (m) {
          var done = state.completedModules.indexOf(m.id) >= 0;
          var card = document.createElement('article');
          card.className = 'mod-card' + (done ? ' is-done' : '');

          var diffCls = m.difficulty === 'Beginner' ? 'badge-beginner'
            : (m.difficulty === 'Intermediate' ? 'badge-intermediate'
              : (m.difficulty === 'Advanced' ? 'badge-advanced' : 'badge-all'));

          var head = document.createElement('div');
          head.className = 'mod-head';
          head.innerHTML = '<strong>Module ' + m.id + '</strong><span class="badge ' + diffCls + '">' + m.difficulty + '</span>';

          var title = document.createElement('h3');
          title.style.margin = '0.2rem 0';
          title.textContent = m.title;

          var focus = document.createElement('p');
          focus.style.margin = '0';
          focus.style.fontSize = '0.92rem';
          focus.textContent = m.focus;

          var chkLabel = document.createElement('label');
          chkLabel.className = 'inline-label';
          var chk = document.createElement('input');
          chk.type = 'checkbox';
          chk.checked = done;
          chk.addEventListener('change', function () {
            state.completedModules = L.Progress.toggleItem(state.completedModules, m.id);
            card.className = 'mod-card' + (chk.checked ? ' is-done' : '');
            persist();
          });
          chkLabel.appendChild(chk);
          chkLabel.appendChild(document.createTextNode('Mark module complete'));

          var links = document.createElement('div');
          links.className = 'mod-links';
          var docLink = document.createElement('a');
          docLink.href = m.doc;
          docLink.textContent = 'Read Guide';
          var labLink = document.createElement('a');
          labLink.href = m.lab;
          labLink.textContent = 'Open Lab';
          var simBtn = document.createElement('button');
          simBtn.type = 'button';
          simBtn.className = 'btn';
          simBtn.style.padding = '0.2rem 0.55rem';
          simBtn.style.fontSize = '0.84rem';
          simBtn.textContent = 'Open Simulator';
          simBtn.addEventListener('click', function () {
            tabApi.activate(m.tab, true);
            window.scrollTo({ top: 0, behavior: 'auto' });
          });

          links.appendChild(docLink);
          links.appendChild(labLink);
          links.appendChild(simBtn);

          card.appendChild(head);
          card.appendChild(title);
          card.appendChild(focus);
          card.appendChild(chkLabel);
          card.appendChild(links);
          modGrid.appendChild(card);
        });
      }

      if (labGrid) {
        labGrid.innerHTML = '';
        L.Nav.LABS.forEach(function (lab) {
          var done = state.completedLabs.indexOf(lab.id) >= 0;
          var card = document.createElement('article');
          card.className = 'mod-card' + (done ? ' is-done' : '');

          var chkLabel = document.createElement('label');
          chkLabel.className = 'inline-label';
          var chk = document.createElement('input');
          chk.type = 'checkbox';
          chk.checked = done;
          chk.addEventListener('change', function () {
            state.completedLabs = L.Progress.toggleItem(state.completedLabs, lab.id);
            card.className = 'mod-card' + (chk.checked ? ' is-done' : '');
            persist();
          });
          chkLabel.appendChild(chk);
          chkLabel.appendChild(document.createTextNode('Lab ' + lab.num + ' completed'));

          card.innerHTML = '<div class="mod-head"><strong>Lab ' + lab.num + '</strong><span class="badge">' + lab.difficulty + '</span></div>' +
            '<h3 style="margin:0.2rem 0;">' + lab.title + '</h3>';
          card.appendChild(chkLabel);
          var link = document.createElement('a');
          link.href = lab.path;
          link.textContent = 'Open Lab Instructions';
          card.appendChild(link);
          labGrid.appendChild(card);
        });
      }
    }

    // Two-step accessible reset confirmation
    var resetBtn = document.getElementById('resetBtn');
    var confirmBox = document.getElementById('resetConfirmBox');
    var confirmBtn = document.getElementById('resetConfirmBtn');
    var cancelBtn = document.getElementById('resetCancelBtn');
    if (resetBtn && confirmBox && confirmBtn && cancelBtn) {
      resetBtn.addEventListener('click', function () {
        confirmBox.hidden = false;
        cancelBtn.focus();
      });
      cancelBtn.addEventListener('click', function () {
        confirmBox.hidden = true;
        resetBtn.focus();
      });
      confirmBtn.addEventListener('click', function () {
        var r = L.Progress.resetProgress();
        state = r.state;
        confirmBox.hidden = true;
        renderRoadmap();
        updateSummary();
        resetBtn.focus();
      });
    }

    if (L.Fundamentals) L.Fundamentals.render();
    if (L.Perm) L.Perm.render();
    if (L.Sims) L.Sims.render();
    if (L.Quizzes) {
      L.Quizzes.render(function (details) {
        details.forEach(function (d) {
          if (d.answered) {
            state.quizScores[d.id] = { correct: d.correct };
          }
        });
        persist();
      });
    }

    renderRoadmap();
    updateSummary();
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', bootApp);
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
