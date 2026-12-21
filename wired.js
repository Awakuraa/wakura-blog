'use strict';

const $ = selector => document.querySelector(selector);
function search() {
  const panel = document.createElement('dialog');
  if (!panel.showModal) return;
  panel.setAttribute('aria-label', 'Search the Wired');
  panel.innerHTML = `<form method="dialog">
    <input type="search" autofocus placeholder="Search pages and writeups" aria-label="Search">
    <button value="close">Close</button></form>
    <div class="results"></div><small role="status"></small>`;
  document.body.append(panel);
  const trigger = document.createElement('button');
  trigger.textContent = 'Search /';
  trigger.setAttribute('aria-haspopup', 'dialog');
  $('header nav').append(trigger);
  const field = panel.querySelector('input');
  const pages = [
    ['Home','index.html'], ['CTF writeups','ctf-list.html'],
    ['BillingV2 · TryHackMe / Easy Linux','ctf1.html'],
    ['About Wakura','about.html'], ['Hardware','hardware.html'],
    ['/etc · Directory','dir.html'], ['Wired Login · Memory · Local notebook','login.html'],
    ['The Void · Radio','make%20me%20sad.html'], ['Help','help.html'],
    ['13 layers · Index','layers.html'], ['NAVI · Listening room','landscape.html'],
    ['Hidden signal · Puzzle','signal.html'],
    ['Privacy','privacy.html']
  ];
  const results = panel.querySelector('.results');
  function filter() {
    const words = field.value.toLowerCase().trim().split(/\s+/);
    results.replaceChildren();
    for (const [title, href] of pages) {
      if (!words.every(word => title.toLowerCase().includes(word))) continue;
      const link = document.createElement('a');
      link.href = href;
      link.textContent = title;
      results.append(link);
    }
    panel.querySelector('small').textContent = results.childElementCount ?
      results.childElementCount + ' found' : 'No signal. Try another word.';
  }
  trigger.onclick = () => {
    field.value = '';
    filter();
    panel.showModal();
    field.focus();
  };
  field.oninput = filter;
  field.onkeydown = event => {
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      results.firstElementChild?.click();
    }
  };
  document.addEventListener('keydown', event => {
    if (event.key !== '/' || event.ctrlKey || event.altKey || event.metaKey ||
        panel.open || event.target.matches('input, textarea, select, [contenteditable]')) return;
    event.preventDefault();
    trigger.click();
  });
}

function background(video) {
  const button = $('#motion');
  button.hidden = false;
  function reset() {
    video.pause();
    video.hidden = true;
    document.body.classList.remove('night');
    button.textContent = 'Enter the Wired';
  }
  video.onerror = () => {
    reset();
    button.textContent = 'Video unavailable';
    button.disabled = true;
  };
  button.onclick = () => {
    if (!video.hidden) return reset();
    video.hidden = false;
    document.body.classList.add('night');
    button.textContent = 'Pause / Disconnect';
    video.play().catch(() => { if (!video.error) reset(); });
  };
  window.addEventListener('pagehide', reset);
}

function radio(dial) {
  const channels = [
    [892, 'The streetlights came on before the sun went down.'],
    [960, 'I heard your footsteps in an empty chat room.'],
    [1013, 'Somewhere, an old monitor is still warm.'],
    [1066, 'You remembered. That was enough.']
  ];
  const button = $('#sound');
  let context, tone, gain;
  function tune() {
    const value = Number(dial.value);
    const text = (value / 10).toFixed(1) + ' MHz';
    $('output').textContent = text;
    dial.setAttribute('aria-valuetext', text);
    const signal = channels.find(([freq]) => Math.abs(freq - value) <= 3);
    const message = signal ? signal[1] : '… static …';
    if ($('#message').textContent !== message) $('#message').textContent = message;
    if (context) {
      tone.frequency.setTargetAtTime(90 + (value - 880) / 2, context.currentTime, .05);
      gain.gain.setTargetAtTime(signal ? .045 : .009, context.currentTime, .05);
    }
  }
  $('.radio').hidden = false;
  dial.oninput = tune;
  tune();
  if (!window.AudioContext) return;
  button.hidden = false;
  function stop() {
    if (context) context.close().catch(() => {});
    context = null;
    button.textContent = 'Listen';
  }
  button.onclick = async () => {
    if (context) return stop();
    try {
      context = new AudioContext();
      tone = context.createOscillator();
      gain = context.createGain();
      gain.gain.value = 0;
      tone.connect(gain).connect(context.destination);
      tune();
      tone.start();
      button.textContent = 'Mute';
      await context.resume();
    } catch { stop(); button.hidden = true; }
  };
  window.addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
}

search();
if ($('video')) background($('video'));
if ($('#dial')) radio($('#dial'));
