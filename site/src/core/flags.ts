/**
 * Switches from the environment (see CLAUDE.md). They are read on every call rather than at build
 * time, so flipping one in Dokploy only needs a restart, not a rebuild.
 */
export const isTrue = (value: string | undefined) => value?.trim().toLowerCase() === 'true'

/** Forces the coming soon page on, whatever its switch says (src/core/coming-soon/active.ts). */
export const isComingSoon = () => isTrue(process.env.COMING_SOON)

/** Keep search engines out and analytics off (staging). */
export const isNoindex = () => isTrue(process.env.NOINDEX)
