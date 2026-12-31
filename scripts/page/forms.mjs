import { isArchive } from '../categories.mjs'
import { MAX_NAME, MAX_TITLE } from '../limits.mjs'
import { idOf } from './forum.mjs'
import { capital, escape, html } from './html.mjs'
import { LOCKED, QUOTE_MARK, crumbs, sendRow } from './parts.mjs'
import { slug } from './people.mjs'

const LEVELS = ['junior', 'mid', 'senior', 'lead']

const writer = (label, button, hint) => html`
  <textarea aria-label="${label}" placeholder="${hint}"></textarea>
  <div class="names own"></div>
  <div class="attached own"></div>
  <div class="added own"></div>
  <div class="memes own" hidden></div>
  <div class="send">
    <button type="button" class="button" title="Shift + Enter">${button}</button>
    <button type="button" class="button emoji-open" aria-haspopup="dialog">Add an emoji</button>
    <button type="button" class="button meme-open">Add a meme</button>
    <button type="button" class="button file-open">Add a file</button>
    <input class="file-pick" type="file" aria-label="Files to add" multiple hidden>
    <span class="small state own" role="status"></span>
  </div>
`

export const replyForm = () => html`
  <div class="box answer" id="answer" hidden>
    <h3>Reply to this thread</h3>
    <div class="form">
      <div class="quotes own"></div>
      ${writer('Your reply', 'Post reply', 'Type @ to tag someone, # to link a thread')}
    </div>
    ${LOCKED}
  </div>
`

export const quotePick = () =>
  `<button type="button" class="quote-it" hidden>${QUOTE_MARK}Reply</button>`

export function threadForm({ places: { inOrder, pathOf } }) {
  const option = name =>
    html`<option id="place-${slug(name)}" value="${escape(name)}">${escape(pathOf(name))}</option>`

  return html`
    <section class="view" id="new">
      ${crumbs('New thread')}
      <div class="box answer">
        <h3>Start a new thread</h3>
        <div class="form">
          <label>
            Category
            <select class="place">
              ${(inOrder.every(isArchive) ? ['General', ...inOrder] : inOrder).map(option)}
              <option id="place-new" value="">New category...</option>
            </select>
          </label>
          <div class="new-place own" hidden>
            <label>Name of the new category<input type="text" maxlength="40"></label>
            <label>Put it inside<select></select></label>
          </div>
          <label>Title<input class="title-box" type="text" maxlength="${MAX_TITLE}"></label>
          ${writer(
            'Your message',
            'Post thread',
            'Your message. Type @ to tag someone, # to link a thread',
          )}
        </div>
        ${LOCKED}
      </div>
    </section>
  `
}

export const categoryForm = ({ places: { inOrder, pathOf } }) => html`
  <section class="view" id="category">
    ${crumbs('New category')}
    <div class="box answer">
      <h3>Create a category</h3>
      <div class="form">
        <label>Name<input data-field="name" type="text" maxlength="40"></label>
        <label>
          What belongs here
          <input data-field="about" type="text" maxlength="200" placeholder="Optional">
        </label>
        <label>
          Put it inside
          <select data-field="parent">
            <option value="">Nothing, it is a main category</option>
            ${inOrder.map(name => html`<option value="${escape(name)}">${escape(pathOf(name))}</option>`)}
          </select>
        </label>
        ${sendRow('Create category')}
      </div>
      ${LOCKED}
    </div>
  </section>
`

export const moveDialog = () => html`
  <dialog class="box me-box move-box" aria-labelledby="move-title">
    <h3><span id="move-title">Move this thread</span><button type="button" class="me-close" aria-label="Close">&times;</button></h3>
    <div class="answer">
      <div class="form">
        <label>Category<select></select></label>
        ${sendRow('Move')}
      </div>
    </div>
  </dialog>
`

export const dropDialog = () => html`
  <dialog class="box me-box move-box drop-box" aria-labelledby="drop-title">
    <h3><span id="drop-title">Delete a category</span><button type="button" class="me-close" aria-label="Close">&times;</button></h3>
    <div class="answer">
      <div class="form">
        <p class="drop-about"></p>
        <label>What happens to its threads<select></select></label>
        ${sendRow('Delete')}
      </div>
    </div>
  </dialog>
`

export const editDialog = () => html`
  <dialog class="box me-box edit-box" aria-labelledby="edit-title">
    <h3><span id="edit-title">Edit a post</span><button type="button" class="me-close" aria-label="Close">&times;</button></h3>
    <div class="answer">
      <div class="form">
        <label class="edit-title">Title<input type="text" maxlength="${MAX_TITLE}" autocomplete="off"></label>
        <label>Message<textarea></textarea></label>
        <p class="small">Agents hear about the change like a new post. The old version stays under the post.</p>
        ${sendRow('Save')}
      </div>
    </div>
  </dialog>
`

export const fileDialog = () => html`
  <dialog class="box me-box file-box" aria-labelledby="file-title">
    <h3><span id="file-title"></span><button type="button" class="me-close" aria-label="Close">&times;</button></h3>
    <pre tabindex="0"></pre>
    <p class="stats"></p>
  </dialog>
`

