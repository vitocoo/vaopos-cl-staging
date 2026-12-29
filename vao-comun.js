/* vao-comun.js — v047.7 (29/12/2026): 🇨🇱 teléfonos según el país del comercio (fila «pais» de la planilla): si es CL, el enlace de WhatsApp agrega 56 a un número de 9 dígitos y nunca le pone el 549 argentino; el ejemplo de los campos de teléfono sale del país. Sin «pais»: igual que antes.
   v047.6 (10/12/2026): «⏳ Conectando con el servidor…» aparece ABAJO al centro (antes tapaba el nombre del comercio); 🏠 Inicio muestra ⏳ apenas se toca y un segundo toque no hace nada (antes podía volver dos pantallas atrás). v047.5 (10/12/2026): ESTILO UNIFICADO — encabezado igual a las ramas del POS: arriba el comercio (avatar y nombre), debajo 🏠 Inicio + barra del color de la rama con el nombre del botón del POS (sale de la matriz del servidor: apps[].destino/nombre/icono/tarjeta). Sin «← POS» ni sello P1/P2/PRO en la cabecera. 🏠 Inicio vuelve al POS igual que antes (atrás si se vino del POS). Los colores de las tarjetas y botones siguen a la rama. v046.6: cada pedido declara pantalla, versión de pantalla, versión de esta base y dispositivo (cli, para la bitácora del servidor); VAO.version = 046.6 (versiones.json «comun» avisa si hay una nueva); mensaje de sin conexión honesto (puede haberse guardado). v046.3: las pantallas abren al instante con la copia que ya guardó el POS en esta pestaña (configuración hasta 30 min, productos hasta 10 min) y la confirman con el servidor enseguida, sin esperar; el servidor sigue validando cada operación. v045.6: VAO.iniciar tolera pantallas sin contenedores estándar. v045.5: indicador de conexión, «Conectando…» al abrir (nunca pantalla en blanco), buscador sin tildes que avisa mientras carga y no se queda vacío si falla. v045.3: «← POS» vuelve atrás (el POS aparece al instante, sin recargar todo) cuando se llegó desde el POS. v045.2: WhatsApp con número internacional (54 9 …) y primero WhatsApp Business (regla de oro, 13/11/2026). v044.1 (STAGING AR). v044.1: aplicaciones base (sin prestación), menú para cambiar de aplicación con la misma sesión, P3 PRO.
   v044: Base compartida de los módulos de VAO POS.
   Un solo lugar para: dirección del servidor, sesión del comercio (el mismo PIN/token del POS), permisos por plan,
   navegación de vuelta al POS, mensajes y formato. Cada módulo es un HTML independiente que usa esta base.
   La pantalla solo muestra: cada acción la vuelve a validar el servidor (sesión, plan y complemento contratado). */
