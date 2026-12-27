// 큰 수: 코인과 레벨은 넣은 수 그대로 남아야 한다. 컴퓨터가 정확히 세는 끝(약 9천조)을 넘으면 BigInt 로 바꿔 한 자리도 안 틀리게 둔다.
(function (root) {
  'use strict';
  const SAFE = Number.MAX_SAFE_INTEGER, DIGITS = 68;
  const UNITS = ['', '만', '억', '조', '경', '해', '자', '양', '구', '간', '정', '재', '극', '항하사', '아승기', '나유타', '불가사의', '무량대수'];

  // 0 이상의 정수면 숫자나 BigInt 로, 아니면 null. 저장과 통신에는 글자로 담긴 큰 수가 온다
  function tally(x) {
    if (typeof x === 'bigint') return x < 0n ? null : x <= BigInt(SAFE) ? Number(x) : x;
    if (typeof x === 'string') return new RegExp(`^\\d{1,${DIGITS}}$`).test(x) ? tally(BigInt(x)) : null;
    return Number.isSafeInteger(x) && x >= 0 ? x : null;
  }
  const both = (a, b, f) => { const n = f(Number(a), Number(b)); return typeof a === 'number' && typeof b === 'number' && Number.isSafeInteger(n) ? n : tally(f(BigInt(a), BigInt(b))); };
  const plus = (a, b) => both(a, b, (x, y) => x + y);
  const minus = (a, b) => both(a, b, (x, y) => x - y);
  const lack = (have, need) => (have >= need ? 0 : need - Number(have)); // 얼마나 모자란지
  const pack = (key, x) => (typeof x === 'bigint' ? String(x) : x); // JSON 에 담을 때

  const full = n => (typeof n === 'bigint' ? n : Math.round(n)).toLocaleString('ko-KR');
  // 1억부터는 가장 큰 단위로 줄인다. 가진 것보다 많아 보이지 않게 버린다
  function short(n) {
    if (n < 1e8) return full(n);
    const s = String(typeof n === 'bigint' ? n : BigInt(Math.floor(n))), g = Math.min(UNITS.length - 1, Math.floor((s.length - 1) / 4)), at = s.length - g * 4;
    return Number(s.slice(0, at)).toLocaleString('ko-KR') + (s[at] !== '0' ? '.' + s[at] : '') + UNITS[g];
  }

  // 사람이 친 글을 수로. "무한" 이라고 써야만 Infinity, 숫자는 아무리 커도 그 숫자다. 수가 아니면 null
  function read(value) {
    const t = String(value).replace(/[,\s]/g, '');
    return /^(무한|무한대|∞)$/.test(t) ? Infinity : tally(t);
  }

  const Num = { DIGITS, tally, plus, minus, lack, pack, full, short, read };
  if (typeof module !== 'undefined') module.exports = Num;
  else root.Num = Num;
})(this);
