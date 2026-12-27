// 첫 화면의 회원가입·로그인 창. 규칙은 account.js 에 있고 여기는 보여 주기만 한다.
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);

  function open(account, { onDone, onGuest }) {
    const nick = $('accNick'), pass = $('accPass'), again = $('accAgain'), go = $('accGo');
    let view = account.old || !account.any ? 'signup' : 'login', busy = false, fixed = !!account.old;

    function draw() {
      const join = view === 'signup', old = join && !!account.old;
      $('accTitle').textContent = old ? '비밀번호만 만들면 돼' : join ? '회원가입' : '로그인';
      $('accLead').textContent = old ? `${account.old} 님, 레벨·코인·도감은 그대로 이어져.` : join ? '닉네임과 비밀번호만 정하면 바로 낚시할 수 있어.' : '다시 왔네. 하던 데부터 이어서 하자.';
      $('accTitle').classList.toggle('hidden', !old); // 위의 탭이 이미 제목이다
      $('accTabs').classList.toggle('hidden', !!account.old);
      nick.readOnly = join && fixed;
      $('accAgainRow').classList.toggle('hidden', !join);
      $('accHint').textContent = join ? '다른 사이트에서 쓰는 비밀번호는 쓰지 마. 계정은 이 브라우저에만 있고, 비밀번호를 잊으면 찾을 수 없어.' : '계정은 만든 브라우저에서만 로그인돼.';
      pass.autocomplete = join ? 'new-password' : 'current-password';
      go.textContent = busy ? (join ? '닉네임이 비었는지 확인하는 중…' : '확인하는 중…') : old ? '비밀번호 만들기' : join ? '가입하고 시작' : '로그인';
      go.disabled = busy;
      for (const b of document.querySelectorAll('#accTabs button')) {
        const on = b.dataset.view === view;
        b.classList.toggle('selected', on);
        b.setAttribute('aria-pressed', on);
        b.disabled = busy;
      }
    }
    function fail(r) {
      $('accError').textContent = r ? r.error : '';
      for (const [name, input] of [['nick', nick], ['pass', pass], ['again', again]]) input.setAttribute('aria-invalid', !!r && r.at === name);
      $('accGuest').classList.toggle('hidden', !(r && r.offline));
    }
    function turn(next) {
      view = next;
      nick.value = next === 'signup' ? account.old : account.last;
      pass.value = again.value = '';
      fail(null);
      draw();
    }

    for (const b of document.querySelectorAll('#accTabs button')) b.onclick = () => turn(b.dataset.view);
    $('accShow').onclick = () => {
      const show = pass.type === 'password';
      pass.type = again.type = show ? 'text' : 'password';
      $('accShow').textContent = show ? '숨기기' : '보기';
      $('accShow').setAttribute('aria-pressed', show);
    };
    $('accGuest').onclick = () => { $('menu').classList.remove('gated'); onGuest(); };
    $('account').onsubmit = async e => {
      e.preventDefault();
      if (busy) return;
      busy = true;
      fail(null);
      draw();
      let r;
      try { r = view === 'signup' ? await account.signup(nick.value, pass.value, again.value) : await account.login(nick.value, pass.value); }
      catch (err) { r = { error: '뭔가 잘못됐어. 다시 눌러 줘' }; }
      if (r.ok) return onDone(); // 새로 불러올 때까지 단추는 잠가 둔다
      busy = false;
      if (r.taken) fixed = false; // 누가 먼저 쓴 이름이면 바꿀 수 있어야 한다
      draw();
      fail(r);
      const at = { nick, pass, again }[r.at];
      if (at) { at.focus(); at.select(); }
    };
    $('menu').classList.add('gated');
    turn(view);
    if (window.matchMedia('(pointer: fine)').matches) (nick.value ? pass : nick).focus();
  }

  root.Gate = { open };
})(this);
