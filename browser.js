export const workerURL = new URL('./dist/worker-CNQSn6Pt.js', import.meta.url).href

export class EngineError extends Error {
  constructor(message, code, options) {
    super(message, options)
    this.name = 'EngineError'
    this.code = code
  }
}

function createClient(session) {
  let worker
  let cancel
  let disposed = false

  function terminate() {
    worker?.terminate()
    worker = undefined
  }

  async function run(message, signal) {
    if (disposed) throw new EngineError('Geometry session disposed', 'runtime')
    signal?.throwIfAborted()
    cancel?.(new DOMException('Superseded by a new build', 'AbortError'))
    try {
      worker ??= new Worker(workerURL, { type: 'module' })
    } catch (cause) {
      throw new EngineError('Could not start the WNE geometry worker', 'runtime', { cause })
    }
    if (session) message.session = true
    const needsStats = session || 'document' in message
    return new Promise((resolve, reject) => {
      const current = worker
      const onAbort = () => fail(signal.reason)
      const timer = setTimeout(() => fail(new EngineError('WNE geometry build timed out', 'timeout')), 12_000)
      function finish(keep) {
        clearTimeout(timer)
        signal?.removeEventListener('abort', onAbort)
        current.onmessage = current.onmessageerror = current.onerror = null
        cancel = undefined
        if (!keep || !session) terminate()
      }
      function fail(error, keep = false) {
        if (cancel !== fail) return
        finish(keep)
        reject(error)
      }
      cancel = fail
      current.onerror = event => fail(new EngineError(event.message || 'WNE geometry worker failed', 'runtime'))
      current.onmessageerror = () => fail(new EngineError('Could not read the WNE geometry response', 'runtime'))
      current.onmessage = ({ data }) => {
        if (cancel !== fail) return
        if (data?.error) {
          const input = data.code === 'input'
          fail(new EngineError(data.error, input ? 'input' : 'runtime'), input)
          return
        }
        if (!Array.isArray(data?.parts) || (needsStats && !Array.isArray(data.stats?.built))) {
          fail(new EngineError('Unexpected WNE geometry response. Check the worker version.', 'runtime'))
          return
        }
        finish(true)
        resolve(data)
      }
      try {
        signal?.addEventListener('abort', onAbort, { once: true })
        current.postMessage(message)
      } catch (cause) {
        fail(new EngineError('Could not send geometry data', 'input', { cause }), true)
      }
    })
  }

  return {
    build(document, { signal } = {}) {
      return run({ document }, signal)
    },
    buildForms(source, { signal, programs, seed, scene, sceneHash } = {}) {
      return run({ source, programs, seed, scene, sceneHash }, signal)
    },
    dispose() {
      disposed = true
      cancel?.(new DOMException('Geometry session disposed', 'AbortError'))
      terminate()
    }
  }
}

export function createSession() {
  return createClient(true)
}

export function build(document, options) {
  return createClient(false).build(document, options)
}

export async function buildForms(source, options = {}) {
  const { all } = options
  const output = await createClient(false).buildForms(source, options)
  return all ? output : output.parts
}
