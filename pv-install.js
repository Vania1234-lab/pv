(() => {
  'use strict';
  let deferredPrompt = null;
  const button = document.getElementById('pvInstall');
  const hint = document.getElementById('pvInstallHint');
  if (!button || !hint) return;
  const standalone = window.matchMedia('(display-mode: standalone)');
  const isInstalled = () => standalone.matches || navigator.standalone === true;
  const isSupported = window.isSecureContext && /^https?:$/.test(location.protocol);
  const setHint = (text) => { hint.textContent = text; hint.hidden = !text; };
  const update = () => {
    button.hidden = isInstalled() || !isSupported;
    if (button.hidden) setHint('');
  };
  update();
  standalone.addEventListener?.('change', update);
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredPrompt = event;
    update();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    button.hidden = true;
    setHint('');
  });
  button.addEventListener('click', async () => {
    if (!hint.hidden) { setHint(''); return; }
    if (deferredPrompt) {
      const prompt = deferredPrompt;
      deferredPrompt = null;
      button.disabled = true;
      try {
        await prompt.prompt();
        await prompt.userChoice;
      } catch {
        setHint('Abra o menu do navegador e procure a opção de instalar o aplicativo.');
      } finally { button.disabled = false; }
      return;
    }
    const ios = /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    setHint(ios
      ? 'No Safari, toque em Compartilhar e em Adicionar à Tela de Início.'
      : 'No Chrome ou Edge, abra o menu do navegador e escolha Instalar aplicativo ou Adicionar à tela inicial. Se a opção não aparecer, aguarde o carregamento e tente novamente.');
  });
  if (isSupported && 'serviceWorker' in navigator) {
    // Não reiniciar o jogo durante uma partida. Atualizações entram em vigor ao fechar as abas.
    const register = () => navigator.serviceWorker.register('./sw.js', {scope: './'}).catch(err => {
      console.warn('PV Game: instalação PWA indisponível.', err);
    });
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, {once:true});
  }
})();