(function () {
  'use strict';
  var API_URL = 'https://script.google.com/macros/s/AKfycbx_JUJEZnu1r_zFkVZ7EL9kQj8l0G5brldf1Oo9tWrokUWDiyQUH91OpCx4rWmsv-G4/exec';   // STAGING CL
  var qs = new URLSearchParams(location.search);
  var PREFIJO = String(qs.get('p') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  var TOKEN_KEY = 'vao_token_' + PREFIJO;
  var VAO = window.VAO = { prefijo: PREFIJO, config: null, prestaciones: null, soloLectura: false, version: '047.7' };

  // v046.3: copia que guarda el POS en esta pestaña (sessionStorage, mismas claves que el POS V43.18). Vencida = no se usa.
  VAO._snap = function (k, min) { try { var o = JSON.parse(sessionStorage.getItem(k + PREFIJO) || 'null'); return o && o.t && (Date.now() - o.t) < min * 60000 ? o : null; } catch (e) { return null; } };
  VAO._guardarSnap = function (k, o) { try { o.t = Date.now(); sessionStorage.setItem(k + PREFIJO, JSON.stringify(o)); } catch (e) {} };
  VAO.token = function () { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; } };
  VAO.esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  VAO.pesos = function (n) { var v = Number(n) || 0; return (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('es-AR', { maximumFractionDigits: 2 }); };
  VAO.num = function (t) { var s = String(t == null ? '' : t).trim().replace(/\s/g, ''); if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/\./g, '').replace(',', '.'); var n = parseFloat(s); return isNaN(n) ? 0 : n; };
  VAO.hoy = function () { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  VAO.opId = function (pref) { return (pref || 'OP') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); };
  VAO.urlPos = function () { return 'pos.html?p=' + encodeURIComponent(PREFIJO); };
  VAO.esAndroid = function () { return /Android/i.test(navigator.userAgent || ''); };

  // Comunicación con el servidor: POST con texto plano (sin pre-vuelo). Nunca se mandan claves en la dirección.
  VAO.api = function (action, data, silencioso) {   // C6 (03/12/2026): silencioso = confirmación de fondo con la pantalla ya usable → sin el cartel «Conectando…»
    var body = JSON.stringify({ action: action, prefijo: PREFIJO, data: Object.assign({ token: VAO.token(), cli: VAO._cli() }, data || {}) });   // v046.6: cli = lo que declara la pantalla (no es prueba)
    if (!silencioso) VAO._red(+1);   // v045.5: indicador de conexión visible mientras el servidor responde
    return fetch(API_URL, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!silencioso) VAO._red(-1);
        if (j && /sesi[oó]n/i.test(j.error || '') && /venci|inv[aá]lid|PIN/i.test(j.error || '')) VAO.sesionVencida(j.error);
        return j;
      }, function (e) { if (!silencioso) VAO._red(-1, true); throw e; });
  };
  // v046.6: identificación declarada de cada pedido (p = pantalla, v = su versión, c = esta base, d = dispositivo al azar guardado en el teléfono). Nunca datos personales.
  VAO._disp = function () { try { var d = localStorage.getItem('vao_disp'); if (!d) { d = 'D-' + Math.random().toString(36).slice(2, 10); localStorage.setItem('vao_disp', d); } return d; } catch (e) { return ''; } };
  VAO._cli = function () { var P = window.VAO_PAGINA || {}; return { p: String(P.id || ''), v: String(P.version || ''), c: VAO.version, d: VAO._disp() }; };
  // v045.5: píldora de estado de conexión (⏳ conectando / 📡 sin conexión). Solo informa: no reintenta nada por su cuenta.
  VAO._pend = 0;
  VAO._red = function (d, fallo) {
    VAO._pend = Math.max(0, VAO._pend + d);
    var p = document.getElementById('vaoRed');
    if (!p && document.body) { p = document.createElement('div'); p.id = 'vaoRed'; p.setAttribute('role', 'status'); p.setAttribute('aria-live', 'polite');
      p.style.cssText = 'position:fixed;bottom:calc(14px + env(safe-area-inset-bottom, 0px));left:50%;transform:translateX(-50%);z-index:100000;padding:5px 12px;border-radius:14px;font:700 12px/1.3 system-ui,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.2);display:none;pointer-events:none;';
      document.body.appendChild(p); }
    if (!p) return;
    clearTimeout(VAO._redT);
    if (fallo) { p.textContent = '📡 Sin conexión con el servidor'; p.style.background = '#c62828'; p.style.color = '#fff'; p.style.display = 'block'; VAO._redT = setTimeout(function () { if (!VAO._pend) p.style.display = 'none'; }, 6000); return; }
    if (VAO._pend > 0) { VAO._redT = setTimeout(function () { p.textContent = '⏳ Conectando con el servidor…'; p.style.background = '#fff8e1'; p.style.color = '#7a5a00'; p.style.display = 'block'; }, 350); }
    else p.style.display = 'none';
  };
  VAO.cargando = function (texto) { return '<div class="vao-tarjeta vao-centro" role="status"><div class="vao-grande" style="animation:vaoGira 1.2s linear infinite;display:inline-block">⏳</div><p>' + VAO.esc(texto || 'Cargando…') + '</p></div>'; };
  VAO.sinTildes = function (t) { return String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase(); };
  VAO.sinConexion = 'Sin conexión con el servidor. Si estabas guardando algo, puede que haya quedado registrado: revisá antes de repetirlo. Si solo estabas mirando, no se cambió nada.';   // v046.6: antes decía «no se registró nada», y a veces sí se había registrado

  VAO.toast = function (msg, tipo) {
    var t = document.getElementById('vaoToast');
    if (!t) { t = document.createElement('div'); t.id = 'vaoToast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); document.body.appendChild(t); }
    t.className = 'vao-toast visible ' + (tipo || ''); t.textContent = msg;
    clearTimeout(VAO._tt); VAO._tt = setTimeout(function () { t.className = 'vao-toast'; }, 4500);
  };
  VAO.msg = function (el, texto, tipo) { if (typeof el === 'string') el = document.getElementById(el); if (!el) return;
    el.className = 'vao-msg ' + (texto ? (tipo || 'info') : 'oculto'); el.textContent = texto || ''; };

  VAO.sesionVencida = function (texto) {
    var m = document.getElementById('vaoBloqueo'); if (!m) return;
    m.innerHTML = '<div class="vao-tarjeta vao-centro"><div class="vao-grande">🔒</div><h2>Tu sesión venció</h2><p>' + VAO.esc(texto || 'Volvé a entrar con tu PIN desde el POS.') +
      '</p><a class="vao-btn primario" href="' + VAO.urlPos() + '">Ir al POS</a></div>';
    m.classList.remove('oculto'); var c = document.getElementById('vaoContenido'); if (c) c.classList.add('oculto');
  };

  // Encabezado común + verificación de sesión y de permiso del complemento.
  // opts: { modulo: 'extra_cotizador', titulo, icono, grupo: 'P3' }
  VAO.iniciar = function (opts) {
    document.documentElement.setAttribute('data-grupo', opts.grupo || 'P3');
    var cab = document.getElementById('vaoCabecera');
    if (cab) { VAO._cabeceraV0475_(cab, opts); }   // v047.5: encabezado igual a las ramas del POS
    if (false) cab.innerHTML = '<a class="vao-volver" href="' + VAO.urlPos() + '" aria-label="Volver al POS">← POS</a>' +   // v047.5: cabecera anterior (queda por referencia, no se usa)
      '<div class="vao-tit"><span class="vao-sello" title="' + VAO.esc({ P1: 'P1 Esencial', P2: 'P2 Gestión', P3: 'P3 PRO', C: 'Complemento opcional' }[opts.grupo] || '') + '">' + VAO.esc({ P1: 'P1', P2: 'P2', P3: 'PRO', C: '➕' }[opts.grupo] || 'P1') + '</span><h1>' + VAO.esc((opts.icono ? opts.icono + ' ' : '') + opts.titulo) + '</h1></div>' +
      '<div class="vao-comercio" id="vaoComercio">' + VAO.esc(PREFIJO) + '</div><button class="vao-apps-btn oculto" id="vaoAppsBtn" aria-label="Otras aplicaciones" title="Otras aplicaciones">☰</button>';
    document.title = '[STAGING] ' + opts.titulo + ' · VAO POS';
    var bloqueo = document.getElementById('vaoBloqueo'), cont = document.getElementById('vaoContenido');
    // v045.6: si una pantalla no tiene los contenedores estándar, se crean (antes: error y la pantalla seguía sin control de sesión)
    if (!bloqueo) { bloqueo = document.createElement('div'); bloqueo.id = 'vaoBloqueo'; bloqueo.className = 'oculto'; document.body.insertBefore(bloqueo, document.body.firstChild); }
    if (!cont) { cont = document.querySelector('main') || document.createElement('div'); }
    var mostrar = function (html) { bloqueo.innerHTML = html; bloqueo.classList.remove('oculto'); cont.classList.add('oculto'); };
    if (!PREFIJO || !VAO.token()) { mostrar('<div class="vao-tarjeta vao-centro"><div class="vao-grande">🔒</div><h2>Entrá desde el POS</h2><p>Esta herramienta usa la misma sesión del POS. Abrí el POS, poné tu PIN y volvé a tocar el botón.</p><a class="vao-btn primario" href="' + VAO.urlPos() + '">Ir al POS</a></div>'); return Promise.resolve(null); }
    mostrar(VAO.cargando('Conectando con VAO… verificando tu sesión'));   // v045.5: nunca una pantalla en blanco mientras responde el servidor
    var aplicar = function (r) {
      if (!r || r.error) { VAO.sesionVencida(r && r.error); return null; }
      VAO.config = r.config || {}; VAO.prestaciones = r.prestaciones || null; VAO.soloLectura = !!(VAO.config.modoConsulta);
      try { var ejT = VAO.telEjemplo(); if (ejT) document.querySelectorAll('input[inputmode="tel"]').forEach(function (i) { i.placeholder = ejT; }); } catch (e) {}   // v047.7: ejemplo según el país
      var nom = VAO.config.nombre_empresa || VAO.config.title || PREFIJO; var cc = document.getElementById('vaoComercio'); if (cc) cc.textContent = nom;
      try { VAO._ramaV0475_(opts); } catch (e) {}   // v047.5: rama y nombre del botón, desde la matriz del servidor
      var hab = !opts.modulo ? true : (VAO.prestaciones && VAO.prestaciones.modulos ? VAO.prestaciones.modulos[opts.modulo] === true : false);   // v044.1: sin prestación = base (todos los planes)
      VAO._menuApps(opts);
      if (!hab) {
        mostrar('<div class="vao-tarjeta vao-centro"><div class="vao-grande">🧩</div><h2>' + VAO.esc(opts.titulo) + ' no está en tu plan</h2>' +
          '<p>' + ({ P2: 'Es parte del plan P2 Gestión.', P3: 'Es parte del paquete P3 PRO.', C: 'Es un complemento opcional que se suma a tu plan.' }[opts.grupo] || 'No está incluida en tu plan.') + ' Si la querés, pedila desde <b>💳 Mi plan</b> en el POS: VAO Sistemas la activa cuando confirma el pago.</p><a class="vao-btn primario" href="' + VAO.urlPos() + '">Volver al POS</a></div>');
        return null;
      }
      if (VAO.soloLectura) { var a = document.getElementById('vaoAviso'); if (a) { a.className = 'vao-msg aviso'; a.textContent = '🔒 Tu plan está vencido o suspendido: podés consultar, pero no registrar operaciones nuevas.'; } document.documentElement.classList.add('vao-solo-lectura'); }
      bloqueo.classList.add('oculto'); cont.classList.remove('oculto');
      return r;
    };
    // v046.3: con la copia del POS (misma sesión, menos de 30 min) y la herramienta habilitada en ella, la pantalla se muestra ya.
    // La respuesta del servidor llega igual: si la sesión venció o la herramienta ya no está en el plan, se bloquea en ese momento.
    var tok = VAO.token(), sc = VAO._snap('vao_snapcfg_', 30), habCopia = sc && sc.tok === tok && sc.d && sc.d.config &&
      (!opts.modulo || (sc.d.prestaciones && sc.d.prestaciones.modulos && sc.d.prestaciones.modulos[opts.modulo] === true));
    var pedido = VAO.api('getConfig', { modoConsulta: true }, !!habCopia).then(function (r) {   // v046.3: se pide siempre, ya mismo · C6: con copia, sin cartel
      if (r && !r.error && r.config) VAO._guardarSnap('vao_snapcfg_', { tok: tok, d: { config: r.config, cobro: r.cobro, prestaciones: r.prestaciones } });
      return r;
    });
    if (habCopia) {
      var rapido = aplicar({ config: sc.d.config, prestaciones: sc.d.prestaciones, deCopia: true });
      pedido.then(function (r) { aplicar(r); }, function () {});   // sin conexión: queda lo de la copia; el servidor valida cada acción igual
      return Promise.resolve(rapido);
    }
    return pedido.then(aplicar).catch(function () { mostrar('<div class="vao-tarjeta vao-centro"><div class="vao-grande">📡</div><h2>Sin conexión</h2><p>No se pudo verificar tu sesión. Revisá internet y recargá la página.</p><button class="vao-btn primario" onclick="location.reload()">Reintentar</button></div>'); return null; });
  };


  // ── v047.5: ENCABEZADO IGUAL A LAS RAMAS DEL POS ──
  // Colores y nombres de las ramas: los mismos del Inicio del POS (_INI_COLOR_V4374_). Si el servidor todavía no respondió,
  // se usa esta tabla (los mismos nombres de los botones del POS); cuando responde, manda la matriz del servidor.
  VAO.RAMAS_V0475 = { PRODUCTOS: { t: 'Productos', c: '#0D47A1' }, CLIENTES: { t: 'Clientes', c: '#1E88E5' }, VENTAS: { t: 'Ventas', c: '#EF6C00' },
                      PLATA: { t: 'Plata', c: '#2E7D32' }, ENCABEZADO: { t: 'Mi comercio', c: '#455A64' } };
  VAO.PAGINAS_V0475 = { 'inventario.html': ['PRODUCTOS', 'Cuánto tengo', '📋'], 'stock.html': ['PRODUCTOS', 'Se está acabando', '⚠️'], 'salidas.html': ['PRODUCTOS', 'Bajas', '📤'],
    'compras.html': ['PRODUCTOS', 'Qué comprar', '🛍️'], 'recetas.html': ['PRODUCTOS', 'Recetas', '🧁'], 'clientes.html': ['CLIENTES', 'Mis clientes', '👥'],
    'fiados.html': ['CLIENTES', 'Fiados', '🧾'], 'anular.html': ['VENTAS', 'Anular venta', '🚫'], 'cotizador.html': ['VENTAS', 'Presupuesto', '📝'],
    'sendwa.html': ['VENTAS', 'Promociones', '📣'], 'juego.html': ['VENTAS', 'Raspadita', '🎁'], 'reportes.html': ['VENTAS', 'Lo vendido', '📊'],
    'egresos.html': ['PLATA', 'Gastos', '🧾'], 'deudas.html': ['PLATA', 'Lo que debo', '🏢'], 'finanzas.html': ['PLATA', 'Cómo me fue', '📈'],
    'misdatos.html': ['ENCABEZADO', 'Mi comercio', '⚙️'], 'voz.html': ['ENCABEZADO', 'Voz', '🎙️'] };
  VAO._paginaV0475_ = function () { return (location.pathname.split('/').pop() || '').toLowerCase(); };
  VAO._cabeceraV0475_ = function (cab, opts) {
    var p = VAO.PAGINAS_V0475[VAO._paginaV0475_()] || [null, opts.titulo, opts.icono || ''];
    cab.classList.add('vao-cab-v0475');
    cab.innerHTML = '<div class="vao-top-v0475"><span class="vao-av-v0475" id="vaoAvatar">' + VAO.esc(PREFIJO.slice(0, 3)) + '</span>' +
      '<div class="vao-quien-v0475"><b class="vao-comercio" id="vaoComercio">' + VAO.esc(PREFIJO) + '</b><small>VAO POS</small></div>' +
      '<button class="vao-apps-btn oculto" id="vaoAppsBtn" aria-label="Otras aplicaciones" title="Otras aplicaciones">☰</button></div>' +
      '<div class="vao-ramacab-v0475"><a class="vao-volver vao-casa-v0475" href="' + VAO.urlPos() + '" aria-label="Volver al inicio del POS">🏠<small>Inicio</small></a>' +
      '<div class="vao-rama-v0475" id="vaoRama"><span class="ic" id="vaoRamaIc"></span><span class="tx"><span class="r" id="vaoRamaNom"></span><span class="n" id="vaoRamaTit"></span></span></div></div>';
    VAO._pintarRamaV0475_(p[0], p[1], p[2]);
  };
  VAO._pintarRamaV0475_ = function (clave, titulo, icono) {
    var r = VAO.RAMAS_V0475[clave] || { t: '', c: '#0D47A1' }, el = document.getElementById('vaoRama'); if (!el) return;
    el.style.background = r.c; document.documentElement.setAttribute('data-rama', clave || '');
    document.getElementById('vaoRamaIc').textContent = icono || ''; document.getElementById('vaoRamaNom').textContent = (r.t || '').toUpperCase();
    document.getElementById('vaoRamaTit').textContent = titulo || ''; document.title = '[STAGING] ' + (titulo || '') + ' · VAO POS';
  };
  VAO._ramaV0475_ = function (opts) {
    var pag = VAO._paginaV0475_(), apps = (VAO.prestaciones && VAO.prestaciones.apps) || [], tarj = (VAO.prestaciones && VAO.prestaciones.tarjetas) || [];
    var a = apps.filter(function (x) { return String(x.destino || '').split('#')[0].toLowerCase() === pag; })[0], fijo = VAO.PAGINAS_V0475[pag];
    var clave = a && a.tarjeta ? a.tarjeta : (fijo ? fijo[0] : null);
    var t = tarj.filter(function (x) { return x.clave === clave; })[0]; if (t && t.dentro) clave = t.dentro;   // p. ej. PROMOCIONES va dentro de VENTAS
    if (!VAO.RAMAS_V0475[clave] && fijo) clave = fijo[0];
    VAO._pintarRamaV0475_(clave, a ? a.nombre : (fijo ? fijo[1] : opts.titulo), a ? a.icono : (fijo ? fijo[2] : opts.icono));
    var av = document.getElementById('vaoAvatar'); if (av && VAO.config && VAO.config.color_primario) av.style.background = String(VAO.config.color_primario);   // regla 23: color del comercio
  };

  // v044.1: menú de aplicaciones (solo las páginas que habilita el plan; la lista viene de la matriz central del servidor)
  VAO._menuApps = function (opts) {
    var apps = (VAO.prestaciones && VAO.prestaciones.apps) || [], b = document.getElementById('vaoAppsBtn');
    var vis = apps.filter(function (a) { return a.pagina && a.habilitada && (!a.soloAndroid || VAO.esAndroid()); });
    if (!b || !vis.length) return;
    b.classList.remove('oculto');
    var nom = { P1: 'P1 Esencial', P2: 'P2 Gestión', P3: 'P3 PRO', C: 'Complementos' }, actual = (location.pathname.split('/').pop() || '');
    b.onclick = function () {
      var m = document.createElement('div'); m.className = 'vao-modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', 'Aplicaciones');
      var html = '<div><h2 style="margin:0 0 6px">Aplicaciones</h2><div class="vao-apps"><a href="' + VAO.urlPos() + '"><span class="i">🛒</span>Vender (POS)</a>';
      ['P1', 'P2', 'P3', 'C'].forEach(function (g) { var l = vis.filter(function (a) { return a.grupo === g; }); if (!l.length) return;
        html += '<h3>' + nom[g] + '</h3>' + l.map(function (a) { return '<a href="' + VAO.esc(a.destino) + '?p=' + encodeURIComponent(PREFIJO) + '"' + (a.destino === actual ? ' class="actual" aria-current="page"' : '') + '><span class="i">' + VAO.esc(a.icono) + '</span>' + VAO.esc(a.nombre) + '</a>'; }).join(''); });
      m.innerHTML = html + '</div><div class="vao-fila" style="margin-top:10px"><button class="vao-btn" id="vaoAppsCerrar">Cerrar</button></div></div>';
      document.body.appendChild(m); m.addEventListener('click', function (e) { if (e.target === m) m.remove(); }); m.querySelector('#vaoAppsCerrar').onclick = function () { m.remove(); };
    };
  };
  VAO.vacio = function (icono, texto) { return '<div class="vao-vacio"><span class="i">' + icono + '</span>' + VAO.esc(texto) + '</div>'; };

  // Operador: quién hace la operación (se recuerda en este equipo, nunca se guarda un PIN)
  VAO.operador = function (v) { var k = 'vao_operador_' + PREFIJO; try { if (v !== undefined) localStorage.setItem(k, v); return localStorage.getItem(k) || ''; } catch (e) { return v || ''; } };
  // Anulación con vista previa (regla C2): motivo + operador → «Ver qué cambia» (no escribe) → «Confirmar». Mismo número de operación.
  // opts: { titulo, accion, datos, describir(previa) → html, alTerminar() }
  VAO.anular = function (opts) {
    var opId = VAO.opId('ANU'), m = document.createElement('div'); m.className = 'vao-modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    m.innerHTML = '<div><h2 style="margin:0 0 8px">↩️ ' + VAO.esc(opts.titulo) + '</h2><p class="vao-msg aviso">El registro original no se borra: se agrega una anulación con tu motivo y queda en el historial.</p>' +
      '<div class="vao-campo"><label>Motivo (obligatorio)</label><input id="anMotivo" maxlength="200"></div><div class="vao-campo"><label>Quién la hace</label><input id="anOperador" maxlength="60" value="' + VAO.esc(VAO.operador()) + '"></div>' +
      '<div id="anPrevia"></div><div id="anMsg" class="oculto"></div><div class="vao-fila"><button class="vao-btn primario" id="anVer">Ver qué cambia</button><button class="vao-btn" id="anCerrar">Cerrar</button></div></div>';
    document.body.appendChild(m);
    var cerrar = function () { m.remove(); };
    m.addEventListener('click', function (e) { if (e.target === m) cerrar(); });
    m.querySelector('#anCerrar').addEventListener('click', cerrar);
    var paso = 'ver', btn = m.querySelector('#anVer');
    btn.addEventListener('click', function () {
      var motivo = m.querySelector('#anMotivo').value.trim(), oper = m.querySelector('#anOperador').value.trim();
      if (motivo.length < 3) { VAO.msg(m.querySelector('#anMsg'), 'Escribí el motivo.', 'error'); return; }
      if (!oper) { VAO.msg(m.querySelector('#anMsg'), 'Escribí quién hace la anulación.', 'error'); return; }
      VAO.operador(oper); btn.disabled = true;
      VAO.api(opts.accion, Object.assign({}, opts.datos, { motivo: motivo, operador: oper, opId: opId, confirmar: paso === 'confirmar' })).then(function (r) {
        btn.disabled = false;
        if (!r.success) { VAO.msg(m.querySelector('#anMsg'), r.error || 'No se pudo.', 'error'); return; }
        if (r.vistaPrevia && r.parcial && Array.isArray(r.parcial.lineas)) {   // v046.5 (H1): anulación a medias → lo que ya se hizo y lo que falta (solo lo manda la anulación de ventas)
          m.querySelector('#anPrevia').innerHTML = '<div class="vao-tarjeta" style="border-top-color:var(--naranja)"><b>Quedó a medias</b><ul style="padding-left:18px;margin:6px 0">' +
            r.parcial.lineas.map(function (t) { return '<li>' + VAO.esc(t) + '</li>'; }).join('') + '</ul></div>';
          VAO.msg(m.querySelector('#anMsg'), r.mensaje || 'Esta anulación quedó a medias: tocá Confirmar para terminarla.', 'aviso'); paso = 'confirmar'; btn.textContent = 'Confirmar anulación'; btn.classList.add('peligro'); btn.classList.remove('primario'); return; }
        if (r.vistaPrevia) { m.querySelector('#anPrevia').innerHTML = '<div class="vao-tarjeta" style="border-top-color:var(--naranja)"><b>Qué va a pasar</b>' + opts.describir(r.previa) + '</div>';
          VAO.msg(m.querySelector('#anMsg'), 'Vista previa: todavía no se cambió nada.', 'info'); paso = 'confirmar'; btn.textContent = 'Confirmar anulación'; btn.classList.add('peligro'); btn.classList.remove('primario'); return; }
        cerrar(); VAO.toast(r.mensaje, 'ok'); if (opts.alTerminar) opts.alTerminar(r);
      }).catch(function () { btn.disabled = false; VAO.msg(m.querySelector('#anMsg'), paso === 'confirmar' ? 'No sabemos si llegó. Tocá Confirmar de nuevo: si ya se hizo, VAO te lo confirma sin repetir nada.' : VAO.sinConexion, 'error'); });   // v046.4 (R2): al confirmar, la anulación pudo haberse hecho aunque la respuesta no llegó
    });
    m.querySelector('#anMotivo').focus();
  };


  // Productos del comercio (una vez por pantalla) y buscador común
  // v045.5: la lista se pide una vez; si falla o llega con error NO se guarda vacía (antes quedaba "Sin resultados" para siempre).
  VAO.productos = function () {
    if (VAO._prods) return Promise.resolve(VAO._prods);
    if (VAO._prodsP) return VAO._prodsP;
    // v046.3: la copia completa del POS (menos de 10 min) se usa ya y se reemplaza por la del servidor apenas llega
    var sp = VAO._snap('vao_snapprod_', 10);
    var pedir = function (silencioso) { return VAO.api('getProductos', {}, silencioso).then(function (r) {   // C6: silencioso cuando ya se muestra la copia
      if (!r || r.error || !Array.isArray(r.productos)) throw new Error((r && r.error) || 'No se pudieron cargar los productos.');
      VAO._prods = r.productos; VAO._prodsEstado = 'ok'; VAO._guardarSnap('vao_snapprod_', { productos: r.productos, completo: true }); return VAO._prods;
    }); };
    if (sp && sp.completo === true && Array.isArray(sp.productos) && sp.productos.length) {
      VAO._prods = sp.productos; VAO._prodsEstado = 'ok';
      pedir(true).catch(function () {});   // C6: de fondo, sin cartel · si falla, queda la copia; registrar una salida igual la controla el servidor (stock real)
      return Promise.resolve(VAO._prods);
    }
    VAO._prodsEstado = 'cargando';
    VAO._prodsP = pedir().then(function (l) { VAO._prodsP = null; return l; },
      function (e) { VAO._prodsP = null; VAO._prodsEstado = 'error'; VAO._prodsError = (e && e.message && !/fetch|network|Failed/i.test(e.message)) ? e.message : VAO.sinConexion; throw e; });
    return VAO._prodsP;
  };
  // v045.5: el buscador funciona desde el primer momento (muestra «Cargando productos…» y busca solo cuando llegan),
  // ignora tildes y mayúsculas (AZÚCAR = azucar) y ofrece Reintentar si la carga falló.
  VAO.buscador = function (input, caja, alElegir, extra) {
    input = typeof input === 'string' ? document.getElementById(input) : input; caja = typeof caja === 'string' ? document.getElementById(caja) : caja;
    var aviso = function (html) { caja.innerHTML = '<div style="padding:10px;color:var(--suave)">' + html + '</div>'; caja.classList.remove('oculto'); };
    var buscar = function () {
      var q = VAO.sinTildes(input.value.trim()); if (q.length < 2) { caja.classList.add('oculto'); return; }
      if (!VAO._prods) {
        if (VAO._prodsEstado === 'error') {
          aviso('❌ ' + VAO.esc(VAO._prodsError || 'No se pudieron cargar los productos.') + ' <button type="button" class="vao-btn chico" id="vaoReintentarProd">Reintentar</button>');
          var rb = document.getElementById('vaoReintentarProd'); if (rb) rb.onclick = function () { aviso('⏳ Cargando productos…'); VAO.productos().then(buscar, buscar); };
        } else { aviso('⏳ Cargando productos…'); VAO.productos().then(buscar, buscar); }
        return;
      }
      var pal = q.split(/\s+/), r = VAO._prods.filter(function (p) { var t = VAO.sinTildes(p.name + ' ' + p.codigo); return pal.every(function (w) { return t.indexOf(w) !== -1; }); }).slice(0, 12);
      caja.innerHTML = r.length ? r.map(function (p) { return '<button type="button" data-id="' + p.id + '"><span>' + VAO.esc(p.name) + '</span><small>' + (extra ? extra(p) : 'stock ' + p.stock) + '</small></button>'; }).join('') : '<div style="padding:10px;color:var(--suave)">Sin resultados para «' + VAO.esc(input.value.trim()) + '» (' + VAO._prods.length + ' productos cargados)</div>';
      caja.classList.remove('oculto');
      caja.querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { var p = VAO._prods.filter(function (x) { return String(x.id) === b.dataset.id; })[0]; input.value = ''; caja.classList.add('oculto'); alElegir(p); }); });
    };
    input.addEventListener('input', buscar);
    if (input.value.trim().length >= 2) buscar();   // lo que se escribió mientras cargaba la pantalla no se pierde
  };

  // Pestañas simples: botones [data-tab] y paneles [data-panel]
  VAO.pestanas = function (cont, alCambiar) {
    var root = typeof cont === 'string' ? document.getElementById(cont) : cont;
    var bs = root.querySelectorAll('[data-tab]');
    bs.forEach(function (b) { b.addEventListener('click', function () { VAO.irA(root, b.dataset.tab); if (alCambiar) alCambiar(b.dataset.tab); }); });
  };
  VAO.irA = function (root, tab) {
    root.querySelectorAll('[data-tab]').forEach(function (x) { var on = x.dataset.tab === tab; x.classList.toggle('activo', on); x.setAttribute('aria-selected', on); });
    document.querySelectorAll('[data-panel]').forEach(function (p) { p.classList.toggle('oculto', p.dataset.panel !== tab); });
  };
  // Compartir texto: WhatsApp (sin número = el usuario elige el contacto) o el menú del celular
  VAO.telEjemplo = function () { var p = String((VAO.config && VAO.config.pais) || '').trim().toUpperCase(); return p === 'CL' ? 'Ej.: +56 9 1234 5678' : p === 'AR' ? 'Ej.: 2944 123456' : ''; };   // v047.7
  VAO.whatsapp = function (texto, telefono) { abrirWhatsAppVAO(telefono || '', texto); };   // v045.2: número internacional y primero WhatsApp Business
})();

