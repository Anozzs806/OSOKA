import { effects, backgrounds, fonts } from '@shared/state'
const range = (k: string, label: string, min: number, max: number) =>
  '<label class="slide">' +
  label +
  '<output id="' +
  k +
  'Out"></output><input type="range" data-pref="' +
  k +
  '" min="' +
  min +
  '" max="' +
  max +
  '"></label>'
const toggle = (k: string, label: string) =>
  '<label class="switch">' + label + '<input type="checkbox" data-pref="' + k + '"></label>'
const tint = (k: string, label: string) =>
  '<label class="swatch">' + label + '<input type="color" data-pref="' + k + '"></label>'
const dropdown = (k: string, values: readonly string[]) =>
  '<select aria-label="' +
  k +
  '" data-pref="' +
  k +
  '">' +
  values.map((x) => '<option>' + x + '</option>').join('') +
  '</select>'
const icon = (path: string) =>
  '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path d="' +
  path +
  '"/></svg>'
export const play = icon('M6 3L21 12 6 21Z')
export const pause = icon('M5 4H10V20H5ZM14 4H19V20H14Z')
const logo =
  '<svg viewBox="0 0 40 40" height="36" width="36"><rect width="40" height="40" rx="11" fill="#88eaca"/><path d="M9 19v5m5-11v15m6-19v14m6-6v11m5-8v4" fill="none" stroke="#10262a" stroke-width="3" stroke-linecap="round"/><circle cx="30" cy="11" r="2.5" fill="#fff0dd"/></svg>'
const line = (path: string) =>
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  path +
  '"/></svg>'
