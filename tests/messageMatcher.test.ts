import { describe, it, expect } from 'vitest';
import {
  normalizePhoneNumber,
  isDirectMessage,
  extractVerificationCodes,
} from '../src/server/whatsapp/messageMatcher.js';

describe('Message Matcher & E.164 Normalization', () => {
  describe('normalizePhoneNumber', () => {
    it('should strip standard WhatsApp JID suffix', () => {
      expect(normalizePhoneNumber('15551234567@s.whatsapp.net')).toBe('15551234567');
    });

    it('should strip multi-device WhatsApp JID index', () => {
      expect(normalizePhoneNumber('15551234567:12@s.whatsapp.net')).toBe('15551234567');
    });

    it('should strip non-digits and symbols', () => {
      expect(normalizePhoneNumber('+1 (555) 123-4567')).toBe('15551234567');
    });

    it('should handle international numbers with country codes', () => {
      expect(normalizePhoneNumber('447700900077@s.whatsapp.net')).toBe('447700900077');
      expect(normalizePhoneNumber('919876543210@s.whatsapp.net')).toBe('919876543210');
      expect(normalizePhoneNumber('6281234567890:4@s.whatsapp.net')).toBe('6281234567890');
    });

    it('should handle empty strings safely', () => {
      expect(normalizePhoneNumber('')).toBe('');
    });
  });

  describe('isDirectMessage', () => {
    it('should accept 1-on-1 private user chats', () => {
      expect(isDirectMessage('15551234567@s.whatsapp.net')).toBe(true);
      expect(isDirectMessage('15551234567:4@s.whatsapp.net')).toBe(true);
    });

    it('should reject group chats', () => {
      expect(isDirectMessage('1234567890-123456@g.us')).toBe(false);
      expect(isDirectMessage('9876543210@g.us')).toBe(false);
    });

    it('should reject broadcast messages and newsletters', () => {
      expect(isDirectMessage('status@broadcast')).toBe(false);
      expect(isDirectMessage('1234567890@newsletter')).toBe(false);
    });
  });

  describe('extractVerificationCodes', () => {
    const knownPrefixes = ['AUTH', 'APP1', 'LOGIN', 'VERIFY'];

    it('should extract standalone exact code', () => {
      const codes = extractVerificationCodes('AUTH-9X2K7L', knownPrefixes);
      expect(codes).toContain('AUTH-9X2K7L');
    });

    it('should extract lowercase or mixed case code', () => {
      const codes = extractVerificationCodes('auth-9x2k7l', knownPrefixes);
      expect(codes).toContain('AUTH-9X2K7L');
    });

    it('should extract code embedded in conversational text', () => {
      const codes = extractVerificationCodes(
        'Hello please verify my account with code AUTH-9X2K7L thanks!',
        knownPrefixes
      );
      expect(codes).toContain('AUTH-9X2K7L');
    });

    it('should handle punctuation surrounding code', () => {
      const codes = extractVerificationCodes('My code: (AUTH-9X2K7L).', knownPrefixes);
      expect(codes).toContain('AUTH-9X2K7L');
    });

    it('should handle missing hyphen or extra spaces', () => {
      const codes1 = extractVerificationCodes('AUTH 9X2K7L', knownPrefixes);
      expect(codes1).toContain('AUTH-9X2K7L');

      const codes2 = extractVerificationCodes('AUTH - 9X2K7L', knownPrefixes);
      expect(codes2).toContain('AUTH-9X2K7L');
    });

    it('should extract custom tenant prefixes', () => {
      const codes = extractVerificationCodes('Hey here is APP1-998877', knownPrefixes);
      expect(codes).toContain('APP1-998877');
    });

    it('should handle generic PREFIX-CODE formats with fallback pattern', () => {
      const codes = extractVerificationCodes('Use token CUSTOM-ABC1234 to login', []);
      expect(codes).toContain('CUSTOM-ABC1234');
    });

    it('should handle multiline messages', () => {
      const multiline = `
        Hello WhatsApp Auth Bot,
        Here is the code I received:
        VERIFY-456789
        Please approve my login.
      `;
      const codes = extractVerificationCodes(multiline, knownPrefixes);
      expect(codes).toContain('VERIFY-456789');
    });
  });
});