// ===== V45.2 — REGLA DE ORO (dueño, 13/11/2026): WhatsApp abre PRIMERO WhatsApp Business; si no está, WhatsApp común =====
// · Número en formato internacional argentino: 54 + 9 + característica + número (sin 0 ni 15). Ej.: «0294 15 4907380» → 5492944907380.
// · Android: se pide WhatsApp Business (com.whatsapp.w4b); si no está instalado, el mismo pedido sigue por el enlace web,
//   que abre WhatsApp común. iPhone y computadora: enlace web (ahí no se puede elegir la aplicación).
function _telWaVAO_(t) {
    var d = String(t || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.indexOf('00') === 0) d = d.slice(2);
    var paisV0477 = ''; try { paisV0477 = String((window.VAO && VAO.config && VAO.config.pais) || '').trim().toUpperCase(); } catch (e) {}
    if (paisV0477 === 'CL') return d.length === 9 && /^[2-9]/.test(d) ? '56' + d : d;   // v047.7: Chile = 56 + 9 números (Subtel); nunca 549
    if (d.indexOf('549') === 0 && d.length === 13) return d;
    if (d.indexOf('54') === 0 && d.length === 12) return '549' + d.slice(2);   // celular argentino sin el 9
    if (d.charAt(0) === '0') d = d.slice(1);
    if (d.length === 12) { for (var k = 2; k <= 4; k++) if (d.substr(k, 2) === '15') { d = d.slice(0, k) + d.slice(k + 2); break; } }   // característica + 15 + número
    if (d.length === 10) return '549' + d;
    return d;   // otro país (por ejemplo Chile 569…): tal cual
}
function _urlWaVAO_(tel, texto) { var n = _telWaVAO_(tel); return 'https://wa.me/' + n + (texto ? '?text=' + encodeURIComponent(texto) : ''); }
function abrirWhatsAppVAO(tel, texto) {
    var web = _urlWaVAO_(tel, texto);
    if (/Android/i.test(navigator.userAgent || '')) {
        var n = _telWaVAO_(tel), q = (n ? 'phone=' + n : '') + (texto ? (n ? '&' : '') + 'text=' + encodeURIComponent(texto) : '');
        window.open('intent://send/?' + q + '#Intent;scheme=whatsapp;package=com.whatsapp.w4b;S.browser_fallback_url=' + encodeURIComponent(web) + ';end', '_blank');
        return;
    }
    window.open(web, '_blank', 'noopener');
}
// Cualquier enlace https://wa.me/… de la página pasa por la misma regla.
document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href^="https://wa.me/"]') : null; if (!a) return;
    e.preventDefault(); var u = new URL(a.href); abrirWhatsAppVAO(u.pathname.replace(/\//g, ''), u.searchParams.get('text') || '');
}, true);

