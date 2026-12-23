import type { SavedPicture } from '../../components/goal-picture'
import type { FinGoal } from '../../lib/types'

/** Where a financial goal's own picture lives in the API. */
export const financePicture = (g: FinGoal): SavedPicture => ({ image: g.image, imageVersion: g.imageVersion, path: `/api/finance/goals/${g.id}/image` })
