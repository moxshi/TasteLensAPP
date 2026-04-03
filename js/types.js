/**
 * JSDoc shapes for editor hints only (no build step).
 * @typedef {Object} EatEntry
 * @property {string} id
 * @property {string} dish
 * @property {number} rating 1-5
 * @property {string[]} tags
 * @property {string} date ISO date
 * @property {string} [source] 'menu' | 'manual'
 *
 * @typedef {Object} MenuHistoryItem
 * @property {string} id
 * @property {string} inputText
 * @property {Object} constraints
 * @property {Object} result
 * @property {string} savedAt
 *
 * @typedef {Object} AppState
 * @property {number} version
 * @property {Object[]} menuCorrections
 * @property {MenuHistoryItem[]} menuHistory
 * @property {EatEntry[]} eats
 * @property {Object} profile
 * @property {Record<string, number>} profile.tagLikes
 * @property {Record<string, number>} profile.tagAvoids
 * @property {{ tag: string, at: string }[]} profile.recentDiscoveries
 * @property {Object} journalMeta
 * @property {string} journalMeta.lastWeekKey
 * @property {string} journalMeta.userReflection
 * @property {string} matchGoal
 */

export {};
