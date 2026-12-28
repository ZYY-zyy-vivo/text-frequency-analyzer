#!/usr/bin/env node
/**
 * visual_check.mjs — 无第三方依赖的前端视觉渲染与 Token 合规检查器
 *
 * 用法：
 *   node visual_check.mjs --file <页面.html> --out .design-check/<名称>
 *   node visual_check.mjs --url http://127.0.0.1:8501 --out .design-check/<名称>
 *
 * 依赖：Node >= 22（内置 WebSocket/fetch） + 本机 Microsoft Edge（无头 CDP）
 * 输出：<out>/desktop.png, tablet.png, mobile.png, report.json
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SKILL_DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const TOKENS = JSON.parse(fs.readFileSync(path.join(SKILL_DIR, 'references', 'tokens.json'), 'utf8'));

const args = process.argv.slice(2);
function opt(name, fallback = null) {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}
const fileArg = opt('--file');
const urlArg = opt('--url');
const outDir = path.resolve(opt('--out', '.design-check'));
const viewportArg = opt('--viewports', 'desktop,tablet,mobile').split(',');
const fullPage = args.includes('--full-page');
const scrollY = Number(opt('--scroll-y', '0'));

if (!fileArg && !urlArg) {
  console.error('必须提供 --file <html> 或 --url <http://...>');
  process.exit(2);
}

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 390, height: 844 },
};

const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/microsoft-edge',
  '/usr/bin/google-chrome',
];

function findBrowser() {
  for (const p of EDGE_CANDIDATES) if (fs.existsSync(p)) return p;
  return 'msedge';
}

async function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const port = srv.address().port;
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForCDP(port, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch { /* retry */ }
    await sleep(150);
  }
  throw new Error('无法连接 Edge 无头调试端口');
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.listeners = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.code}: ${msg.error.message}`));
        else resolve(msg.result);
      } else if (msg.method) {
        const cbs = this.listeners.get(msg.method) || [];
        cbs.forEach((cb) => cb(msg.params));
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`CDP 超时: ${method}`));
        }
      }, 20000);
    });
  }
  on(method, cb) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(cb);
  }
  close() { try { this.ws.close(); } catch { /* ignore */ } }
}

// 注入浏览器执行的审计函数（tokens 由 JSON.stringify 注入）
const AUDIT_SOURCE = String.raw`
(() => {
  const tokens = __TOKENS__;
  const issues = [];
  const add = (code, severity, message, selector, value) =>
    issues.push({ code, severity, message, selector, value });
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const doc = document.documentElement;
  const scrollWidth = Math.max(doc.scrollWidth, document.body.scrollWidth);
  if (scrollWidth > vw + 1) {
    add('HORIZONTAL_OVERFLOW', 'blocking', '页面横向溢出 ' + (scrollWidth - vw) + 'px', 'documentElement', scrollWidth);
  }
  const sel = (el) => {
    const cls = (typeof el.className === 'string' && el.className.trim())
      ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + cls;
  };
  const isFrameworkChrome = (el) => {
    // Streamlit 系统级 chrome 与浏览器原生不可见 a11y 元素，非业务设计画布
    if (el.closest('[data-testid="stHeader"], [data-testid="stSkipToContent"], [data-testid="stSliderTickBar"], [data-testid="stExpandSidebarButton"], [data-testid="stMainMenuButton"], [data-testid="stBaseButton-header"]')) return true;
    // Streamlit 内置控件由框架 emotion 样式托管（rem 缩放内部像素），仅校验控件外层容器
    const WIDGET_ROOTS = '[data-testid="stSlider"], [data-testid="stSelectbox"], [data-testid="stDataFrame"], [data-testid="stTextInput"], [data-testid="stExpander"]';
    if (el.parentElement && el.parentElement.closest(WIDGET_ROOTS)) return true;
    // Streamlit 页面：仅审计设计画布白名单节点，其余匿名 emotion 微节点属框架内部实现
    const isStreamlit = !!document.querySelector('[data-testid="stApp"]');
    if (isStreamlit) {
      const ST_CANVAS = '[data-testid="stMainBlockContainer"], [data-testid="stSidebar"], [data-testid="stSidebarUserContent"], [data-testid="stHorizontalBlock"], [data-testid="stColumn"], [data-testid="stVerticalBlock"], [data-testid="stElementContainer"], [data-testid="stMetric"], [data-testid="stMetricLabel"], [data-testid="stMetricValue"], h1, h2, h3, p, hr, [data-testid="stMarkdownContainer"], [data-testid="stCaptionContainer"], [data-testid="stWidgetLabel"], [data-testid="stTextInput"], [data-testid="stSelectbox"], [data-testid="stSlider"], [data-testid="stButton"], [data-testid="stBaseButton-secondary"], [data-testid="stDataFrame"], [data-testid="stIframe"], [data-testid="stExpander"], [data-testid="stSpinner"]';
      if (!el.matches(ST_CANVAS)) return true;
    }
    if (typeof el.className === 'string' && /\bst-emotion-cache-[a-z0-9]+\b/.test(el.className) && !el.hasAttribute('data-testid')) return true;
    // 移动端折叠侧栏的内容以垂直排布绘制在视口外，非当前可见画布
    const sb = el.closest('[data-testid="stSidebar"]');
    if (sb && sb.getBoundingClientRect().right <= 0) return true;
    const cs = getComputedStyle(el);
    if (cs.clip === 'rect(0px, 0px, 0px, 0px)' || (cs.position === 'absolute' && cs.width === '1px' && cs.height === '1px')) return true;
    if (parseFloat(cs.opacity) === 0 || el.getAttribute('aria-hidden') === 'true') return true;
    return false;
  };
  const all = Array.from(document.querySelectorAll('body *')).filter((el) => {
    const cs = getComputedStyle(el);
    // OPTION/OPTGROUP 为浏览器原生下拉弹层内部样式，不受作者 CSS 控制，豁免 Token 检查
    return cs.display !== 'none' && cs.visibility !== 'hidden' && !isFrameworkChrome(el) &&
      !['SCRIPT','STYLE','SVG','PATH','CANVAS','NOSCRIPT','IFRAME','OPTION','OPTGROUP'].includes(el.tagName);
  });

  // 1) Token 合规：间距 / 字号 / 圆角
  const spacingProps = ['marginTop','marginRight','marginBottom','marginLeft',
    'paddingTop','paddingRight','paddingBottom','paddingLeft','rowGap','columnGap'];
  const radiusProps = ['borderTopLeftRadius','borderTopRightRadius','borderBottomRightRadius','borderBottomLeftRadius'];
  const seen = new Set();
  const reportViolation = (code, prop, raw, el, allowed, label) => {
    if (!raw || raw === 'auto' || raw === 'normal' || !raw.endsWith('px')) return;
    const val = parseFloat(raw);
    if (Number.isNaN(val) || allowed.includes(val)) return;
    const key = code + '|' + prop + '|' + raw;
    if (seen.has(key)) return;
    seen.add(key);
    const first = all.find((e) => {
      const cs = getComputedStyle(e);
      return cs[prop] === raw;
    });
    add(code, 'blocking', label + ' ' + prop + '=' + raw + ' 不在白名单 [' + allowed.join(',') + ']',
      first ? sel(first) : sel(el), raw);
  };
  for (const el of all) {
    const cs = getComputedStyle(el);
    for (const p of spacingProps) reportViolation('TOKEN_VIOLATION', p, cs[p], el, tokens.spacing, '非法间距');
    for (const p of radiusProps) reportViolation('TOKEN_VIOLATION', p, cs.borderRadius || cs[p], el, tokens.radius, '非法圆角');
    reportViolation('TOKEN_VIOLATION', 'fontSize', cs.fontSize, el, tokens.fontSize, '非法字号');
  }

  // 2) 视口右边界溢出
  const offscreen = [];
  for (const el of all) {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (cs.position === 'fixed' || r.width < 1 || r.left >= vw) continue;
    if (r.right > vw + 1) {
      offscreen.push(sel(el));
      if (offscreen.length <= 6) add('OFFSCREEN_ELEMENT', 'blocking', '元素超出视口右边界 ' + Math.round(r.right - vw) + 'px', sel(el), Math.round(r.right));
    }
  }

  // 3) 层级：唯一 H1 + 字号递减
  const h1s = Array.from(document.querySelectorAll('h1')).filter((e) => getComputedStyle(e).display !== 'none');
  if (h1s.length !== 1) {
    add('H1_COUNT', 'blocking', '页面 H1 数量应为 1，实际为 ' + h1s.length, 'h1', h1s.length);
  }
  const levels = ['h1','h2','h3'].map((tag) => {
    const el = document.querySelector(tag);
    return el ? parseFloat(getComputedStyle(el).fontSize) : null;
  });
  const bodySize = parseFloat(getComputedStyle(document.body).fontSize);
  if (levels[0] !== null && levels[0] <= bodySize) {
    add('HEADING_SCALE', 'blocking', 'H1 字号未大于正文 (' + levels[0] + ' <= ' + bodySize + ')', 'h1', levels[0]);
  }
  for (let i = 0; i < levels.length - 1; i++) {
    if (levels[i] !== null && levels[i + 1] !== null && levels[i] <= levels[i + 1]) {
      add('HEADING_SCALE', 'blocking', '标题字号未严格递减: ' + levels.join(' > '), 'h' + (i + 2), levels[i + 1]);
    }
  }

  // 4) 触控目标（移动端/平板）
  if (vw < 992) {
    const interactive = all.filter((el) =>
      el.matches('button, input, select, summary, [role="button"], .ds-btn'));
    for (const el of interactive) {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      if (r.height < tokens.touchTargetMin - 0.5 || r.width < tokens.touchTargetMin - 0.5) {
        add('TOUCH_TARGET_TOO_SMALL', 'blocking',
          '触控目标 ' + Math.round(r.width) + 'x' + Math.round(r.height) + 'px < ' + tokens.touchTargetMin + 'px',
          sel(el), Math.round(r.height));
      }
    }
  }

  // 5) 关键线对齐
  const groups = new Map();
  for (const el of document.querySelectorAll('[data-align-group]')) {
    const g = el.getAttribute('data-align-group');
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(el);
  }
  for (const [g, els] of groups) {
    const lefts = els.map((e) => e.getBoundingClientRect().left);
    const min = Math.min(...lefts), max = Math.max(...lefts);
    if (max - min > 1) {
      add('ALIGNMENT_MISMATCH', 'blocking', '对齐组 "' + g + '" 左边缘偏差 ' + (max - min).toFixed(1) + 'px',
        els.find((e) => Math.abs(e.getBoundingClientRect().left - min) > 1) ? sel(els.find((e) => Math.abs(e.getBoundingClientRect().left - min) > 1)) : g,
        (max - min).toFixed(1));
    }
  }

  // 6) 相邻大块重叠
  const boxes = Array.from(document.querySelectorAll('[data-check-overlap]'))
    .map((el) => ({ el, r: el.getBoundingClientRect() }))
    .filter(({ r }) => r.width > 0 && r.height > 0);
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      if (boxes[i].el.contains(boxes[j].el) || boxes[j].el.contains(boxes[i].el)) continue;
      const a = boxes[i].r, b = boxes[j].r;
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 2 && h > 2) {
        add('ELEMENT_OVERLAP', 'blocking', '区块重叠 ' + Math.round(w) + 'x' + Math.round(h) + 'px',
          sel(boxes[i].el) + ' / ' + sel(boxes[j].el), Math.round(w * h));
      }
    }
  }

  // 7) 章节留白
  const sections = Array.from(document.querySelectorAll('[data-section]'))
    .map((el) => ({ el, r: el.getBoundingClientRect() }))
    .sort((a, b) => a.r.top - b.r.top);
  const minGap = vw < 992 ? 16 : 24;
  for (let i = 0; i < sections.length - 1; i++) {
    const gap = sections[i + 1].r.top - sections[i].r.bottom;
    if (gap >= -1 && gap < minGap) {
      add('SECTION_GAP_TOO_SMALL', 'blocking', '章节间距 ' + Math.round(gap) + 'px < ' + minGap + 'px',
        sel(sections[i + 1].el), Math.round(gap));
    }
  }

  // 8) 文本裁切
  for (const el of all) {
    if (el.childElementCount > 0) continue;
    if (!['P','SPAN','H1','H2','H3','LABEL','TD','TH','LI','BUTTON','A'].includes(el.tagName)) continue;
    const cs = getComputedStyle(el);
    if (cs.overflowX === 'hidden' && cs.textOverflow === 'ellipsis') continue;
    if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll') {
      add('TEXT_CLIPPED', 'blocking', '文本被裁切 (' + el.scrollWidth + ' > ' + el.clientWidth + ')',
        sel(el), el.scrollWidth - el.clientWidth);
    }
  }

  // 9) 图表内外高度一致性
  for (const frame of document.querySelectorAll('[data-chart-frame]')) {
    const inner = frame.querySelector('[data-chart-inner]');
    if (!inner) continue;
    const fh = frame.getBoundingClientRect().height;
    const ih = inner.getBoundingClientRect().height;
    if (ih > fh + 1) {
      add('CHART_HEIGHT_MISMATCH', 'blocking', '图表内部高度 ' + Math.round(ih) + 'px 超过容器 ' + Math.round(fh) + 'px',
        sel(frame), Math.round(ih - fh));
    }
  }

  return {
    viewport: { width: vw, height: vh },
    scrollWidth,
    issues,
    stats: {
      elements: all.length,
      h1Count: h1s.length,
      headingSizes: levels,
      bodyFontSize: bodySize,
      sectionCount: sections.length,
      offscreenCount: offscreen.length,
    },
  };
})()
`;

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const port = await freePort();
  const userDataDir = path.join(os.tmpdir(), `ds-visual-check-${process.pid}`);
  const browser = spawn(findBrowser(), [
    '--headless=new',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDataDir}`,
    '--window-size=1440,900',
    'about:blank',
  ], { stdio: 'ignore' });

  const cdp = new CDP(await waitForCDP(port));
  const targetUrl = urlArg || pathToFileURL(path.resolve(fileArg)).href;
  const report = {
    timestamp: new Date().toISOString(),
    target: targetUrl,
    system: TOKENS.system,
    viewports: {},
    issues: [],
    screenshots: {},
    summary: { blocking: 0, warning: 0, pass: false },
  };

  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    for (const key of viewportArg) {
      const vp = VIEWPORTS[key];
      if (!vp) continue;
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: vp.width, height: vp.height, deviceScaleFactor: 1,
        mobile: vp.width < 768,
      });
      await cdp.send('Page.navigate', { url: targetUrl });
      // 等待页面样式与 Streamlit 首帧（含远端抓取与图表渲染）
      await sleep(targetUrl.startsWith('http') ? 8000 : 1400);

      const auditJs = AUDIT_SOURCE.replace('__TOKENS__', JSON.stringify(TOKENS));
      const evalRes = await cdp.send('Runtime.evaluate', {
        expression: auditJs, returnByValue: true, awaitPromise: true,
      });
      if (evalRes.exceptionDetails) {
        throw new Error('审计脚本异常: ' + JSON.stringify(evalRes.exceptionDetails));
      }
      const data = evalRes.result.value;
      report.viewports[key] = data;
      for (const issue of data.issues) report.issues.push({ viewport: key, ...issue });

      if (scrollY > 0) {
        await cdp.send('Runtime.evaluate', {
          expression: `window.scrollTo(0, ${scrollY}); document.querySelectorAll('[data-testid="stMain"], [data-testid="stAppViewContainer"], [data-testid="stMainBlockContainer"]').forEach(e => e.scrollTop = ${scrollY});`,
        });
        await sleep(400);
      }
      const shot = await cdp.send('Page.captureScreenshot', {
        format: 'png', fromSurface: true, captureBeyondViewport: fullPage,
      });
      const shotPath = path.join(outDir, `${key}.png`);
      fs.writeFileSync(shotPath, Buffer.from(shot.data, 'base64'));
      report.screenshots[key] = shotPath;
    }
  } finally {
    cdp.close();
    browser.kill('SIGKILL');
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch { /* ignore */ }
  }

  report.summary.blocking = report.issues.filter((i) => i.severity === 'blocking').length;
  report.summary.warning = report.issues.filter((i) => i.severity === 'warning').length;
  report.summary.pass = report.summary.blocking === 0;

  const reportPath = path.join(outDir, 'report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8');

  console.log(`\n[visual_check] ${targetUrl}`);
  for (const [key, data] of Object.entries(report.viewports)) {
    console.log(`  ${key.padEnd(8)} ${data.viewport.width}x${data.viewport.height}  scrollWidth=${data.scrollWidth}  issues=${data.issues.length}  screenshot=${report.screenshots[key]}`);
  }
  console.log(`[visual_check] blocking=${report.summary.blocking} warning=${report.summary.warning}  report=${reportPath}`);
  if (report.issues.length) {
    const grouped = new Map();
    for (const i of report.issues) {
      const k = `${i.viewport} ${i.code}`;
      if (!grouped.has(k)) grouped.set(k, []);
      grouped.get(k).push(i);
    }
    for (const [k, list] of grouped) {
      console.log(`  - ${k} x${list.length}: ${list[0].message} @ ${list[0].selector}`);
    }
  }
  process.exit(report.summary.pass ? 0 : 1);
}

main().catch((err) => {
  console.error('[visual_check] 运行失败:', err.message);
  process.exit(3);
});
