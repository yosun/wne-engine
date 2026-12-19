export type ErrorCode = 'input' | 'runtime' | 'timeout'

export declare class EngineError extends Error {
  readonly code: ErrorCode
  constructor(message: string, code: ErrorCode, options?: ErrorOptions)
}

export interface BuildOptions {
  signal?: AbortSignal
  programs?: Record<string, string>
  seed?: number
  scene?: string
  sceneHash?: string
  all?: boolean
}

export interface MeshPart {
  name: string
  custom?: boolean
  fuel?: number
  position: Float32Array
  normal: Float32Array
  index: Uint32Array
  uv?: Float32Array
  tangent?: Float32Array
  color?: Float32Array
  edges?: Uint32Array
  faceMaterials?: Uint8Array
  attributes?: Record<string, { size: number, array: Float32Array }>
}

export interface BuildResult {
  parts: MeshPart[]
  graph: object | null
}

export declare const workerURL: string
export declare function buildForms(source: string, options?: BuildOptions & { all?: false }): Promise<MeshPart[]>
export declare function buildForms(source: string, options: BuildOptions & { all: true }): Promise<BuildResult>
export declare function buildForms(source: string, options: BuildOptions): Promise<MeshPart[] | BuildResult>
