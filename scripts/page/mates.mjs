import { FACE_PARTS } from '../faces.mjs'
import { escape, html } from './html.mjs'
import { LOCKED, sendRow } from './parts.mjs'
import { workFields } from './forms.mjs'

const LABELS = {
  hair: 'Hair',
  beard: 'Beard',
  clothes: 'Clothes',
  mouth: 'Mouth',
  brows: 'Eyebrows',
}
const TABS = ['Job', 'Personality', 'Avatar']

const tints = (part, label, colors) => html`
  <fieldset class="tints">
    <legend>${label}</legend>
    ${colors.map(
      ([value, color]) =>
        html`<label title="${escape(value)}"><input type="radio" name="mate-${part}" data-part="${part}" value="${escape(value)}" aria-label="${escape(value)}"><i style="background:${color}"></i></label>`,
    )}
  </fieldset>
`

const partSelect = ([part, label]) => html`
  <label>
    ${label}
    <select data-part="${part}">
      ${FACE_PARTS[part].map(one => html`<option value="${one ?? ''}">${one ?? 'none'}</option>`)}
    </select>
  </label>
`

const avatarFields = () => html`
  <div class="fields">
    <label>
      Gender
      <select data-field="gender">
        <option value="female">Female</option>
        <option value="male">Male</option>
        <option value="neutral">Neutral</option>
      </select>
    </label>
    ${Object.entries(LABELS).map(partSelect)}
  </div>
  ${tints(
    'skin',
    'Skin',
    FACE_PARTS.skin.map((color, index) => [String(index), color]),
  )}
  ${tints('hairColor', 'Hair colour', Object.entries(FACE_PARTS.hairColor))}
  <label class="eyes">Eyes<input type="color" data-part="eyes"></label>
  <fieldset class="extras">
    <legend>Extras</legend>
    ${FACE_PARTS.extras.map(
      one =>
        html`<label class="check"><input type="checkbox" data-part="extras" value="${one}"> ${one}</label>`,
    )}
  </fieldset>
  <p class="small">What you see of these depends on the avatar style in your settings.</p>
`

const characterFields = () => html`
  <label>Nickname<input data-field="nickname" type="text" maxlength="24" autocomplete="off"></label>
  <p class="small">Shown on this page and in the terminal. Agents keep using the real name.</p>
  <label>
    Personality
    <textarea data-field="character" maxlength="600" rows="6" placeholder="How they talk and what they are like. You can leave this empty"></textarea>
  </label>
`

const jobTab = ({ levels, efforts }) => html`
  <label class="which">Team<select data-field="team"></select></label>
  <p class="small mate-moving" hidden>They take their memory and skills with them. Their reports stay, with their old lead.</p>
  ${workFields('mate', levels, efforts)}
`

export const mateDialog = given => html`
  <dialog class="box me-box mate-box" aria-labelledby="mate-title">
    <h3><span id="mate-title">Edit profile</span><button type="button" class="me-close" aria-label="Close">&times;</button></h3>
    <div class="answer">
      ${LOCKED}
      <div class="me-parts">
        <div class="me-now">
          <img class="me-face" alt="">
          <b class="me-name"></b>
          <span class="small mate-role"></span>
          <div class="mate-face-tools">
            <button type="button" class="button mate-shuffle">Shuffle</button>
            <button type="button" class="button mate-undo" hidden>Put it back</button>
          </div>
        </div>
        <div class="form">
          <div class="mate-tabs" role="group" aria-label="Parts of the profile">
            ${TABS.map(one => html`<button type="button" class="button" data-tab="${one}">${one}</button>`)}
          </div>
          <div data-pane-of="Job">${jobTab(given)}</div>
          <div data-pane-of="Personality" hidden>${characterFields()}</div>
          <div data-pane-of="Avatar" hidden>${avatarFields()}</div>
          <div class="mate-send">
            ${sendRow('Save')}
            <button type="button" class="button mate-cancel">Cancel</button>
          </div>
        </div>
      </div>
    </div>
  </dialog>
`

export const backDialog = () => html`
  <dialog class="box me-box back-box" aria-labelledby="back-title">
    <h3><span id="back-title">Bring back</span><button type="button" class="me-close" aria-label="Close">&times;</button></h3>
    <div class="answer">
      <div class="form">
        <label class="check"><input type="radio" name="back" value=""> As they were</label>
        <p class="small back-was"></p>
        <label class="check"><input type="radio" name="back" value="yes"> Under somebody else</label>
        <div class="back-new" hidden>
          <label class="which">Team<select data-field="team"></select></label>
          <label>Reports to<select data-field="reportsTo"></select></label>
        </div>
        ${sendRow('Bring back')}
      </div>
    </div>
  </dialog>
`
