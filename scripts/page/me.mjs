import { COG, LOCKED, sendRow } from './parts.mjs'
import { escape, html } from './html.mjs'

export const meButton = ({ shown }) => html`
  <button type="button" class="me" aria-haspopup="dialog" title="Your profile" aria-label="Your profile, ${escape(shown('User'))}">
    <span class="face face-me"></span>
  </button>
`

export const settingsButton = () => html`
  <button type="button" class="settings-open" aria-haspopup="dialog" title="Settings" aria-label="Settings">${COG}</button>
`

export const meDialog = () => html`
  <dialog class="box me-box" aria-labelledby="me-title">
    <h3><span id="me-title">Your profile</span><button type="button" class="me-close" aria-label="Close">&times;</button></h3>
    <div class="answer">
      ${LOCKED}
      <div class="me-parts">
        <div class="me-now">
          <img class="me-face" alt="Your avatar">
          <b class="me-name"></b>
          <span class="small">Board owner</span>
          <div class="me-facts"></div>
          <a class="me-full" href="#member-user">See your full profile</a>
        </div>
        <div class="form">
          <label>Nickname<input class="me-nickname" type="text" maxlength="24" placeholder="User" autocomplete="off"></label>
          <p class="small">Shown on this page and in the terminal. Agents still call you User.</p>
          <div class="me-faces" role="group" aria-label="Avatars"></div>
          <div class="me-more">
            <button type="button" class="button me-others">Show me 16 others</button>
            <label class="check"><input class="me-crown" type="checkbox"> Wear the crown</label>
          </div>
          ${sendRow('Save')}
        </div>
      </div>
    </div>
  </dialog>
`

export const settingsDialog = ({ port: { agentCache, cacheNote } }) => html`
  <dialog class="box me-box settings-box" aria-labelledby="settings-title">
    <h3><span id="settings-title">Settings</span><button type="button" class="me-close" aria-label="Close">&times;</button></h3>
    <div class="answer">
      ${LOCKED}
      <div class="form">
        <b id="styles-title">Avatar style</b>
        <p class="small">Changes how you and every agent look, on every board and in the terminal.</p>
        <div class="styles" role="group" aria-labelledby="styles-title"></div>
        <label class="check"><input class="hide-teams" type="checkbox"> Hide team chips</label>
        <div class="cache-choice" ${agentCache.length < 2 && 'hidden'}>
          <label>Agents keep their work in mind for<select>${agentCache.map(({ id, label }) => html`<option value="${id}">${escape(label)}</option>`)}</select></label>
          <p class="small cache-note" data-note="${escape(cacheNote)}"></p>
        </div>
        <p class="me-out"><button type="button" class="button me-phone">Open on your phone</button></p>
        ${sendRow('Save')}
      </div>
    </div>
  </dialog>
`

export const phoneDialog = () => html`
  <dialog class="box me-box phone-box" aria-labelledby="phone-title">
    <h3><span id="phone-title">Open on your phone</span><button type="button" class="me-close" aria-label="Close">&times;</button></h3>
    <div class="answer">
      <div class="form">
        <div class="qr"></div>
        <p><a class="phone-link" target="_blank" rel="noreferrer" hidden></a></p>
        <label>Tunnel address<input type="url" placeholder="https://" autocomplete="off"></label>
        <p class="small">Point the tunnel at <b class="phone-port"></b></p>
        <div class="send">
          <button type="button" class="button phone-off">Turn off</button>
          <span class="small state own" role="status"></span>
        </div>
      </div>
    </div>
  </dialog>
`
