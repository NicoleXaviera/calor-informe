/* ==========================================================================
   Aulas bajo calor — Lógica de Presentación + Tablero BI limpio (UNALM)
   ========================================================================== */
(() => {
  'use strict';

  const DATA = window.UNALM_DATA;
  if (!DATA || !DATA.students) return;

  const ALL = DATA.students;
  const N_ALL = ALL.length;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;

  const PROFILES = [
    { name: 'Críticos', short: 'Críticos', color: '#ff6b12' },
    { name: 'Afectados moderados', short: 'Moderados', color: '#8a3ffc' },
    { name: 'Poco afectados', short: 'Poco afectados', color: '#e07bbf' }
  ];
  const PMAP = Object.fromEntries(PROFILES.map(p => [p.name, p]));

  const VARS = [
    { k: 'p10', l: 'Calor en el aula', s: 'Calor' },
    { k: 'p11', l: 'Bochorno encerrado', s: 'Bochorno' },
    { k: 'p12', l: 'Malestar físico', s: 'Malestar' },
    { k: 'p13', l: 'Afecta la concentración', s: 'Concentración' },
    { k: 'p14', l: 'Sol entre módulos', s: 'Sol afuera' },
    { k: 'p15', l: 'Apoyo a aire acondicionado', s: 'Apoyo aire' },
    { k: 'p16', l: 'Prioriza soluciones eco', s: 'Eco' }
  ];
  const TURNOS = ['Mañana', 'Tarde', 'Partido', 'Noche'];
  const VENTS = [
    'Ventiladores malogrados/insuf.',
    'Ventiladores botan aire caliente',
    'Sin equipo (solo ventanas)',
    'Aire acond. malogrado/apagado',
    'Ventilación operativa'
  ];
  const PRIOS = [
    'Instalar aire acond.',
    'Reparar equipos existentes',
    'Aislante térmico + extractores',
    'Reprogramar cursos',
    'Sombra en caminos'
  ];

  /* ---------- TOOLTIP UNIVERSAL (HOVER EN TODAS LAS GRÁFICAS) ---------- */
  const tip = $('#tip');
  let activeTipEl = null;
  function showTip(ev, html) {
    tip.innerHTML = html;
    tip.classList.add('show');
    tip.setAttribute('aria-hidden', 'false');
    moveTip(ev);
  }
  function moveTip(ev) {
    const pad = 14, w = tip.offsetWidth || 240, h = tip.offsetHeight || 74;
    let x = ev.clientX + pad, y = ev.clientY + pad;
    if (x + w > window.innerWidth - 10) x = ev.clientX - w - pad;
    if (y + h > window.innerHeight - 10) y = ev.clientY - h - pad;
    tip.style.left = Math.max(8, x) + 'px';
    tip.style.top = Math.max(8, y) + 'px';
  }
  const hideTip = () => { activeTipEl = null; tip.classList.remove('show'); tip.setAttribute('aria-hidden', 'true'); };

  document.addEventListener('mouseover', e => {
    const el = e.target.closest('[data-tip]');
    if (!el) return;
    if (el !== activeTipEl) {
      activeTipEl = el;
      showTip(e, el.dataset.tip);
    }
  });
  document.addEventListener('mousemove', e => {
    if (activeTipEl) moveTip(e);
  });
  document.addEventListener('mouseout', e => {
    if (!activeTipEl) return;
    const to = e.relatedTarget;
    if (!to || !activeTipEl.contains(to)) {
      const next = to && to.closest ? to.closest('[data-tip]') : null;
      if (next) { activeTipEl = next; showTip(e, next.dataset.tip); }
      else hideTip();
    }
  });

  /* ==========================================================================
     1. PORTADA ANIMADA (ROTADOR DE CONCLUSIONES) + INFORME PRINCIPAL
     ========================================================================== */
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function animNum(el, from, to, decimals, ms = 680) {
    if (reduceMotion) { el.textContent = to.toFixed(decimals); return; }
    const t0 = performance.now();
    const tick = now => {
      const p = Math.min(1, (now - t0) / ms);
      const ease = 1 - (1 - p) ** 3;
      el.textContent = (from + (to - from) * ease).toFixed(decimals);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function initHeroRotator() {
    const SLIDES = [
      { n: 94.4, cls: '', what: 'estudia en un aula cuya ventilación no funciona bien.', det: '51 de 54 estudiantes tienen ventiladores malogrados, aire caliente o sin equipo.' },
      { n: 72.2, cls: 'v', what: 'reportó un impacto alto en su concentración y rendimiento.', det: '39 de 54 marcaron 4 o 5; a mayor calor, menor concentración (Spearman ρ = 0.54).' },
      { n: 50.0, cls: '', what: 'está en situación crítica y requiere prioridad inmediata.', det: '27 de 54 estudiantes alcanzan afectación máxima (4.79 / 5) y 89 % sufre malestar físico.' },
      { n: 88.9, cls: 'v', what: 'se ve afectado por caminar bajo el sol entre módulos.', det: '48 de 54 califican con 4 o 5 la falta de sombra o pasillos techados.' },
      { n: 94.4, cls: 'ok', what: 'apoya que la universidad invierta en climatizar las aulas.', det: '51 de 54 respaldan la inversión; instalar aire acondicionado es la opción #1 (44.4 %).' }
    ];

    const box = $('#heroRotator'), big = $('#heroBig'), num = $('#heroNum'), what = $('#heroWhat'), det = $('#heroDetail'), dots = $('#heroDots');
    let cur = 0, timer = null, paused = false;

    dots.innerHTML = SLIDES.map((s, i) => `<button type="button" aria-label="Conclusión ${i + 1}: ${s.n}%" aria-current="${i === 0 ? 'true' : 'false'}" data-hi="${i}"></button>`).join('');

    const showSlide = (idx, animate = true) => {
      const prevN = parseFloat(num.textContent) || 0;
      cur = (idx + SLIDES.length) % SLIDES.length;
      const s = SLIDES[cur];

      // Reset progress bar animation cleanly
      dots.querySelectorAll('button').forEach((b, i) => {
        b.setAttribute('aria-current', i === cur ? 'true' : 'false');
        if (i === cur) { b.style.display = 'none'; void b.offsetWidth; b.style.display = ''; }
      });

      if (!animate || reduceMotion) {
        big.className = 'big fade-swap ' + s.cls;
        num.textContent = s.n.toFixed(1);
        what.textContent = s.what;
        det.textContent = s.det;
        return;
      }

      box.classList.add('swapping');
      setTimeout(() => {
        big.className = 'big fade-swap ' + s.cls;
        what.textContent = s.what;
        det.textContent = s.det;
        box.classList.remove('swapping');
        animNum(num, prevN, s.n, 1, 650);
      }, 240);
    };

    const start = () => {
      clearInterval(timer);
      if (reduceMotion) return;
      timer = setInterval(() => { if (!paused && $('#v-informe').classList.contains('on')) showSlide(cur + 1, true); }, 4800);
    };

    dots.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      showSlide(+b.dataset.hi, true);
      start();
    });
    box.addEventListener('mouseenter', () => { paused = true; box.classList.add('paused'); });
    box.addEventListener('mouseleave', () => { paused = false; box.classList.remove('paused'); });

    animNum(num, 0, SLIDES[0].n, 1, 1000);
    start();
  }

  function initScrollAnimations() {
    const targets = $$('.tile, .summary-box, .photos figure, .demo-strip, .vent, .explore, .plan, .goal, .dl, .pcard, .step, .bi-card');
    targets.forEach((el, idx) => {
      el.classList.add('reveal');
      el.style.setProperty('--d', ((idx % 4) * 65) + 'ms');
    });

    const fillBars = container => {
      container.querySelectorAll('[data-w]').forEach(bar => { bar.style.width = bar.dataset.w + '%'; });
    };

    if (reduceMotion || !('IntersectionObserver' in window)) {
      targets.forEach(el => el.classList.add('in'));
      fillBars(document);
      return;
    }

    const revIO = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          revIO.unobserve(en.target);
        }
      });
    }, { threshold: 0.06, rootMargin: '0px 0px -4% 0px' });
    targets.forEach(el => revIO.observe(el));

    const barIO = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          fillBars(en.target);
          barIO.unobserve(en.target);
        }
      });
    }, { threshold: 0.08 });
    $$('#meters, #vent, #tbars, #rank, #goalMeters').forEach(el => barIO.observe(el));
  }

  function initInforme() {
    // 7 dimensiones completas en español claro con explicación al pasar el mouse
    const M = [
      ['Apoyo a invertir en aire acondicionado', 51, 94.4, '4.69', 'linear-gradient(90deg,#2f9e7a,#58c4a0)', 'Es el punto de mayor consenso: incluso quienes sufren menos apoyan que la UNALM invierta en climatización con mantenimiento.'],
      ['Le afecta caminar al sol entre módulos', 48, 88.9, '4.56', 'linear-gradient(90deg,#8a3ffc,#a56bff)', 'El 100 % de Críticos y Moderados sufre la falta de sombra entre pabellones; respalda instalar mallas o pérgolas.'],
      ['Calor insoportable dentro del aula', 46, 85.2, '4.31', 'linear-gradient(90deg,#ff6b12,#ff8a3d)', 'Más de 8 de cada 10 sienten calor severo en salones regulares; se correlaciona directamente con perder concentración (ρ = 0.54).'],
      ['Bochorno encerrado adentro vs. afuera', 42, 77.8, '4.15', 'linear-gradient(90deg,#8a3ffc,#a56bff)', 'Confirma mala circulación de aire en aulas cerradas y techos planos frente a las áreas verdes del campus.'],
      ['Impacto en concentración y rendimiento', 39, 72.2, '4.19', 'linear-gradient(90deg,#ff8a2a,#ffa04d)', 'Demuestra que el calor no es solo incomodidad: afecta la atención en clases, prácticas y exámenes.'],
      ['Malestar físico en clase (sueño, dolor de cabeza)', 35, 64.8, '3.89', 'linear-gradient(90deg,#e07bbf,#ef9cd4)', 'Es la señal que más diferencia al perfil Crítico (89 % lo sufre) frente a Moderados (43 %).'],
      ['Prioriza soluciones ecoamigables', 34, 63.0, '3.70', 'linear-gradient(90deg,#a56bff,#c8a6ff)', 'Divide más las opiniones: los Moderados las prefieren más (76 %) que los Críticos (52 %), que piden solución inmediata.']
    ];
    $('#meters').innerHTML = M.map(([l, n, p, m, g, exp]) => `
      <div class="meter" data-tip="${esc(`<b>${l}</b>${n} de 54 marcaron 4 o 5 (${p} %) · Promedio ${m} / 5.<small>${exp}</small>`)}">
        <div class="row"><b>${l}</b><span>${n} de 54 · promedio ${m} / 5 · <em>${p} %</em></span></div>
        <div class="tr"><i data-w="${p}" style="background:${g}"></i></div>
      </div>`).join('');

    // Ventilación con explicación al pasar el mouse
    const V = [
      ['Ventiladores malogrados o insuficientes', 23, 'var(--org)', 'Es la falla más común: hay equipos instalados pero no funcionan o no cubren el tamaño del salón. Repararlos es rápido y barato.'],
      ['Ventiladores que botan aire caliente', 17, 'var(--org)', 'Sin extractores ni aislante en el techo de un piso, el ventilador solo recircula el aire caliente encerrado.'],
      ['Sin ningún equipo (solo ventanas)', 7, 'var(--org2)', 'Aulas que dependen únicamente de ventanas; concentran a un 19 % del perfil Crítico.'],
      ['Aire acondicionado malogrado o apagado', 4, 'var(--vio2)', 'Salones con inversión ya hecha pero sin mantenimiento o fuera de uso: prioridad de recuperación inmediata.'],
      ['Ventilación operativa', 3, 'var(--ok)', 'Solo 3 de 54 estudiantes (5.6 %) cuentan con ventilación que funciona bien en su aula más calurosa.']
    ];
    $('#vent').innerHTML = V.map(([l, n, c, exp]) => `
      <div data-tip="${esc(`<b>${l}</b>${n} de 54 estudiantes (${(n / 54 * 100).toFixed(1)} %).<small>${exp}</small>`)}"><span>${l}</span><div class="tr"><i data-w="${(n / 25 * 100).toFixed(1)}" style="background:${c}"></i></div><em>${n} (${(n / 54 * 100).toFixed(1)} %)</em></div>`).join('');

    // Turnos interactivos con explicación también al pasar el mouse
    const T = [
      ['Mañana', 26, 4.15, '#ff7a1a', 'Es el turno con más encuestados (48.1 %) y ya registra afectación alta (4.15 / 5).'],
      ['Tarde', 13, 4.26, '#9b4dff', 'Nivel de afectación casi idéntico a la mañana (4.26 / 5). Cambiar horarios no evita el calor.'],
      ['Turno partido', 12, 4.28, '#c58cff', 'Estudiantes que permanecen en varios bloques durante el día (4.28 / 5).'],
      ['Noche', 3, 4.40, '#ffbd7a', 'Solo 3 casos (referencial), pero confirma que el calor acumulado en el salón persiste.']
    ];
    $('#tbars').innerHTML = T.map(([l, n, m, c, exp], i) => `
      <button type="button" data-i="${i}" data-tip="${esc(`<b>${l} · ${n} estudiantes (${(n / 54 * 100).toFixed(1)} %)</b>Afectación promedio: ${m.toFixed(2)} / 5.<small>${exp}</small>`)}"><span>${l}</span><div class="tr"><i data-w="${(n / 28 * 82).toFixed(1)}" style="background:${c}"></i><b>${n}</b></div></button>`).join('');
    $('#opts').innerHTML = ['Todos los turnos', ...T.map(t => t[0])].map((l, i) => `
      <button type="button" aria-pressed="${i === 0}" data-i="${i - 1}">${l}</button>`).join('');

    const pickT = i => {
      $$('#opts button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.i === i));
      $('#tbars').classList.toggle('sel', i >= 0);
      $$('#tbars button').forEach(b => b.classList.toggle('on', +b.dataset.i === i));
      const r = $('#readout');
      if (i < 0) r.innerHTML = '<b>4.22 de 5</b>Índice promedio de los 54 estudiantes. Kruskal-Wallis entre turnos: H = 0.46, gl = 3, p = 0.93. No hay diferencias entre turnos.';
      else {
        const [l, n, m] = T[i];
        r.innerHTML = `<b>${m.toFixed(2)} de 5</b>${l}: ${n} estudiantes (${(n / 54 * 100).toFixed(1)} %). Índice casi idéntico al promedio general (4.22).${n < 5 ? ' Subgrupo muy pequeño (referencial).' : ''}`;
      }
    };
    $('#opts').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pickT(+b.dataset.i); });
    $('#tbars').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pickT(+b.dataset.i); });
    pickT(-1);

    // Ranking prioridades con explicación al pasar el mouse
    const R = [
      ['Instalar aire acondicionado', 24, 'var(--org)', 'Supera más del doble lo esperado por azar (24 vs. 10.8). Es la preferencia #1, especialmente en el grupo Crítico (52 %).'],
      ['Reparar equipos existentes', 11, 'var(--vio)', 'Segunda opción más votada (20.4 %). En el plan va en Fase 1 por su bajo costo y efecto rápido.'],
      ['Aislante térmico + extractores', 9, 'var(--org2)', 'Muy valorada por los Afectados moderados (29 %) para evitar que los techos de 1 piso irradien calor.'],
      ['Reprogramar cursos', 5, 'var(--vio2)', 'Menos de la mitad de lo esperado (5 vs. 10.8). Descartada también por Kruskal-Wallis (p = 0.93).'],
      ['Sombra en caminos', 5, 'var(--vio2)', 'Pese a tener pocos votos como #1, el 88.9 % sufre el sol entre módulos: se incluye en Fase 2 (3–6 meses).']
    ];
    $('#rank').innerHTML = R.map(([l, n, c, exp], i) => `
      <div class="${i < 2 ? 'hl' : ''}" data-tip="${esc(`<b>#${i + 1} · ${l}</b>${n} de 54 votos (${(n / 54 * 100).toFixed(1)} %) frente a 10.8 esperados si hubiera empate.<small>${exp}</small>`)}"><span class="num">${i + 1}</span>
        <div><label>${l}</label><div class="tr"><i data-w="${(n / 26 * 100).toFixed(1)}" style="background:${c}"></i><span class="exp" style="left:${(10.8 / 26 * 100).toFixed(1)}%"></span></div></div>
        <em>${n}</em>
      </div>`).join('');
  }

  /* ==========================================================================
     2. TABLERO BI (DEDICADO, SERENO Y SIN RUIDO VISUAL)
     ========================================================================== */
  const bi = { perfil: '', turno: '', vent: '', prio: '', dimMode: 'pct', mxDim: 'perfil', search: '', sortCol: 'id', sortDir: 1, allCols: false };

  const getBiRows = () => ALL.filter(s =>
    (!bi.perfil || s.perfil === bi.perfil) &&
    (!bi.turno || s.turno === bi.turno) &&
    (!bi.vent || s.vent === bi.vent) &&
    (!bi.prio || s.prio === bi.prio)
  );

  function toggleBi(k, v) {
    bi[k] = bi[k] === v ? '' : v;
    renderBI();
  }

  function renderBI() {
    $('#fPerfil').value = bi.perfil;
    $('#fTurno').value = bi.turno;
    $('#fVent').value = bi.vent;
    $('#fPrio').value = bi.prio;

    const rows = getBiRows();
    const n = rows.length;
    const filtered = Boolean(bi.perfil || bi.turno || bi.vent || bi.prio);
    const cnt = $('#biCount');
    cnt.textContent = `${n} / ${N_ALL} (${(n / N_ALL * 100).toFixed(1)} %)`;
    cnt.classList.toggle('on', filtered);
    $('#biReset').hidden = !filtered;

    // 4 KPIs minimalistas + Lectura rápida automática en lenguaje natural
    if (!n) {
      $('#biInsight').innerHTML = `<b>Lectura rápida:</b> No hay estudiantes que cumplan todos esos filtros a la vez. Pulsa <b>Limpiar</b> para volver a ver las 54 respuestas.`;
      $('#biKpis').innerHTML = `<div class="bi-kpi" style="grid-column:1/-1"><strong>0 registros</strong><span>Prueba quitando alguno de los filtros activos.</span></div>`;
      $('#biDonut').innerHTML = $('#biDims').innerHTML = $('#biVent').innerHTML = $('#biPrio').innerHTML = $('#biMatrix').innerHTML = '<p class="mute small">Sin registros para mostrar.</p>';
      renderBiTable(rows);
      return;
    }

    const ventBad = rows.filter(r => r.vent !== 'Ventilación operativa').length;
    const ventBadPct = ventBad / n * 100;
    const p10Hi = rows.filter(r => r.p10 >= 4).length / n * 100;
    const p13Hi = rows.filter(r => r.p13 >= 4).length / n * 100;
    const idxAvg = mean(rows.map(r => r.indice));
    const p15Hi = rows.filter(r => r.p15 >= 4).length / n * 100;
    const topPrio = PRIOS.map(p => [p, rows.filter(r => r.prio === p).length]).sort((a, b) => b[1] - a[1])[0];
    const sevTxt = idxAvg >= 4.4 ? 'afectación crítica' : idxAvg >= 3.7 ? 'afectación alta' : 'afectación moderada';

    const fParts = [];
    if (bi.perfil) fParts.push(`perfil ${bi.perfil}`);
    if (bi.turno) fParts.push(`turno ${bi.turno}`);
    if (bi.vent) fParts.push(bi.vent.toLowerCase());
    if (bi.prio) fParts.push(`prioridad «${bi.prio}»`);
    const scopeTxt = fParts.length ? `En el grupo filtrado (${n} de 54 estudiantes · ${fParts.join(', ')})` : `En los 54 estudiantes encuestados`;

    $('#biInsight').innerHTML = `<b>Lectura rápida:</b> ${scopeTxt}, el nivel de afectación promedio es <b>${idxAvg.toFixed(2)} de 5</b> (${sevTxt}). El <b>${p13Hi.toFixed(0)} %</b> dice que el calor afecta su concentración, el <b>${ventBadPct.toFixed(0)} %</b> no tiene ventilación operativa y la mejora más pedida es <b>${esc(topPrio[0])}</b> (${topPrio[1]} de ${n}).`;

    $('#biKpis').innerHTML = `
      <div class="bi-kpi"><small>Sin ventilación operativa</small><strong class="o">${ventBadPct.toFixed(1)} %</strong><span>${ventBad} de ${n} estudiantes con fallas o sin equipo</span></div>
      <div class="bi-kpi"><small>Siente calor alto (4 o 5 de 5)</small><strong class="o">${p10Hi.toFixed(1)} %</strong><span>Puntaje promedio: ${mean(rows.map(r => r.p10)).toFixed(2)} / 5</span></div>
      <div class="bi-kpi"><small>Pierde concentración (4 o 5 de 5)</small><strong class="v">${p13Hi.toFixed(1)} %</strong><span>Puntaje promedio: ${mean(rows.map(r => r.p13)).toFixed(2)} / 5</span></div>
      <div class="bi-kpi"><small>Nivel de afectación global</small><strong>${idxAvg.toFixed(2)} / 5</strong><span>${p15Hi.toFixed(0)} % apoya invertir en aire acondicionado</span></div>
    `;

    // Donut Perfiles con hover explicativo
    const pDesc = {
      'Críticos': 'Sufren calor y bochorno al máximo y casi todos pierden concentración.',
      'Afectados moderados': 'Sienten calor y mucho sol afuera, pero menos malestar físico.',
      'Poco afectados': 'El calor no frena su concentración; sirven como grupo de referencia.'
    };
    const pList = PROFILES.map(p => {
      const sub = rows.filter(r => r.perfil === p.name);
      return { ...p, n: sub.length, pct: sub.length / n * 100, idx: sub.length ? mean(sub.map(r => r.indice)) : 0 };
    });
    const R = 58, C = 2 * Math.PI * R;
    let off = 0;
    const arcs = pList.map(d => {
      const len = d.pct / 100 * C;
      const on = bi.perfil === d.name, dim = bi.perfil && !on;
      const tipHtml = `<b>${d.name}: ${d.n} de ${n} (${d.pct.toFixed(1)} %)</b>Afectación promedio: ${d.n ? d.idx.toFixed(2) + ' / 5' : '—'}. ${pDesc[d.name]}<small>Haz clic para filtrar todo el tablero.</small>`;
      const a = `<circle cx="80" cy="80" r="${R}" fill="none" stroke="${d.color}" stroke-width="${on ? 22 : 18}"
        stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"
        style="cursor:pointer;opacity:${dim ? 0.3 : 1}" data-bp="${esc(d.name)}" data-tip="${esc(tipHtml)}"/>`;
      off += len;
      return a;
    }).join('');
    $('#biDonut').innerHTML = `
      <svg viewBox="0 0 160 160" width="160" height="160" aria-label="Distribución de perfiles">
        <g transform="rotate(-90 80 80)"><circle cx="80" cy="80" r="${R}" fill="none" stroke="#f1e5fb" stroke-width="18"/>${arcs}</g>
        <text x="80" y="76" text-anchor="middle" font-size="25" font-weight="800" fill="#2d0b3f">${bi.perfil ? n : pList[0].pct.toFixed(0) + '%'}</text>
        <text x="80" y="95" text-anchor="middle" font-size="12" fill="#5e4a6e">${bi.perfil ? PMAP[bi.perfil].short : 'Críticos'}</text>
      </svg>
      <div class="bi-dlist">
        ${pList.map(d => {
          const tipHtml = `<b>${d.name}: ${d.n} de ${n} (${d.pct.toFixed(1)} %)</b>Afectación promedio: ${d.n ? d.idx.toFixed(2) + ' / 5' : '—'}. ${pDesc[d.name]}<small>Haz clic para filtrar todo el tablero.</small>`;
          return `<button type="button" class="bi-drow ${bi.perfil === d.name ? 'on' : ''}" data-bp="${esc(d.name)}" data-tip="${esc(tipHtml)}">
          <span><span class="sw" style="background:${d.color}"></span><b>${d.short}</b></span>
          <span class="r">${d.n} <small class="mute">(${d.pct.toFixed(1)} %)</small></span>
        </button>`;
        }).join('')}
      </div>`;
    $$('[data-bp]').forEach(el => el.addEventListener('click', () => toggleBi('perfil', el.dataset.bp)));

    // Dimensiones P10-P16 con hover explicativo
    const isPct = bi.dimMode === 'pct';
    $('#biDims').innerHTML = VARS.map(v => {
      const vals = rows.map(r => r[v.k]);
      const hiCnt = vals.filter(x => x >= 4).length;
      const avg = mean(vals), pct = hiCnt / n * 100;
      const w = isPct ? pct : avg / 5 * 100;
      const col = v.k === 'p15' ? 'var(--ok)' : avg >= 4.2 ? 'var(--org)' : 'var(--vio)';
      const interp = avg >= 4.3 ? 'Nivel crítico en este grupo.' : avg >= 3.5 ? 'Nivel alto (por encima del punto medio 3.0).' : 'Nivel moderado en este grupo.';
      const tipHtml = `<b>${v.l}</b>${hiCnt} de ${n} marcaron 4 o 5 (${pct.toFixed(1)} %) · Promedio: ${avg.toFixed(2)} / 5.<small>${interp}</small>`;
      return `<div class="bi-brow" data-tip="${esc(tipHtml)}">
        <div class="bi-btop"><span>${v.l}</span><b>${isPct ? pct.toFixed(1) + ' %' : avg.toFixed(2) + ' / 5'}</b></div>
        <div class="bi-btr"><i style="width:${w.toFixed(1)}%;background:${col}"></i></div>
      </div>`;
    }).join('');

    // Ventilación con hover explicativo
    const vList = VENTS.map(v => ({ l: v, c: rows.filter(r => r.vent === v).length })).sort((a, b) => b.c - a.c);
    const vMax = Math.max(1, ...vList.map(x => x.c));
    $('#biVent').innerHTML = vList.map(it => {
      const on = bi.vent === it.l, dim = bi.vent && !on;
      const col = it.l === 'Ventilación operativa' ? 'var(--ok)' : 'var(--org)';
      const pct = (it.c / n * 100).toFixed(1);
      const meanIdx = it.c ? mean(rows.filter(r => r.vent === it.l).map(r => r.indice)).toFixed(2) : '—';
      const tipHtml = `<b>${it.l}</b>${it.c} de ${n} estudiantes (${pct} %) · Afectación promedio: ${meanIdx} / 5.<small>${it.l === 'Ventilación operativa' ? 'Único estado donde el equipo funciona bien.' : 'Falla de infraestructura que eleva el calor en clase.'} Clic para filtrar.</small>`;
      return `<button type="button" class="bi-brow clk ${on ? 'on' : ''} ${dim ? 'dim' : ''}" data-bv="${esc(it.l)}" data-tip="${esc(tipHtml)}">
        <div class="bi-btop"><span>${esc(it.l)}</span><b>${it.c} (${pct} %)</b></div>
        <div class="bi-btr"><i style="width:${(it.c / vMax * 100).toFixed(1)}%;background:${col}"></i></div>
      </button>`;
    }).join('');
    $$('[data-bv]').forEach(el => el.addEventListener('click', () => toggleBi('vent', el.dataset.bv)));

    // Prioridad con hover explicativo
    const exp = n / 5;
    const prList = PRIOS.map(p => ({ l: p, c: rows.filter(r => r.prio === p).length })).sort((a, b) => b.c - a.c);
    const prMax = Math.max(exp * 1.3, ...prList.map(x => x.c), 1);
    $('#biPrio').innerHTML = prList.map((it, i) => {
      const on = bi.prio === it.l, dim = bi.prio && !on;
      const col = i === 0 ? 'var(--org)' : i === 1 ? 'var(--vio)' : 'var(--vio2)';
      const pct = (it.c / n * 100).toFixed(1);
      const diff = it.c - exp;
      const tipHtml = `<b>${it.l}</b>${it.c} votos (${pct} %) frente a ${exp.toFixed(1)} esperados si todas empataran (${diff >= 0 ? '+' : ''}${diff.toFixed(1)}).<small>${diff > 0 ? 'Por encima del promedio esperado: alta demanda.' : 'Por debajo del 20 % esperado.'} Clic para filtrar.</small>`;
      return `<button type="button" class="bi-brow clk ${on ? 'on' : ''} ${dim ? 'dim' : ''}" data-bpr="${esc(it.l)}" data-tip="${esc(tipHtml)}">
        <div class="bi-btop"><span>${esc(it.l)}</span><b>${it.c} (${pct} %)</b></div>
        <div class="bi-btr"><i style="width:${(it.c / prMax * 100).toFixed(1)}%;background:${col}"></i><span class="ref" style="left:${(exp / prMax * 100).toFixed(1)}%"></span></div>
      </button>`;
    }).join('');
    $$('[data-bpr]').forEach(el => el.addEventListener('click', () => toggleBi('prio', el.dataset.bpr)));

    // Matriz resumen dinámica
    const order = bi.mxDim === 'perfil' ? PROFILES.map(p => p.name) : bi.mxDim === 'turno' ? TURNOS : bi.mxDim === 'vent' ? VENTS : PRIOS;
    const title = { perfil: 'Perfil', turno: 'Turno', vent: 'Ventilación', prio: 'Prioridad' }[bi.mxDim];
    const groups = order.map(g => {
      const sub = rows.filter(r => r[bi.mxDim] === g);
      return sub.length ? { g, n: sub.length, pct: sub.length / n * 100, idx: mean(sub.map(r => r.indice)), vs: VARS.map(v => mean(sub.map(r => r[v.k]))) } : null;
    }).filter(Boolean);

    $('#biMatrix').innerHTML = `<table class="tb">
      <thead><tr><th>${title}</th><th class="num">Estud.</th><th class="num">%</th><th class="num">Afectación (1–5)</th>${VARS.map(v => `<th class="num">${v.s}</th>`).join('')}</tr></thead>
      <tbody>${groups.map(r => `<tr>
        <td><b>${esc(r.g)}</b></td><td class="num">${r.n}</td><td class="num">${r.pct.toFixed(1)} %</td>
        <td class="num ${r.idx >= 4.5 ? 'hi-val' : ''}">${r.idx.toFixed(2)}</td>
        ${r.vs.map(v => `<td class="num ${v >= 4.5 ? 'hi-val' : ''}">${v.toFixed(2)}</td>`).join('')}
      </tr>`).join('')}</tbody>
      <tfoot><tr>
        <td>Promedio total</td><td class="num">${n}</td><td class="num">100 %</td><td class="num">${idxAvg.toFixed(2)}</td>
        ${VARS.map(v => `<td class="num">${mean(rows.map(r => r[v.k])).toFixed(2)}</td>`).join('')}
      </tr></tfoot>
    </table>`;

    renderBiTable(rows);
  }

  function renderBiTable(rows) {
    const q = bi.search.trim().toLowerCase();
    let list = q ? rows.filter(r => String(r.id).includes(q) || r.perfil.toLowerCase().includes(q) || r.turno.toLowerCase().includes(q) || r.vent.toLowerCase().includes(q) || r.prio.toLowerCase().includes(q)) : rows;
    const c = bi.sortCol, d = bi.sortDir;
    list = list.slice().sort((a, b) => typeof a[c] === 'number' ? (a[c] - b[c]) * d : String(a[c]).localeCompare(String(b[c]), 'es') * d);

    const cols = bi.allCols
      ? [
          ['id', '#', false], ['perfil', 'Perfil', false], ['indice', 'Afect. (1–5)', true],
          ['p10', 'Calor', true], ['p11', 'Bochorno', true], ['p12', 'Malestar', true], ['p13', 'Conc.', true],
          ['p14', 'Sol', true], ['p15', 'Apoyo aire', true], ['p16', 'Eco', true],
          ['turno', 'Turno', false], ['vent', 'Ventilación', false], ['prio', 'Prioridad', false]
        ]
      : [
          ['id', '#', false], ['perfil', 'Perfil', false], ['indice', 'Afectación (1–5)', true],
          ['p10', 'Calor', true], ['p13', 'Concentración', true],
          ['turno', 'Turno', false], ['vent', 'Ventilación del aula', false], ['prio', 'Prioridad elegida', false]
        ];

    $('#biThead').innerHTML = `<tr>${cols.map(([k, lab, num]) => `<th class="sort ${num ? 'num' : ''}" data-s="${k}">${lab} ↕</th>`).join('')}</tr>`;
    $$('#biThead th.sort').forEach(th => th.addEventListener('click', () => {
      const col = th.dataset.s;
      if (bi.sortCol === col) bi.sortDir *= -1; else { bi.sortCol = col; bi.sortDir = 1; }
      renderBiTable(getBiRows());
    }));

    $('#btnToggleCols').textContent = bi.allCols ? 'Vista compacta (sin corte)' : 'Ver las 7 preguntas';
    $('#biRowsInfo').textContent = `${list.length} de ${N_ALL} estudiantes`;

    $('#biTbody').innerHTML = list.length ? list.map(r => `<tr>${cols.map(([k, , num]) => {
      if (k === 'id') return `<td><b>#${r.id}</b></td>`;
      if (k === 'perfil') return `<td>${esc(PMAP[r.perfil].short)}</td>`;
      if (k === 'indice') return `<td class="num ${r.indice >= 4.5 ? 'hi-val' : ''}">${r.indice.toFixed(1)} / 5</td>`;
      if (num) return `<td class="num">${r[k]}</td>`;
      return `<td>${esc(r[k])}</td>`;
    }).join('')}</tr>`).join('') : `<tr><td colspan="${cols.length}" style="text-align:center;padding:20px;color:var(--mute)">Sin filas que coincidan.</td></tr>`;

    $('#biTfoot').innerHTML = list.length ? `<tr>${cols.map(([k, , num], i) => {
      if (i === 0) return `<td colspan="2">Promedio (${list.length})</td>`;
      if (i === 1) return '';
      if (k === 'indice') return `<td class="num">${mean(list.map(r => r.indice)).toFixed(2)} / 5</td>`;
      if (num) return `<td class="num">${mean(list.map(r => r[k])).toFixed(2)}</td>`;
      return `<td></td>`;
    }).join('')}</tr>` : '';
  }

  /* ==========================================================================
     3. PERFILES (MAPA PCA ORIGINAL + TOOLTIPS)
     ========================================================================== */
  const MEANS_INFO = {
    p10: { t: 'Calor percibido por perfil', c: 4.85, m: 3.90, p: 3.33, x: 'Los críticos marcan casi 5. Incluso los poco afectados sienten calor (3.33).' },
    p12: { t: 'Malestar físico por perfil', c: 4.48, m: 3.29, p: 3.33, x: 'El malestar físico (sueño, dolor de cabeza) es lo que más separa a los críticos de los moderados.' },
    p13: { t: 'Concentración por perfil', c: 4.78, m: 3.86, p: 2.67, x: 'Los poco afectados no pierden concentración (2.67); los críticos casi siempre sí (4.78).' },
    p14: { t: 'Sol entre módulos por perfil', c: 4.96, m: 4.52, p: 2.83, x: 'El 100 % de Críticos y Moderados marca 4 o 5 en exposición solar entre módulos.' }
  };
  let mapVar = 'p10';

  function hull(P) {
    P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const p of P) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (const p of P.slice().reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }

  function drawMap() {
    const svg = $('#map');
    const W = 680, H = 420, pad = 54;
    const xs = ALL.map(s => s.pc1), ys = ALL.map(s => s.pc2);
    const x0 = Math.min(...xs) - 0.35, x1 = Math.max(...xs) + 0.35, y0 = Math.min(...ys) - 0.35, y1 = Math.max(...ys) + 0.35;
    const sx = v => pad + (v - x0) / (x1 - x0) * (W - pad * 2);
    const sy = v => H - 56 - (v - y0) / (y1 - y0) * (H - 110);

    let s = `<line x1="${pad}" y1="${H - 16}" x2="${W - pad}" y2="${H - 16}" stroke="#c8a6ff" stroke-width="2"/><path d="M${W - pad} ${H - 16} l-10 -6 v12z" fill="#c8a6ff"/><text x="${pad}" y="${H - 24}" font-size="13" fill="#5e4a6e">menos afectados</text><text x="${W - pad}" y="${H - 24}" font-size="13" fill="#5e4a6e" text-anchor="end">más afectados</text>`;
    for (const p of PROFILES.slice().reverse()) {
      const pts = ALL.filter(x => x.perfil === p.name).map(x => [sx(x.pc1), sy(x.pc2)]);
      const h = hull(pts), d = 'M' + h.map(pt => pt[0].toFixed(1) + ' ' + pt[1].toFixed(1)).join('L') + 'Z';
      const cx = mean(pts.map(pt => pt[0])), ty = Math.min(...pts.map(pt => pt[1]));
      s += `<path d="${d}" fill="${p.color}" fill-opacity=".10" stroke="${p.color}" stroke-opacity=".55" stroke-width="2" stroke-dasharray="3 5"/>
        <text x="${Math.min(W - 60, Math.max(60, cx)).toFixed(0)}" y="${Math.max(20, ty - 14).toFixed(0)}" text-anchor="middle" font-size="16" font-weight="800" fill="#2d0b3f">${p.short} (${pts.length})</text>`;
    }
    const occ = new Map();
    ALL.forEach(st => {
      const p = PMAP[st.perfil], v = st[mapVar], k = `${st.pc1},${st.pc2}`, n = occ.get(k) || 0;
      occ.set(k, n + 1);
      const ang = n * 2.39996, rad = n === 0 ? 0 : 4.5 + Math.sqrt(n) * 3;
      const px = sx(st.pc1) + Math.cos(ang) * rad, py = sy(st.pc2) + Math.sin(ang) * rad;
      const tipHtml = `<b>Estudiante #${st.id} · ${st.perfil}</b>Afectación global: ${st.indice.toFixed(1)} / 5 · Calor: ${st.p10}/5 · Concentración: ${st.p13}/5.<small>Turno ${st.turno} · ${st.vent} · Pide: ${st.prio}</small>`;
      s += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${(2.5 + v * 1.5).toFixed(1)}" fill="${p.color}" fill-opacity="${(.35 + v * .13).toFixed(2)}" stroke="#fff" stroke-width="1.2" data-tip="${esc(tipHtml)}"/>`;
    });
    svg.innerHTML = s;

    const m = MEANS_INFO[mapVar];
    $('#segTitle').textContent = m.t;
    $('#segText').textContent = m.x;
    $('#means').innerHTML = [
      ['Críticos', m.c, '#ff6b12', '27 estudiantes (50 %): grupo más afectado por el calor.'],
      ['Moderados', m.m, '#8a3ffc', '21 estudiantes (38.9 %): afectación intermedia.'],
      ['Poco afectados', m.p, '#e07bbf', '6 estudiantes (11.1 %): grupo de referencia.']
    ].map(([l, v, c, d]) => `<div data-tip="${esc(`<b>${l}: ${v.toFixed(2)} / 5</b>Promedio en «${m.t.replace(' por perfil', '')}» (escala 1 = nada a 5 = muchísimo).<small>${d}</small>`)}"><span>${l}</span><div class="tr"><i style="width:${(v / 5 * 100).toFixed(1)}%;background:${c}"></i></div><em>${v.toFixed(2)} / 5</em></div>`).join('');
  }

  /* ==========================================================================
     4. MÉTODO R (14 PASOS + OFFLINE)
     ========================================================================== */
  const STEPS = [
    { g: 'd', t: 'Ficha técnica', q: '¿A quién encuestamos y cómo?', out: 'Respuestas vacías en P10–P16: 0\nMuestra: n = 54 respuestas completas (17–19 dic. 2026)', sig: 'Todas las respuestas están completas y anonimizadas (sin correo electrónico).' },
    { g: 'd', t: 'Quiénes respondieron', q: '¿Quiénes respondieron?', sec: 'A', out: 'Género: Masculino 55.6% · Femenino 42.6% · Otro 1.9%\nEdad: 20–34 (mediana 23, media 23.54)\nCiclo: 4.º–10.º (mediana 7.º)\nFacultad: FEP 37 (68.5%) · Ciencias 9 · otras 8\nHoras en salón: 1–2 h 48.1% · 3–4 h 38.9% · >4 h 13.0%', sig: 'Más de la mitad pasa 3 horas o más seguidas en un mismo salón.' },
    { g: 'd', t: 'Estado de ventilación', q: '¿Cómo está la ventilación del aula?', sec: 'A', img: '06_estado_ventilacion', out: 'Ventiladores malogrados/insuf.: 23 (42.6%)\nBotan aire caliente: 17 (31.5%)\nSin equipo: 7 (13.0%) · AA malogrado/apagado: 4 (7.4%)\nVentilación operativa: 3 (5.6%)', sig: 'El 94.4 % estudia sin ventilación operativa; reparar lo existente es el primer paso.' },
    { g: 'd', t: 'Percepción del calor', q: '¿Cuánto molesta el calor?', sec: 'A.5', img: '05_distribucion_respuestas', out: 'Calor 4.31 (85.2%) · Bochorno 4.15 (77.8%) · Malestar 3.89 (64.8%)\nConcentración 4.19 (72.2%) · Sol caminos 4.56 (88.9%)\nApoyo aire 4.69 (94.4%) · Prioriza eco 3.70 (63.0%)', sig: 'Todas superan 3.0; el apoyo al aire acondicionado (94.4 %) lidera el consenso.' },
    { g: 'c', t: 'Clúster de Ward', q: '¿Cómo formamos los grupos?', sec: 'B', img: '01_dendrograma', out: 'Z <- scale(X); D <- dist(Z, "euclidean"); hc <- hclust(D, "ward.D2")', sig: 'El dendrograma separa tres ramas claras al cortar en las mayores distancias.' },
    { g: 'c', t: '¿Cuántos grupos?', q: '¿Por qué k = 3 grupos?', sec: 'B.4', img: '02_eleccion_k', out: 'k=1 SCW 371.0 | k=2 SCW 267.9 (-27.8%, sil 0.254)\nk=3 SCW 227.6 (-15.0%, sil 0.234) <- elegido | k=4 SCW 197.1', sig: 'Con k = 3 el codo se estabiliza y se distinguen Críticos, Moderados y Poco afectados.' },
    { g: 'c', t: 'Ajuste K-means', q: '¿Los grupos son estables?', sec: 'B.5', out: 'Estudiantes que cambiaron de grupo: 3 de 54.', sig: 'Solo 3 estudiantes cambiaron al refinar con k-means: agrupación muy consistente.' },
    { g: 'c', t: 'Tamaño y silueta', q: '¿Qué tan bien separados están?', sec: 'B.6', img: '03_mapa_grupos', out: 'Críticos 27 (50.0%, sil 0.42) · Moderados 21 (38.9%, sil 0.11) · Poco afect. 6 (11.1%, sil 0.12)\nSilueta promedio total: 0.26', sig: 'La mitad de la muestra es crítica y forma el grupo más definido.' },
    { g: 'c', t: 'Perfil de cada grupo', q: '¿Cómo responde cada grupo?', sec: 'B.8', img: '04_perfil_grupos', out: 'Índice de afectación promedio:\nCríticos 4.79 · Moderados 3.81 · Poco afectados 3.10', sig: 'Diferencia nítida entre niveles de afectación térmica.' },
    { g: 'c', t: 'Prioridad por perfil', q: '¿Qué pide cada perfil?', sec: 'B.9', img: '10_prioridad_por_perfil', out: 'Críticos: Aire 52%, Reparar 26% | Moderados: Aislante 29%, Aire 29% | Poco afect.: Aire 67%', sig: 'Respalda un plan escalonado de reparación, aislamiento, sombra y climatización.' },
    { g: 'p', t: 'Spearman', q: '¿Calor vs. concentración?', sec: 'C.1', img: '07_calor_vs_concentracion', out: 'rho = 0.5370892 · p-value = 2.824e-05 -> Se rechaza H0', sig: 'Asociación positiva y moderada: a más calor, mayor pérdida de concentración.' },
    { g: 'p', t: 'Kruskal-Wallis: perfiles', q: '¿Los perfiles difieren?', sec: 'C.2a', out: 'chi-squared = 42.81 · df = 2 · p = 5.057e-10 -> Se rechaza H0', sig: 'Confirma niveles de afectación distintos entre los tres grupos.' },
    { g: 'p', t: 'Kruskal-Wallis: turnos', q: '¿Influye el turno?', sec: 'C.2b', img: '08_afectacion_por_turno', out: 'Mañana 4.15 · Tarde 4.26 · Partido 4.28 · Noche 4.40\nH = 0.46122 · gl = 3 · p = 0.9273 -> No se rechaza H0', sig: 'No hay diferencia entre turnos: cambiar horarios no soluciona el calor.' },
    { g: 'p', t: 'Chi-cuadrado', q: '¿Hay una acción preferida?', sec: 'C.3', img: '09_accion_prioritaria', out: 'Aire 24 (44.4%) · Reparar 11 (20.4%) · Aislante 9 (16.7%) · Reprogramar 5 · Sombra 5\nX-squared = 22.667 · gl = 4 · p = 0.0001476 -> Se rechaza H0', sig: 'Aire acondicionado más que duplica lo esperado (24 vs 10.8).' }
  ];

  function initR() {
    const GN = { d: ['Descripción', 'var(--org)'], c: ['Clúster', 'var(--vio)'], p: ['Pruebas', 'var(--ink)'] };
    $('#idx').innerHTML = STEPS.map((s, i) => `<li><a href="#paso-${i + 1}"><i style="background:${GN[s.g][1]}"></i><span>${i + 1}. ${s.t}</span></a></li>`).join('');
    $('#steps').innerHTML = STEPS.map((s, i) => `
      <article class="step" id="paso-${i + 1}">
        <div class="sh"><span class="sn" style="background:${GN[s.g][1]}">${i + 1}</span><div><small>${GN[s.g][0]}${s.sec ? ' · salida ' + s.sec : ''}</small><h3>${s.q}</h3></div></div>
        <div class="sbody ${s.img ? '' : 'one'}">
          <div class="rout"><span>Salida de R</span><pre>${esc(s.out)}</pre></div>
          ${s.img ? `<figure data-tip="${esc(`<b>${s.q}</b>${s.sig}<small>Haz clic en la imagen para ampliarla.</small>`)}"><img src="graficos/${s.img}.png" alt="${esc(s.q)}" loading="lazy" data-zoom><figcaption>Gráfico de R · Pasa el cursor para leer o haz clic para ampliar</figcaption></figure>` : ''}
        </div>
        <div class="sig"><b>¿Qué significa?</b> ${s.sig}</div>
      </article>`).join('');

    $('#codeFull').textContent = DATA.rCode;
    $('#outFull').textContent = DATA.rOut;
    $('#outSide').textContent = DATA.rOut;
  }

  /* ==========================================================================
     5. DESCARGAS, NAVEGACIÓN Y EVENTOS
     ========================================================================== */
  function saveBlob(text, fn, mime = 'text/plain;charset=utf-8') {
    const u = URL.createObjectURL(new Blob([text], { type: mime }));
    const a = document.createElement('a'); a.href = u; a.download = fn;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 1500);
  }

  function exportBiCSV() {
    const rows = getBiRows();
    const hdr = ['id', 'P10_calor', 'P11_bochorno', 'P12_malestar', 'P13_concentracion', 'P14_sol_caminos', 'P15_apoyo_aire', 'P16_eco', 'turno_c', 'vent_c', 'prio_c', 'indice', 'perfil'];
    const csv = [hdr.join(',')].concat(rows.map(r => [r.id, r.p10, r.p11, r.p12, r.p13, r.p14, r.p15, r.p16, `"${r.turno}"`, `"${r.vent}"`, `"${r.prio}"`, r.indice, `"${r.perfil}"`].join(','))).join('\n');
    saveBlob(csv, `aulas_bajo_calor_${rows.length}.csv`, 'text/csv;charset=utf-8');
  }

  const VIEWS = ['informe', 'tablero-bi', 'perfiles', 'metodo-r'];
  function showHash() {
    const h = location.hash.slice(1);
    const inner = h && !VIEWS.includes(h) ? document.getElementById(h) : null;
    const v = VIEWS.includes(h) ? h : inner ? inner.closest('.view').id.slice(2) : 'informe';
    $$('.view').forEach(x => x.classList.toggle('on', x.id === 'v-' + v));
    $$('.tabs a').forEach(a => a.getAttribute('href') === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    if (inner) inner.scrollIntoView(); else window.scrollTo(0, 0);
    if (v === 'perfiles') drawMap();
    if (v === 'tablero-bi') renderBI();
    requestAnimationFrame(() => {
      $$('#v-' + v + ' .reveal').forEach(el => {
        if (el.getBoundingClientRect().top < window.innerHeight * 0.98) el.classList.add('in');
      });
    });
  }

  function wire() {
    ['fPerfil', 'fTurno', 'fVent', 'fPrio'].forEach((id, idx) => {
      const k = ['perfil', 'turno', 'vent', 'prio'][idx];
      $('#' + id).addEventListener('change', e => { bi[k] = e.target.value; renderBI(); });
    });
    $('#biReset').addEventListener('click', () => { bi.perfil = bi.turno = bi.vent = bi.prio = ''; renderBI(); });
    $('#biDimSeg').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      bi.dimMode = b.dataset.dm;
      $$('#biDimSeg button').forEach(x => x.setAttribute('aria-pressed', x === b));
      renderBI();
    });
    $('#biMxSeg').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      bi.mxDim = b.dataset.mx;
      $$('#biMxSeg button').forEach(x => x.setAttribute('aria-pressed', x === b));
      renderBI();
    });
    $('#biSearch').addEventListener('input', e => { bi.search = e.target.value; renderBiTable(getBiRows()); });
    $('#btnToggleCols').addEventListener('click', () => { bi.allCols = !bi.allCols; renderBiTable(getBiRows()); });
    $('#btnBiCsv').addEventListener('click', exportBiCSV);

    $('#seg').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      mapVar = b.dataset.v;
      $$('#seg button').forEach(x => x.setAttribute('aria-pressed', x === b));
      drawMap();
    });
    $$('.stabs button').forEach(b => b.addEventListener('click', () => {
      $$('.stabs button').forEach(x => x.setAttribute('aria-selected', x === b));
      $('#sideLec').hidden = b.dataset.t !== 'lec';
      $('#sideCod').hidden = b.dataset.t !== 'cod';
    }));

    $$('[data-dl]').forEach(b => b.addEventListener('click', () => {
      saveBlob(DATA[b.dataset.dl], b.dataset.fn);
      $('#dlMsg').textContent = `Descargado: ${b.dataset.fn}`;
    }));
    $$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
      const old = b.textContent;
      try { await navigator.clipboard.writeText($('#' + b.dataset.copy).textContent); b.textContent = '✓ Copiado'; }
      catch { b.textContent = 'No se pudo copiar'; }
      setTimeout(() => { b.textContent = old; }, 1500);
    }));

    document.addEventListener('click', e => {
      const im = e.target.closest('img[data-zoom]');
      if (im) { $('#dlgImgSrc').src = im.src; $('#dlgImgSrc').alt = im.alt; $('#dlgImg').showModal?.(); }
    });
    $$('[data-close]').forEach(b => b.addEventListener('click', () => $('#' + b.dataset.close).close()));
    $$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
    window.addEventListener('hashchange', showHash);
  }

  initInforme();
  initR();
  wire();
  renderBI();
  drawMap();
  initHeroRotator();
  initScrollAnimations();
  showHash();
})();
