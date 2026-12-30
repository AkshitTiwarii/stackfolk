// Shared emoji library, curated builder stickers, built-in animated reaction cards, and helpers.

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '🎉', '🔥', '🚀']

// Exact match with backend/api/discussion.go reactionEmoji allowlist.
export const REACTION_EMOJI = [
  '👍', '❤️', '😂', '🎉', '🔥', '👀', '🚀', '💡',
  '✨', '🙌', '💯', '🤔', '😅', '🥲', '😎', '🤝',
  '🙏', '🧠', '⚡', '🐛', '🎯', '🏆', '🛠️', '☕',
  '👏', '💪', '✅', '❌', '⏳', '😭', '🤯', '🥳',
  '🤩', '🫡', '🫶', '💀', '🤡', '👻', '💻', '📦',
  '🔗', '📌', '🔒', '🔓', '📣', '🎵', '🎨', '🌱',
  '🌟', '⭐', '💎', '🍀', '🌈', '☀️', '❄️', '🌙',
  '👎', '😮', '😢', '😡', '🧪', '🤭', '🤖', '🕹️',
]

export const EMOJI_KEYWORDS = {
  '👍': 'thumbs up yes good approve ok like',
  '👎': 'thumbs down no bad dislike',
  '❤️': 'heart love red like',
  '😂': 'laugh joy tears funny lol',
  '🎉': 'party celebrate confetti tada hooray',
  '🔥': 'fire lit hot flame streak',
  '👀': 'eyes look watching peeking',
  '🚀': 'rocket launch ship deploy fast',
  '💡': 'idea bulb tip light',
  '✨': 'sparkles stars magic shine clean',
  '🙌': 'hands raise celebrate praise',
  '💯': 'hundred 100 perfect score',
  '🤔': 'think hmm wonder question',
  '😅': 'sweat nervous relief haha',
  '🥲': 'smile tear bittersweet',
  '😎': 'cool sunglasses chill',
  '🤝': 'handshake deal agree collab',
  '🙏': 'thanks please pray appreciate',
  '🧠': 'brain smart genius big',
  '⚡': 'lightning fast zap power',
  '🐛': 'bug debug error insect',
  '🎯': 'target bullseye goal hit',
  '🏆': 'trophy win award champion',
  '🛠️': 'tools build fix wrench',
  '☕': 'coffee chai tea caffeine morning',
  '👏': 'clap applause bravo',
  '💪': 'muscle strong flex',
  '✅': 'check done yes pass',
  '❌': 'cross x no fail wrong',
  '⏳': 'hourglass wait loading time',
  '😭': 'cry sob sad loud',
  '🤯': 'mind blown explode wow',
  '🥳': 'party face birthday celebrate',
  '🤩': 'star eyes amazed wow',
  '🫡': 'salute respect yes sir',
  '🫶': 'heart hands love care',
  '💀': 'skull dead rip lol',
  '🤡': 'clown joke funny',
  '👻': 'ghost boo spooky',
  '💻': 'laptop computer code dev',
  '📦': 'box package ship release npm',
  '🔗': 'link chain url',
  '📌': 'pin bookmark save',
  '🔒': 'lock private secure',
  '🔓': 'unlock open',
  '📣': 'megaphone announce news',
  '🎵': 'music note song',
  '🎨': 'art palette design ui',
  '🌱': 'seedling grow beginner new',
  '🌟': 'glow star shine',
  '⭐': 'star favorite',
  '💎': 'gem diamond rare',
  '🍀': 'clover luck',
  '🌈': 'rainbow pride color',
  '☀️': 'sun bright day',
  '❄️': 'snow winter frost cold',
  '🌙': 'moon night dark',
  '😮': 'wow surprised omg',
  '😢': 'sad tear',
  '😡': 'angry mad',
  '🧪': 'test lab experiment science',
  '🤭': 'giggle oops shy',
  '🤖': 'robot ai bot',
  '🕹️': 'game joystick retro',
}