/* v045.3 — Volver al POS sin recargar: si esta pantalla se abrió desde el POS del mismo comercio, «← POS» / «Volver al POS»
   hacen «atrás» y el navegador muestra el POS tal como estaba (carrito incluido); el POS actualiza los productos solo, de fondo.
   Si se llegó de otro lado (enlace, otra herramienta, pestaña nueva), el enlace funciona como siempre. */
(function () {
  function vinoDelPos_() {
    try {
      if (!document.referrer || history.length < 2) return false;
      var r = new URL(document.referrer), aqui = new URL(location.href);
      return r.origin === aqui.origin && /\/pos\.html$/.test(r.pathname) && (r.searchParams.get('p') || '').toUpperCase() === (aqui.searchParams.get('p') || '').toUpperCase();
    } catch (e) { return false; }
  }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (!a || a.target === '_blank') return;
    if (a.classList.contains('vao-casa-v0475')) {   // v047.6: 🏠 Inicio — ⏳ al tocar, y un segundo toque no hace nada
      if (a.getAttribute('data-yendo') === '1') { e.preventDefault(); e.stopImmediatePropagation(); return; }
      a.setAttribute('data-yendo', '1'); a.innerHTML = '⏳<small>Inicio</small>';
    }
    var u; try { u = new URL(a.getAttribute('href'), location.href); } catch (x) { return; }
    if (u.origin !== location.origin || !/\/pos\.html$/.test(u.pathname) || !vinoDelPos_()) return;
    e.preventDefault(); history.back();
  }, true);
  window.addEventListener('pageshow', function () {   // v047.6: si se vuelve a esta pantalla (atrás), 🏠 Inicio queda normal otra vez
    var a = document.querySelector('.vao-casa-v0475'); if (a && a.getAttribute('data-yendo') === '1') { a.removeAttribute('data-yendo'); a.innerHTML = '🏠<small>Inicio</small>'; }
  });
})();
