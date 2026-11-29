import { exportQasm } from '../api/client'
import type { AlgorithmParams, QasmResponse } from '../api/types'
import { useDebouncedRequest, type RequestState } from './useDebouncedRequest'

const send = (input: string) => exportQasm(JSON.parse(input) as AlgorithmParams)

/** The QASM of the chosen algorithm (params is null while an input is invalid). */
export function useQasmExport(params: AlgorithmParams | null): RequestState<QasmResponse> {
  return useDebouncedRequest(params && JSON.stringify(params), send)
}
