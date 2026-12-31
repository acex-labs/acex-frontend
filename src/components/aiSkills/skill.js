// What the skill pages share: the Agent Skills standard's limits, and who has a skill.

export const NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/
export const NAME_MAX = 64
export const DESCRIPTION_MAX = 1024

export const nameValid = (name) => name.length <= NAME_MAX && NAME_PATTERN.test(name)

export const NAME_HINT = 'Lowercase letters, digits and single hyphens, such as uplink-check.'
export const DESCRIPTION_HINT = 'What the skill does and when to use it. It is all an AI sees until it loads the skill, so say when it applies.'
export const ALL_AI_HINT = 'Every agent, the assistant and the analysis of a configuration change, also agents added later.'

