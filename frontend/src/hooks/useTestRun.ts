import { runTest } from '../api/client'
import type { RunRequest } from '../api/types'
import { useManualRun } from './useManualRun'

/** Runs the test for the current request (null while an input is invalid). */
export function useTestRun(request: RunRequest | null) {
  return useManualRun(request, runTest)
}
