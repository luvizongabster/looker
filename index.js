// Looker Studio Community Viz (Chart.js Radar)
// Suporta: 1 dimensão (Eixo), 1 métrica (Valor), 1 dimensão de quebra (Série) opcional.

const dscc = window.dscc;
let chart; // instancia Chart.js

// Extra: eixos esperados (ordem fixa). Altere aqui se precisar.
const FIXED_AXES = [
  "Prospecção",
  "Entrada de Projeto",
  "Orçamento",
  "Gestão de custos interno",
  "Planejamento na Produção",
  "Produção",
  "Montagem",
  "Prazo de entrega"
];

function getStyleColor(style, id, fallback) {
  try { return style.elementColorTheme[id]; } catch (e) { return fallback; }
}

function buildDatasets(rows, style) {
  // Agrupa por série. Se não houver série, cria "Série Única".
  const seriesMap = new Map();

  rows.forEach(r => {
    const eixo = r["eixo"]?.value ?? "";
    const serie = r["serie"]?.value ?? "Série Única";
    const valor = Number(r["valor"]?.value ?? 0);

    if (!seriesMap.has(serie)) {
      seriesMap.set(serie, new Map()); // eixo -> valor
    }
    seriesMap.get(serie).set(eixo, valor);
  });

  const min = Number(style.scaleGroup.min ?? 0);
  const max = Number(style.scaleGroup.max ?? 100);
  const normalize01 = Boolean(style.scaleGroup.normalize01 ?? false);

  const fillOpacity = Math.max(0, Math.min(1, Number(style.radarOpts.fillOpacity ?? 0.2)));
  const lineWidth = Number(style.radarOpts.lineWidth ?? 2);
  const showPoints = Boolean(style.radarOpts.showPoints ?? true);

  // monta datasets na ordem das séries
  const datasets = [];
  const colorIds = ["c1","c2","c3","c4","c5","c6","c7","c8"];

  Array.from(seriesMap.keys()).forEach((serieName, idx) => {
    const axisToValue = seriesMap.get(serieName);

    // array de valores seguindo a ordem FIXED_AXES
    const data = FIXED_AXES.map(ax => {
      const raw = axisToValue.get(ax) ?? 0;
      if (normalize01) {
        // se normalizando 0–1, assume entrada 0–100
        return Math.max(0, Math.min(1, raw / 100));
      } else {
        // clamp entre min e max
        return Math.max(min, Math.min(max, raw));
      }
    });

    const baseColor = getStyleColor(style, colorIds[idx % colorIds.length], "#3366CC");
    const fillColor = hexToRgba(baseColor, fillOpacity);

    datasets.push({
      label: serieName,
      data,
      fill: true,
      borderColor: baseColor,
      backgroundColor: fillColor,
      borderWidth: lineWidth,
      pointRadius: showPoints ? 3 : 0,
      pointHoverRadius: showPoints ? 5 : 0
    });
  });

  return datasets;
}

// util: converte #RRGGBB para rgba(r,g,b,a)
function hexToRgba(hex, a) {
  let c = hex.replace('#','');
  if (c.length === 3) {
    c = c.split('').map(ch => ch + ch).join('');
  }
  const r = parseInt(c.substring(0,2),16);
  const g = parseInt(c.substring(2,4),16);
  const b = parseInt(c.substring(4,6),16);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function draw(data) {
  const container = document.createElement('div');
  container.style.width = '100%';
  container.style.height = '100%';
  container.style.position = 'relative';

  const canvas = document.createElement('canvas');
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  container.appendChild(canvas);

  // Limpa o root e injeta o canvas
  const root = document.getElementById('root');
  root.innerHTML = '';
  root.appendChild(container);

  const rows = (data.tables && data.tables.DEFAULT) ? data.tables.DEFAULT : [];
  const style = data.style || {};
  const showLegend = Boolean(style.radarOpts?.showLegend ?? true);

  const datasets = buildDatasets(rows, style);

  // escala sugerida
  const min = Number(style.scaleGroup?.min ?? 0);
  const max = Number(style.scaleGroup?.max ?? 100);
  const normalize01 = Boolean(style.scaleGroup?.normalize01 ?? false);

  const scalesOpts = normalize01
    ? { suggestedMin: 0, suggestedMax: 1, ticks: { beginAtZero: true } }
    : { suggestedMin: min, suggestedMax: max, ticks: { beginAtZero: true } };

  // cria/atualiza chart
  const ctx = canvas.getContext('2d');
  if (chart) {
    chart.destroy();
  }
  chart = new window.Chart(ctx, {
    type: 'radar',
    data: {
      labels: FIXED_AXES,
      datasets
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: showLegend, position: 'top' },
        tooltip: { enabled: true }
      },
      scales: {
        r: {
          beginAtZero: true,
          min: normalize01 ? 0 : min,
          max: normalize01 ? 1 : max,
          ticks: { showLabelBackdrop: false }
        }
      },
      elements: {
        line: { tension: 0.2 }
      }
    }
  });
}

// Inscreve no fluxo de dados do Looker Studio
dscc.subscribeToData(draw, { transform: dscc.objectTransform });

// root container exigido
if (!document.getElementById('root')) {
  const d = document.createElement('div');
  d.id = 'root';
  d.style.width = '100%';
  d.style.height = '100%';
  document.body.style.margin = '0';
  document.body.appendChild(d);
}