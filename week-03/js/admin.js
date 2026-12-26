// 관리자: 코드로 잠근 열쇠를 풀어 명령에 서명하고, 받는 쪽은 공개쪽으로 진짜인지 확인한다.
// 공개 저장소라 코드 원문은 여기 없다.
(function (root) {
  'use strict';
  const LOCK = {"pub":"BMNVZcIe5j9FSrNEKfsM5OFUG5rTNWkylusQ0r57jV5j9OP8WHcTrjPCxaO8saII39hSBJaenEVZ7tLp2M5ONJs","iter":600000,"salt":"zYsfk8ID1lZD02fY4lrmrA","iv":"J9LiOuGiHf9ovbS4","box":"-P-MatMk24qihXCTjuTmr48-fqyIkIIpA1BFTPV3xHqupJvZ8kiv7GqZ_GLBvLMHnE-uJGQP6K-aT8q1eRilM87-6Mr2DYLotsZ0fbC4ytH9WqZ9_FrQdKtD8YKKde3BfUA4l4SZR_oBW-CB7cbNww"};
  const SLOT = 'week03.admin', FRESH_MS = 5 * 60 * 1000, ALG = { name: 'ECDSA', namedCurve: 'P-256' }, SIGN = { name: 'ECDSA', hash: 'SHA-256' };
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const text = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const body = (c, where) => new TextEncoder().encode(JSON.stringify([where, c.from, c.act, c.to, c.text, c.at]));

  async function signer(raw) {
    const part = i => text(raw.slice(i, i + 32));
    const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: part(0), x: part(32), y: part(64) }, ALG, false, ['sign']);
    return { sign: async (c, where) => text(await crypto.subtle.sign(SIGN, key, body(c, where))) };
  }

  // 틀린 코드면 null
  async function unlock(storage, code, lock = LOCK) {
    try {
      const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code.trim()), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(lock.salt), iterations: lock.iter }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      const raw = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(lock.iv) }, key, bytes(lock.box)));
      const me = await signer(raw);
      storage.setItem(SLOT, text(raw));
      return me;
    } catch (e) { return null; }
  }

  async function restore(storage) {
    try { return await signer(bytes(storage.getItem(SLOT))); } catch (e) { return null; }
  }

  // life: 이벤트처럼 켜 두는 명령이 살아 있는 시간. 남이 대신 전해 준 것도 그동안은 받는다
  async function verify(c, where, now = Date.now(), pub = LOCK.pub, life = 0) {
    if (c.at - now > FRESH_MS || now - c.at > Math.max(FRESH_MS, life)) return false; // 예전 명령을 다시 보내는 것을 막는다
    try {
      const key = await crypto.subtle.importKey('raw', bytes(pub), ALG, false, ['verify']);
      return await crypto.subtle.verify(SIGN, key, bytes(c.sig), body(c, where));
    } catch (e) { return false; }
  }

  const Admin = { unlock, restore, verify, drop: storage => storage.removeItem(SLOT) };
  if (typeof module !== 'undefined') module.exports = Admin;
  else root.Admin = Admin;
})(this);
