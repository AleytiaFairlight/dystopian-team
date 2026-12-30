import { alertsView } from './page/alerts.mjs'
import { attachmentsView } from './page/attachments.mjs'
import { forumOf } from './page/forum.mjs'
import { categoryForm, replyForm, staffForms, threadForm } from './page/forms.mjs'
import { layout, searchResults } from './page/layout.mjs'
import { memoryParts, memoryView, mindForm } from './page/memory.mjs'
import { peopleParts } from './page/people.mjs'
import { profileViews } from './page/profiles.mjs'
import { questionParts } from './page/questions.mjs'
import { settingsViews } from './page/settings.mjs'
import { membersView, teamParts, teamsView } from './page/teams.mjs'
import { textParts } from './page/text.mjs'
import { threadsView } from './page/threadlist.mjs'
import { forumViews, placesIn, threadParts, topicViews } from './page/threads.mjs'

const PARTS = [peopleParts, textParts, questionParts, threadParts, teamParts, memoryParts]

const liveViews = forum => [
  alertsView(forum),
  threadForm(forum),
  categoryForm(forum),
  ...staffForms(forum),
  memoryView(forum),
  mindForm(),
  ...settingsViews(forum),
]

export function pageOf(given) {
  const start = { ...forumOf(given), places: placesIn(given) }
  const forum = PARTS.reduce((all, partsOf) => ({ ...all, ...partsOf(all) }), start)
  const isLive = !!forum.download

  const views = [
    ...forumViews(forum),
    threadsView(forum),
    membersView(forum),
    teamsView(forum),
    attachmentsView(forum),
    ...(isLive ? liveViews(forum) : []),
    searchResults(),
    ...profileViews(forum),
    ...topicViews(forum),
  ]

  return layout(forum, { views, answer: isLive ? replyForm() : '' })
}
