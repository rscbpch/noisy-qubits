// Saving and reading .qasm files in the browser.

/** Same limit as MAX_BYTES in qasm_io.py. */
export const MAX_QASM_BYTES = 100 * 1024

export function downloadText(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  // Give the browser time to start the download before the address goes away.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function readQasmFile(file: File): Promise<string> {
  if (!file.name.toLowerCase().endsWith('.qasm')) throw new Error('Choose a file ending in .qasm.')
  // Checked before reading, so a huge file is never loaded into the page.
  if (file.size > MAX_QASM_BYTES) throw new Error('The file is larger than 100 KB.')
  return file.text()
}