export const EMOJI_CATEGORIES = [
  {
    id: 'smileys',
    label: 'Smileys',
    icon: '😀',
    items: ['😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '🙂', '😉', '😊', '😇', '🥰', '😍', '🤩', '😘', '😋', '😛', '😜', '🤪', '🤔', '🫡', '🤫', '🤭', '😶', '😏', '😒', '😌', '😴', '🥳', '😎', '🤓', '🧐', '😮', '😯', '😲', '😳', '🥺', '🥲', '😢', '😭', '😤', '😡', '🤯', '💀', '🤡', '👻', '🤖'],
  },
  {
    id: 'gestures',
    label: 'Hands',
    icon: '👋',
    items: ['👍', '👎', '👋', '🤚', '✋', '👌', '✌️', '🤞', '🫰', '🤟', '🤘', '🤙', '👈', '👉', '👆', '👇', '👏', '🙌', '🫶', '👐', '🤝', '🙏', '💪', '✍️', '👀', '🧠'],
  },
  {
    id: 'builder',
    label: 'Build',
    icon: '🚀',
    items: ['🚀', '💻', '⌨️', '🖥️', '🛠️', '⚙️', '🐛', '🧪', '🔬', '📦', '🧱', '🔌', '📡', '🔋', '⚡', '🔥', '💡', '🎯', '📌', '🔗', '🔒', '🔓', '📊', '📈', '📝', '📂', '🗂️', '🎨', '🕹️', '⏱️', '⏳', '✅', '❌', '⚠️'],
  },
  {
    id: 'celebrate',
    label: 'Vibes',
    icon: '🎉',
    items: ['🎉', '🎊', '✨', '🌟', '⭐', '💫', '🏆', '🥇', '🎖️', '🎯', '💯', '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💖', '💗', '💓', '💞', '🫶', '☕', '🍵', '🍕', '🍜', '🍰', '🥤', '🎵', '🎧'],
  },
  {
    id: 'nature',
    label: 'World',
    icon: '❄️',
    items: ['☀️', '🌤️', '⛅', '🌧️', '⛈️', '❄️', '☃️', '🌙', '🌈', '🌊', '🌱', '🌿', '🍀', '🌲', '🌸', '🌻', '💎', '🪐', '🌍', '🗺️', '📣', '💬', '💭', '🔔', '💤'],
  },
]

export const STICKERS = [
  { id: 'shipped', title: 'Shipped!', tag: 'SHIPPED', emoji: '🚀', sub: 'to prod', tone: 'lime' },
  { id: 'lgtm', title: 'LGTM', tag: 'LGTM', emoji: '✅', sub: 'approved', tone: 'lime' },
  { id: 'gg', title: 'GG WP', tag: 'GG WP', emoji: '🏆', sub: 'well played', tone: 'mono' },
  { id: 'coffee', title: 'Fuel Up', tag: 'CAFFEINE', emoji: '☕', sub: 'in progress', tone: 'amber' },
  { id: 'on-fire', title: 'On Fire', tag: 'ON FIRE', emoji: '🔥', sub: 'streak alive', tone: 'coral' },
  { id: 'bug-fixed', title: 'Bug Squashed', tag: 'FIXED', emoji: '🐛', sub: '0 repro', tone: 'cyan' },
  { id: 'big-brain', title: 'Big Brain', tag: '1000 IQ', emoji: '🧠', sub: 'clean fix', tone: 'violet' },
  { id: 'hundred', title: '100% Facts', tag: '100%', emoji: '💯', sub: 'no cap', tone: 'lime' },
  { id: 'merge-it', title: 'Merge It', tag: 'MERGE', emoji: '📦', sub: 'pr ready', tone: 'mono' },
  { id: 'afk', title: 'AFK', tag: 'AFK', emoji: '🌙', sub: 'brb soon', tone: 'violet' },
  { id: 'pair-up', title: 'Pair Up?', tag: 'PAIR 15M', emoji: '🤝', sub: 'jump in voice', tone: 'cyan' },
  { id: 'vibes', title: 'Good Vibes', tag: 'VIBES', emoji: '✨', sub: 'keep building', tone: 'amber' },
]

export const FX_GIFS = [
  { id: 'fx-rocket', title: 'Launch Sequence', emoji: '🚀', caption: 'SHIP IT', anim: 'launch', tone: 'lime', tags: 'ship launch rocket deploy fast go' },
  { id: 'fx-confetti', title: 'Big Win', emoji: '🎉', caption: 'WOOO!', anim: 'confetti', tone: 'amber', tags: 'party win celebrate yay hooray' },
  { id: 'fx-mind-blown', title: 'Mind Blown', emoji: '🤯', caption: 'WAIT WHAT', anim: 'pulse', tone: 'coral', tags: 'mind blown wow shocked omg' },
  { id: 'fx-coffee-steam', title: 'Deep Work', emoji: '☕', caption: 'LOCKED IN', anim: 'float', tone: 'mono', tags: 'coffee coding focus grind work' },
  { id: 'fx-bug-squashed', title: 'Tests Passing', emoji: '✅', caption: 'ALL GREEN', anim: 'bounce', tone: 'lime', tags: 'test pass bug fixed ci green ok' },
  { id: 'fx-applause', title: 'Applause', emoji: '👏', caption: 'RESPECT', anim: 'clap', tone: 'cyan', tags: 'clap bravo nice congrats gg respect' },
  { id: 'fx-thinking', title: 'Debugging', emoji: '🤔', caption: 'HOLD ON...', anim: 'wobble', tone: 'violet', tags: 'think hmm debug wait loading' },
  { id: 'fx-fire', title: 'Streak Mode', emoji: '🔥', caption: 'CRUSHING IT', anim: 'flame', tone: 'coral', tags: 'fire lit hot streak hype' },
]

const RECENT_KEY = 'stackfolk-recent-emoji'

export function getRecentEmoji() {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
    return Array.isArray(raw) ? raw.filter((x) => typeof x === 'string').slice(0, 12) : []
  } catch {
    return []
  }
}

export function pushRecentEmoji(emoji) {
  try {
    const next = [emoji, ...getRecentEmoji().filter((x) => x !== emoji)].slice(0, 12)
    localStorage.setItem(RECENT_KEY, JSON.stringify(next))
    return next
  } catch {
    return [emoji]
  }
}

export function mediaLabel(media) {
  if (!media) return ''
  return media.kind === 'sticker' ? `Sticker: ${media.title || media.id}` : `GIF: ${media.title || 'reaction'}`
}

export function isAllowedGifUrl(raw) {
  try {
    const u = new URL(raw.trim())
    if (u.protocol !== 'https:' || u.username || u.password) return false
    const host = u.hostname.toLowerCase()
    return [
      'media.giphy.com', 'media0.giphy.com', 'media1.giphy.com', 'media2.giphy.com', 'media3.giphy.com', 'media4.giphy.com', 'i.giphy.com',
      'media.tenor.com', 'c.tenor.com', 'media1.tenor.com',
    ].includes(host)
  } catch {
    return false
  }
}
