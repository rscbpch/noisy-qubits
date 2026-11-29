// Checks and draws the user's own circuit. The text is only parsed in Python, so
// the website and the notebooks always agree.
import { validateCircuit } from '../api/client'
import type { ValidateRequest, ValidateResponse } from '../api/types'
import { useDebouncedRequest, type RequestState } from './useDebouncedRequest'

const send = (input: string) => validateCircuit(JSON.parse(input) as ValidateRequest)

export function useCircuitPreview(request: ValidateRequest | null): RequestState<ValidateResponse> {
  return useDebouncedRequest(request && JSON.stringify(request), send)
}