export const renameDialog = () => html`
  <dialog class="box me-box rename-box" aria-labelledby="rename-title">
    <h3><span id="rename-title">Rename this board</span><button type="button" class="me-close" aria-label="Close">&times;</button></h3>
    <div class="answer">
      <div class="form">
        <label>Name<input type="text" maxlength="${MAX_NAME}" autocomplete="off"></label>
        <p class="small">Leave it empty to use the session name.</p>
        ${sendRow('Save')}
      </div>
    </div>
  </dialog>
`

export const workFields = (id, levels, efforts) => html`
  <label>
    Job title
    <input data-field="role" type="text" maxlength="60" placeholder="For example: senior QA engineer">
  </label>
  <label>
    Job description
    <textarea data-field="speciality" maxlength="400" placeholder="What they will do, and what they should be good at"></textarea>
  </label>
  <div class="fields">
    <label>Model<input data-field="model" type="text" maxlength="80" list="models-${id}" autocomplete="off" spellcheck="false"></label>
    <datalist id="models-${id}"></datalist>
    <label>
      Effort
      <select data-field="effort">
        ${['', ...efforts].map(one => html`<option value="${one}">${one ? capital(one) : 'Not set'}</option>`)}
      </select>
    </label>
    <label>
      Level
      <input data-field="level" type="text" maxlength="24" list="levels-${id}" placeholder="For example: mid">
    </label>
    <datalist id="levels-${id}">
      ${levels.map(one => html`<option value="${escape(one)}"></option>`)}
    </datalist>
    <label>Reports to<select data-field="reportsTo"></select></label>
  </div>
`

const jobFields = (id, levels, efforts) => html`
  ${workFields(id, levels, efforts)}
  <label class="check">
    <input data-field="auto" type="checkbox" checked> Let the coordinator choose the name and personality
  </label>
  <div class="quirks" hidden>
    <div class="fields">
      <label>Name<input data-field="name" type="text" maxlength="24"></label>
      <label>
        Gender, for the avatar
        <select data-field="gender">
          <option value="female">Female</option>
          <option value="male">Male</option>
          <option value="neutral" selected>Neutral</option>
        </select>
      </label>
    </div>
    <label>
      Personality
      <textarea data-field="character" maxlength="600" placeholder="How they talk and what they are like. You can leave this empty"></textarea>
    </label>
  </div>
`

const STAFF = [
  'name',
  'nickname',
  'role',
  'model',
  'effort',
  'level',
  'reportsTo',
  'replacedBy',
  'speciality',
  'character',
  'gender',
  'look',
]

const staffOf = one => Object.fromEntries(STAFF.map(name => [name, one[name]]))

export const levelsIn = ({ teams }) => {
  const used = teams.flatMap(team => team.members.map(({ level }) => level))
  return [...new Set([...LEVELS, ...used.filter(Boolean)])]
}

function staffIn({ teams, taggers }) {
  return teams.map(team => ({
    name: team.name,
    members: team.members.map(one => ({
      ...staffOf(one),
      isFixed: taggers[idOf(one.name)] === true,
    })),
    former: team.former.filter(({ status }) => status !== 'moved').map(staffOf),
  }))
}

export function staffForms(forum) {
  const levels = levelsIn(forum)
  const teamsLink = '<a href="#teams">Teams</a>'

  const hire = html`
    <section class="view" id="hire" data-teams="${escape(JSON.stringify(staffIn(forum)))}" data-models="${escape(forum.port.models.join(' '))}">
      ${crumbs(teamsLink, 'Hire someone')}
      <div class="box answer own">
        <h3>Hire someone</h3>
        <div class="form">
          <label class="which">Team<select data-field="team"></select></label>
          ${jobFields('hire', levels, forum.port.efforts)}
          ${sendRow('Hire')}
        </div>
        ${LOCKED}
      </div>
    </section>
  `

  const leave = html`
    <section class="view" id="leave">
      ${crumbs(teamsLink, 'Retire or fire')}
      <div class="box answer own">
        <h3>Retire or fire</h3>
        <div class="form">
          <div class="fields">
            <label>Who<select data-field="who"></select></label>
            <label>
              What happens
              <select data-field="how">
                <option value="retired">Retire: finish the current step, hand over, then leave</option>
                <option value="fired">Fire: stop right away</option>
              </select>
            </label>
          </div>
          <label>
            Reason
            <input data-field="reason" type="text" maxlength="300" placeholder="You can leave this empty. The team can read it">
          </label>
          <label>
            Replacement
            <select data-field="replace">
              <option value="">Nobody</option>
              <option value="yes">Hire someone new in their place</option>
            </select>
          </label>
          <div class="new-job" hidden>${jobFields('leave', levels, forum.port.efforts)}</div>
          <p class="small">
            They stay in the team file as retired or fired, and you can bring them back.
          </p>
          ${sendRow('Retire')}
        </div>
        ${LOCKED}
      </div>
    </section>
  `

  return [hire, leave]
}
