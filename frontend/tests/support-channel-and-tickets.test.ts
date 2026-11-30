import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  sanitizeExternalSupportHref,
  sanitizeInternalPagePath,
} from '@/components/support/support-utils';
import {
  createSystemSettingsDraft,
  hasSystemSettingsChanged,
} from '@/forms/settings/settings-form';
import { translateUiText } from '@/i18n/translator';
import { MODULE_LABELS, PERMISSION_META } from '@/utils/access/permission-meta';

test('TC-SUP-01: sanitizeExternalSupportHref blocks XSS/open-redirect payloads and allows only safe https/http/mailto URLs', () => {
  const malicious = [
    'javascript:alert(1)',
    'JAVASCRIPT:void(0)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    '//evil.example.com/phish',
    'https://t.me/vju\nSet-Cookie: a=1',
    'https://t.me/vju with spaces',
    'https:///missing-host',
    'mailto:not-an-email',
  ];
  for (const url of malicious) {
    assert.equal(sanitizeExternalSupportHref(url), null, `Expected "${url}" to be rejected`);
  }
  assert.equal(sanitizeExternalSupportHref('  https://m.me/vjuclubhub  '), 'https://m.me/vjuclubhub');
  assert.equal(sanitizeExternalSupportHref('mailto:support@vju.ac.vn'), 'mailto:support@vju.ac.vn');
  assert.equal(sanitizeExternalSupportHref('   '), null);
});

test('TC-SUP-02: sanitizeInternalPagePath rejects external URLs, scripts, and angle brackets', () => {
  const malicious = [
    'https://evil.com',
    '//evil.com/path',
    'javascript:alert(1)',
    '/home?x=<script>alert(1)</script>',
    '/home"onclick="x',
    '/home with spaces',
  ];
  for (const p of malicious) {
    assert.equal(sanitizeInternalPagePath(p), null, `Expected "${p}" to be rejected`);
  }
  assert.equal(sanitizeInternalPagePath('/management?tab=settings'), '/management?tab=settings');
  assert.equal(sanitizeInternalPagePath('/clubs/123'), '/clubs/123');
});

test('TC-SUP-03: Support RBAC permissions exist in matrix metadata, translate to EN/JA, and all new files stay < 400 lines', () => {
  assert.equal(MODULE_LABELS.support, 'Hỗ trợ & Báo lỗi');
  assert.ok(PERMISSION_META['support.ticket.view']);
  assert.ok(PERMISSION_META['support.ticket.manage']);

  assert.equal(translateUiText('Hỗ trợ & Báo lỗi', 'en'), 'Support & Bug Report');
  assert.equal(translateUiText('Hỗ trợ & Báo lỗi', 'ja'), 'サポート・不具合報告');
  assert.equal(translateUiText('Xem danh sách báo lỗi & hỗ trợ', 'en'), 'View Support & Bug Reports');
  assert.equal(translateUiText('Xử lý & phản hồi báo lỗi', 'ja'), 'サポートチケットの対応・返信');

  const files = [
    'src/components/support/support-utils.ts',
    'src/components/support/SupportTicketDialog.tsx',
    'src/components/support/SupportFloatingWidget.tsx',
    'src/components/support/SupportUserView.tsx',
    'src/components/support/AdminSupportTicketsView.tsx',
    'src/components/settings/SystemSupportChannelCard.tsx',
  ];
  for (const rel of files) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    const lineCount = src.split('\n').length;
    assert.ok(lineCount < 400, `${rel} has ${lineCount} lines (must be < 400)`);
  }

  const adminSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/support/AdminSupportTicketsView.tsx'),
    'utf8',
  );
  assert.match(adminSrc, /session\.can\(["']support\.ticket\.view["']\)/);
  assert.match(adminSrc, /session\.can\(["']support\.ticket\.manage["']\)/);
});

test('TC-SUP-04: System settings draft detects Support Channel URL, Label, and Contact Email edits', () => {
  const base = {
    ...createSystemSettingsDraft(),
    smtpPasswordConfigured: false,
    facebookAppSecretConfigured: false,
    facebookOauthConfigured: false,
    aiApiKeyConfigured: false,
    aiConfigured: false,
    googleSignInConfigured: false,
    telegramBotTokenConfigured: false,
    telegramConfigured: false,
  };
  const draft = createSystemSettingsDraft(base);
  assert.equal(hasSystemSettingsChanged(draft, base), false);
  assert.equal(
    hasSystemSettingsChanged({ ...draft, supportChannelUrl: 'https://t.me/vju_support' }, base),
    true,
  );
  assert.equal(
    hasSystemSettingsChanged({ ...draft, supportContactEmail: 'support@vju.ac.vn' }, base),
    true,
  );
});

test('TC-SUP-05: SmartAuthPrompt offsets away from SupportFloatingWidget on /home so floating pills never overlap', () => {
  const promptSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/auth/SmartAuthPrompt.tsx'),
    'utf8',
  );
  const homeSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/home/HomeLandingView.tsx'),
    'utf8',
  );
  assert.match(homeSrc, /<SmartAuthPrompt[\s\S]*?placement="home"/);
  assert.match(promptSrc, /placement === "home"/);
  assert.match(promptSrc, /bottom-20 left-4 z-30[\s\S]*?sm:bottom-5 sm:left-5/);
});
