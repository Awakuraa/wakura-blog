// All sound is synthesized here. No microphone or remote streams.
const button = document.querySelector('#listen');
const mixer = document.querySelector('.mix');
const status = document.querySelector('#sound-status');
let audio;
function stop() {
  const previous = audio;
  audio = null;
  if (previous) previous.close().catch(() => {});
  button.textContent = 'Listen →';
  mixer.hidden = true;
  status.textContent = '';
  for (const slider of mixer.querySelectorAll('input')) slider.oninput = null;
}
async function start() {
  const ctx = audio = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  const channel = (id, level) => {
    const slider = document.getElementById(id);
    const out = ctx.createGain();
    out.connect(master);
    out.gain.value = level * slider.value / 100;
    slider.oninput = () => out.gain.setTargetAtTime(level * slider.value / 100, ctx.currentTime, .06);
    return out;
  };
  const hum = channel('hum', .06);
  const fan = channel('navi', .025);
  const rain = channel('rain', .19);
  for (const [frequency, output] of [[100,hum],[100.35,hum],[150,hum],[300,fan],[449.6,fan],[600.7,fan]]) {
    const wave = ctx.createOscillator();
    wave.frequency.value = frequency;
    wave.connect(output);
    wave.start();
  }
  const hiss = ctx.createBufferSource();
  const buffer = ctx.createBuffer(2, ctx.sampleRate * 4, ctx.sampleRate);
  for (let ear = 0; ear < 2; ear++) {
    const samples = buffer.getChannelData(ear);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  hiss.buffer = buffer;
  hiss.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1650;
  hiss.connect(filter).connect(rain);
  hiss.start();
  button.textContent = 'Stop ■';
  await ctx.resume();
  if (ctx !== audio) return;
  master.gain.setTargetAtTime(.62, ctx.currentTime, .32);
  mixer.hidden = false;
  status.textContent = 'On air · stereo';
}
if (window.AudioContext) {
  button.hidden = false;
  button.onclick = () => {
    if (audio) stop();
    else start().catch(() => { stop(); status.textContent = 'Audio unavailable. Try again.'; });
  };
} else status.textContent = 'Audio unavailable in this browser.';
window.addEventListener('pagehide', stop);
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