const heart = line('M12 21S2 15 2 8.5A5.4 5.4 0 0 1 12 5.6A5.4 5.4 0 0 1 22 8.5C22 15 12 21 12 21Z')
export const panel = `
<header><button class="brand" data-page="styles" title="Back to preview">${logo}OSOKA</button>
<nav aria-label="Customize OSOKA">
<button data-page="text">Layout</button><button data-page="font">Font</button><button data-page="screen">Screen</button><button data-page="light">Ambient</button>
</nav>
<div class="tools">
<button data-page="player" id="sourceState" title="Player and lyric timing" aria-label="Player and lyric timing">${line('M9 17V5l12-3v12M9 17a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0M21 14a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0')}<i></i></button>
<button data-page="settings" title="Settings" aria-label="Settings">${line('M3 6h4m4 0h10M7 4v4h4V4zM3 17h10m4 0h4M13 15v4h4v-4z')}</button>
</div></header>
<div id="hostError" hidden>Wallpaper could not attach behind your icons. Retrying automatically.</div>
<div id="workspace" data-page="styles">
<div id="browse">
<section id="hero" aria-label="Style preview">
 <canvas class="artwork" aria-hidden="true"></canvas><div id="preview"><div id="scene"></div></div>
 <div class="hero-copy"><small id="category"></small><h1 id="name"></h1><p id="description"></p>
 <div class="row"><button id="apply"></button><button id="pickImage" hidden>Choose image</button><button id="favorite" class="circle" title="Add to favorites" aria-label="Add to favorites">${heart}</button></div></div>
 <div class="sample-controls"><button class="circle" id="demo" aria-label="Play sample">${play}</button><span class="note"></span></div>
 <button id="expand" class="circle" aria-label="Expand preview" title="Expand preview">${line('M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6')}</button>
 <div id="dots" aria-label="Choose a style"></div><div class="pager"><button id="backStyle" class="circle" aria-label="Previous style" title="Previous style">${line('M15 5l-7 7 7 7')}</button><button id="nextStyle" class="circle" aria-label="Next style" title="Next style">${line('M9 5l7 7-7 7')}</button></div>
</section>
<section id="library"><div class="library-head">
<div class="filters"><button id="all" class="chosen">All styles</button><button id="favorites">${heart}Favorites</button></div>
<select id="categoryFilter" aria-label="Filter styles by category"><option value="">All categories</option></select></div>
<div class="styles"></div><p id="empty" hidden>No matching styles. Change the category or add a favorite using the heart.</p></section>
</div>
<aside hidden>
<div id="profileBar"><div><small>Style settings</small><strong id="profileName"></strong></div><button id="resetStyle" title="Restore this style’s defaults">Reset style</button></div>
<section class="page" data-section="text" hidden>
${range('size', 'Text size', 22, 112)}
<div id="vertical">${range('position', 'Vertical position', 10, 90)}</div>
<div id="albumLayout" hidden>
<div class="group-label">Album cover</div>
${range('coverSize', 'Cover size', 55, 125)}
${range('coverX', 'Cover X', 0, 100)}
${range('coverY', 'Cover Y', 0, 100)}
<div class="group-label">Lyrics</div>
${range('lyricX', 'Lyrics X', 0, 100)}
${range('lyricY', 'Lyrics Y', 0, 100)}
${toggle('albumBackdrop', 'Use cover as background')}
<button id="resetAlbum">Reset positions</button>
</div>
</section>
<section class="page" data-section="font" hidden>
<label class="pair">Typeface ${dropdown('font', fonts)}</label>
${tint('ink', 'Text color')}${tint('accent', 'Highlight')}
</section>
<section class="page" data-section="screen" hidden>
${toggle('lyrics', 'Show lyrics')}
${toggle('light', 'Ambient light')}
<label class="pair">Show on ${dropdown('display', [])}</label>
<div class="row"><button id="wallpaper">Wallpaper</button><button id="full">Fullscreen ↗</button></div>
</section>
<section class="page" data-section="light" hidden>
${toggle('light', 'Ambient light')}
<label class="pair">Edge effect ${dropdown('effect', effects)}</label>
${range('cornerRadius', 'Corner radius', 0, 160)}
${toggle('fillCorners', 'Fill corners')}

${range('thickness', 'Edge thickness', 1, 40)}
${range('glow', 'Glow radius', 0, 240)}
${toggle('art', 'Use cover colors')}

<details><summary>Motion and colors</summary>
<label class="pair">Motion ${dropdown('motion', ['Music', 'Drift', 'Still'])}</label>
${range('colorCount', 'Colors', 1, 4)}
${range('balance', 'First color share', 5, 95)}
<div class="chips"></div><div class="pair"><div class="wheel" title="Hue and saturation"><i></i></div><label>Brightness<br><input type="range" id="brightness" min="0" max="100"></label></div>

</details></section>
<section class="page" data-section="settings" hidden>
${toggle('pointer', 'Screen parallax')}
${toggle('particlePointer', 'Particle interaction')}
<div class="row"><button id="importImage">Choose image</button><button id="clearImage" hidden>Remove</button></div>
<p class="image-info">Particle Image · PNG or JPEG up to 10 MB</p>
${toggle('titles', 'Show title between songs')}
<label class="pair">Background ${dropdown('background', backgrounds)}</label>
${range('dim', 'Dimming', 0, 100)}
${tint('backdrop', 'Fallback color')}
<div class="group-label">Application</div>
${toggle('awake', 'Keep screen awake while playing')}
${toggle('login', 'Start with Windows')}
${toggle('lowPower', 'Low power mode')}

<details><summary>Lyric sources</summary>
${toggle('netease', 'Use NetEase for word timing')}
<button id="folder">Open local lyrics folder</button>
<p>LRCLIB is the default. Use Open file in the player to load LRC or Lyricsfile YAML.</p></details>
</section>
<article class="page player" data-section="player" hidden>
 <div class="sync-head"><b id="playerName"></b><span id="syncState"></span></div>
 <div class="track"><div id="cover">${icon('M9 4L21 2V16A4 4 0 1 1 19 12.5V6L11 8V18A4 4 0 1 1 9 14.5Z')}</div>
 <div class="meta"><b id="title">Waiting for music</b><small id="artist">Start playback in a supported app</small></div><small id="playback"></small></div><div class="transport"><div class="row">
 <button id="previous" title="Previous track" aria-label="Previous track">${icon('M4 4H7V20H4ZM20 4L8 12 20 20Z')}</button>
 <button id="play" title="Play" aria-label="Play">${play}</button>
 <button id="next" title="Next track" aria-label="Next track">${icon('M17 4H20V20H17ZM4 4L16 12 4 20Z')}</button></div>
 <div class="row progress"><span id="elapsed">0:00</span><input type="range" id="seek" min="0" step="100" value="0" aria-label="Seek"><span id="duration">0:00</span></div>
 </div><div class="device"><label class="row volume" title="System volume">${line('M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14')}<input type="range" id="volume" aria-label="System volume" min="0" max="100"><output id="volumeOut">—</output></label>

 <label class="pair">Source ${dropdown('source', [])}</label></div>
<div id="syncChecks"><div id="sessionInfo"></div><div id="artInfo"></div><div id="lyricInfo"></div></div><div id="status" role="status"></div>
<div class="timing"><button id="earlier" title="Show lyrics 0.1 seconds earlier">−0.1</button><button id="resetTiming" title="Reset timing"><strong id="timing"></strong><small>Lyric timing</small></button><button id="later" title="Show lyrics 0.1 seconds later">+0.1</button></div>
<div class="row"><button id="search">Find lyrics</button><button id="open">Open file</button></div></article>
</aside></div>
<dialog><form><h2>Find timed lyrics</h2><p>Override the automatic match for this track on LRCLIB.</p><label>Artist<input id="artistQuery" type="text" maxlength="240"></label><label>Track title<input id="titleQuery" required type="text" maxlength="240"></label><div class="actions"><button type="button" id="cancel">Cancel</button><button class="chosen" type="submit">Search</button></div></form></dialog>`
