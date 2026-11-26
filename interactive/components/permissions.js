(function (root) {
  'use strict';

  function triadToBits(val) {
    var n = parseInt(val, 10) || 0;
    return [Boolean(n & 4), Boolean(n & 2), Boolean(n & 1)];
  }

  function bitsToTriad(r, w, x) {
    return (r ? 4 : 0) + (w ? 2 : 0) + (x ? 1 : 0);
  }

  function formatRwx(bits, specialBit, specialChar) {
    var r = bits[0] ? 'r' : '-';
    var w = bits[1] ? 'w' : '-';
    var x = bits[2] ? 'x' : '-';
    if (specialBit) {
      x = bits[2] ? specialChar.toLowerCase() : specialChar.toUpperCase();
    }
    return r + w + x;
  }

  function computePermission(opts) {
    var u = opts.u || [true, true, true];
    var g = opts.g || [true, false, true];
    var o = opts.o || [true, false, false];
    var suid = Boolean(opts.suid);
    var sgid = Boolean(opts.sgid);
    var sticky = Boolean(opts.sticky);
    var isDir = Boolean(opts.isDir);

    var specVal = (suid ? 4 : 0) + (sgid ? 2 : 0) + (sticky ? 1 : 0);
    var uVal = bitsToTriad(u[0], u[1], u[2]);
    var gVal = bitsToTriad(g[0], g[1], g[2]);
    var oVal = bitsToTriad(o[0], o[1], o[2]);

    var octal3 = '' + uVal + gVal + oVal;
    var octal4 = '' + specVal + octal3;

    var symU = formatRwx(u, suid, 's');
    var symG = formatRwx(g, sgid, 's');
    var symO = formatRwx(o, sticky, 't');
    var symbolic9 = symU + symG + symO;
    var lsMode10 = (isDir ? 'd' : '-') + symbolic9;

    var warnings = [];
    if (o[1]) warnings.push('World-writable mode (o+w) lets any local user modify or tamper with entries.');
    if (suid && !isDir) warnings.push('SUID executes compiled binaries with owner UID; Linux ignores SUID on #! shell scripts.');
    if (sgid && isDir) warnings.push('SGID on a directory causes new files inside to inherit the directory owning group.');
    if (sticky && isDir) warnings.push('Sticky bit on a directory restricts file deletion/renaming to file owner, dir owner, or root.');
    if ((suid && !u[2]) || (sgid && !g[2]) || (sticky && !o[2])) {
      warnings.push('Uppercase S/T indicates a special bit is set WITHOUT the underlying execute (x) bit.');
    }

    return {
      octal3: octal3,
      octal4: octal4,
      symbolic9: symbolic9,
      lsMode10: lsMode10,
      warnings: warnings
    };
  }

  function parseOctal(str) {
    var cleaned = String(str || '').trim();
    if (!/^[0-7]{3,4}$/.test(cleaned)) return null;
    if (cleaned.length === 3) cleaned = '0' + cleaned;
    var s = parseInt(cleaned[0], 10);
    return {
      suid: Boolean(s & 4),
      sgid: Boolean(s & 2),
      sticky: Boolean(s & 1),
      u: triadToBits(cleaned[1]),
      g: triadToBits(cleaned[2]),
      o: triadToBits(cleaned[3])
    };
  }

  function computeUmask(umaskStr) {
    var cleaned = String(umaskStr || '').trim();
    if (!/^[0-7]{3,4}$/.test(cleaned)) return null;
    if (cleaned.length === 3) cleaned = '0' + cleaned;
    var mask = parseInt(cleaned, 8);
    var fileMode = 0o666 & (~mask & 0o777);
    var dirMode = 0o777 & (~mask & 0o777);

    function octToPerm(num, isDir) {
      var o3 = num.toString(8).padStart(3, '0');
      var parsed = parseOctal(o3);
      return computePermission({
        u: parsed.u, g: parsed.g, o: parsed.o,
        suid: false, sgid: false, sticky: false, isDir: isDir
      });
    }

    return {
      umaskNormalized: cleaned,
      file: octToPerm(fileMode, false),
      dir: octToPerm(dirMode, true)
    };
  }

  function evaluateAccess(params) {
    var mode = computePermission(params.mode || {});
    var actor = params.actor || 'other'; // 'root' | 'owner' | 'acl_user' | 'group' | 'other'
    var needBit = params.needBit || 'r'; // 'r' | 'w' | 'x'
    var bitIdx = needBit === 'r' ? 0 : (needBit === 'w' ? 1 : 2);
    var aclUserBits = params.aclUserBits || [false, false, false];
    var aclMaskBits = params.aclMaskBits || [true, true, true];
    var useAcl = Boolean(params.useAcl);

    if (actor === 'root') {
      return { allowed: true, reason: 'Privileged user (UID 0 / root) bypasses standard DAC checks (subject to read-only mounts and SELinux/AppArmor).' };
    }
    if (actor === 'owner') {
      var uBits = (params.mode && params.mode.u) || [false, false, false];
      var okOwner = Boolean(uBits[bitIdx]);
      return {
        allowed: okOwner,
        reason: okOwner
          ? 'Actor UID matches file owner UID -> Kernel checks Owner (u) bits ONLY and allows "' + needBit + '".'
          : 'Actor UID matches file owner UID -> Kernel checks Owner (u) bits ONLY and STOPS here (even if group/other allows "' + needBit + '") -> EACCES.'
      };
    }
    if (useAcl && actor === 'acl_user') {
      var effective = Boolean(aclUserBits[bitIdx]) && Boolean(aclMaskBits[bitIdx]);
      return {
        allowed: effective,
        reason: effective
          ? 'Named ACL user entry permits "' + needBit + '" AND ACL mask permits "' + needBit + '" -> Allowed.'
          : 'Named ACL user effective right = (ACL entry AND ACL mask). Missing "' + needBit + '" in ' + (!aclUserBits[bitIdx] ? 'ACL entry' : 'ACL mask') + ' -> EACCES.'
      };
    }
    if (actor === 'group') {
      var gBits = (params.mode && params.mode.g) || [false, false, false];
      var gAllowed = Boolean(gBits[bitIdx]) && (!useAcl || Boolean(aclMaskBits[bitIdx]));
      return {
        allowed: gAllowed,
        reason: gAllowed
          ? 'Actor belongs to owning group' + (useAcl ? ' and ACL mask allows "' + needBit + '"' : '') + ' -> Allowed.'
          : 'Owning group' + (useAcl ? ' masked by ACL mask' : '') + ' lacks "' + needBit + '" -> EACCES (does NOT fall back to Other).'
      };
    }
    var oBits = (params.mode && params.mode.o) || [false, false, false];
    var oAllowed = Boolean(oBits[bitIdx]);
    return {
      allowed: oAllowed,
      reason: oAllowed
        ? 'Actor falls into Other (o) class -> "' + needBit + '" bit is set -> Allowed.'
        : 'Actor falls into Other (o) class -> "' + needBit + '" bit is unset -> EACCES Permission denied.'
    };
  }

  function render() {
    var grid = document.getElementById('permGrid');
    if (!grid) return;

    var state = {
      u: [true, true, true],
      g: [true, false, true],
      o: [true, false, false],
      suid: false,
      sgid: false,
      sticky: false,
      isDir: false
    };

    var octalInput = document.getElementById('permOctalInput');
    var dirToggle = document.getElementById('permIsDir');
    var octalOut = document.getElementById('permOctalOut');
    var octal4Out = document.getElementById('permOctal4Out');
    var sym9Out = document.getElementById('permSym9Out');
    var ls10Out = document.getElementById('permLs10Out');
    var warnOut = document.getElementById('permWarnings');
    var umaskInput = document.getElementById('umaskInput');
    var umaskOut = document.getElementById('umaskOut');

    var actorSel = document.getElementById('aclActor');
    var needSel = document.getElementById('aclNeedBit');
    var aclEnable = document.getElementById('aclEnable');
    var aclUserStr = document.getElementById('aclUserPerm');
    var aclMaskStr = document.getElementById('aclMaskPerm');
    var aclDecisionOut = document.getElementById('aclDecisionOut');

    var classes = [
      { key: 'u', title: 'Owner (u)' },
      { key: 'g', title: 'Group (g)' },
      { key: 'o', title: 'Others (o)' }
    ];
    var bitLabels = ['Read (r = 4)', 'Write (w = 2)', 'Execute / Traverse (x = 1)'];
    var checkboxes = { u: [], g: [], o: [] };

    grid.innerHTML = '';
    classes.forEach(function (cls) {
      var box = document.createElement('div');
      box.className = 'card';
      var h = document.createElement('h4');
      h.textContent = cls.title;
      h.style.marginTop = '0';
      box.appendChild(h);
      bitLabels.forEach(function (lbl, idx) {
        var lab = document.createElement('label');
        lab.className = 'inline-label';
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = state[cls.key][idx];
        cb.addEventListener('change', function () {
          state[cls.key][idx] = cb.checked;
          syncUI(true);
        });
        checkboxes[cls.key].push(cb);
        lab.appendChild(cb);
        lab.appendChild(document.createTextNode(lbl));
        box.appendChild(lab);
      });
      grid.appendChild(box);
    });

    var suidCb = document.getElementById('permSuid');
    var sgidCb = document.getElementById('permSgid');
    var stickyCb = document.getElementById('permSticky');

    function syncSpecialFromState() {
      if (suidCb) suidCb.checked = state.suid;
      if (sgidCb) sgidCb.checked = state.sgid;
      if (stickyCb) stickyCb.checked = state.sticky;
      classes.forEach(function (cls) {
        checkboxes[cls.key].forEach(function (cb, i) { cb.checked = state[cls.key][i]; });
      });
    }

    function strToTriad(s) {
      return [s.indexOf('r') >= 0, s.indexOf('w') >= 0, s.indexOf('x') >= 0];
    }

    function syncUI(updateInput) {
      var res = computePermission(state);
      if (octalOut) octalOut.textContent = res.octal3;
      if (octal4Out) octal4Out.textContent = res.octal4;
      if (sym9Out) sym9Out.textContent = res.symbolic9;
      if (ls10Out) ls10Out.textContent = res.lsMode10;
      if (updateInput && octalInput) octalInput.value = res.octal4;
      if (warnOut) {
        if (res.warnings.length) {
          warnOut.innerHTML = '<div class="callout callout-warn"><strong>Semantics & Safety:</strong><ul>' +
            res.warnings.map(function (w) { return '<li>' + w + '</li>'; }).join('') + '</ul></div>';
        } else {
          warnOut.innerHTML = '<div class="callout callout-ok">' +
            (state.isDir ? 'Directory mode: execute (x) permits entering/traversing; read (r) lists names.' : 'Regular file mode: execute (x) permits running as program/script.') +
            '</div>';
        }
      }
      if (aclDecisionOut && actorSel && needSel) {
        var ev = evaluateAccess({
          mode: state,
          actor: actorSel.value,
          needBit: needSel.value,
          useAcl: aclEnable ? aclEnable.checked : false,
          aclUserBits: strToTriad(aclUserStr ? aclUserStr.value : 'r--'),
          aclMaskBits: strToTriad(aclMaskStr ? aclMaskStr.value : 'r-x')
        });
        aclDecisionOut.className = 'callout ' + (ev.allowed ? 'callout-ok' : 'callout-danger');
        aclDecisionOut.innerHTML = '<strong>' + (ev.allowed ? 'ALLOWED' : 'DENIED (EACCES)') + ':</strong> ' + ev.reason;
      }
    }

    if (suidCb) suidCb.addEventListener('change', function () { state.suid = suidCb.checked; syncUI(true); });
    if (sgidCb) sgidCb.addEventListener('change', function () { state.sgid = sgidCb.checked; syncUI(true); });
    if (stickyCb) stickyCb.addEventListener('change', function () { state.sticky = stickyCb.checked; syncUI(true); });
    if (dirToggle) dirToggle.addEventListener('change', function () { state.isDir = dirToggle.checked; syncUI(false); });

    if (octalInput) {
      octalInput.addEventListener('input', function () {
        var parsed = parseOctal(octalInput.value);
        if (!parsed) return;
        state.u = parsed.u;
        state.g = parsed.g;
        state.o = parsed.o;
        state.suid = parsed.suid;
        state.sgid = parsed.sgid;
        state.sticky = parsed.sticky;
        syncSpecialFromState();
        syncUI(false);
      });
    }

    Array.prototype.slice.call(document.querySelectorAll('[data-octal-preset]')).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var val = btn.getAttribute('data-octal-preset');
        var parsed = parseOctal(val);
        if (!parsed) return;
        state.u = parsed.u;
        state.g = parsed.g;
        state.o = parsed.o;
        state.suid = parsed.suid;
        state.sgid = parsed.sgid;
        state.sticky = parsed.sticky;
        if (val === '2770' || val === '1777') {
          state.isDir = true;
          if (dirToggle) dirToggle.checked = true;
        }
        syncSpecialFromState();
        syncUI(true);
      });
    });

    if (umaskInput && umaskOut) {
      function renderUmask() {
        var u = computeUmask(umaskInput.value);
        if (!u) {
          umaskOut.innerHTML = '<div class="callout callout-danger">Enter a valid 3- or 4-digit octal umask (digits 0–7, e.g., 0022 or 0027).</div>';
          return;
        }
        umaskOut.innerHTML =
          '<div class="callout"><strong>umask ' + u.umaskNormalized + ':</strong> ' +
          'New regular file (<code>0666 &amp; ~' + u.umaskNormalized + '</code>) = <code>' + u.file.octal3 + '</code> (<code>' + u.file.lsMode10 + '</code>) | ' +
          'New directory (<code>0777 &amp; ~' + u.umaskNormalized + '</code>) = <code>' + u.dir.octal3 + '</code> (<code>' + u.dir.lsMode10 + '</code>)</div>';
      }
      umaskInput.addEventListener('input', renderUmask);
      renderUmask();
    }

    [actorSel, needSel, aclEnable, aclUserStr, aclMaskStr].forEach(function (el) {
      if (el) el.addEventListener('change', function () { syncUI(false); });
    });

    syncSpecialFromState();
    syncUI(true);
  }

  var api = {
    computePermission: computePermission,
    parseOctal: parseOctal,
    computeUmask: computeUmask,
    evaluateAccess: evaluateAccess,
    render: render
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.LinuxLab = root.LinuxLab || {};
    root.LinuxLab.Perm = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
