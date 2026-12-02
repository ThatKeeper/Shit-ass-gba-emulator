/* Interfaz del emulador GBA - JavaScript ES5 (compatible con iOS 12 / Safari antiguo) */
(function () {
  'use strict';

  var gba = null;
  var romBuffer = null;     // ROM cargada (para poder reiniciar)
  var running = false;      // el bucle de emulación está activo
  var userPaused = false;   // pausa pedida por el usuario
  var autoPaused = false;   // pausa automática (pestaña oculta)
  var muted = false;

  var touchState = 0;       // bits de botones pulsados por táctil
  var BIT = { A: 0, B: 1, SELECT: 2, START: 3, RIGHT: 4, LEFT: 5, UP: 6, DOWN: 7, R: 8, L: 9 };

  function $(id) { return document.getElementById(id); }

  function showMsg(html) {
    var m = $('msg');
    m.innerHTML = html;
    m.className = '';
  }
  function hideMsg() { $('msg').className = 'hidden'; }

  function loadBinary(url, callback) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url);
    xhr.responseType = 'arraybuffer';
    xhr.onload = function () { callback(xhr.response); };
    xhr.onerror = function () { showMsg('No se pudo cargar la BIOS (resources/bios.bin).'); };
    xhr.send();
  }

  /* ---------- Arranque ---------- */
  function init() {
    try {
      gba = new GameBoyAdvance();
    } catch (e) {
      gba = null;
    }
    if (!gba || !window.FileReader) {
      showMsg('Este navegador no es compatible con el emulador.');
      return;
    }

    gba.keypad.eatInput = true;      // teclado físico: Z/X = A/B, A/S = L/R, Enter = Start, \ = Select
    gba.logLevel = gba.LOG_ERROR;
    gba.setLogger(function (level, error) {
      if (level === gba.LOG_ERROR || level === -1) {
        try { console.log(error); } catch (e) {}
      }
      if (level === gba.LOG_ERROR) {
        gba.pause();
        running = false;
        showMsg('El emulador se detuvo por un error.<br>Prueba <b>Reiniciar</b> o carga otra ROM.');
      }
    });

    gba.setCanvasDirect($('screen'));
    gba.reportFPS = function (fps) {
      $('fps').innerHTML = Math.round(fps) + ' FPS';
    };

    $('btnPause').disabled = true;
    $('btnReset').disabled = true;

    // BIOS de reemplazo incluida (resources/bios.bin)
    loadBinary('resources/bios.bin', function (bios) {
      gba.setBios(bios);
    });

    bindUI();
    bindTouch();
    layout();
  }

  /* ---------- Carga de ROM ---------- */
  function startRom(buffer) {
    if (running) { gba.pause(); running = false; }
    var ok = false;
    try { ok = gba.setRom(buffer); } catch (e) { ok = false; }
    if (!ok) {
      showMsg('Ese archivo no es una ROM de GBA v&aacute;lida.<br>Usa un <b>.gba</b> sin comprimir (no .zip).');
      return;
    }
    romBuffer = buffer;
    $('title').innerHTML = '';
    try { $('title').appendChild(document.createTextNode(gba.mmu.cart.title || '')); } catch (e) {}
    hideMsg();
    userPaused = false;
    autoPaused = false;
    $('btnPause').innerHTML = 'Pausa';
    $('btnPause').disabled = false;
    $('btnReset').disabled = false;
    gba.audio.masterVolume = muted ? 0 : 1;
    gba.runStable();
    running = true;
  }

  function onRomChosen(file) {
    if (!file) { return; }
    showMsg('Cargando ROM&hellip;');
    var reader = new FileReader();
    reader.onload = function (e) { startRom(e.target.result); };
    reader.onerror = function () { showMsg('No se pudo leer el archivo.'); };
    reader.readAsArrayBuffer(file);
  }

  /* ---------- Botones de la barra ---------- */
  function bindUI() {
    var input = $('romInput');
    input.addEventListener('change', function () {
      var f = input.files && input.files[0];
      onRomChosen(f);
      // permite volver a elegir el mismo archivo
      try { input.value = ''; } catch (e) {}
    }, false);

    $('btnPause').addEventListener('click', function () {
      if (!romBuffer) { return; }
      if (running) {
        gba.pause(); running = false; userPaused = true;
        this.innerHTML = 'Continuar';
      } else {
        userPaused = false;
        gba.runStable(); running = true;
        this.innerHTML = 'Pausa';
      }
    }, false);

    $('btnReset').addEventListener('click', function () {
      if (!romBuffer) { return; }
      startRom(romBuffer);
    }, false);

    $('btnSound').addEventListener('click', function () {
      muted = !muted;
      if (gba) { gba.audio.masterVolume = muted ? 0 : 1; }
      this.innerHTML = 'Sonido: ' + (muted ? 'no' : 's\u00ed');
    }, false);

    $('btnPixel').addEventListener('click', function () {
      var c = $('screen');
      var on = c.className.indexOf('pixel') === -1;
      c.className = on ? 'pixel' : '';
      this.innerHTML = 'Pixelado: ' + (on ? 's\u00ed' : 'no');
    }, false);

    // Pausa automática al salir de la pestaña / bloquear el iPad
    document.addEventListener('visibilitychange', function () {
      if (!gba || !romBuffer) { return; }
      if (document.hidden) {
        if (running) { gba.pause(); running = false; autoPaused = true; }
      } else if (autoPaused && !userPaused) {
        autoPaused = false;
        gba.runStable(); running = true;
      }
    }, false);

    // Evitar zoom con pellizco
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); }, false);

    // iOS bloquea el audio hasta que haya un toque del usuario
    document.addEventListener('touchend', unlockAudio, false);
    document.addEventListener('click', unlockAudio, false);

    window.addEventListener('resize', layout, false);
    window.addEventListener('orientationchange', function () {
      layout();
      setTimeout(layout, 250);
      setTimeout(layout, 700);
    }, false);
  }

  function unlockAudio() {
    var ctx = gba && gba.audio && gba.audio.context;
    if (!ctx) { return; }
    try {
      if (ctx.state === 'suspended' && ctx.resume) { ctx.resume(); }
      var buf = ctx.createBuffer(1, 1, 22050);
      var src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      if (src.start) { src.start(0); } else if (src.noteOn) { src.noteOn(0); }
    } catch (e) {}
  }

  /* ---------- Controles táctiles (multitáctil) ---------- */
  function keyOf(el) {
    while (el && el !== document.body && el !== document.documentElement) {
      if (el.getAttribute) {
        var k = el.getAttribute('data-key');
        if (k) { return { name: k, el: el }; }
      }
      el = el.parentNode;
    }
    return null;
  }

  function readTouches(touches) {
    var state = 0;
    var dirs = { UP: false, DOWN: false, LEFT: false, RIGHT: false };
    var i, t, el, hit, r, dx, dy;

    for (i = 0; i < touches.length; i++) {
      t = touches[i];
      el = document.elementFromPoint(t.clientX, t.clientY);
      hit = keyOf(el);
      if (!hit) { continue; }
      if (hit.name === 'DPAD') {
        r = hit.el.getBoundingClientRect();
        dx = (t.clientX - (r.left + r.width / 2)) / (r.width / 2);
        dy = (t.clientY - (r.top + r.height / 2)) / (r.height / 2);
        if (dx < -0.3) { dirs.LEFT = true; }
        if (dx > 0.3) { dirs.RIGHT = true; }
        if (dy < -0.3) { dirs.UP = true; }
        if (dy > 0.3) { dirs.DOWN = true; }
      } else if (BIT.hasOwnProperty(hit.name)) {
        state |= (1 << BIT[hit.name]);
      }
    }
    if (dirs.UP) { state |= (1 << BIT.UP); }
    if (dirs.DOWN) { state |= (1 << BIT.DOWN); }
    if (dirs.LEFT) { state |= (1 << BIT.LEFT); }
    if (dirs.RIGHT) { state |= (1 << BIT.RIGHT); }
    return state;
  }

  function paintKeys(state) {
    var names = ['A', 'B', 'SELECT', 'START', 'L', 'R'];
    var ids = { A: 'kA', B: 'kB', SELECT: 'kSelect', START: 'kStart', L: 'kL', R: 'kR' };
    var i, el, on;
    for (i = 0; i < names.length; i++) {
      el = $(ids[names[i]]);
      on = (state & (1 << BIT[names[i]])) !== 0;
      el.className = el.className.replace(/\s*\bon\b/g, '') + (on ? ' on' : '');
    }
    var arrows = { UP: 'aUp', DOWN: 'aDown', LEFT: 'aLeft', RIGHT: 'aRight' };
    for (var d in arrows) {
      if (arrows.hasOwnProperty(d)) {
        el = $(arrows[d]);
        on = (state & (1 << BIT[d])) !== 0;
        el.className = el.className.replace(/\s*\bon\b/g, '') + (on ? ' on' : '');
      }
    }
  }

  function applyState(state) {
    if (!gba) { return; }
    var changed = state ^ touchState;
    if (changed) {
      for (var k in BIT) {
        if (BIT.hasOwnProperty(k)) {
          var bit = 1 << BIT[k];
          if (changed & bit) {
            if (state & bit) { gba.keypad.currentDown &= ~bit; }   // pulsado
            else { gba.keypad.currentDown |= bit; }                // soltado
          }
        }
      }
      touchState = state;
      paintKeys(state);
    }
  }

  function bindTouch() {
    var stage = $('stage');
    function handler(e) {
      e.preventDefault();
      applyState(readTouches(e.touches));
    }
    stage.addEventListener('touchstart', handler, false);
    stage.addEventListener('touchmove', handler, false);
    stage.addEventListener('touchend', handler, false);
    stage.addEventListener('touchcancel', handler, false);
  }

  /* ---------- Ajuste de tamaño (vertical / horizontal) ---------- */
  function layout() {
    var W = window.innerWidth;
    var H = window.innerHeight;
    var land = W > H;
    var app = $('app');
    app.className = land ? 'land' : 'port';

    var availH = H - $('topbar').offsetHeight;
    var scale;
    if (land) {
      scale = Math.min((W - 420) / 240, (availH - 16) / 160);
    } else {
      scale = Math.min(W / 240, (availH - 280) / 160);
    }
    if (scale < 1) { scale = 1; }

    var w = Math.floor(240 * scale);
    var h = Math.floor(160 * scale);
    var c = $('screen');
    c.style.width = w + 'px';
    c.style.height = h + 'px';
    if (land) {
      $('screenwrap').style.width = w + 'px';
    } else {
      $('screenwrap').style.width = '100%';
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, false);
  } else {
    init();
  }
})();
