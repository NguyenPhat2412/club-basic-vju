import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { translateUiText } from '@/i18n/translator';

const VIETNAMESE_DIACRITIC_RE =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const readSrc = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');

test('TC-UI-01: Landing page renders single-row bold stats bar and continuous horizontal event marquee with reduced-motion fallback', () => {
  const heroSrc = readSrc('src/components/home/HomeHeaderHero.tsx');
  const eventsSrc = readSrc('src/components/home/HomeEventsSection.tsx');
  const cssSrc = readSrc('src/styles/globals.css');

  assert.match(heroSrc, /data-ui="compact-stats-bar"/);
  assert.match(heroSrc, /grid-cols-4\s+divide-x/);
  assert.match(heroSrc, /data-ui="hero-scroll-mouse"/);

  assert.match(eventsSrc, /data-ui="event-marquee-viewport"/);
  assert.match(eventsSrc, /data-ui="event-marquee-track"/);
  assert.match(eventsSrc, /data-ui="event-marquee-toggle"/);
  assert.match(cssSrc, /@keyframes event-marquee/);
  assert.match(cssSrc, /animation-play-state:\s*paused/);
  assert.match(cssSrc, /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.event-marquee-track/);
});

test('TC-UI-02: Club settings header compacts actions into dropdown menu and ClubPortfolioView uses 2-row header under 400 lines', () => {
  const settingsSrc = readSrc('src/components/management/ClubProfileSettingsPanel.tsx');
  const portfolioSrc = readSrc('src/components/club/ClubPortfolioView.tsx');

  assert.match(settingsSrc, /data-ui="club-settings-actions-trigger"/);
  assert.match(settingsSrc, /data-ui="club-settings-actions-menu"/);
  assert.match(settingsSrc, /role="menu"/);

  assert.match(portfolioSrc, /data-ui="club-portfolio-actions"/);
  assert.ok(portfolioSrc.split('\n').length < 400, 'ClubPortfolioView.tsx must stay < 400 lines');
  assert.ok(settingsSrc.split('\n').length < 400, 'ClubProfileSettingsPanel.tsx must stay < 400 lines');
});

test('TC-I18N-01: Newly audited Club Settings, Club Portfolio, Youth Union, and Dashboard strings translate cleanly to EN and JA without Vietnamese leaks', () => {
  const samples = [
    'Tác vụ CLB',
    'Xem trang công khai',
    'Xem tư cách thành viên',
    'Xem danh sách đầy đủ',
    'Xem tất cả',
    'Theo dõi đơn chờ duyệt',
    'Trang Đoàn Trường',
    'Đăng ký Ban / CTV Đoàn Trường',
    'Dung lượng & Hạn mức CLB',
    '0 người theo dõi',
    '0% đã dùng',
    'Quay lại Bảng điều khiển',
    'Ứng tuyển CLB',
    'Hoạt động thường niên VJUP',
    'Khoảnh khắc hoạt động (5)',
    'Đại diện Ban Chủ nhiệm',
    'Liên kết chính thức & Mạng xã hội',
    'BIỂU ĐỒ MỨC ĐỘ THAM GIA THEO 13 ĐƠN VỊ',
    '11 lĩnh vực hoạt động',
    '0 đã duyệt · 36 tổng đơn',
    '10 sự kiện toàn trường sắp tới',
    'Tỷ lệ Điểm danh Sự kiện',
    'Tổng hợp toàn trường (13 đơn vị)',
    'Thống kê Chứng nhận toàn hệ thống',
    'Nhật ký hệ thống gần đây',
  ];

  for (const phrase of samples) {
    const en = translateUiText(phrase, 'en');
    const ja = translateUiText(phrase, 'ja');
    assert.notEqual(en, phrase, `EN translation missing for "${phrase}"`);
    assert.notEqual(ja, phrase, `JA translation missing for "${phrase}"`);
    assert.equal(VIETNAMESE_DIACRITIC_RE.test(en), false, `EN leaked Vietnamese diacritic for "${phrase}" -> "${en}"`);
    assert.equal(VIETNAMESE_DIACRITIC_RE.test(ja), false, `JA leaked Vietnamese diacritic for "${phrase}" -> "${ja}"`);
  }

  const youthUnionSrc = readSrc('src/components/home/HomeYouthUnionSpotlight.tsx');
  assert.match(youthUnionSrc, /useI18n\(\)/);
  assert.match(youthUnionSrc, /YOUTH_UNION_COPY/);
});

test('TC-FE-SEC-01: Sensitive admin views enforce session.can() guards and API client stores zero auth credentials in localStorage', () => {
  const adminViews: Array<[string, RegExp]> = [
    ['src/components/settings/SystemSettingsView.tsx', /session\.can\(["']setting\.view["']\)/],
    ['src/components/user/UsersManagementView.tsx', /session\.can\(["']user\.view["']\)/],
    ['src/components/audit/AuditLogsView.tsx', /session\.can\(["']audit\.view["']\)/],
    ['src/components/access/RolesManagementView.tsx', /session\.can\(["']role\.view["']\)/],
  ];

  for (const [rel, guardRe] of adminViews) {
    const src = readSrc(rel);
    assert.match(src, guardRe, `${rel} must enforce RBAC guard ${guardRe}`);
  }

  const httpClientDir = path.resolve(process.cwd(), 'src/lib/api');
  for (const entry of fs.readdirSync(httpClientDir)) {
    if (!entry.endsWith('.ts') && !entry.endsWith('.tsx')) continue;
    const content = fs.readFileSync(path.join(httpClientDir, entry), 'utf8');
    assert.equal(
      /localStorage\.(set|get)Item\([^)]*(token|password|session|jwt)/i.test(content),
      false,
      `src/lib/api/${entry} must never persist auth credentials in localStorage`,
    );
  }
});
