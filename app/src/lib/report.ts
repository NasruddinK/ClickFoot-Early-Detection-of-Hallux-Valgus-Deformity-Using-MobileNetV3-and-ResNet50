import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { encode } from 'base64-arraybuffer';
import { Detection, Profile } from './supabase';
import { DISCLAIMER, formatDate, STATUS_META, statusKey } from './status';
import { RED_FLAGS, STATUS_PLAN } from './care';
import { saveAs } from './saveAs';

/** Downloads an image and returns it as a data URI so it is embedded in the PDF (works offline, all platforms). */
export async function toDataUri(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const type = res.headers.get('content-type') ?? 'image/jpeg';
    return `data:${type};base64,${encode(await res.arrayBuffer())}`;
  } catch {
    return null;
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function buildReportHtml(opts: {
  detection: Detection;
  profile: Profile | null;
  photo: string | null; // data URI
  gradcam: string | null; // data URI
}) {
  const { detection: d, profile: p, photo, gradcam } = opts;
  const key = statusKey(d.status);
  const meta = STATUS_META[key];
  const plan = STATUS_PLAN[key];
  const probs = d.probabilities ?? { [d.status]: Number(d.confidence) };

  const probRows = Object.entries(probs)
    .sort((a, b) => b[1] - a[1])
    .map(
      ([k, v]) => `<tr><td>${esc(k)}</td><td>
        <div class="bar"><div style="width:${Math.max(0, Math.min(100, v))}%;background:${STATUS_META[statusKey(k)].color}"></div></div>
      </td><td class="num">${Number(v).toFixed(2)}%</td></tr>`,
    )
    .join('');

  const q = d.quality;
  const qualityHtml = q
    ? `<p><b>Photo quality:</b> ${q.score}/100 ${q.ok ? '(passed)' : '— ' + esc(q.warnings.join(' '))}</p>`
    : '';

  const img = (src: string | null, caption: string) =>
    src
      ? `<figure><img src="${src}"/><figcaption>${caption}</figcaption></figure>`
      : `<figure><div class="noimg">Not available</div><figcaption>${caption}</figcaption></figure>`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"/>
<title>ClickFoot Screening Summary</title>
<style>
  @page { size: A4; margin: 12mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0F172A; font-size: 11px; line-height: 1.35; margin: 0; }
  .head { display:flex; justify-content:space-between; align-items:flex-end; border-bottom:3px solid #3730A3; padding-bottom:8px; margin-bottom:14px; }
  .brand { font-size:22px; font-weight:800; color:#1E1B4B; } .brand span { color:#0D9488; }
  .sub { color:#55607A; font-size:11px; }
  h2 { font-size:13px; color:#3730A3; margin:10px 0 4px; }
  table { width:100%; border-collapse:collapse; }
  .info td { padding:1px 0; } .info td:nth-child(odd) { color:#55607A; width:14%; } .info td:nth-child(2) { width:36%; }
  .result { display:flex; align-items:center; gap:14px; padding:8px 14px; border-radius:10px; border:2px solid ${meta.color}; background:${meta.color}14; }
  .status { font-size:20px; font-weight:800; color:${meta.color}; }
  .conf { font-size:13px; }
  .probs td { padding:3px 6px; border-bottom:1px solid #E3E7F5; } .num { text-align:right; width:70px; }
  .bar { height:8px; background:#E8ECF8; border-radius:4px; overflow:hidden; } .bar div { height:8px; }
  .imgs { display:flex; gap:16px; justify-content:center; } figure { width:165px; flex:none; margin:0; text-align:center; }
  figure img, .noimg { width:100%; aspect-ratio:1/1; object-fit:cover; border-radius:8px; border:1px solid #E3E7F5; }
  .noimg { display:flex; align-items:center; justify-content:center; color:#98A2B3; background:#F5F7FF; }
  figcaption { font-size:10px; color:#55607A; margin-top:4px; }
  .legend { height:8px; border-radius:4px; width:346px; margin-left:auto; margin-right:auto; background:linear-gradient(90deg,#00007F,#0000FF,#00FFFF,#FFFF00,#FF0000,#7F0000); margin-top:6px; }
  .legend-l { display:flex; justify-content:space-between; font-size:9px; color:#55607A; width:346px; margin:0 auto; }
  ul { margin:3px 0; padding-left:18px; } li { margin:1px 0; }
  .flags { background:#FEF2F2; border:1px solid #FCA5A5; border-radius:8px; padding:8px 12px; }
  .doctor { margin-top:10px; border:1px dashed #98A2B3; border-radius:8px; padding:8px 12px; min-height:40px; color:#55607A; }
  .disc { margin-top:8px; font-size:9.5px; color:#55607A; border-top:1px solid #E3E7F5; padding-top:8px; }
</style></head><body>
  <div class="head">
    <div><div class="brand">Click<span>Foot</span></div>
      <div class="sub">Early Detection of Hallux Valgus Deformity using Deep Learning</div></div>
    <div class="sub" style="text-align:right"><b>Screening Summary</b><br/>Generated ${esc(formatDate(new Date().toISOString()))}</div>
  </div>

  <table class="info">
    <tr><td>Name</td><td><b>${esc(p?.full_name || '—')}</b></td><td>Scan date</td><td>${esc(formatDate(d.created_at))}</td></tr>
    <tr><td>Age</td><td>${p?.age ?? '—'}</td><td>BMI</td><td>${p?.bmi ? `${p.bmi} (${esc(p.bmi_status ?? '')})` : '—'}</td></tr>
    <tr><td>Scan ID</td><td colspan="3" style="font-size:10px">${esc(d.id)}</td></tr>
  </table>

  <h2>AI screening result</h2>
  <div class="result"><div><div class="status">${esc(meta.label)}</div>
    <div class="conf">Model confidence: <b>${Number(d.confidence).toFixed(2)}%</b></div></div></div>
  <table class="probs" style="margin-top:8px">${probRows}</table>
  ${qualityHtml}

  <h2>Foot photo & Grad-CAM explanation</h2>
  <div class="imgs">${img(photo, 'Submitted dorsal foot photo')}${img(gradcam, 'Grad-CAM attention map (ResNet-50, last conv block)')}</div>
  <div class="legend"></div><div class="legend-l"><span>Low model attention</span><span>High model attention</span></div>
  <p>Warm (red/yellow) regions influenced the prediction most. For a clinically meaningful result, the strongest
  attention is expected over the <b>first metatarsophalangeal joint / first metatarsal head</b> (medial bunion area)
  rather than the background, the small toes or the skin outline.</p>

  <h2>${esc(plan.headline)}</h2>
  <p>${esc(plan.summary)}</p>
  <ul>${plan.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>

  <h2>See a doctor promptly if you notice</h2>
  <div class="flags"><ul>${RED_FLAGS.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>

  <div class="doctor"><b>Clinician notes</b> (HVA / IMA on weight-bearing X-ray, examination findings):</div>

  <div class="disc">${esc(DISCLAIMER)}</div>
</body></html>`;
}

/** e.g. ClickFoot-report-2026-12-29-1103.pdf (scan date and time, so every report has its own name). */
export function reportFileName(scanDate: string) {
  const d = new Date(scanDate);
  const n = (v: number) => String(v).padStart(2, '0');
  return `ClickFoot-report-${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}-${n(d.getHours())}${n(d.getMinutes())}.pdf`;
}

/** Creates the PDF in the app's cache under a readable name (expo-print uses a random one). */
async function createPdf(html: string, fileName: string) {
  const { uri } = await Print.printToFileAsync({ html });
  const named = new File(Paths.cache, fileName);
  await new File(uri).copy(named, { overwrite: true });
  return named.uri;
}

async function shareFile(uri: string, fileName: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: fileName });
}

/**
 * Web: opens the browser print dialog (choose "Save as PDF").
 * Android: opens the "Save as" screen. iPhone: opens the share sheet (choose "Save to Files").
 * Resolves to true only when we know the file was saved.
 */
export async function downloadReportPdf(html: string, fileName: string): Promise<boolean> {
  if (Platform.OS === 'web') {
    const w = window.open('', '_blank');
    if (!w) throw new Error('Pop-up blocked — allow pop-ups for this site to download the PDF.');
    w.document.open();
    w.document.write(html.replace('</body>', '<script>window.onload=function(){setTimeout(function(){window.print()},300)}</script></body>'));
    w.document.close();
    w.document.title = fileName.replace(/\.pdf$/, ''); // browsers use the title as the suggested file name
    return false;
  }
  const uri = await createPdf(html, fileName);
  const outcome = await saveAs(uri, fileName, 'application/pdf');
  if (outcome === 'unavailable') await shareFile(uri, fileName);
  return outcome === 'saved';
}

/** Phone only: sends the PDF to WhatsApp, email, etc. */
export async function shareReportPdf(html: string, fileName: string) {
  await shareFile(await createPdf(html, fileName), fileName);
}
