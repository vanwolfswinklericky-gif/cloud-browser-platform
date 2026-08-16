import { BrowserFingerprint } from '../../../shared/types.js';
import { v4 as uuidv4 } from 'uuid';

export class FingerprintGenerator {
  private static readonly userAgents = [
    // Windows 11 - Chrome
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36',
    // Windows 10 - Chrome
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36 OPR/105.0.0.0',
    // macOS - Chrome
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36',
    // Linux - Chrome
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36',
    // Windows - Firefox
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:109.0) Gecko/20100101 Firefox/121.0',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:109.0) Gecko/20100101 Firefox/120.0',
    // macOS - Firefox
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:109.0) Gecko/20100101 Firefox/121.0',
    // Windows - Edge
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36 Edg/119.0.0.0',
  ];

  private static readonly platforms = [
    'Windows NT 10.0',
    'Windows NT 10.0',
    'Windows NT 10.0',
    'Windows NT 10.0',
    'Mac Intel Mac OS X 10_15_7',
    'Mac Intel Mac OS X 10_15_7',
    'Linux x86_64',
    'Windows NT 10.0',
  ];

  private static readonly screenResolutions = [
    '1920x1080',
    '1920x1080',
    '1920x1080',
    '1366x768',
    '1536x864',
    '1440x900',
    '2560x1440',
    '1680x1050',
    '1600x900',
    '1280x720',
  ];

  private static readonly timezones = [
    'America/New_York',
    'America/Chicago',
    'America/Denver',
    'America/Los_Angeles',
    'America/Toronto',
    'Europe/London',
    'Europe/Berlin',
    'Europe/Paris',
    'Australia/Sydney',
    'Asia/Tokyo',
    'Asia/Singapore',
    'Asia/Dubai',
  ];

  private static readonly languages = [
    'en-US',
    'en-GB',
    'en-AU',
    'en-CA',
    'fr-FR',
    'de-DE',
    'es-ES',
    'it-IT',
    'pt-BR',
    'ja-JP',
    'zh-CN',
  ];

  private static readonly webglVendors = [
    'Google Inc. (Intel)',
    'Google Inc. (NVIDIA)',
    'Google Inc. (AMD)',
    'Mozilla (Intel)',
    'Mozilla (NVIDIA)',
    'Apple Inc. (Apple M1)',
    'Apple Inc. (Intel)',
  ];

  private static readonly webglRenderers = [
    'ANGLE (Intel, Intel(R) UHD Graphics Direct3D11 vs_5_0 ps_5_0)',
    'ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 Ti Direct3D11 vs_5_0 ps_5_0)',
    'ANGLE (AMD, AMD Radeon RX 580 Direct3D11 vs_5_0 ps_5_0)',
    'ANGLE (Intel, Intel(R) Iris Xe Graphics Direct3D11 vs_5_0 ps_5_0)',
    'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)',
    'Apple GPU (Apple M1)',
    'ANGLE (AMD, AMD Radeon RX 6600 Direct3D11 vs_5_0 ps_5_0)',
  ];

  private static readonly fonts = [
    ['Arial', 'Helvetica', 'Times New Roman', 'Calibri', 'Verdana', 'Georgia'],
    ['Arial', 'Helvetica', 'Times New Roman', 'Calibri', 'Verdana'],
    ['Helvetica', 'Arial', 'Georgia', 'Times New Roman', 'Courier New'],
    ['Arial', 'Helvetica', 'Times New Roman', 'Calibri', 'Verdana', 'Georgia', 'Comic Sans MS'],
    ['Helvetica', 'Arial', 'Verdana', 'Georgia', 'Times New Roman'],
  ];

  private static readonly canvasFingerprints = [
    'canvas_fingerprint_1',
    'canvas_fingerprint_2',
    'canvas_fingerprint_3',
    'canvas_fingerprint_4',
    'canvas_fingerprint_5',
  ];

  public static generateFingerprint(): BrowserFingerprint {
    const userAgent = this.randomPick(this.userAgents);
    const platform = this.randomPick(this.platforms);
    const screenRes = this.randomPick(this.screenResolutions);
    const timezone = this.randomPick(this.timezones);
    const language = this.randomPick(this.languages);
    const languages = this.generateLanguages(language);
    const webglVendor = this.randomPick(this.webglVendors);
    const webglRenderer = this.randomPick(this.webglRenderers);
    const fonts = this.randomPick(this.fonts);

    return {
      userAgent,
      platform,
      screenResolution: screenRes,
      colorDepth: this.randomInt(24, 32),
      timezone,
      language,
      languages,
      hardwareConcurrency: this.randomInt(4, 16),
      deviceMemory: this.randomPick([4, 8, 16, 32]),
      canvasFingerprint: this.generateCanvasFingerprint(),
      webglVendor,
      webglRenderer,
      audioFingerprint: this.generateAudioFingerprint(),
      fonts,
      cpuArchitecture: this.generateCpuArchitecture(platform),
      osVersion: this.generateOsVersion(platform),
      deviceName: this.generateDeviceName(),
    };
  }

  public static generateUniqueFingerprint(seed: string): BrowserFingerprint {
    // Generate a fingerprint that's unique but consistent for the same seed
    const hash = this.simpleHash(seed);
    const fingerprint = this.generateFingerprint();
    
    // Modify based on hash to ensure uniqueness while keeping it realistic
    fingerprint.userAgent = this.modifyUserAgent(fingerprint.userAgent, hash);
    fingerprint.canvasFingerprint = `${fingerprint.canvasFingerprint}_${hash % 1000}`;
    fingerprint.audioFingerprint = `${fingerprint.audioFingerprint}_${hash % 500}`;
    
    return fingerprint;
  }

  private static randomPick<T>(array: T[]): T {
    return array[Math.floor(Math.random() * array.length)];
  }

  private static randomInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  private static generateLanguages(primary: string): string[] {
    const languages = [primary];
    const additional = this.randomPick([
      ['en-US', 'en'],
      ['en-GB', 'en'],
      ['fr-FR', 'en-US'],
      ['de-DE', 'en-US'],
      ['es-ES', 'en-US'],
    ]);
    languages.push(...additional);
    return languages;
  }

  private static generateCanvasFingerprint(): string {
    return this.randomPick(this.canvasFingerprints);
  }

  private static generateAudioFingerprint(): string {
    return `audio_fingerprint_${this.randomInt(1, 100)}`;
  }

  private static generateCpuArchitecture(platform: string): string {
    if (platform.includes('Mac')) return 'arm64';
    if (platform.includes('Linux')) return 'x86_64';
    return this.randomPick(['x86_64', 'AMD64', 'arm64']);
  }

  private static generateOsVersion(platform: string): string {
    if (platform.includes('Mac')) {
      return this.randomPick(['10.15.7', '11.0', '12.0', '13.0', '14.0']);
    }
    if (platform.includes('Linux')) {
      return this.randomPick(['5.15', '5.10', '6.0', '6.1']);
    }
    return this.randomPick(['10.0.19045', '10.0.22621', '10.0.22000']);
  }

  private static generateDeviceName(): string {
    const prefixes = ['DESKTOP', 'LAPTOP', 'PC', 'WORKSTATION'];
    const suffix = Math.random().toString(36).substring(7).toUpperCase();
    return `${this.randomPick(prefixes)}-${suffix}`;
  }

  private static modifyUserAgent(userAgent: string, hash: number): string {
    // Slightly modify the user agent to make it unique while keeping it realistic
    const parts = userAgent.split(' ');
    if (parts.length > 2) {
      const versionIndex = parts.findIndex(p => p.startsWith('Chrome/'));
      if (versionIndex !== -1) {
        const version = parseInt(parts[versionIndex].split('/')[1]);
        parts[versionIndex] = `Chrome/${version + (hash % 3 - 1)}`;
      }
    }
    return parts.join(' ');
  }

  private static simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }
}