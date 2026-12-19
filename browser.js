export const workerURL = new URL('./dist/worker-BIR_Y_e8.js', import.meta.url).href

export class EngineError extends Error {
  constructor(message, code, options) {
    super(message, options)
    this.name = 'EngineError'
    this.code = code
  }
}

export async function buildForms(source, {
  signal, programs, seed, scene, sceneHash, all = false
} = {}) {
  signal?.throwIfAborted()
  let worker
  try {
    worker = new Worker(workerURL, { type: 'module' })
  } catch (cause) {
    throw new EngineError('Could not start the WNE geometry worker', 'runtime', { cause })
  }

  let timer
  let onAbort
  try {
    return await new Promise((resolve, reject) => {
      onAbort = () => reject(signal.reason)
      signal?.addEventListener('abort', onAbort, { once: true })
      timer = setTimeout(() => reject(new EngineError('WNE geometry build timed out', 'timeout')), 12_000)
      worker.onmessage = ({ data }) => {
        if (data.error) {
          reject(new EngineError(data.error, data.code === 'input' ? 'input' : 'runtime'))
          return
        }
        if (!Array.isArray(data.parts)) {
          reject(new EngineError('Unexpected WNE geometry response', 'runtime'))
          return
        }
        resolve(all ? data : data.parts)
      }
      worker.onerror = event => reject(new EngineError(event.message || 'WNE geometry worker failed', 'runtime'))
      worker.onmessageerror = () => reject(new EngineError('Could not read the WNE geometry response', 'runtime'))
      worker.postMessage({ source, programs, seed, scene, sceneHash })
    })
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
    worker.terminate()
  }
}
